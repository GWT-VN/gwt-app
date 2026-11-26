// wh_ghi_lai_tin (db/kho-serial/ghi-lai-tin.sql): tin Discord bị SỬA / XOÁ → cập nhật dòng sổ TẠI CHỖ, giữ quyết định duyệt / bỏ qua
// của người, huỷ (rejected) thay vì xoá vật lý, mọi thay đổi có lịch sử nguồn 'discord'. Review 26/11/2026: trước đây bot xoá rồi
// ghi lại → dòng đã duyệt quay về chờ duyệt, dòng đã bỏ qua hiện lại, tin xoá thì mất hẳn dòng sổ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dbMoi } from './kho-test-chung.mjs'

const SQL = (f) => readFileSync(new URL(`../db/kho-serial/${f}`, import.meta.url), 'utf8')
const rows = async (db, q, a = []) => (await db.query(q, a)).rows
const goi = async (db, f, p) => (await rows(db, `select ${f}($1::jsonb) r`, [JSON.stringify(p)]))[0].r
const TIN = '1500000000000000001'
const APP = { nguon: 'app', nguoi: 'ai@gwt.vn' }

async function db() {
  const d = await dbMoi({ cheDo: null })
  await d.exec(SQL('app-doc.sql')); await d.exec(SQL('sua-hai-chieu.sql')); await d.exec(SQL('ghi-lai-tin.sql'))
  // Tin TIN có 3 dòng: (1) bot tự duyệt theo tên đã học, (2) chờ duyệt "lõi pp", (3) chờ duyệt "thùng carton".
  await d.exec(`insert into wh_master (id, warehouse, discord_msg_id, line_no, ngay, loai, internal_code, raw_name, qty, purpose, keeper, map_status, review_status, reviewed_by, image_folder_url) values
    (1, 'NX', '${TIN}', 1, '2026-11-03', 'Nhập', 'CTD50NG', 'CTD50', 5, 'hàng về', 'Ngọc Bình', 'auto', 'approved', 'bot:ten-goi', 'https://drive/anh'),
    (2, 'NX', '${TIN}', 2, '2026-11-03', 'Xuất', null, 'lõi pp', 2, 'ship', 'Ngọc Bình', 'pending', 'need_review', null, null),
    (3, 'NX', '${TIN}', 3, '2026-11-03', 'Xuất', null, 'thùng carton', 1, 'ship', 'Ngọc Bình', 'pending', 'need_review', null, null),
    (9, 'NX', '1500000000000000009', 1, '2026-11-04', 'Xuất', 'CTD50NG', 'CTD50', 1, 'lắp', 'DPLinh', 'auto', 'approved', 'bot:ten-goi', null)`)
  await d.exec(`select setval(pg_get_serial_sequence('wh_master', 'id'), 100)`)
  return d
}
// Dòng như dungDongSo (admin/kho/nx-so.mjs) dựng: tên lạ → chờ duyệt, tên đã học → tự duyệt.
const dong = (line_no, raw_name, qty, { ma = null, loai = 'Xuất', ngay = '2026-11-03', purpose = 'ship' } = {}) => ({
  warehouse: 'NX', discord_msg_id: TIN, line_no, ngay, loai, internal_code: ma, raw_name, qty, purpose, note: null, counterparty: null,
  keeper: 'Ngọc Bình', keeper_id: '42', map_status: ma ? 'auto' : 'pending', match_kind: ma ? 'alias' : null, match_sim: ma ? 1 : null,
  suggest_code: ma, suggest_name: null, suggest_candidates: null, review_status: ma ? 'approved' : 'need_review',
  reviewed_by: ma ? 'bot:ten-goi' : null, source_ts: '2026-11-03T02:00:00Z', image_folder_url: null,
})
const BAN_DAU = () => [dong(1, 'CTD50', 5, { ma: 'CTD50NG', loai: 'Nhập', purpose: 'hàng về' }), dong(2, 'lõi pp', 2), dong(3, 'thùng carton', 1)]
const ghiLai = (d, ds, them = {}) => goi(d, 'wh_ghi_lai_tin', { kho: 'NX', discord_msg_id: TIN, nguon: 'discord', nguoi: 'Ngọc Bình', dong: ds, ...them })
const so = (d) => rows(d, `select id, line_no, internal_code, raw_name, qty::float qty, review_status, reviewed_by, note, image_folder_url
  from wh_master where discord_msg_id = '${TIN}' order by line_no, id`)
const lichSu = (d) => rows(d, `select hanh_dong, nguon, khoa, truoc, sau from wh_nhat_ky_sua where bang = 'wh_master' order by id`)

test('sửa tin chỉ đổi SL: cập nhật tại chỗ (giữ id), giữ mã đã duyệt tay, lịch sử nguồn discord', async () => {
  const d = await db()
  await goi(d, 'wh_duyet_dong', { ...APP, id: 2, ma: 'LX-PP-003' })        // người duyệt "lõi pp", KHÔNG bấm nhớ tên
  const ds = BAN_DAU(); ds[1].qty = 3                                        // Discord: lõi pp 2 → 3; bot không biết tên → chờ duyệt
  const kq = await ghiLai(d, ds)
  const s = await so(d)
  assert.deepEqual(s.map((x) => x.id), [1, 2, 3], 'không xoá / ghi mới — giữ nguyên id')
  assert.equal(s[1].qty, 3)
  assert.equal(s[1].internal_code, 'LX-PP-003'); assert.equal(s[1].review_status, 'approved'); assert.equal(s[1].reviewed_by, 'ai@gwt.vn')
  assert.equal(s[0].image_folder_url, 'https://drive/anh', 'không xoá link ảnh khi tin sửa không gửi kèm link')
  const ls = (await lichSu(d)).filter((x) => x.nguon === 'discord')
  assert.equal(ls.length, 1)
  assert.equal(ls[0].hanh_dong, 'sua'); assert.equal(ls[0].khoa, '2')
  assert.deepEqual(ls[0].truoc, { qty: 2 }); assert.deepEqual(ls[0].sau, { qty: 3 })
  assert.equal(kq.cap_nhat, 1); assert.equal(kq.giu_quyet_dinh, 1)
})

test('dòng người đã BỎ QUA giữ bỏ qua khi tin bị sửa', async () => {
  const d = await db()
  await goi(d, 'wh_bo_qua_dong', { ...APP, id: 3 })
  const ds = BAN_DAU(); ds[0].qty = 6
  await ghiLai(d, ds)
  const s = await so(d)
  assert.equal(s[2].review_status, 'rejected'); assert.equal(s[2].reviewed_by, 'ai@gwt.vn')
  assert.equal(s[0].qty, 6)
})

test('đổi TÊN hàng trong dòng → dòng cũ HUỶ, món mới là dòng MỚI (không dùng lại id cho hàng khác)', async () => {
  const d = await db()
  await goi(d, 'wh_duyet_dong', { ...APP, id: 2, ma: 'LX-PP-003' })
  const ds = BAN_DAU(); ds[1] = dong(2, 'lõi than', 2)
  const kq = await ghiLai(d, ds)
  const s = await so(d)
  const cu = s.find((x) => x.id === 2), moi = s.find((x) => x.raw_name === 'lõi than')
  assert.equal(cu.raw_name, 'lõi pp'); assert.equal(cu.review_status, 'rejected')
  assert.notEqual(moi.id, 2); assert.equal(moi.internal_code, null); assert.equal(moi.review_status, 'need_review')
  assert.equal(kq.ghi_moi, 1); assert.equal(kq.huy, 1)
})

test('thêm dòng ở ĐẦU tin (số dòng dịch đi) → mỗi món giữ đúng id + quyết định của nó, không đổi line_no dòng cũ', async () => {
  const d = await db()
  await goi(d, 'wh_duyet_dong', { ...APP, id: 2, ma: 'LX-PP-003' })
  const ds = [dong(1, 'băng keo', 1), ...BAN_DAU().map((x) => ({ ...x, line_no: x.line_no + 1 }))]
  const kq = await ghiLai(d, ds)
  const s = await so(d)
  assert.equal(s.length, 4)
  assert.deepEqual(s.filter((x) => x.id <= 3).map((x) => [x.id, x.line_no, x.raw_name]), [[1, 1, 'CTD50'], [2, 2, 'lõi pp'], [3, 3, 'thùng carton']])
  const loi = s.find((x) => x.id === 2)
  assert.equal(loi.internal_code, 'LX-PP-003'); assert.equal(loi.review_status, 'approved')
  const bk = s.find((x) => x.raw_name === 'băng keo')
  assert.equal(bk.review_status, 'need_review'); assert.ok(bk.line_no > 3, 'dòng mới lấy số dòng sau dòng cũ')
  assert.equal(kq.ghi_moi, 1); assert.equal(kq.cap_nhat, 0)
})

test('hai dòng CÙNG tên, người duyệt hai mã khác nhau → mỗi dòng giữ mã của mình', async () => {
  const d = await db()
  await d.exec(`update wh_master set raw_name = 'lõi pp' where id = 3`)
  await goi(d, 'wh_duyet_dong', { ...APP, id: 2, ma: 'LX-PP-003' })
  await goi(d, 'wh_duyet_dong', { ...APP, id: 3, ma: 'CTS10NW' })
  const ds = BAN_DAU(); ds[2] = dong(3, 'lõi pp', 1); ds[0].qty = 6
  await ghiLai(d, ds)
  const s = await so(d)
  assert.equal(s.find((x) => x.id === 2).internal_code, 'LX-PP-003')
  assert.equal(s.find((x) => x.id === 3).internal_code, 'CTS10NW')
})

test('cùng tên khác LOẠI (Nhập / Xuất) + chèn dòng ở đầu → mỗi id giữ đúng loại của nó', async () => {
  const d = await db()
  await d.exec(`update wh_master set raw_name = 'lõi', loai = 'Nhập', qty = 2 where id = 2; update wh_master set raw_name = 'lõi', loai = 'Xuất', qty = 2 where id = 3`)
  const ds = [BAN_DAU()[0], dong(2, 'băng keo', 1, { loai: 'Nhập' }), dong(3, 'lõi', 2, { loai: 'Nhập' }), dong(4, 'lõi', 2, { loai: 'Xuất' })]
  await ghiLai(d, ds)
  const r = await rows(d, `select id, loai from wh_master where id in (2, 3) order by id`)
  assert.deepEqual(r.map((x) => x.loai), ['Nhập', 'Xuất'])
})

test('cùng tên khác SL + chèn một dòng cùng tên ở đầu → SL không trượt giữa các id đã duyệt', async () => {
  const d = await db()
  await d.exec(`update wh_master set raw_name = 'lõi', qty = 2 where id = 2; update wh_master set raw_name = 'lõi', qty = 3 where id = 3`)
  await goi(d, 'wh_duyet_dong', { ...APP, id: 2, ma: 'LX-PP-003' })
  await goi(d, 'wh_duyet_dong', { ...APP, id: 3, ma: 'CTS10NW' })
  const ds = [BAN_DAU()[0], dong(2, 'lõi', 1), dong(3, 'lõi', 2), dong(4, 'lõi', 3)]
  const kq = await ghiLai(d, ds)
  const r = await rows(d, `select id, qty::float qty, internal_code from wh_master where id in (2, 3) order by id`)
  assert.deepEqual(r.map((x) => [x.qty, x.internal_code]), [[2, 'LX-PP-003'], [3, 'CTS10NW']])
  assert.equal(kq.ghi_moi, 1); assert.equal(kq.cap_nhat, 0)
})

test('quyết định của dòng đã khoá KHÔNG lan sang dòng khác cùng tên', async () => {
  const d = await db()
  await d.exec(`update wh_master set raw_name = 'lõi pp' where id = 3`)
  await goi(d, 'wh_huy_dong', { ...APP, id: 2, ly_do: 'nhắn trùng' })        // huỷ (khoá) dòng 2
  const ds = BAN_DAU(); ds[2] = dong(3, 'lõi pp', 1); ds[0].qty = 6
  await ghiLai(d, ds)
  const s = await so(d)
  assert.equal(s.find((x) => x.id === 3).review_status, 'need_review')
})

test('dòng khoá + tin dịch dòng → món của dòng khoá không bị ghi đôi', async () => {
  const d = await db()
  await goi(d, 'wh_sua_dong', { ...APP, id: 2, sua: { internal_code: 'LX-PP-003' } })
  const ds = [dong(1, 'băng keo', 1), ...BAN_DAU().map((x) => ({ ...x, line_no: x.line_no + 1 }))]
  const kq = await ghiLai(d, ds)
  const s = await so(d)
  assert.equal(s.filter((x) => x.raw_name === 'lõi pp').length, 1)
  assert.equal(kq.khoa, 1); assert.equal(kq.ghi_moi, 1)
})

test('không ghi đè cột người khác điền (đối tác) và ghi chú BỎ QUA', async () => {
  const d = await db()
  await d.exec(`update wh_master set counterparty = 'Đại lý A' where id = 1`)
  await goi(d, 'wh_bo_qua_dong', { ...APP, id: 3, ly_do: 'quà tặng' })
  const ds = BAN_DAU(); ds[0].qty = 6; ds[2].qty = 2
  await ghiLai(d, ds)
  const r1 = (await rows(d, `select counterparty from wh_master where id = 1`))[0], s = await so(d)
  assert.equal(r1.counterparty, 'Đại lý A')
  assert.match(s.find((x) => x.id === 3).note, /BỎ QUA/)
  assert.equal(s.find((x) => x.id === 3).qty, 2, 'SL theo tin vẫn cập nhật')
})

test('người duyệt → tin sửa bỏ món → tin sửa thêm lại món → quyết định của người được KHÔI PHỤC', async () => {
  const d = await db()
  await goi(d, 'wh_duyet_dong', { ...APP, id: 2, ma: 'LX-PP-003' })
  await ghiLai(d, [BAN_DAU()[0], BAN_DAU()[2]])
  assert.equal((await so(d)).find((x) => x.id === 2).review_status, 'rejected')
  await ghiLai(d, BAN_DAU())
  const r = (await so(d)).find((x) => x.id === 2)
  assert.equal(r.review_status, 'approved'); assert.equal(r.internal_code, 'LX-PP-003'); assert.equal(r.reviewed_by, 'ai@gwt.vn')
})

test('tin sửa bỏ bớt dòng → dòng đó HUỶ (rejected + ghi chú + lịch sử), không xoá vật lý', async () => {
  const d = await db()
  const kq = await ghiLai(d, BAN_DAU().slice(0, 2))
  const s = await so(d)
  assert.equal(s.length, 3, 'không xoá vật lý')
  assert.equal(s[2].review_status, 'rejected'); assert.match(s[2].note, /tin Discord/)
  assert.match(s[2].reviewed_by, /^discord:/)
  const huy = (await lichSu(d)).find((x) => x.hanh_dong === 'huy' && x.nguon === 'discord')
  assert.equal(huy.khoa, '3')
  assert.equal(kq.huy, 1)
})

test('dòng bị huỷ do tin sửa, tin sửa lại có dòng đó → dòng sống lại theo kết quả bot', async () => {
  const d = await db()
  await ghiLai(d, BAN_DAU().slice(0, 2))
  await ghiLai(d, BAN_DAU())
  const s = await so(d)
  assert.equal(s[2].id, 3); assert.equal(s[2].review_status, 'need_review')
})

test('tin bị XOÁ (dong rỗng) → huỷ mọi dòng chưa khoá; dòng sửa tay giữ nguyên, báo số dòng khoá', async () => {
  const d = await db()
  await goi(d, 'wh_sua_dong', { ...APP, id: 1, sua: { qty: 4 } })           // sửa tay → khoá
  const kq = await ghiLai(d, [], { ly_do: 'tin Discord bị xoá' })
  const s = await so(d)
  assert.equal(s.length, 3)
  assert.equal(s[0].review_status, 'approved'); assert.equal(s[0].qty, 4)
  assert.deepEqual(s.slice(1).map((x) => x.review_status), ['rejected', 'rejected'])
  assert.equal(kq.khoa, 1); assert.equal(kq.huy, 2)
  assert.equal((await rows(d, `select count(*)::int n from wh_master where discord_msg_id = '1500000000000000009'`))[0].n, 1, 'tin khác không đụng')
})

test('dòng khoá (sửa tay) không bị tin sửa ghi đè', async () => {
  const d = await db()
  await goi(d, 'wh_sua_dong', { ...APP, id: 2, sua: { internal_code: 'LX-PP-003', qty: 9 } })
  const ds = BAN_DAU(); ds[1].qty = 3
  const kq = await ghiLai(d, ds)
  const s = await so(d)
  assert.equal(s[1].qty, 9)
  assert.equal(kq.khoa, 1)
})

test('gọi lại cùng nội dung → không đổi gì, không thêm lịch sử', async () => {
  const d = await db()
  const ds = BAN_DAU(); ds[0].qty = 6
  await ghiLai(d, ds)
  const truoc = (await lichSu(d)).length
  const capNhatLuc = async () => (await rows(d, `select array_agg(updated_at order by id)::text t from wh_master where discord_msg_id = '${TIN}'`))[0].t
  const luc = await capNhatLuc()
  const kq = await ghiLai(d, ds)
  assert.equal((await lichSu(d)).length, truoc)
  assert.equal(await capNhatLuc(), luc, 'không đổi gì thì không UPDATE (trigger không chạy, updated_at giữ nguyên)')
  assert.equal(kq.cap_nhat, 0); assert.equal(kq.huy, 0); assert.equal(kq.ghi_moi, 0)
})

test('dòng chưa có trên sổ (tin mới) → ghi mới đủ trường bot dựng', async () => {
  const d = await db()
  const MOI = '1500000000000000077'
  const kq = await goi(d, 'wh_ghi_lai_tin', { kho: 'NX', discord_msg_id: MOI, nguon: 'discord', nguoi: 'DPLinh',
    dong: [{ ...dong(1, 'CTD50', 2, { ma: 'CTD50NG' }), discord_msg_id: MOI, image_folder_url: 'https://drive/x' }] })
  const r = (await rows(d, `select internal_code, review_status, reviewed_at, image_folder_url, keeper_id from wh_master where discord_msg_id = '${MOI}'`))[0]
  assert.equal(r.internal_code, 'CTD50NG'); assert.equal(r.review_status, 'approved'); assert.ok(r.reviewed_at)
  assert.equal(r.image_folder_url, 'https://drive/x'); assert.equal(r.keeper_id, '42')
  assert.equal(kq.ghi_moi, 1)
})

test('rào: cần kho + mã tin + người; nguồn phải hợp lệ; dòng lệch mã tin bị từ chối', async () => {
  const d = await db()
  await assert.rejects(goi(d, 'wh_ghi_lai_tin', { kho: 'NX', discord_msg_id: TIN, nguon: 'discord', dong: [] }), /Thiếu người/)
  await assert.rejects(goi(d, 'wh_ghi_lai_tin', { kho: 'NX', discord_msg_id: TIN, nguon: 'xyz', nguoi: 'a', dong: [] }), /nguồn/)
  await assert.rejects(goi(d, 'wh_ghi_lai_tin', { kho: 'NX', nguon: 'discord', nguoi: 'a', dong: [] }), /mã tin/)
  await assert.rejects(ghiLai(d, [{ ...dong(1, 'CTD50', 1), discord_msg_id: '1500000000000000009' }]), /không thuộc tin/)
})

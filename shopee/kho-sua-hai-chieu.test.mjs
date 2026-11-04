// Đợt 3: sửa hai chiều app ↔ Sheet + lịch sử sửa (db/kho-serial/sua-hai-chieu.sql). PGlite chạy migration thật + app-doc + file này.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dbMoi } from './kho-test-chung.mjs'

const SQL = (f) => readFileSync(new URL(`../db/kho-serial/${f}`, import.meta.url), 'utf8')
const rows = async (db, q, a = []) => (await db.query(q, a)).rows
const goi = async (db, f, p) => (await rows(db, `select ${f}($1::jsonb) r`, [JSON.stringify(p)]))[0].r
const AI = { nguon: 'app', nguoi: 'ai@gwt.vn' }

async function db() {
  const d = await dbMoi({ cheDo: null })
  await d.exec(SQL('app-doc.sql')); await d.exec(SQL('sua-hai-chieu.sql'))
  await d.exec(`insert into wh_master (id, warehouse, discord_msg_id, line_no, ngay, loai, internal_code, raw_name, qty, purpose, keeper, map_status, review_status) values
    (1, 'NX', '1500000000000000001', 1, '2026-11-03', 'Nhập', 'CTD50NG', 'CTD50', 5, 'hàng về', 'Ngọc Bình', 'auto', 'approved'),
    (2, 'NX', '1500000000000000001', 2, '2026-11-03', 'Xuất', null, 'lõi pp', 2, 'ship', 'Ngọc Bình', 'pending', 'need_review'),
    (3, 'NX', '1500000000000000002', 1, '2026-11-04', 'Xuất', 'CTD50NG', 'CTD50', 1, 'lắp', 'DPLinh', 'auto', 'approved')`)
  await d.exec(`select setval(pg_get_serial_sequence('wh_master', 'id'), 100)`)
  return d
}
const lichSu = (d) => rows(d, `select hanh_dong, nguon, nguoi_ten, khoa, truoc, sau, ly_do from wh_nhat_ky_sua where bang = 'wh_master' order by id`)

test('sửa dòng: chỉ ghi trường đổi, khoá dòng (sửa tay), lịch sử có nguồn + người + trước/sau', async () => {
  const d = await db()
  const r = await goi(d, 'wh_sua_dong', { ...AI, id: 1, ly_do: 'gõ nhầm SL', sua: { qty: 4, purpose: 'hàng về', ngay: '2026-11-03' } })
  assert.deepEqual(r, { doi: 1, id: 1 })
  const [m] = await rows(d, `select qty, sua_tay_boi, sua_tay_luc is not null khoa from wh_master where id = 1`)
  assert.equal(Number(m.qty), 4); assert.equal(m.sua_tay_boi, 'ai@gwt.vn'); assert.equal(m.khoa, true)
  const [l] = await lichSu(d)
  assert.equal(l.hanh_dong, 'sua'); assert.equal(l.nguon, 'app'); assert.equal(l.khoa, '1'); assert.equal(l.ly_do, 'gõ nhầm SL')
  assert.deepEqual([Number(l.truoc.qty), Number(l.sau.qty)], [5, 4])
  assert.deepEqual(await goi(d, 'wh_sua_dong', { ...AI, id: 1, sua: { qty: 4 } }), { doi: 0, id: 1 }, 'không đổi gì → không ghi lịch sử')
  assert.equal((await lichSu(d)).length, 1)
})

test('sửa dòng chờ duyệt bằng cách gán mã → duyệt luôn; mã lạ / SL 0 / loại sai / thiếu người → từ chối', async () => {
  const d = await db()
  await goi(d, 'wh_sua_dong', { ...AI, nguon: 'sheet', id: 2, sua: { internal_code: 'lx-pp-003' } })
  assert.equal((await rows(d, `select review_status from wh_master where id = 2`))[0].review_status, 'approved')
  await assert.rejects(goi(d, 'wh_sua_dong', { ...AI, id: 1, sua: { internal_code: 'KHONG-CO' } }), /không có trong danh mục/)
  await assert.rejects(goi(d, 'wh_sua_dong', { ...AI, id: 1, sua: { qty: 0 } }), /Số lượng không hợp lệ/)
  await assert.rejects(goi(d, 'wh_sua_dong', { ...AI, id: 1, sua: { loai: 'Mượn' } }), /Loại phải là/)
  await assert.rejects(goi(d, 'wh_sua_dong', { nguon: 'app', id: 1, sua: { qty: 3 } }), /Thiếu người sửa/)
  await assert.rejects(goi(d, 'wh_sua_dong', { nguon: 'discord', nguoi: 'x', id: 1, sua: { qty: 3 } }), /nguồn/)
})

test('huỷ dòng: rejected + ghi chú + khoá, cần lý do; dòng đã huỷ không sửa được; tồn kho không tính dòng huỷ', async () => {
  const d = await db()
  const ton = async () => (await rows(d, `select wh_app_ton('{}') r`))[0].r.dong?.find?.((x) => x.internal_code === 'CTD50NG')?.ton
  assert.equal(Number(await ton()), 4)
  await assert.rejects(goi(d, 'wh_huy_dong', { ...AI, id: 3 }), /cần ghi lý do/)
  await goi(d, 'wh_huy_dong', { ...AI, id: 3, ly_do: 'nhắn trùng' })
  const [m] = await rows(d, `select review_status, note from wh_master where id = 3`)
  assert.equal(m.review_status, 'rejected'); assert.match(m.note, /huỷ: nhắn trùng/)
  assert.equal(Number(await ton()), 5)
  await assert.rejects(goi(d, 'wh_sua_dong', { ...AI, id: 3, sua: { qty: 2 } }), /đã huỷ/)
})

test('duyệt dòng chờ (nhớ tên) + bỏ qua: có lịch sử; duyệt dòng không chờ → từ chối', async () => {
  const d = await db()
  await goi(d, 'wh_duyet_dong', { ...AI, nguon: 'sheet', nguoi: 'hien@gwt.vn', id: 2, ma: 'LX-PP-003', raw_norm: 'loi pp' })
  assert.equal((await rows(d, `select internal_code from wh_alias where raw_norm = 'loi pp'`))[0].internal_code, 'LX-PP-003')
  await assert.rejects(goi(d, 'wh_duyet_dong', { ...AI, id: 1, ma: 'CTD50NG' }), /không ở trạng thái chờ duyệt/)
  await d.exec(`insert into wh_master (id, warehouse, discord_msg_id, line_no, ngay, loai, raw_name, qty, keeper, map_status, review_status)
    values (4, 'NX', '1500000000000000003', 1, '2026-11-04', 'Xuất', 'thùng sách', 1, 'A', 'pending', 'need_review')`)
  await goi(d, 'wh_bo_qua_dong', { ...AI, id: 4 })
  assert.match((await rows(d, `select note from wh_master where id = 4`))[0].note, /BỎ QUA/)
  assert.deepEqual((await lichSu(d)).map((l) => [l.hanh_dong, l.nguon, l.nguoi_ten]), [['duyet', 'sheet', 'hien@gwt.vn'], ['bo_qua', 'app', 'ai@gwt.vn']])
})

test('kiểm kê: chênh ≠ 0 → dòng Điều chỉnh đã duyệt (ngày VN), = 0 → chỉ ghi lịch sử; tồn khớp số đếm', async () => {
  const d = await db()
  const r = await goi(d, 'wh_kiem_ke', { ...AI, items: [{ internal_code: 'CTD50NG', so_dem: 2 }, { internal_code: 'LX-PP-003', so_dem: 0 }] })
  assert.deepEqual(r.map((x) => [x.internal_code, Number(x.ton_truoc), Number(x.chenh)]), [['CTD50NG', 4, -2], ['LX-PP-003', 0, 0]])
  assert.ok(r[0].id); assert.equal(r[1].id, null)
  const [dc] = await rows(d, `select loai, qty, review_status from wh_master where id = $1`, [r[0].id])
  assert.deepEqual([dc.loai, Number(dc.qty), dc.review_status], ['Điều chỉnh', -2, 'approved'])
  const ton = (await rows(d, `select wh_app_ton('{}') r`))[0].r.dong.find((x) => x.internal_code === 'CTD50NG').ton
  assert.equal(Number(ton), 2)
  assert.deepEqual((await lichSu(d)).map((l) => l.hanh_dong), ['kiem_ke', 'kiem_ke'])
  await assert.rejects(goi(d, 'wh_kiem_ke', { ...AI, items: [{ internal_code: 'CTD50NG', so_dem: -1 }] }), /không hợp lệ/)
})

test('lịch sử sửa cho app: mới nhất trước, lọc theo nguồn, kèm thông tin dòng; nhật ký app có cờ sửa tay; danh mục mã', async () => {
  const d = await db()
  await goi(d, 'wh_sua_dong', { ...AI, nguon: 'sheet', nguoi: 'hien@gwt.vn', id: 1, sua: { purpose: 'hàng về PO24' } })
  await goi(d, 'wh_huy_dong', { ...AI, id: 3, ly_do: 'trùng' })
  const ls = (await rows(d, `select wh_app_lich_su_sua('{}') r`))[0].r
  assert.equal(ls.tong, 2); assert.equal(ls.dong[0].hanh_dong, 'huy'); assert.equal(ls.dong[1].raw_name, 'CTD50')
  assert.equal((await rows(d, `select wh_app_lich_su_sua('{"nguon":"sheet"}') r`))[0].r.tong, 1)
  const nk = (await rows(d, `select wh_app_nhat_ky('{}') r`))[0].r.dong
  assert.equal(nk.find((x) => x.id === 1).sua_tay_boi, 'hien@gwt.vn'); assert.equal(nk.find((x) => x.id === 2).sua_tay_luc, null)
  const dm = (await rows(d, `select wh_app_danh_muc() r`))[0].r
  assert.ok(dm.some((x) => x.ma === 'CTD50NG' && x.ten))
})

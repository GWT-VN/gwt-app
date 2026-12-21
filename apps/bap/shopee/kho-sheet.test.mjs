// node --test shopee/kho-sheet.test.mjs — đồng bộ DB → Google Sheets (Sheets giả, DB PGlite với migration thật).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dbMoi, sheetGia, soDong, KHO, KIEM } from './kho-test-chung.mjs'
import { taoDb } from './kho.mjs'
import { dongBo, TAB, docNhapKiemKe } from './kho-sheet.mjs'

const SHEET = 'SHEET_TEST'
const ghi = async (pg, p) => (await pg.query('select wh_ghi_giao_dich($1::jsonb, false) r', [JSON.stringify({ xac_nhan_id: p.actor_id, ...p })])).rows[0].r
const NHAP = { ma: 'P1', loai: 'nhap', muc_dich: 'hang_moi', actor_id: KHO, actor_ten: 'Bình', den: { ma: 'KHO_NX' }, ngay: '2026-11-02',
  nguon: 'https://discord.com/channels/1/2/3', hang: [{ internal_code: 'CTD50NG', so_luong: 3, serials: ['A001', 'A002', 'A003'], tinh_trang: 'moi' }] }
const XUAT = { ma: 'P2', loai: 'xuat', muc_dich: 'test_nuoc', actor_id: KHO, tu: { ma: 'KHO_NX' }, den: { ten: 'Cơ sở X', loai: 'kiem_dinh' },
  nguoi_phu_trach: 'anh Nam', hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A001'] }] }
const choCon = async (pg) => (await pg.query(`select count(*)::int n from wh_dong_bo where trang_thai='cho'`)).rows[0].n
async function moi() { const pg = await dbMoi(); return { pg, db: taoDb(async (q, p) => (await pg.query(q, p)).rows), io: sheetGia() } }

test('đồng bộ thành công: tạo tab + tiêu đề, nhật ký giao dịch, danh sách máy, tồn kho, máy cần xử lý; hàng đợi rỗng', async () => {
  const { pg, db, io } = await moi()
  await ghi(pg, NHAP); await ghi(pg, XUAT)
  const r = await dongBo({ db, io, sheetId: SHEET })
  assert.deepEqual([r.trang_thai, r.da_dong_bo, r.con_cho], ['xong', 2, 0]); assert.match(r.link, /SHEET_TEST/)
  for (const t of Object.values(TAB)) assert.deepEqual(io.bang[t.ten][0], t.cot, t.ten)
  const gd = io.bang['Giao dịch']
  assert.deepEqual(gd.slice(1).map((x) => x[0]), ['P1#1', 'P1#2', 'P1#3', 'P2#1'])
  assert.deepEqual([gd[4][4], gd[4][5], gd[4][9], gd[4][10], gd[4][11], gd[4][18]], ['Xuất kho', 'đi test/kiểm định nước', 'A001', 'Kho Nguyễn Xiển', 'Cơ sở X', 'anh Nam'])
  assert.equal(gd[1][2], '02/11/2026'); assert.equal(gd[1][22], 'https://discord.com/channels/1/2/3')
  assert.equal(soDong(io.bang, 'Danh sách máy'), 3)
  const a001 = io.bang['Danh sách máy'].find((x) => x[1] === 'A001')
  assert.deepEqual([a001[7], a001[8], a001[12]], ['Cơ sở X', 'ngoài kho', 'anh Nam'])
  assert.deepEqual(io.bang['Tồn kho'].slice(1).filter((x) => x[0]).map((x) => [x[2], x[3], x[5]]).sort(),
    [['Cơ sở X', 'ngoài kho (công ty)', '1'], ['Kho Nguyễn Xiển', 'trong kho', '2']])
  assert.equal(await choCon(pg), 0)
})

test('Sheets lỗi → "chờ đồng bộ", tác vụ còn trong DB (khởi động lại không mất) → thử lại xong, không trùng dòng', async () => {
  const { pg, db, io } = await moi()
  await ghi(pg, NHAP)
  io.hong(1, 'dsTab')
  const r1 = await dongBo({ db, io, sheetId: SHEET })
  assert.equal(r1.trang_thai, 'cho'); assert.match(r1.loi, /503/); assert.equal(await choCon(pg), 1)
  assert.equal((await pg.query('select so_lan, loi from wh_dong_bo')).rows[0].so_lan, 1)
  // "khởi động lại": io mới trên cùng bảng, db mới trên cùng DB
  const r2 = await dongBo({ db: taoDb(async (q, p) => (await pg.query(q, p)).rows), io: sheetGia(io.bang), sheetId: SHEET })
  assert.equal(r2.trang_thai, 'xong'); assert.equal(soDong(io.bang, 'Giao dịch'), 3); assert.equal(await choCon(pg), 0)
})

test('lỗi GIỮA CHỪNG (nhật ký đã ghi, bước sau hỏng) → thử lại không nhân đôi dòng giao dịch / dòng máy', async () => {
  const { pg, db, io } = await moi()
  await ghi(pg, NHAP)
  const goc = io.ghiNhieu; let lan = 0
  io.ghiNhieu = async (d) => { if (++lan === 8) throw new Error('Sheets 500 giữa chừng'); return goc(d) }
  assert.equal((await dongBo({ db, io, sheetId: SHEET })).trang_thai, 'cho')
  assert.ok(soDong(io.bang, 'Giao dịch') === 3, 'nhật ký đã lên trước khi hỏng')
  io.ghiNhieu = goc
  assert.equal((await dongBo({ db, io, sheetId: SHEET })).trang_thai, 'xong')
  assert.equal(soDong(io.bang, 'Giao dịch'), 3); assert.equal(soDong(io.bang, 'Danh sách máy'), 3)
  // bấm đồng bộ lại khi không còn gì: không đổi
  await dongBo({ db, io, sheetId: SHEET }); assert.equal(soDong(io.bang, 'Giao dịch'), 3)
})

test('sửa serial → cập nhật ĐÚNG dòng máy (khoá ID máy), không thêm máy; nhật ký thêm 1 dòng sửa', async () => {
  const { pg, db, io } = await moi()
  await ghi(pg, NHAP); await dongBo({ db, io, sheetId: SHEET })
  const id = io.bang['Danh sách máy'].find((x) => x[1] === 'A002')[0]
  await ghi(pg, { ma: 'S1', loai: 'sua', actor_id: KIEM, actor_ten: 'Chị Hiền', sua: { serial: 'A002', thay_doi: { serial: 'A002X', tinh_trang: 'hong' }, ly_do: 'Gõ sai' } })
  await dongBo({ db, io, sheetId: SHEET })
  assert.equal(soDong(io.bang, 'Danh sách máy'), 3)
  const dong = io.bang['Danh sách máy'].find((x) => x[0] === id)
  assert.deepEqual([dong[1], dong[4]], ['A002X', 'hỏng'])
  assert.equal(soDong(io.bang, 'Giao dịch'), 4)
  assert.deepEqual(io.bang['Máy cần xử lý'].slice(1).filter((x) => x[0]).map((x) => x[0]), ['A002X'])
})

test('không đụng dữ liệu ngoài vùng bot: cột ghi chú tay bên phải, tab khác; tiêu đề lệch mẫu → dừng, không ghi gì', async () => {
  const { pg, db, io } = await moi()
  await ghi(pg, NHAP); await dongBo({ db, io, sheetId: SHEET })
  io.bang['Giao dịch'][1][30] = 'ghi chú tay'; io.bang['Tồn kho'][0][10] = 'Ghi chú'; io.bang['Tồn kho'][1][10] = 'đã đếm'
  io.bang['Tab của kế toán'] = [['giữ nguyên']]
  await ghi(pg, XUAT); await dongBo({ db, io, sheetId: SHEET })
  assert.equal(io.bang['Giao dịch'][1][30], 'ghi chú tay'); assert.equal(io.bang['Tồn kho'][1][10], 'đã đếm')
  assert.deepEqual(io.bang['Tab của kế toán'], [['giữ nguyên']])
  io.bang['Danh sách máy'][0][1] = 'Số serial'          // ai đó sửa tiêu đề
  await ghi(pg, { ...XUAT, ma: 'P9', tu: { ten: 'Cơ sở X' }, den: { ma: 'KHO_NX' }, loai: 'nhap', muc_dich: 'nhan_lai', tinh_trang_sau: 'da_qua_su_dung' })
  const truoc = soDong(io.bang, 'Giao dịch')
  const r = await dongBo({ db, io, sheetId: SHEET })
  assert.equal(r.trang_thai, 'cho'); assert.match(r.loi, /SHEET_SAI_CAU_TRUC/)
  assert.equal(soDong(io.bang, 'Giao dịch'), truoc, 'dừng trước khi ghi bất cứ tab nào')
})

test('chưa cấu hình Sheet → "chưa cấu hình", tác vụ vẫn chờ (không mất)', async () => {
  const { pg, db } = await moi()
  await ghi(pg, NHAP)
  assert.deepEqual(await dongBo({ db, io: null, sheetId: null }), { trang_thai: 'chua_cau_hinh', da_dong_bo: 0, con_cho: 1 })
})

test('tab "Nháp kiểm kê": đọc đúng đợt, chuyển chữ tình trạng/kho, dòng sai báo số dòng; không đoán', async () => {
  const io = sheetGia({ 'Nháp kiểm kê': [TAB.nhap_kk.cot,
    ['KK-NX-11', 'NX', 'S1', 'CTD50NG', 'mới'], ['KK-NX-11', 'Kho NX', 's2', 'CTD50NG', 'Đã qua sử dụng', '', 'trầy'],
    ['KK-NX-11', 'NX', '', 'CTD50NG', '', '2'], ['KK-KHAC', 'HCM', 'Z9', 'CTD50NG', 'mới']] })
  const d = await docNhapKiemKe(io, 'KK-NX-11')
  assert.equal(d.kho, 'KHO_NX'); assert.deepEqual(d.hang, [2, 3, 4]); assert.deepEqual(d.loi, [])
  assert.deepEqual(d.dong.map((x) => [x.serial, x.tinh_trang]), [['S1', 'moi'], ['s2', 'da_qua_su_dung']])
  assert.deepEqual(d.khong_serial.map((x) => [x.internal_code, x.so_luong]), [['CTD50NG', 2]])
  io.bang['Nháp kiểm kê'].push(['KK-NX-11', 'NX', 'S3', 'CTD50NG', 'xịn'], ['KK-NX-11', 'NX', '', 'CTD50NG', '', 'hai'])
  const sai = await docNhapKiemKe(io, 'KK-NX-11')
  assert.deepEqual(sai.loi.map((x) => x.dong), [6, 7])
})

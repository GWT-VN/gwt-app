// Hàm ĐỌC cho khu Kho của app GWT (db/kho-serial/app-doc.sql) + role chỉ đọc kho_app_doc. App xem đúng dữ liệu
// bot ghi (như Google Sheet), không ghi gì. PGlite chạy migration thật + file này.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dbMoi, KHO, KIEM } from './kho-test-chung.mjs'

const APP_DOC = readFileSync(new URL('../db/kho-serial/app-doc.sql', import.meta.url), 'utf8')
const doc = async (db, q, a = []) => (await db.query(q, a)).rows
const ghi = (db, p) => db.query('select wh_ghi_giao_dich($1::jsonb, false)', [JSON.stringify({ ...p, xac_nhan_id: p.actor_id, xac_nhan_ten: 'Thủ kho' })])
const NHAP = { ma: 'P1', loai: 'nhap', muc_dich: 'hang_moi', actor_id: KHO, actor_ten: 'Thủ kho', den: { ma: 'KHO_NX' }, nguon_nhap: 'ncc', ngay: '2026-11-02',
  nguon: 'https://discord.com/channels/1/2/3', hang: [{ internal_code: 'CTD50NG', so_luong: 2, serials: ['A001', 'A002'], tinh_trang: 'moi' }] }
const XUAT = { ma: 'P2', loai: 'xuat', muc_dich: 'test_nuoc', actor_id: KHO, actor_ten: 'Thủ kho', tu: { ma: 'KHO_NX' },
  den: { ten: 'Cơ sở kiểm định X', loai: 'kiem_dinh' }, ngay: '2026-11-03', hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A001'] }] }

async function dbCoDuLieu() {
  const db = await dbMoi()
  await db.exec(APP_DOC)
  await ghi(db, NHAP); await ghi(db, XUAT)
  return db
}

test('wh_ds_may: mỗi máy một dòng (đủ trường như tab Danh sách máy), lọc theo nơi / tình trạng / từ khoá serial', async () => {
  const db = await dbCoDuLieu()
  const tat = (await doc(db, `select wh_ds_may('{}') r`))[0].r
  assert.equal(tat.tong, 2); assert.equal(tat.dong.length, 2)
  const a1 = tat.dong.find((m) => m.serial === 'A001')
  assert.equal(a1.dia_diem_ten, 'Cơ sở kiểm định X'); assert.equal(a1.trong_kho, false); assert.equal(a1.ma_gd_gan_nhat, 'P2')
  assert.equal(a1.ten_model, 'Máy lọc nước GE CTD50')
  const nx = (await doc(db, `select wh_ds_may('{"dia_diem":"KHO_NX"}') r`))[0].r
  assert.deepEqual(nx.dong.map((m) => m.serial), ['A002'])
  assert.equal((await doc(db, `select wh_ds_may('{"tu_khoa":" a 001"}') r`))[0].r.tong, 1, 'tìm serial bỏ dấu cách, không phân biệt hoa thường')
  assert.equal((await doc(db, `select wh_ds_may('{"tinh_trang":"hong"}') r`))[0].r.tong, 0)
  const trang = (await doc(db, `select wh_ds_may('{"gioi_han":1,"bo_qua":1}') r`))[0].r
  assert.equal(trang.tong, 2); assert.equal(trang.dong.length, 1, 'phân trang')
})

test('wh_ds_giao_dich: phiếu mới nhất trước, kèm từng máy + người đề xuất/xác nhận + link tin; lọc loại, ngày, serial', async () => {
  const db = await dbCoDuLieu()
  const r = (await doc(db, `select wh_ds_giao_dich('{}') r`))[0].r
  assert.deepEqual(r.dong.map((g) => g.ma), ['P2', 'P1'])
  const p1 = r.dong[1]
  assert.equal(p1.loai, 'nhap'); assert.equal(p1.ngay, '2026-11-02'); assert.equal(p1.den, 'Kho Nguyễn Xiển')
  assert.equal(p1.de_xuat, 'Thủ kho'); assert.equal(p1.xac_nhan, 'Thủ kho'); assert.equal(p1.nguon, NHAP.nguon)
  assert.deepEqual(p1.may.map((m) => [m.serial, m.tinh_trang_sau]), [['A001', 'moi'], ['A002', 'moi']])
  assert.deepEqual((await doc(db, `select wh_ds_giao_dich('{"loai":"xuat"}') r`))[0].r.dong.map((g) => g.ma), ['P2'])
  assert.deepEqual((await doc(db, `select wh_ds_giao_dich('{"tu_ngay":"2026-11-03"}') r`))[0].r.dong.map((g) => g.ma), ['P2'])
  assert.deepEqual((await doc(db, `select wh_ds_giao_dich('{"tu_khoa":"a002"}') r`))[0].r.dong.map((g) => g.ma), ['P1'])
})

test('wh_ds_giao_dich: không hiện phiếu cấp quyền / cấu hình (việc quản trị, không phải hàng)', async () => {
  const db = await dbCoDuLieu()
  await db.query(`select wh_cap_quyen($1::jsonb, false)`, [JSON.stringify({ ma: 'Q1', discord_id: '555555555555555555', ten: 'Người mới', vai: ['kho'],
    ly_do: 'thử', actor_id: '333333333333333333', xac_nhan_id: '333333333333333333' })])
  const r = (await doc(db, `select wh_ds_giao_dich('{}') r`))[0].r
  assert.ok(!r.dong.some((g) => g.loai === 'cap_quyen'))
})

test('wh_ds_kiem_ke: danh sách đợt + số dòng đã đếm', async () => {
  const db = await dbCoDuLieu()
  await db.query(`select wh_kiem_ke_ghi($1::jsonb)`, [JSON.stringify({ dot_ma: 'KK1', actor_id: KIEM, dia_diem: { ma: 'KHO_NX' },
    dong: [{ serial: 'A002', internal_code: 'CTD50NG', tinh_trang: 'moi' }], khong_serial: [{ internal_code: 'CTD50NG', so_luong: 3 }] })])
  const r = (await doc(db, `select wh_ds_kiem_ke() r`))[0].r
  assert.equal(r.length, 1)
  assert.equal(r[0].ma, 'KK1'); assert.equal(r[0].dia_diem_ten, 'Kho Nguyễn Xiển'); assert.equal(r[0].trang_thai, 'nhap')
  assert.equal(r[0].so_dong, 1); assert.equal(r[0].so_khong_serial, 3)
})

test('role kho_app_doc: gọi được hàm đọc; KHÔNG gọi được hàm ghi, không đọc thẳng bảng', async () => {
  const db = await dbCoDuLieu()
  await db.exec('set role kho_app_doc')
  for (const q of [`select wh_ds_may('{}')`, `select wh_ds_giao_dich('{}')`, `select wh_ds_kiem_ke()`, `select wh_tong_hop_sheet()`,
    `select wh_tra_serial('A001')`, `select wh_ton_serial('{}')`, `select wh_may_can_xu_ly('{}')`, `select wh_dia_diem_ds()`, `select wh_doi_chieu_so()`])
    await db.query(q)
  await assert.rejects(() => db.query('select wh_ghi_giao_dich($1::jsonb, true)', [JSON.stringify(NHAP)]), /permission denied/)
  await assert.rejects(() => db.query(`select wh_kiem_ke_ghi('{}'::jsonb)`), /permission denied/)
  await assert.rejects(() => db.query('select * from wh_may'), /permission denied/)
  await db.exec('reset role')
})

// ---------------------------------------------------------------- sổ SỐ LƯỢNG kho v2 (wh_master) — khu Kho app đọc từ 03/11/2026
async function dbSo() {
  const db = await dbMoi({ cheDo: null })                 // sổ số lượng thuần: không mã nào bật chế độ serial
  await db.exec(`insert into wh_item_meta (internal_code, don_vi, ton_toi_thieu) values ('CTD50NG','Cái',5);`)
  await db.exec(APP_DOC)
  const dong = (id, ngay, loai, ma, qty, st = 'approved', ten = ma) => db.query(`insert into wh_master (warehouse,discord_msg_id,line_no,ngay,loai,internal_code,raw_name,qty,keeper,review_status,purpose)
    values ('NX',$1,1,$2,$3,$4,$5,$6,'Bình',$7,'lý do ' || $1)`, [id, ngay, loai, ma, ten, qty, st])
  await dong('m1', '2026-10-01', 'Nhập', 'CTD50NG', 6)
  await dong('m2', '2026-10-20', 'Xuất', 'CTD50NG', 2)
  await dong('m3', '2026-11-02', 'Xuất', 'CTD50NG', 1)
  await dong('m4', '2026-11-02', 'Điều chỉnh', 'CTD50NG', -1)
  await dong('m5', '2026-11-03', 'Nhập', 'CTS10NW', 3)
  await dong('m6', '2026-11-03', 'Xuất', null, 1, 'need_review', 'Pre')
  await dong('m7', '2026-11-03', 'Xuất', null, 9, 'rejected', 'Gel')
  return db
}
const fn = async (db, q) => (await doc(db, q))[0].r

test('wh_app_ton: tồn = nhập − xuất + điều chỉnh, CHỈ dòng đã duyệt; cảnh báo dưới tồn tối thiểu; số dòng chờ duyệt', async () => {
  const db = await dbSo()
  const r = await fn(db, `select wh_app_ton('{"kho":"NX"}') r`)
  assert.equal(r.cho_duyet, 1)
  const c = r.dong.find((x) => x.internal_code === 'CTD50NG')
  assert.deepEqual([Number(c.tong_nhap), Number(c.tong_xuat), Number(c.dieu_chinh), Number(c.ton), c.don_vi, c.canh_bao], [6, 3, -1, 2, 'Cái', 'sap_het'])
  assert.equal(Number(r.dong.find((x) => x.internal_code === 'CTS10NW').ton), 3)
  assert.equal(r.dong.length, 2, 'không tính dòng chờ duyệt / bỏ qua')
})

test('wh_app_nhat_ky: mới nhất trước, lọc loại / trạng thái / từ khoá / ngày, phân trang', async () => {
  const db = await dbSo()
  const tat = await fn(db, `select wh_app_nhat_ky('{"kho":"NX"}') r`)
  assert.equal(tat.tong, 7); assert.equal(tat.dong[0].ngay, '2026-11-03')
  assert.equal((await fn(db, `select wh_app_nhat_ky('{"kho":"NX","loai":"Nhập"}') r`)).tong, 2)
  assert.equal((await fn(db, `select wh_app_nhat_ky('{"kho":"NX","trang_thai":"need_review"}') r`)).dong[0].raw_name, 'Pre')
  assert.equal((await fn(db, `select wh_app_nhat_ky('{"kho":"NX","tu_khoa":"cts10"}') r`)).tong, 1)
  assert.equal((await fn(db, `select wh_app_nhat_ky('{"kho":"NX","tu_ngay":"2026-11-01","den_ngay":"2026-11-02"}') r`)).tong, 2)
  const trang = await fn(db, `select wh_app_nhat_ky('{"kho":"NX","gioi_han":3,"bo_qua":3}') r`)
  assert.equal(trang.dong.length, 3)
})

test('wh_app_cho_duyet + wh_app_bao_cao (đầu kỳ / nhập / xuất / điều chỉnh / cuối kỳ của tháng) + wh_app_the_kho (số dư chạy)', async () => {
  const db = await dbSo()
  assert.deepEqual((await fn(db, `select wh_app_cho_duyet('{"kho":"NX"}') r`)).map((x) => x.raw_name), ['Pre'])
  const bc = await fn(db, `select wh_app_bao_cao('{"kho":"NX","thang":"2026-11"}') r`)
  const c = bc.find((x) => x.internal_code === 'CTD50NG')
  assert.deepEqual([c.dau_ky, c.nhap, c.xuat, c.dieu_chinh, c.cuoi_ky].map(Number), [4, 0, 1, -1, 2])
  const tk = await fn(db, `select wh_app_the_kho('{"kho":"NX","ma":"CTD50NG"}') r`)
  assert.equal(tk.ten, 'Máy lọc nước GE CTD50')
  assert.deepEqual(tk.dong.map((x) => Number(x.so_du)), [6, 4, 3, 2])
})

test('role kho_app_doc gọi được các hàm sổ số lượng; vẫn không đọc thẳng bảng', async () => {
  const db = await dbSo()
  await db.exec('set role kho_app_doc')
  for (const q of [`select wh_app_ton('{}')`, `select wh_app_nhat_ky('{}')`, `select wh_app_cho_duyet('{}')`, `select wh_app_bao_cao('{"thang":"2026-11"}')`,
    `select wh_app_the_kho('{"ma":"CTD50NG"}')`]) await db.query(q)
  await assert.rejects(() => db.query('select * from wh_master'), /permission denied/)
  await db.exec('reset role')
})

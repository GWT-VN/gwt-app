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

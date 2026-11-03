// Test DB kho serial trên PGlite (Postgres 17 thật chạy trong Node): db/kho-serial/migration.sql trên khung giả lập
// test-co-so.sql (dựng theo tài liệu GWT-Admin-Portal — CHƯA đối chiếu schema thật). Spec 2026-11-02-kho-serial-design.md.
import { test } from 'node:test'
import assert from 'node:assert/strict'

import { dbMoi, KHO, KIEM, QT, LA } from './kho-test-chung.mjs'

// Ghi thật: mặc định người đề xuất tự xác nhận (cấu hình tu_xac_nhan = true); bản xem trước không có người xác nhận.
const goi = async (db, fn, p, chiKiem = false) => (await db.query(`select ${fn}($1::jsonb, $2) r`,
  [JSON.stringify(chiKiem || p.xac_nhan_id ? p : { ...p, xac_nhan_id: p.actor_id, xac_nhan_ten: p.actor_ten }), chiKiem])).rows[0].r
const doc = async (db, q, a = []) => (await db.query(q, a)).rows
const loi = async (fn, ma) => assert.rejects(fn, (e) => { assert.equal(e.message, ma); return true })
const ton = async (db, w, code) => Number((await doc(db, `select coalesce(sum(case when loai='Xuất' then -qty else qty end),0) t
  from wh_master where warehouse=$1 and internal_code=$2 and review_status='approved'`, [w, code]))[0].t)
const tra = async (db, s) => (await doc(db, 'select wh_tra_serial($1) r', [s]))[0].r
const soDu = (db, w, code, qty) => db.query(`insert into wh_master (warehouse,discord_msg_id,ngay,loai,internal_code,raw_name,qty,keeper,review_status)
  values ($1,'seed-'||$2||'-'||$1,'2026-04-01','Nhập',$2,'tồn cũ',$3,'seed','approved')`, [w, code, qty])
const kiemKe = async (db, dot, dong, khongSerial = []) =>
  (await doc(db, `select wh_kiem_ke_ghi($1::jsonb) r`, [JSON.stringify({ dot_ma: dot, actor_id: KIEM, dia_diem: { ma: 'KHO_NX' }, dong, khong_serial: khongSerial })]))[0].r
const serials = (n, tien = 'S') => Array.from({ length: n }, (_, i) => ({ serial: `${tien}${String(i + 1).padStart(3, '0')}`, internal_code: 'CTD50NG', tinh_trang: 'moi' }))

const NHAP3 = { ma: 'P1', loai: 'nhap', muc_dich: 'hang_moi', actor_id: KHO, actor_ten: 'Thủ kho', den: { ma: 'KHO_NX' }, nguon_nhap: 'ncc',
  ngay: '2026-11-02', nguon_message_id: '1800000000000000001', nguon_channel_id: '1700000000000000001',
  hang: [{ internal_code: 'CTD50NG', so_luong: 3, serials: ['A001', 'A002', 'A003'], tinh_trang: 'moi' }] }
const XUAT_TEST = { ma: 'P2', loai: 'xuat', muc_dich: 'test_nuoc', actor_id: KHO, tu: { ma: 'KHO_NX' },
  den: { ten: 'Cơ sở kiểm định X', loai: 'kiem_dinh' }, ngay: '2026-11-03', hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A001'] }] }
const NHAN_LAI = { ma: 'P3', loai: 'nhap', muc_dich: 'nhan_lai', actor_id: KHO, den: { ma: 'KHO_NX' }, ngay: '2026-11-10',
  nguoi_nhan: 'Bình', hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A001'], tinh_trang: 'da_qua_su_dung' }] }

test('NT1: nhập 3 máy mới — hồ sơ + sổ NX +3; bản xem trước không ghi gì; lưu ngày nghiệp vụ, nguồn tin, người đề xuất/xác nhận', async () => {
  const db = await dbMoi()
  const xt = await goi(db, 'wh_ghi_giao_dich', NHAP3, true)
  assert.equal(xt.xem_truoc, true); assert.equal(xt.may.length, 3)
  assert.equal((await doc(db, 'select count(*)::int n from wh_may'))[0].n, 0)
  assert.equal((await doc(db, 'select count(*)::int n from wh_dong_bo'))[0].n, 0, 'xem trước không tạo tác vụ đồng bộ')
  await loi(() => db.query(`select wh_ghi_giao_dich($1::jsonb, false)`, [JSON.stringify(NHAP3)]), 'THIEU_NGUOI_XAC_NHAN')
  const r = await goi(db, 'wh_ghi_giao_dich', NHAP3)
  assert.deepEqual(r.so_luong_so, [{ warehouse: 'NX', internal_code: 'CTD50NG', loai: 'Nhập', qty: 3 }])
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 3)
  const g = (await doc(db, `select ngay::text, nguoi_de_xuat_id, nguoi_xac_nhan_id, nguon_message_id, nguon_channel_id, created_at from wh_giao_dich`))[0]
  assert.deepEqual([g.ngay, g.nguoi_de_xuat_id, g.nguoi_xac_nhan_id, g.nguon_message_id, g.nguon_channel_id],
    ['2026-11-02', KHO, KHO, '1800000000000000001', '1700000000000000001'])
  assert.ok(g.created_at instanceof Date, 'thời điểm ghi nhận tách khỏi ngày nghiệp vụ')
})

test('NT2+3: xuất tạm A001 đi kiểm định — tồn NX giảm, máy vẫn của công ty ở ngoài kho, tra đúng vị trí + lịch sử', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3)
  const r = await goi(db, 'wh_ghi_giao_dich', XUAT_TEST)
  assert.equal(r.so_luong_so[0].loai, 'Xuất'); assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
  const t = await tra(db, 'a 001')
  assert.equal(t.may.so_huu, 'cong_ty'); assert.equal(t.may.muc_dich_hien_tai, 'test_nuoc'); assert.equal(t.dia_diem_ten, 'Cơ sở kiểm định X')
  assert.deepEqual(t.lich_su.map((e) => [e.loai, e.tu, e.muc_dich]), [['nhap', null, 'hang_moi'], ['xuat', 'KHO_NX', 'test_nuoc']])
  const ngoai = (await doc(db, `select wh_ton_serial('{"chi_ngoai_kho":true}') r`))[0].r
  assert.deepEqual(ngoai.map((x) => [x.serials, x.loai_dia_diem]), [[['A001'], 'kiem_dinh']])
  assert.equal((await doc(db, `select wh_ton_serial('{}') r`))[0].r.reduce((s, x) => s + x.so_luong, 0), 3, 'tổng máy công ty vẫn 3')
})

test('NT4+5: nhận lại khai đã qua sử dụng → chờ kiểm tra; lọc máy cần xử lý; đề xuất ≠ đã thanh lý; thanh lý cần quản trị xác nhận', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3); await goi(db, 'wh_ghi_giao_dich', XUAT_TEST)
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAN_LAI, hang: [{ ...NHAN_LAI.hang[0], tinh_trang: undefined }] }), 'THIEU_TINH_TRANG')
  await goi(db, 'wh_ghi_giao_dich', NHAN_LAI)
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 3)
  const t = await tra(db, 'A001')
  assert.deepEqual([t.may.tinh_trang, t.may.trang_thai, t.may.dia_diem_ma], ['da_qua_su_dung', 'cho_kiem_tra', 'KHO_NX'])
  assert.deepEqual((await doc(db, `select wh_may_can_xu_ly('{}') r`))[0].r.map((x) => x.serial), ['A001'])
  await goi(db, 'wh_ghi_giao_dich', { ma: 'P4', loai: 'phuong_an', phuong_an: 'thanh_ly', actor_id: KHO, tu: { ma: 'KHO_NX' },
    hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A001'] }] })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 3, 'đề xuất thanh lý không giảm tồn')
  assert.equal((await tra(db, 'A001')).may.trang_thai, 'de_xuat_thanh_ly')
  const TL = { ma: 'P5', loai: 'thanh_ly', actor_id: KHO, tu: { ma: 'KHO_NX' }, hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A001'] }] }
  await loi(() => goi(db, 'wh_ghi_giao_dich', TL), 'KHONG_CO_QUYEN')
  await goi(db, 'wh_ghi_giao_dich', { ...TL, xac_nhan_id: QT, xac_nhan_ten: 'Anh Dũng' })   // thủ kho đề xuất, quản trị xác nhận
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
  const g = (await doc(db, `select nguoi_de_xuat_id, nguoi_xac_nhan_id from wh_giao_dich where ma='P5'`))[0]
  assert.deepEqual([g.nguoi_de_xuat_id, g.nguoi_xac_nhan_id], [KHO, QT])
})

test('xuất tạm / nhận lại / bán-tặng / bảo hành trả về: số liệu đúng ở từng bước', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3)
  await goi(db, 'wh_ghi_giao_dich', { ma: 'BH1', loai: 'xuat', muc_dich: 'bao_hanh', actor_id: KHO, tu: { ma: 'KHO_NX' }, den: { ten: 'Trạm BH GE', loai: 'bao_hanh' },
    hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A002'] }] })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2); assert.equal((await tra(db, 'A002')).may.trang_thai, 'dang_bao_hanh')
  await goi(db, 'wh_ghi_giao_dich', { ma: 'BH2', loai: 'nhap', muc_dich: 'sau_sua_chua', actor_id: KHO, tu: { ten: 'Trạm BH GE' }, den: { ma: 'KHO_NX' },
    tinh_trang_sau: 'da_tan_trang', trang_thai_sau: 'san_sang', hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A002'] }] })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 3)
  assert.deepEqual([(await tra(db, 'A002')).may.tinh_trang, (await tra(db, 'A002')).may.trang_thai], ['da_tan_trang', 'san_sang'])
  await goi(db, 'wh_ghi_giao_dich', { ma: 'T1', loai: 'xuat', muc_dich: 'tang', actor_id: KHO, tu: { ma: 'KHO_NX' }, den_chi_tiet: 'KOL chị B',
    hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A003'] }] })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
  assert.equal((await doc(db, `select wh_ton_serial('{}') r`))[0].r.reduce((s, x) => s + x.so_luong, 0), 2, 'máy tặng không còn là máy công ty')
  assert.deepEqual((await doc(db, `select wh_ton_serial('{"so_huu":"khach"}') r`))[0].r.map((x) => x.serials), [['A003']], 'hồ sơ vẫn theo dõi')
})

test('KIỂM KÊ ĐẦU: sổ có 10 máy, đếm đủ 10 serial → tồn vẫn 10; đếm 9 / 11 → hiện chênh lệch, điều chỉnh có lý do + lịch sử', async () => {
  for (const [dem, mong] of [[10, 0], [9, -1], [11, 1]]) {
    const db = await dbMoi({ cheDo: null })
    await soDu(db, 'NX', 'CTD50NG', 10)                                    // tồn có sẵn từ luồng cũ, chưa có serial
    await db.exec(`insert into wh_ma_serial (internal_code, che_do) values ('CTD50NG','bat_buoc')`)
    await kiemKe(db, 'KK1', serials(dem))
    const dc = (await doc(db, `select wh_kiem_ke_doi_chieu('KK1') r`))[0].r
    assert.deepEqual([dc.so_luong[0].ton_so, dc.so_luong[0].dem_serial, dc.so_luong[0].dieu_chinh, dc.so_luong[0].kieu], [10, dem, mong, 'doi_soat'])
    const r = await goi(db, 'wh_kiem_ke_ap', { dot_ma: 'KK1', actor_id: KIEM, actor_ten: 'Chị Hiền', ly_do: 'Kiểm kê đầu kỳ NX' })
    assert.equal(await ton(db, 'NX', 'CTD50NG'), dem, `đếm ${dem}`)
    assert.deepEqual(r.so_luong_so, mong ? [{ warehouse: 'NX', internal_code: 'CTD50NG', loai: 'Điều chỉnh', qty: mong }] : [])
    assert.equal((await doc(db, `select count(*)::int n from wh_may`))[0].n, dem)
    if (mong) {
      const g = (await doc(db, `select ly_do, nguoi_xac_nhan_id from wh_giao_dich where ma='KK-KK1'`))[0]
      assert.deepEqual([g.ly_do, g.nguoi_xac_nhan_id], ['Kiểm kê đầu kỳ NX', KIEM])
    }
  }
})

test('KIỂM KÊ: sổ chưa có số → khởi tạo số dư đầu kỳ; máy chưa có serial vào "chờ định danh", không tạo serial giả', async () => {
  const db = await dbMoi()
  await kiemKe(db, 'KK2', serials(2), [{ internal_code: 'CTD50NG', so_luong: 1 }])
  const dc = (await doc(db, `select wh_kiem_ke_doi_chieu('KK2') r`))[0].r
  assert.deepEqual([dc.so_luong[0].kieu, dc.so_luong[0].dieu_chinh], ['dau_ky', 3])
  await goi(db, 'wh_kiem_ke_ap', { dot_ma: 'KK2', actor_id: KIEM, ly_do: 'Số dư đầu kỳ' })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 3)
  assert.equal((await doc(db, 'select count(*)::int n from wh_may'))[0].n, 2)
  const ds = (await doc(db, 'select wh_doi_chieu_so() r'))[0].r.find((x) => x.internal_code === 'CTD50NG')
  assert.equal(ds.cho_dinh_danh, 1)
})

test('ĐỊNH DANH: gắn serial cho máy tồn chưa có serial không tăng tồn; hết máy chờ định danh thì chặn', async () => {
  const db = await dbMoi({ cheDo: null })
  await soDu(db, 'NX', 'CTD50NG', 2)
  await db.exec(`insert into wh_ma_serial (internal_code, che_do) values ('CTD50NG','bat_buoc')`)
  const DD = { ma: 'DD1', loai: 'dinh_danh', actor_id: KHO, den: { ma: 'KHO_NX' }, hang: [{ internal_code: 'CTD50NG', so_luong: 2, serials: ['X1', 'X2'], tinh_trang: 'moi' }] }
  const r = await goi(db, 'wh_ghi_giao_dich', DD)
  assert.deepEqual(r.so_luong_so, []); assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
  assert.equal((await tra(db, 'X1')).lich_su[0].loai, 'dinh_danh')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...DD, ma: 'DD2', hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['X3'], tinh_trang: 'moi' }] }), 'KHONG_CON_MAY_CHO_DINH_DANH')
  // kiểm kê lại cùng 2 máy → không cộng thêm
  await kiemKe(db, 'KK3', [{ serial: 'X1', internal_code: 'CTD50NG', tinh_trang: 'moi' }, { serial: 'x2', internal_code: 'CTD50NG', tinh_trang: 'moi' }])
  await goi(db, 'wh_kiem_ke_ap', { dot_ma: 'KK3', actor_id: KIEM, ly_do: 'Kiểm lại' })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2); assert.equal((await doc(db, 'select count(*)::int n from wh_may'))[0].n, 2)
})

test('CHUẨN BỊ ≠ BẮT BUỘC: mã chuẩn bị không chặn Portal, luồng serial không ghi sổ; bắt buộc chỉ khi đã đối soát + xác nhận sẵn sàng', async () => {
  const db = await dbMoi({ cheDo: 'chuan_bi' })
  await db.exec(`insert into wh_master (warehouse,discord_msg_id,ngay,loai,raw_name,qty,keeper) values ('NX','m1','2026-11-02','Nhập','ctd50',2,'Bình')`)
  await db.query(`select test_duyet_v2((select id from wh_master where discord_msg_id='m1'),'CTD50NG')`)   // Portal vẫn duyệt được
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAP3, ma: 'C1' }), 'MA_DANG_CHUAN_BI_SERIAL')
  await kiemKe(db, 'KK4', serials(3))                                       // đếm 3, sổ 2: chỉ báo, không ghi sổ
  const dc = (await doc(db, `select wh_kiem_ke_doi_chieu('KK4') r`))[0].r.so_luong[0]
  assert.deepEqual([dc.dieu_chinh, dc.ghi_so, dc.che_do], [1, false, 'chuan_bi'])
  await goi(db, 'wh_kiem_ke_ap', { dot_ma: 'KK4', actor_id: KIEM, ly_do: 'Đăng ký serial' })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2, 'mã chuẩn bị: sổ vẫn do luồng cũ')
  const BB = { ma: 'CH1', actor_id: QT, internal_code: 'CTD50NG', che_do: 'bat_buoc', ly_do: 'Chuyển hẳn sang serial' }
  await loi(() => goi(db, 'wh_cau_hinh_ma_serial', BB), 'CHUA_XAC_NHAN_SAN_SANG')
  await loi(() => goi(db, 'wh_cau_hinh_ma_serial', { ...BB, da_san_sang: true }), 'DOI_SOAT_CHUA_XONG')   // 3 serial > sổ 2
  await db.exec(`insert into wh_master (warehouse,discord_msg_id,ngay,loai,raw_name,qty,keeper) values ('NX','m2','2026-11-02','Nhập','ctd50',1,'Bình')`)
  await db.query(`select test_duyet_v2((select id from wh_master where discord_msg_id='m2'),'CTD50NG')`)
  await goi(db, 'wh_cau_hinh_ma_serial', { ...BB, da_san_sang: true })
  await db.exec(`insert into wh_master (warehouse,discord_msg_id,ngay,loai,raw_name,qty,keeper) values ('NX','m3','2026-11-02','Nhập','ctd50',1,'Bình')`)
  await loi(() => db.query(`select test_duyet_v2((select id from wh_master where discord_msg_id='m3'),'CTD50NG')`), 'MA_QUAN_LY_SERIAL')
  await db.exec(`insert into wh_master (warehouse,discord_msg_id,ngay,loai,raw_name,qty,keeper) values ('NX','m4','2026-11-02','Nhập','loi pp',5,'Bình')`)
  await db.query(`select test_duyet_v2((select id from wh_master where discord_msg_id='m4'),'LX-PP-003')`)
  assert.equal(await ton(db, 'NX', 'LX-PP-003'), 5, 'mã ngoài phạm vi chuyển đổi không bị chặn')
})

test('xác nhận: người đề xuất không cần vai, người xác nhận cần vai; tắt tự xác nhận thì phải người khác', async () => {
  const db = await dbMoi()
  const p = { ...NHAP3, actor_id: LA, actor_ten: 'Lâm' }
  await loi(() => goi(db, 'wh_ghi_giao_dich', p), 'KHONG_CO_QUYEN')
  assert.equal((await goi(db, 'wh_ghi_giao_dich', p, true)).xem_truoc, true, 'ai cũng xem trước được')
  await goi(db, 'wh_ghi_giao_dich', { ...p, xac_nhan_id: KHO })
  await db.exec(`update wh_cau_hinh set gia_tri='false' where khoa='tu_xac_nhan'`)
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...XUAT_TEST }), 'PHAI_NGUOI_KHAC_XAC_NHAN')
  await goi(db, 'wh_ghi_giao_dich', { ...XUAT_TEST, xac_nhan_id: QT })
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
})

test('sửa serial nhập sai: giữ lịch sử, cùng máy (id), tra serial cũ vẫn ra; trùng bị chặn; có người/lý do/trước-sau', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3)
  const id = (await doc(db, `select id from wh_may where serial='A002'`))[0].id
  const SUA = { ma: 'S1', loai: 'sua', actor_id: KIEM, actor_ten: 'Chị Hiền', sua: { serial: 'A002', thay_doi: { serial: 'A002X' }, ly_do: 'Gõ thiếu chữ X' } }
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...SUA, ma: 'S0', sua: { ...SUA.sua, thay_doi: { serial: 'A001' } } }), 'TRUNG_SERIAL')
  await goi(db, 'wh_ghi_giao_dich', SUA)
  const s = await tra(db, 'A002')
  assert.equal(s.may.serial, 'A002X'); assert.equal((await doc(db, `select id from wh_may where serial='A002X'`))[0].id, id)
  assert.deepEqual([s.lich_su[1].serial_truoc, s.lich_su[1].serial_sau, s.lich_su[1].xac_nhan, s.lich_su[1].ly_do], ['A002', 'A002X', 'Chị Hiền', 'Gõ thiếu chữ X'])
  assert.equal((await doc(db, 'select count(*)::int n from wh_may'))[0].n, 3)
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 3)
})

test('NT7: xác nhận lại / gửi lại cùng phiếu không cộng trừ tồn, không thêm tác vụ đồng bộ', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3)
  assert.equal((await goi(db, 'wh_ghi_giao_dich', NHAP3)).da_co, true)
  await goi(db, 'wh_ghi_giao_dich', XUAT_TEST); await goi(db, 'wh_ghi_giao_dich', XUAT_TEST)
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
  assert.equal((await doc(db, 'select count(*)::int n from wh_may_su_kien'))[0].n, 4)
  assert.equal((await doc(db, 'select count(*)::int n from wh_dong_bo'))[0].n, 2)
})

test('chặn: trùng serial, SL ≠ serial, sai nơi đi, nhập lại máy đang ở kho, mã chưa bật serial, xuất tạm vào kho, thu hồi thiếu sở hữu', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3)
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAP3, ma: 'X1' }), 'TRUNG_SERIAL')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAP3, ma: 'X2', hang: [{ internal_code: 'CTD50NG', so_luong: 2, serials: ['Z1'], tinh_trang: 'moi' }] }), 'SO_LUONG_KHONG_KHOP_SERIAL')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAP3, ma: 'X3', hang: [{ internal_code: 'CTD50NG', so_luong: 2, serials: ['Z1', 'z 1'], tinh_trang: 'moi' }] }), 'SERIAL_LAP_TRONG_PHIEU')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...XUAT_TEST, ma: 'X4', tu: { ma: 'KHO_HCM' } }), 'MAY_KHONG_O_NOI_DI')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAN_LAI, ma: 'X5' }), 'MAY_DANG_O_KHO')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAP3, ma: 'X6', hang: [{ internal_code: 'LX-PP-003', so_luong: 1, serials: ['L1'] }] }), 'MA_CHUA_BAT_SERIAL')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...XUAT_TEST, ma: 'X8', den: { ma: 'KHO_HCM' } }), 'XUAT_TAM_CAN_NOI_DEN_NGOAI_KHO')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ma: 'X9', loai: 'nhap', muc_dich: 'thu_hoi', actor_id: KHO, den: { ma: 'KHO_NX' },
    hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A001'], tinh_trang: 'hong' }] }), 'THIEU_SO_HUU_SAU')
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 3, 'mọi lần bị chặn không để lại gì')
  assert.equal((await doc(db, 'select count(*)::int n from wh_giao_dich'))[0].n, 1)
})

test('điều chuyển NX→HCM: NX −1, HCM +1; bán rời tồn, hồ sơ còn; thu hồi về công ty', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3)
  const r = await goi(db, 'wh_ghi_giao_dich', { ma: 'D1', loai: 'dieu_chuyen', actor_id: KHO, tu: { ma: 'KHO_NX' }, den: { ma: 'KHO_HCM' },
    hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A002'] }] })
  assert.deepEqual(r.so_luong_so.map((x) => [x.warehouse, x.loai, x.qty]), [['HCM', 'Nhập', 1], ['NX', 'Xuất', 1]])
  assert.equal(await ton(db, 'NX', 'CTD50NG') + await ton(db, 'HCM', 'CTD50NG'), 3)
  await goi(db, 'wh_ghi_giao_dich', { ma: 'B1', loai: 'xuat', muc_dich: 'ban', actor_id: KHO, tu: { ma: 'KHO_NX' }, den_chi_tiet: 'Anh A — Hà Đông',
    hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A003'] }] })
  assert.equal((await doc(db, `select kenh_xuat from wh_master where discord_msg_id='serial:B1'`))[0].kenh_xuat, 'khach')
  await goi(db, 'wh_ghi_giao_dich', { ma: 'T1', loai: 'nhap', muc_dich: 'thu_hoi', so_huu_sau: 'cong_ty', actor_id: KHO, den: { ma: 'KHO_NX' },
    hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: ['A003'], tinh_trang: 'chua_xac_nhan' }] })
  const t = await tra(db, 'A003')
  assert.deepEqual([t.may.so_huu, t.may.tinh_trang, t.may.trang_thai, t.lich_su.length], ['cong_ty', 'chua_xac_nhan', 'cho_kiem_tra', 3])
  assert.equal(await ton(db, 'NX', 'CTD50NG'), 2)
})

test('hàng đợi đồng bộ: mỗi phiếu đúng 1 tác vụ, dòng khoá "<mã>#<n>", máy kèm id; đánh dấu lỗi/xong', async () => {
  const db = await dbMoi()
  await goi(db, 'wh_ghi_giao_dich', NHAP3)
  const cho = (await doc(db, `select wh_dong_bo_cho('{"gioi_han":10}') r`))[0].r
  assert.equal(cho.length, 1)
  assert.deepEqual(cho[0].dong.map((x) => x.ma_dong), ['P1#1', 'P1#2', 'P1#3'])
  assert.deepEqual([cho[0].giao_dich.ngay, cho[0].giao_dich.de_xuat], ['02/11/2026', 'Thủ kho'])
  assert.equal(cho[0].may.length, 3); assert.ok(cho[0].may[0].id)
  await db.query(`select wh_dong_bo_xong($1::jsonb)`, [JSON.stringify({ ids: [cho[0].id], loi: 'Sheets 503' })])
  assert.equal((await doc(db, `select wh_dong_bo_cho('{"gioi_han":10}') r`))[0].r[0].so_lan, 1)
  await db.query(`select wh_dong_bo_xong($1::jsonb)`, [JSON.stringify({ ids: [cho[0].id] })])
  assert.deepEqual((await doc(db, `select wh_dong_bo_cho('{"gioi_han":10}') r`))[0].r, [])
  const th = (await doc(db, 'select wh_tong_hop_sheet() r'))[0].r
  assert.deepEqual(th.ton.map((x) => [x.dia_diem, x.so_luong]), [['KHO_NX', 3]])
})

test('quyền + cấu hình mã: chỉ quản trị xác nhận, có nhật ký trước/sau; bản xem trước không ghi', async () => {
  const db = await dbMoi()
  const p = { ma: 'Q1', actor_id: QT, actor_ten: 'Anh Dũng', discord_id: LA, ten: 'Anh Lâm', vai: ['kho'], ly_do: 'Kỹ thuật được ghi kho' }
  await loi(() => goi(db, 'wh_cap_quyen', { ...p, actor_id: KIEM }), 'KHONG_CO_QUYEN')
  assert.equal((await goi(db, 'wh_cap_quyen', p, true)).xem_truoc, true)
  assert.equal((await doc(db, `select count(*)::int n from wh_vai where discord_id=$1`, [LA]))[0].n, 0)
  await goi(db, 'wh_cap_quyen', p)
  assert.equal((await goi(db, 'wh_cap_quyen', p)).da_co, true)
  const nk = await doc(db, `select truoc, sau, nguoi_ten from wh_nhat_ky_sua where bang='wh_vai'`)
  assert.deepEqual([nk.length, nk[0].truoc, nk[0].sau.vai], [1, null, ['kho']])
  await goi(db, 'wh_cau_hinh_ma_serial', { ma: 'C1', actor_id: QT, internal_code: 'LX-PP-003', che_do: 'chuan_bi', ly_do: 'thử' })
  assert.equal((await doc(db, `select wh_tim_ma('pp') r`))[0].r[0].che_do_serial, 'chuan_bi')
})

test('luật repo Masterdata: mọi bảng mới có created_at/updated_at + trigger set_updated_at (CI smoke 7a); RLS bật', async () => {
  const db = await dbMoi()
  const thieu = await doc(db, `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r' and n.nspname = 'public' and c.relname like 'wh\\_%' and c.relname not in ('wh_master','wh_alias','wh_item_meta')
      and (not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'created_at' and not a.attisdropped)
        or not exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'updated_at' and not a.attisdropped)
        or not exists (select 1 from pg_trigger tg join pg_proc f on f.oid = tg.tgfoid where tg.tgrelid = c.oid and not tg.tgisinternal
                       and (tg.tgtype::int & 16) = 16 and f.proname = 'set_updated_at')
        or not c.relrowsecurity)`)
  assert.deepEqual(thieu, [])
  assert.equal((await doc(db, `select count(*)::int n from pg_class where relname like 'wh\\_%' and relkind = 'r'`))[0].n, 15, '12 bảng mới + 3 bảng kho v2 có sẵn trên live (wh_master, wh_alias, wh_item_meta)')
})

test('không xoá vật lý: bỏ dòng kiểm kê nháp = xoá mềm; tắt serial cho mã = che_do tat', async () => {
  const db = await dbMoi()
  await kiemKe(db, 'KX', serials(2))
  await db.query(`select wh_kiem_ke_ghi($1::jsonb)`, [JSON.stringify({ dot_ma: 'KX', actor_id: KIEM, xoa_serial: ['S002'] })])
  assert.deepEqual((await doc(db, `select serial, da_xoa from wh_kiem_ke_dong order by serial`)).map((x) => [x.serial, x.da_xoa]), [['S001', false], ['S002', true]])
  assert.equal((await doc(db, `select wh_kiem_ke_doi_chieu('KX') r`))[0].r.dong.length, 1)
  await kiemKe(db, 'KX', [{ serial: 'S002', internal_code: 'CTD50NG', tinh_trang: 'moi' }])
  assert.equal((await doc(db, `select wh_kiem_ke_doi_chieu('KX') r`))[0].r.dong.length, 2, 'ghi lại thì hiện lại')
  await goi(db, 'wh_cau_hinh_ma_serial', { ma: 'T1', actor_id: QT, internal_code: 'CTS10NW', che_do: 'tat', ly_do: 'chưa dùng' })
  assert.equal((await doc(db, `select che_do from wh_ma_serial where internal_code='CTS10NW'`))[0].che_do, 'tat')
  await loi(() => goi(db, 'wh_ghi_giao_dich', { ...NHAP3, ma: 'T2', hang: [{ internal_code: 'CTS10NW', so_luong: 1, serials: ['W1'], tinh_trang: 'moi' }] }), 'MA_CHUA_BAT_SERIAL')
})

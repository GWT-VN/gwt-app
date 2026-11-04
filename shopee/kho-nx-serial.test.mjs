// Serial trong tin kênh kho (shopee/kho-nx-serial.mjs). Dữ liệu mẫu = đúng 6 tin test của chị Hiền 04/11/2026.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { timSerial, khopSerial, tachTinhTrang, suKienSerial, bieuTuongCoSerial, chiMucSerial, laTinTinhTrang } from './kho-nx-serial.mjs'
import { tachTin } from './kho-nx-doc.mjs'

const CHI_MUC = chiMucSerial([
  { serial: 'F00000270UC600010040', internal_code: 'CTS10NB', trang_thai: 'ton_kho' },
  { serial: 'F00000280UC600010045', internal_code: 'CTS10NW', trang_thai: 'ton_kho' },
  { serial: 'F00000270V9K00010039', internal_code: 'CTS10NB', trang_thai: 'ton_kho' },
  { serial: 'F00000365V9I00010110', internal_code: 'CTD50NG', trang_thai: 'da_lap' },
  { serial: 'F00000365V9I00010029', internal_code: 'CTD50NG', trang_thai: 'ton_kho' },
])
const TIN = (noi_dung) => ({ id: '1567363793040842913', luc: '2026-11-04T02:24:08Z', ai: 'Thanh Hiền', noi_dung })

test('tìm serial: chuỗi chữ+số dài; bỏ số điện thoại, id Discord, mã nội bộ có gạch, link', () => {
  assert.deepEqual(timSerial('CTS10 đen (CTS10NB) - F00000270UC600010040: thu hồi'), ['F00000270UC600010040'])
  assert.deepEqual(timSerial('gọi 0912345678, tin 1567363793040842913, mã GTEC-15A01-G, https://x.com/F00000270UC600010040'), [])
  assert.deepEqual(timSerial('bộ GTE15A0120260211 và 01073004TBU00010086'), ['GTE15A0120260211', '01073004TBU00010086'])
})

test('khớp serial: đúng y; thiếu một số 0; số 1 thay chữ I; thừa ký tự; không ra / ra nhiều → null', () => {
  assert.equal(khopSerial('f00000270uc600010040', CHI_MUC).serial, 'F00000270UC600010040')
  const thieu0 = khopSerial('F0000270UC600010040', CHI_MUC)
  assert.equal(thieu0.serial, 'F00000270UC600010040'); assert.equal(thieu0.sua_tu, 'F0000270UC600010040')
  assert.equal(khopSerial('F00000365V9100010110', CHI_MUC).serial, 'F00000365V9I00010110')
  assert.equal(khopSerial('F00000365V9I0010029', CHI_MUC).serial, 'F00000365V9I00010029')
  assert.equal(khopSerial('F00000270W3G00010002', CHI_MUC), null)
})

test('tin tình trạng máy kiểu chị Hiền: tách tên, mã trong ngoặc, serial, tình trạng; phải có ":" sau serial', () => {
  const [a] = tachTinhTrang('CTS10 đen (CTS10NB) - F0000270UC600010040: máy thu hồi nhà anh Tuấn Tita trên Hoà Bình, thiếu bình tạo gas')
  assert.equal(a.ma, 'CTS10NB'); assert.equal(a.ten, 'CTS10 đen'); assert.equal(a.serial, 'F0000270UC600010040')
  assert.match(a.tinh_trang, /^máy thu hồi/)
  assert.equal(laTinTinhTrang('serial F00000270UC600010040 này lỗi gì vậy anh?'), false)
  assert.equal(laTinTinhTrang('ok anh'), false)
})

test('sự kiện từ tin tình trạng: serial gõ thiếu số 0 được sửa; serial lạ → chờ duyệt + cảnh báo; ⏳', () => {
  const t = TIN('CTS10 đen (CTS10NB) - F0000270UC600010040: thiếu bình tạo gas\nCTS10 đen (CTS10NB) - F00000270W3G00010002: Máy mới nguyên seal, TQ gửi sang test nước')
  const k = suKienSerial(t, tachTin(t.noi_dung, { thoiDiemGui: t.luc }), [], CHI_MUC, { linkTin: 'https://discord.com/x' })
  assert.deepEqual(k.su_kien.map((e) => [e.serial, e.su_kien]), [['F00000270UC600010040', 'tinh_trang'], ['F00000270W3G00010002', 'tinh_trang']])
  assert.match(k.su_kien[0].ghi_chu, /bot sửa thành serial đúng/); assert.match(k.su_kien[0].ghi_chu, /Tin: https:\/\/discord\.com\/x/)
  assert.deepEqual(k.cho_duyet.map((c) => [c.serial, c.internal_code]), [['F00000270W3G00010002', 'CTS10NB']])
  assert.equal(k.canh_bao.length, 1)
  assert.equal(bieuTuongCoSerial(null, k), '⏳')
})

test('tin tình trạng lệch mã (serial của CTS10NW mà ghi CTS10NB) → cảnh báo, ⏳; khớp hết → ✅', () => {
  const lech = TIN('CTS10 trắng (CTS10NB) - F00000280UC600010045: vỏ ố vàng')
  const k = suKienSerial(lech, tachTin(lech.noi_dung, { thoiDiemGui: lech.luc }), [], CHI_MUC)
  assert.match(k.canh_bao[0], /của CTS10NW, tin ghi CTS10NB/); assert.equal(bieuTuongCoSerial(null, k), '⏳')
  const dung = TIN('CTS10 đen (CTS10NB) - F00000270V9K00010039: máy TQ gửi sang để test nước, đầy đủ phụ kiện')
  assert.equal(bieuTuongCoSerial(null, suKienSerial(dung, tachTin(dung.noi_dung, { thoiDiemGui: dung.luc }), [], CHI_MUC)), '✅')
})

test('phiếu kho có serial: gắn vào dòng xuất/nhập, kiểm theo mã đã ghép của dòng; phiếu không serial → giữ biểu tượng sổ', () => {
  const t = TIN('04/11 kho xuất\nCTS10NB : 1 cho anh Huy Quảng Trị làm máy backup, serial F00000270UC600010040\nGas đen : 1 ship')
  const tach = tachTin(t.noi_dung, { thoiDiemGui: t.luc })
  const dongSo = [{ raw_name: 'CTS10NB', loai: 'Xuất', ngay: '2026-11-04', qty: 1, internal_code: 'CTS10NB' }, { raw_name: 'Gas đen', loai: 'Xuất', ngay: '2026-11-04', qty: 1, internal_code: 'GASDEN' }]
  const k = suKienSerial(t, tach, dongSo, CHI_MUC)
  assert.deepEqual(k.su_kien.map((e) => [e.serial, e.su_kien]), [['F00000270UC600010040', 'kho_xuat']])
  assert.match(k.su_kien[0].ghi_chu, /^Xuất kho 04\/11: CTS10NB × 1 — cho anh Huy/)
  assert.equal(bieuTuongCoSerial('✅', k), '✅'); assert.equal(bieuTuongCoSerial('❌', k), '❌')
  const khong = TIN('04/11 kho nhập\nGas đen : 2')
  assert.equal(bieuTuongCoSerial('✅', suKienSerial(khong, tachTin(khong.noi_dung, { thoiDiemGui: khong.luc }), [], CHI_MUC)), '✅')
})

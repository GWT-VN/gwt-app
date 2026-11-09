// Đọc tin ticket (admin/ticket/tk-doc.mjs). Mẫu GIẢ LẬP theo đúng khuôn chị Hiền nhắn (không dùng tên / SĐT khách thật).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { laTinTicket, tachTicket, goiYLoai, xemTruocTicket, tinXemTruoc, ngayIso } from './tk-doc.mjs'
import { chiMucSerial } from '../../shopee/kho-nx-serial.mjs'

const GUI = '2026-11-04T07:57:00Z'
const TIN1 = `Chị Mai Test - 0900 111 222
Máy CST10 - CTS10NB - F0000270UC600010004
- Địa chỉ: số 1 đường A, Phường B, TP.HCM
- Ticket:
+ Ngày 22/7: máy chỉ lấy được chế độ lạnh ở 49 độ, nghi hỏng
cảm biến nhiệt
+ Ngày 5/8: kỹ thuật đã thay cảm biến, khách báo vẫn chưa lạnh`
const TIN3 = `Anh Tân Test - 0983000111
Máy USH10 - GTUN-8600HP-G -
- Địa chỉ: chung cư X
- Ticket:
+ Ngày 4/11: Máy báo lỗi E5 - Lỗi bất thường gia nhiệt`
const LOAI = ['Khác', 'Rò rỉ nước', 'Yêu cầu bảo hành', 'Máy không ra nước (máy để bàn)', 'Nước có mùi lạ (máy để bàn)']
const CHI_MUC = chiMucSerial([{ serial: 'F00000270UC600010004', internal_code: 'CTS10NB' }])

test('nhận ra tin ticket (có dòng Ticket / + Ngày VÀ có SĐT hoặc serial); tin trò chuyện / tin kho → không', () => {
  assert.equal(laTinTicket(TIN1), true); assert.equal(laTinTicket(TIN3), true)
  assert.equal(laTinTicket('chị ơi khách hỏi giá lõi'), false)
  assert.equal(laTinTicket('04/11 kho xuất\nCTS20 : 1 ship'), false)
  assert.equal(laTinTicket('+ Ngày 4/11: máy rò nước'), false, 'không có SĐT / serial → chưa đủ dấu hiệu')
})

test('tách: tên, SĐT chuẩn hoá, máy, mã, serial, địa chỉ, các mục theo ngày (dòng tiếp nối gộp vào mục trước)', () => {
  const t = tachTicket(TIN1, { thoiDiemGui: GUI })
  assert.equal(t.ten_khach, 'Chị Mai Test'); assert.equal(t.sdt, '0900111222')
  assert.equal(t.may_ten, 'CST10'); assert.equal(t.ma, 'CTS10NB'); assert.equal(t.serial_go, 'F0000270UC600010004')
  assert.equal(t.dia_chi, 'số 1 đường A, Phường B, TP.HCM')
  assert.deepEqual(t.muc.map((m) => m.ngay), ['2026-07-22', '2026-08-05'])
  assert.match(t.muc[0].noi_dung, /nghi hỏng cảm biến nhiệt$/)
  const u = tachTicket(TIN3, { thoiDiemGui: GUI })
  assert.equal(u.ma, 'GTUN-8600HP-G'); assert.equal(u.serial_go, null)
})

test('ngày không ghi năm: suy theo lúc gửi; ngày hẹn sắp tới (≤ 60 ngày) giữ năm nay; xa hơn → năm trước', () => {
  assert.equal(ngayIso('22/7', GUI), '2026-07-22'); assert.equal(ngayIso('6/11', GUI), '2026-11-06'); assert.equal(ngayIso('20/1', GUI), '2026-01-20')
  assert.equal(ngayIso('20/12', '2026-01-04T00:00:00Z'), '2025-12-20'); assert.equal(ngayIso('3/1/2026', GUI), '2026-01-03')
})

test('gợi ý loại ticket chỉ trong loại đang có; không chắc → Khác', () => {
  assert.equal(goiYLoai('máy bị rò nước dưới đáy', LOAI), 'Rò rỉ nước')
  assert.equal(goiYLoai('Máy báo lỗi E5 - Lỗi bất thường gia nhiệt', LOAI), 'Yêu cầu bảo hành')
  assert.equal(goiYLoai('khách hỏi cách vệ sinh', LOAI), 'Khác')
})

test('xem trước: đủ (khách + máy đã lắp đúng khách) → du; serial gõ thiếu 0 được sửa; ghi chú từ mục thứ 2', () => {
  const tra = { khach: [{ id: 'k1', full_name: 'Chị Mai Test', customer_code: 'KH1' }], may: [{ serial: 'F00000270UC600010004', internal_code: 'CTS10NB', customer_id: 'k1' }], may_cua_khach: [], loai: LOAI }
  const x = xemTruocTicket(tachTicket(TIN1, { thoiDiemGui: GUI }), tra, { chiMuc: CHI_MUC, thoiDiemGui: GUI })
  assert.equal(x.du, true); assert.equal(x.ticket.serial, 'F00000270UC600010004'); assert.equal(x.ticket.ngay_tao, '2026-07-22')
  assert.equal(x.ticket.loai, 'Yêu cầu bảo hành'); assert.equal(x.ticket.ghi_chu.length, 1)
  assert.match(x.canh_bao.join(), /sửa thành F00000270UC600010004/)
  assert.match(tinXemTruoc(x), /chế độ THỬ, chưa tạo trên app/)
})

test('xem trước: tin quên serial mà khách có đúng 1 máy mã đó → gợi ý; khách lạ / máy chưa lắp / máy của khách khác → báo rõ', () => {
  const t3 = tachTicket(TIN3, { thoiDiemGui: GUI })
  const a = xemTruocTicket(t3, { khach: [{ id: 'k2', full_name: 'Anh Tân Test' }], may: [], may_cua_khach: [{ serial: 'U-1', internal_code: 'GTUN-8600HP-G' }], loai: LOAI })
  assert.equal(a.du, true); assert.equal(a.ticket.serial, 'U-1'); assert.match(a.canh_bao.join(), /khách chỉ có 1 máy/)
  const b = xemTruocTicket(t3, { khach: [], may: [], may_cua_khach: [], loai: LOAI })
  assert.equal(b.du, false); assert.match(b.thieu.join(), /chưa có trên app/); assert.match(b.thieu.join(), /serial máy/)
  const t1 = tachTicket(TIN1, { thoiDiemGui: GUI })
  const c = xemTruocTicket(t1, { khach: [{ id: 'k1', full_name: 'Chị Mai Test' }], may: [], may_cua_khach: [], loai: LOAI }, { chiMuc: CHI_MUC })
  assert.match(c.thieu.join(), /chưa có hồ sơ lắp/)
  const d = xemTruocTicket(t1, { khach: [{ id: 'k1', full_name: 'Chị Mai Test' }], may: [{ serial: 'F00000270UC600010004', customer_id: 'k9', ten_khach: 'Người khác' }], may_cua_khach: [], loai: LOAI }, { chiMuc: CHI_MUC })
  assert.match(d.canh_bao.join(), /đang thuộc khách Người khác/)
})

test('loại đoán theo mô tả chính (mục đầu), mục sau có chữ khác loại không làm lệch', () => {
  const t = tachTicket(`Chị A - 0900111222\nMáy CTS10 - CTS10NB - F00000270UC600010004\n- Ticket:\n+ Ngày 22/7: nghi ngờ hỏng bơm lạnh, mang về bảo hành\n+ Ngày 28/7: khách bấm phím không phản hồi`, { thoiDiemGui: GUI })
  const LOAI2 = [...LOAI, 'Màn hình bấm phím không phản hồi (máy để bàn)']
  assert.equal(xemTruocTicket(t, { khach: [], may: [], may_cua_khach: [], loai: LOAI2 }).ticket.loai, 'Yêu cầu bảo hành')
})

test('"+ Ngày 4/11 màn hình…" thiếu dấu ":" sau ngày vẫn tách được ngày (tin thật 04/11/2026)', async () => {
  const { tachTicket } = await import('./tk-doc.mjs')
  const r = tachTicket('Chị A - 0900000001\n- Ticket:\n+ Ngày 22/7: bơm lạnh hỏng\n+ Ngày 4/11 màn hình tối đen, không lên nguồn\n+ Ngày 6/11: kỹ thuật qua',
    { thoiDiemGui: '2026-11-04T08:00:00Z' })
  assert.deepEqual(r.muc.map((m) => [m.ngay, m.noi_dung]), [['2026-07-22', 'bơm lạnh hỏng'], ['2026-11-04', 'màn hình tối đen, không lên nguồn'], ['2026-11-06', 'kỹ thuật qua']])
})

// ───── ngày riêng của từng ghi chú (09/11: ghi chú mang ngày của mục, không phải lúc gửi tin) ─────
test('năm suy theo NGÀY GỬI GIỜ VN (gửi 01:00 ngày 1/1 giờ VN = 18:00 UTC 31/12)', () => {
  assert.equal(ngayIso('2/1', '2026-12-31T18:00:00Z'), '2027-01-02')
  assert.equal(ngayIso('20/12', '2026-12-31T18:00:00Z'), '2026-12-20')
})

test('mục có ngày dạng "+ 21/10: …" và "21/10: …" (trong khối Ticket) cũng tách ngày; "26/12 sẽ sửa" (không dấu ":") là dòng tiếp nối', () => {
  const r = tachTicket('Chị A - 0900000001\n- Ticket:\n+ Ngày 17/10: máy chảy nước\n+ 21/10: KT qua kiểm tra\n22/10/2026: gọi lại khách\nhẹn 26/12 sẽ sửa',
    { thoiDiemGui: '2026-11-04T08:00:00Z' })
  assert.deepEqual(r.muc.map((m) => [m.ngay, m.noi_dung]), [['2026-10-17', 'máy chảy nước'], ['2026-10-21', 'KT qua kiểm tra'], ['2026-10-22', 'gọi lại khách hẹn 26/12 sẽ sửa']])
})

test('xem trước: ghi_chu_ngay = [{ noi_dung (giống ghi_chu), ngay }] — mục không ngày có ngay null', () => {
  const t = tachTicket('Chị A - 0900000001\nMáy CTS10 - CTS10NB - F00000270UC600010004\n- Ticket:\n+ Ngày 17/10: máy chảy nước\n+ Ngày 21/10: KT qua\n+ gọi lại sau',
    { thoiDiemGui: '2026-11-04T08:00:00Z' })
  const x = xemTruocTicket(t, { khach: [], may: [], may_cua_khach: [], loai: LOAI })
  assert.deepEqual(x.ticket.ghi_chu, ['21/10/2026: KT qua', 'gọi lại sau'])
  assert.deepEqual(x.ticket.ghi_chu_ngay, [{ noi_dung: '21/10/2026: KT qua', ngay: '2026-10-21' }, { noi_dung: 'gọi lại sau', ngay: null }])
})

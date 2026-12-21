// Chạy thật bot ticket (admin/ticket/tk-chay.mjs): gói gửi DB (linh hoạt) + câu trả lời ✅/⏳ dưới tin.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { goiTaoTicket, tinDaTao } from './tk-chay.mjs'
import { tachTicket, xemTruocTicket } from './tk-doc.mjs'

const GUI = '2026-11-04T08:11:00Z'
const M = { id: '999', timestamp: GUI, author: { global_name: 'Thanh Hiền' } }
const TIN = `Anh Tân Test - 0900000106\nMáy USH10 - GTUN-8600HP-G -\n- Địa chỉ: chung cư X\n- Ticket:\n+ Ngày 4/11: Máy báo lỗi E5 - gia nhiệt\n+ Ngày 5/11: hẹn kỹ thuật`
const LOAI = ['Khác', 'Yêu cầu bảo hành']

test('LINH HOẠT: khách chưa có + không serial → vẫn gửi tạo ticket, mô tả ghi rõ "tin ghi gì" để CSKH gắn sau; phụ trách chị Hiền', () => {
  const tach = tachTicket(TIN, { thoiDiemGui: GUI }), xem = xemTruocTicket(tach, { khach: [], may: [], may_cua_khach: [], loai: LOAI })
  const p = goiTaoTicket(M, tach, xem, 'https://discord.com/x')
  assert.equal(p.customer_id, null); assert.equal(p.serial, null); assert.equal(p.ticket_type, 'Yêu cầu bảo hành'); assert.equal(p.nguoi_nhan_email, 'tk@gwt.vn')
  assert.match(p.description, /^Máy báo lỗi E5/); assert.match(p.description, /\[Bot\] Chưa gắn khách — tin ghi: Anh Tân Test · 0900000106/)
  assert.match(p.description, /\[Bot\] Chưa gắn máy — tin ghi: USH10 · GTUN-8600HP-G/); assert.match(p.description, /Địa chỉ \(theo tin\): chung cư X/)
  assert.deepEqual(p.ghi_chu, ['05/11/2026: hẹn kỹ thuật']); assert.equal(p.ngay_tao, '2026-11-04'); assert.equal(p.tac_gia, 'Thanh Hiền')
  const s = tinDaTao({ ticket_code: 'TK-2611-001', moi: true, them_ghi_chu: 1, co_khach: false, co_may: false }, xem)
  assert.match(s, /^⏳ Đã tạo ticket \*\*TK-2611-001\*\*/); assert.match(s, /customer-support-three-puce\.vercel\.app\/ticket\/TK-2611-001/); assert.match(s, /Cần bổ sung:.*SỬA tin này/)
})

test('đủ khách + máy → ✅; tin sửa → "Đã cập nhật"', () => {
  const tach = tachTicket(TIN, { thoiDiemGui: GUI })
  const xem = xemTruocTicket(tach, { khach: [{ id: 'k', full_name: 'Anh Tân' }], may: [], may_cua_khach: [{ serial: 'U-1', internal_code: 'GTUN-8600HP-G' }], loai: LOAI })
  const p = goiTaoTicket(M, tach, xem, 'x')
  assert.equal(p.customer_id, 'k'); assert.equal(p.serial, 'U-1'); assert.doesNotMatch(p.description, /Chưa gắn/)
  const s = tinDaTao({ ticket_code: 'TK-2611-001', moi: false, them_ghi_chu: 0, co_khach: true, co_may: true }, xem)
  assert.match(s, /^✅ Đã cập nhật ticket/); assert.doesNotMatch(s, /Cần bổ sung/)
})

test('DB có bot_tao_ticket bản 2 (phienBan ≥ 2) → ghi chú gửi kèm ngày { noi_dung, ngay }; bản 1 → chuỗi như cũ', () => {
  const tach = tachTicket(TIN, { thoiDiemGui: GUI }), xem = xemTruocTicket(tach, { khach: [], may: [], may_cua_khach: [], loai: LOAI })
  assert.deepEqual(goiTaoTicket(M, tach, xem, 'x').ghi_chu, ['05/11/2026: hẹn kỹ thuật'])
  assert.deepEqual(goiTaoTicket(M, tach, xem, 'x', { phienBan: 1 }).ghi_chu, ['05/11/2026: hẹn kỹ thuật'])
  assert.deepEqual(goiTaoTicket(M, tach, xem, 'x', { phienBan: 2 }).ghi_chu, [{ noi_dung: '05/11/2026: hẹn kỹ thuật', ngay: '2026-11-05' }])
})

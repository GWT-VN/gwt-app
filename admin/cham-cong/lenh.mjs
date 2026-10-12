// admin/cham-cong/lenh.mjs — 4 lệnh MCP chấm công (spec §6.4) bọc mot-tin.mjs. Chỉ map tham số + mô tả; luật nằm ở bộ máy.
// Không nới luật (không quy/loai). mot-tin.mjs nạp ở lần gọi đầu — xem đầu admin/mcp.mjs.
// DM nháp không có link tin: guild của kênh chấm công (ATTENDANCE_CHANNEL_ID, bí mật) chưa biết — ghi id, không đoán.
import { z } from 'zod'

export function dangKy(s, ctx) {
  const may = ctx.may('cham-cong', async () => {
    const m = await import('./mot-tin.mjs')
    return m.taoChamCong({ ...m.phuThuocChamCongThat(), che_do: ctx.che_do })
  })
  const tin = { chat_id: ctx.id.describe('chat_id kênh chấm công (từ tin đến)'), message_id: ctx.id.describe('id tin cần xử lý') }
  const chay = (a, fn) => ctx.traLoi({ nhan: 'Chấm công' }, a, async () => fn(await may()))

  s.registerTool('xem_tin_cham_cong', {
    description: 'Đọc lại tin chấm công + chạy bộ máy CHỈ TÍNH (không ghi). ket_qua: ghi (du_kien) · gan_anh (ảnh gửi muộn cho ngày đã có dòng) · nhac (kieu, ly_do) · im · da_xu_ly.',
    inputSchema: tin,
  }, (a) => chay(a, (m) => m.xem(a.chat_id, a.message_id)))

  s.registerTool('ghi_tin_cham_cong', {
    description: 'Ghi tin chấm công y như xem_tin_cham_cong (ket_qua ghi), hoặc gắn ảnh vào ngày đã có (gan_anh). Không nhận đè.',
    inputSchema: tin,
  }, (a) => chay(a, (m) => m.ghi(a.chat_id, a.message_id)))

  s.registerTool('nhac_sua_cham_cong', {
    description: 'Tin ket_qua nhac: thả ⚠️ + reply "<Tên> ơi, <lời nhắn>" + ghi _rep để lượt 00:30 theo dõi.',
    inputSchema: { ...tin, loi_nhan: z.string().min(1).max(1500).describe('Lời nhắn tiếng Việt có dấu, ≤ 1500 ký tự (cách gõ đúng)') },
  }, (a) => chay(a, (m) => m.nhac(a.chat_id, a.message_id, a.loi_nhan)))

  s.registerTool('tin_chua_xu_ly_cham_cong', {
    description: 'Quét bù khi phiên khởi động lại: { ds: [{chat_id, message_id}] cũ → mới, loi: [kênh đọc hỏng] }. Xử lý từng tin bằng xem_tin_cham_cong.',
    inputSchema: {},
  }, () => chay({}, (m) => m.chuaXuLy()))
}

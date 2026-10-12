// admin/so-quy/lenh.mjs — 4 lệnh MCP sổ quỹ (spec §6) bọc mot-tin.mjs. Chỉ map tham số + mô tả; luật nằm ở bộ máy.
// mot-tin.mjs (kéo theo bộ máy) nạp ở lần gọi đầu — xem đầu admin/mcp.mjs.
import { z } from 'zod'

export function dangKy(s, ctx) {
  const may = ctx.may('so-quy', async () => {
    const m = await import('./mot-tin.mjs')
    return m.taoSoQuy({ ...m.phuThuocSoQuyThat(), che_do: ctx.che_do })
  })
  const tin = { chat_id: ctx.id.describe('chat_id kênh sổ quỹ (từ tin đến)'), message_id: ctx.id.describe('id tin cần xử lý') }
  const nhan = { nhan: 'Sổ quỹ', guild: ctx.guildId }
  const chay = (a, fn) => ctx.traLoi(nhan, a, async () => fn(await may()))

  s.registerTool('xem_tin_quy', {
    description: 'Đọc lại tin sổ quỹ + chạy bộ máy ở chế độ CHỈ TÍNH (không ghi). ket_qua: ghi · nhac · thieu_anh · im · da_xu_ly · reply_chung_tu · het_han, kèm du_kien (bản sẽ ghi) và khai_quy.',
    inputSchema: tin,
  }, (a) => chay(a, (m) => m.xem(a.chat_id, a.message_id)))

  s.registerTool('ghi_tin_quy', {
    description: 'Ghi tin sổ quỹ y như bản dự kiến của xem_tin_quy (ket_qua ghi / reply_chung_tu), hoặc dán 📷 khi thieu_anh. quy/loai CHỈ khi tin gõ không dấu/thiếu dấu từ khoá luật (spec §6.3).',
    inputSchema: {
      ...tin,
      quy: z.enum(['tamung', 'tienmat']).optional().describe('Đè quỹ: chỉ khi bộ máy báo không khai quỹ mà tin viết không dấu (vd "tam ung")'),
      loai: z.enum(['thu', 'chi']).optional().describe('Đè thu/chi: chỉ kênh Trang khi bộ máy báo thiếu tiền tố mà tin viết không dấu'),
      ghi_chu_them: z.string().max(60).optional().describe('Từ gốc trong tin đã đọc ra quy/loai — nối vào Ghi chú thành "Bot đọc: …"'),
    },
  }, (a) => chay(a, (m) => m.ghi(a.chat_id, a.message_id, { quy: a.quy, loai: a.loai, ghiChuThem: a.ghi_chu_them })))

  s.registerTool('nhac_sua_quy', {
    description: 'Tin ket_qua nhac: thả ⚠️ + reply lời nhắn bạn viết (giải thích chỗ cần sửa) + ghi _rep. Lệnh tự thêm câu "sửa thẳng tin này trong 7 ngày".',
    inputSchema: { ...tin, loi_nhan: z.string().min(1).max(1500).describe('Lời nhắn tiếng Việt có dấu, ≤ 1500 ký tự') },
  }, (a) => chay(a, (m) => m.nhac(a.chat_id, a.message_id, a.loi_nhan)))

  s.registerTool('tin_chua_xu_ly_quy', {
    description: 'Quét bù khi phiên khởi động lại: { ds: [{chat_id, message_id}] cũ → mới, loi: [kênh đọc hỏng] }. Xử lý từng tin bằng xem_tin_quy.',
    inputSchema: {},
  }, () => chay({}, (m) => m.chuaXuLy()))
}

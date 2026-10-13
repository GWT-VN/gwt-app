// admin/cham-cong/lenh.mjs — 5 lệnh MCP chấm công (spec §6.4) bọc mot-tin.mjs. Chỉ map tham số + mô tả; luật nằm ở bộ máy.
// Không quy/loai. Tin bộ máy không đọc được: Claude đọc chữ → `doc` / `tin_thuong`; rào nằm ở mot-tin.mjs (brief
// 2026-10-12-cham-cong-doc-tin). mot-tin.mjs nạp ở lần gọi đầu — xem đầu admin/mcp.mjs.
// DM nháp: link [Mở tin] dùng guildId của channels.json — kênh chấm công cùng server với kênh sổ quỹ (đã kiểm 2026-10-12 qua
// GET /guilds/<guildId>/channels).
import { z } from 'zod'

export function dangKy(s, ctx) {
  const may = ctx.may('cham-cong', async () => {
    const m = await import('./mot-tin.mjs')
    return m.taoChamCong({ ...m.phuThuocChamCongThat(), che_do: ctx.che_do })
  })
  const tin = { chat_id: ctx.id.describe('chat_id kênh chấm công (từ tin đến)'), message_id: ctx.id.describe('id tin cần xử lý') }
  const chay = (a, fn) => ctx.traLoi({ guild: ctx.guildId }, a, async () => fn(await may()))
  const lanCham = z.object({
    nguoi: z.string().min(1).max(60).optional().describe('Chỉ khi chấm hộ: tab/tên trong danh sách chấm công; bỏ trống = người gửi'),
    loai: z.enum(['in', 'out']), ngay: z.string().regex(/^\d{1,2}\/\d{1,2}(\/\d{4})?$/).describe('D/M hoặc D/M/YYYY — phải có trong chữ'),
    gio: z.string().regex(/^\d{1,2}:\d{2}$/).describe('H:MM — phải có trong chữ (9h = 9:00); không lấy giờ từ ảnh'),
  })

  s.registerTool('xem_tin_cham_cong', {
    description: 'Đọc lại tin chấm công + chạy bộ máy CHỈ TÍNH (không ghi). ket_qua: ghi (du_kien) · gan_anh (ảnh gửi muộn cho ngày đã có dòng; ' +
      'có chu khi chữ trông như dòng chấm công gõ nhầm) · nhac (kieu, ly_do, chu = chữ của tin để đọc lại) · im · da_xu_ly.',
    inputSchema: tin,
  }, (a) => chay(a, (m) => m.xem(a.chat_id, a.message_id)))

  s.registerTool('ghi_tin_cham_cong', {
    description: 'Ghi tin chấm công y như xem_tin_cham_cong (ket_qua ghi), hoặc gắn ảnh vào ngày đã có (gan_anh). Không nhận đè. ' +
      'Tin nhac kiểu syntax/img/cham-ho (hoặc gan_anh có chu) mà Bắp đọc chắc được: doc = phần đọc (ngày + giờ phải có trong chữ). Tin nhac syntax/img/cham-ho là tin thường, không phải chấm công: tin_thuong = true.',
    inputSchema: { ...tin, doc: z.union([lanCham, z.array(lanCham).min(1).max(10)]).optional(), tin_thuong: z.literal(true).optional() },
  }, (a) => chay(a, (m) => m.ghi(a.chat_id, a.message_id,
    ...(a.doc !== undefined || a.tin_thuong ? [{ ...(a.doc !== undefined && { doc: a.doc }), ...(a.tin_thuong && { tin_thuong: true }) }] : []))))

  s.registerTool('xem_anh_cham_cong', {
    description: 'Chỉ khi chữ của tin chưa đủ chắc: xem ảnh của tin để đối chiếu (tối đa 4 ảnh; ảnh > 3,5 MB được thu nhỏ). Chỉ đọc. Không lấy giờ từ ảnh.',
    inputSchema: tin,
  }, async (a) => {
    let anh = []
    const kq = await chay(a, async (m) => {
      const r = await m.anh(a.chat_id, a.message_id)
      anh = r.anh
      return { chu: r.chu, so_anh: r.anh.length, ...(r.bo_qua.length && { bo_qua: r.bo_qua }) }
    })
    return kq.isError ? kq : { content: [...kq.content, ...anh.map((x) => ({ type: 'image', data: x.data, mimeType: x.mimeType }))] }
  })

  s.registerTool('nhac_sua_cham_cong', {
    description: 'Tin ket_qua nhac: thả ⚠️ + reply "<Tên> ơi, <lời nhắn>" + ghi _rep để lượt 00:30 theo dõi.',
    inputSchema: { ...tin, loi_nhan: z.string().min(1).max(1500).describe('Lời nhắn tiếng Việt có dấu, ≤ 1500 ký tự (cách gõ đúng)') },
  }, (a) => chay(a, (m) => m.nhac(a.chat_id, a.message_id, a.loi_nhan)))

  s.registerTool('tin_chua_xu_ly_cham_cong', {
    description: 'Quét bù khi phiên khởi động lại: { ds: [{chat_id, message_id}] cũ → mới, loi: [kênh đọc hỏng] }. Xử lý từng tin bằng xem_tin_cham_cong.',
    inputSchema: {},
  }, () => chay({}, (m) => m.chuaXuLy()))
}

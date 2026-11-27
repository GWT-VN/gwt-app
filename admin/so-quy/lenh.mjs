// admin/so-quy/lenh.mjs — 6 lệnh MCP sổ quỹ (spec §6; xem_anh_quy: Dũng 2026-10-14; bao_cao_quy: Dũng 2026-10-19) bọc mot-tin.mjs. Chỉ map tham số + mô tả; luật nằm ở bộ máy.
// mot-tin.mjs (kéo theo bộ máy) nạp ở lần gọi đầu — xem đầu admin/mcp.mjs.
import { z } from 'zod'

export function dangKy(s, ctx) {
  const may = ctx.may('so-quy', async () => {
    const m = await import('./mot-tin.mjs')
    return m.taoSoQuy({ ...m.phuThuocSoQuyThat(), che_do: ctx.che_do })
  })
  const tin = { chat_id: ctx.id.describe('chat_id kênh sổ quỹ (từ tin đến)'), message_id: ctx.id.describe('id tin cần xử lý') }
  const chay = (a, fn) => ctx.traLoi({ guild: ctx.guildId }, a, async () => fn(await may()))

  s.registerTool('xem_tin_quy', {
    description: 'Đọc lại tin sổ quỹ + chạy bộ máy ở chế độ CHỈ TÍNH (không ghi). ket_qua: ghi · nhac · thieu_anh · im · da_xu_ly · reply_chung_tu · het_han · cho (chờ tin gửi liền — im lặng), kèm du_kien (bản sẽ ghi) và khai_quy.',
    inputSchema: tin,
  }, (a) => chay(a, (m) => m.xem(a.chat_id, a.message_id)))

  s.registerTool('ghi_tin_quy', {
    description: 'Ghi tin sổ quỹ y như bản dự kiến của xem_tin_quy (ket_qua ghi / reply_chung_tu / xac_nhan_khac), hoặc dán 📷 khi thieu_anh. quy/loai CHỈ khi tin gõ không dấu/thiếu dấu từ khoá luật (spec §6.3). ' +
      'so_tien_anh CHỈ khi xem_tin_quy báo nhac "không thấy số tiền" và xem_anh_quy thấy RÕ một tổng tiền phải trả trên hoá đơn/chứng từ.',
    inputSchema: {
      ...tin,
      so_tien_anh: z.number().int().positive().optional().describe('Số tiền (VND, số nguyên) đọc từ ảnh hoá đơn — chỉ thay số tiền; mọi thứ khác bộ máy đọc từ chữ'),
      quy: z.enum(['tamung', 'tienmat']).optional().describe('Đè quỹ: chỉ khi bộ máy báo không khai quỹ mà tin viết không dấu (vd "tam ung")'),
      loai: z.enum(['thu', 'chi']).optional().describe('Đè thu/chi: chỉ kênh Trang khi bộ máy báo thiếu tiền tố mà tin viết không dấu'),
      ghi_chu_them: z.string().max(60).optional().describe('Từ gốc trong tin đã đọc ra quy/loai — nối vào Ghi chú thành "Bot đọc: …"'),
      doc: z.object({
        loai: z.enum(['thu', 'chi']),
        so_tien: z.number().int().positive().describe('Số tiền VND đúng như CÓ trong chữ của tin (không lấy STK/SĐT)'),
        noi_dung: z.string().min(1).max(120).describe('Diễn giải ngắn của khoản, tiếng Việt có dấu'),
        de_nghi_thanh_toan: z.boolean().optional().describe('true khi tin là người khác nhờ chị Trang chi/thanh toán hộ'),
      }).optional().describe('CHỈ kênh sổ-chị-trang, khi xem_tin_quy báo thieu_anh / cho / nhac "kênh Trang…" mà Bắp đọc chắc tin là một khoản (mục "Tin không theo cú pháp")'),
    },
  }, (a) => chay(a, (m) => m.ghi(a.chat_id, a.message_id, { quy: a.quy, loai: a.loai, ghiChuThem: a.ghi_chu_them, ...(a.so_tien_anh !== undefined && { soTienAnh: a.so_tien_anh }),
    ...(a.doc && { doc: { loai: a.doc.loai, soTien: a.doc.so_tien, noiDung: a.doc.noi_dung, deNghiThanhToan: a.doc.de_nghi_thanh_toan } }) })))

  s.registerTool('xem_anh_quy', {
    description: 'Chỉ khi xem_tin_quy báo nhac "không thấy số tiền" mà tin có ảnh: xem ảnh đính trực tiếp của tin để đọc số tiền (tối đa 4 ảnh; ảnh > 3,5 MB được thu nhỏ). Chỉ đọc.',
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

  s.registerTool('nhac_sua_quy', {
    description: 'Tin ket_qua nhac: thả ⚠️ + reply lời nhắn bạn viết (giải thích chỗ cần sửa) + ghi _rep. Lệnh tự thêm câu "sửa thẳng tin này trong 7 ngày".',
    inputSchema: { ...tin, loi_nhan: z.string().min(1).max(1500).describe('Lời nhắn tiếng Việt có dấu, ≤ 1500 ký tự') },
  }, (a) => chay(a, (m) => m.nhac(a.chat_id, a.message_id, a.loi_nhan)))

  s.registerTool('tin_chua_xu_ly_quy', {
    description: 'Quét bù khi phiên khởi động lại: { ds: [{chat_id, message_id}] cũ → mới, loi: [kênh đọc hỏng] }. Xử lý từng tin bằng xem_tin_quy. ' +
      'ca_thieu_so_tien: true → thay vào đó liệt kê tin ĐÃ nhắc "không thấy số tiền" (còn 7 ngày, có ảnh) để xét lại bằng xem_anh_quy.',
    inputSchema: { ca_thieu_so_tien: z.boolean().optional() },
  }, (a) => chay({}, (m) => m.chuaXuLy({ caThieuSoTien: a.ca_thieu_so_tien === true })))

  const ngay = z.string().regex(/^\d{1,2}\/\d{1,2}\/\d{4}$/)
  s.registerTool('bao_cao_quy', {
    description: 'CHỈ ĐỌC sổ. Tin HỎI tình hình quỹ (tồn quỹ, thu/chi theo kỳ) → lệnh tự kiểm người hỏi (người nhận báo cáo + anh Dũng), ' +
      'gửi báo cáo qua tin nhắn riêng của người hỏi, hỏi trong kênh thì kênh chỉ nhận một dòng "đã gửi"; người khác → lệnh tự trả lời từ chối ngắn.',
    inputSchema: {
      chat_id: ctx.id.describe('chat_id của tin hỏi (kênh sổ quỹ hoặc tin nhắn riêng)'), message_id: tin.message_id,
      ky: z.enum(['hien_tai', 'hom_nay', 'hom_qua', 'tuan_nay', 'thang_nay', 'khoang']).describe('hien_tai = chỉ tồn quỹ; tuan_nay = thứ Hai → hôm nay; thang_nay = ngày 1 → hôm nay'),
      tu: ngay.optional().describe('ky khoang: ngày đầu dd/mm/yyyy'), den: ngay.optional().describe('ky khoang: ngày cuối dd/mm/yyyy (bỏ trống = một ngày)'),
    },
  }, (a) => chay(a, (m) => m.baoCao(a.chat_id, a.message_id, a.ky, { tu: a.tu, den: a.den })))
}

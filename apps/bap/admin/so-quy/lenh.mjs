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
    description: 'Đọc lại tin sổ quỹ + chạy bộ máy ở chế độ CHỈ TÍNH (không ghi). ket_qua: ghi · nhac · thieu_anh · im · da_xu_ly · reply_chung_tu · het_han · cho (chờ tin gửi liền — im lặng) · goi_bot (có người tag bot vào tin để nhờ ghi) · xac_nhan_ghi / huy_ghi (trả lời câu hỏi xác nhận), kèm du_kien (bản sẽ ghi) và khai_quy.',
    inputSchema: tin,
  }, (a) => chay(a, (m) => m.xem(a.chat_id, a.message_id)))

  s.registerTool('ghi_tin_quy', {
    description: 'Ghi tin sổ quỹ y như bản dự kiến của xem_tin_quy (ket_qua ghi / reply_chung_tu / xac_nhan_khac / xac_nhan_ghi / huy_ghi). quy/loai CHỈ khi tin gõ không dấu/thiếu dấu từ khoá luật (spec §6.3). ' +
      'so_tien_anh CHỈ khi xem_tin_quy báo nhac "không thấy số tiền" và xem_anh_quy thấy RÕ một tổng tiền phải trả trên hoá đơn/chứng từ.',
    inputSchema: {
      ...tin,
      so_tien_anh: z.number().int().positive().optional().describe('Số tiền (VND, số nguyên) đọc từ ảnh hoá đơn — chỉ thay số tiền; mọi thứ khác bộ máy đọc từ chữ'),
      quy: z.enum(['tamung', 'tienmat']).optional().describe('Đè quỹ: chỉ khi bộ máy báo không khai quỹ mà tin viết không dấu (vd "tam ung")'),
      loai: z.enum(['thu', 'chi']).optional().describe('Đè thu/chi: chỉ kênh Trang khi bộ máy báo thiếu tiền tố mà tin viết không dấu'),
      ghi_chu_them: z.string().max(60).optional().describe('Từ gốc trong tin đã đọc ra quy/loai — nối vào Ghi chú thành "Bot đọc: …"'),
      xac_nhan: z.literal(true).optional().describe('CHỈ khi goi_bot có da_hoi và người ta đồng ý bằng câu tự nhiên, không sửa gì'),
      doc: z.object({
        loai: z.enum(['thu', 'chi']),
        so_tien: z.number().int().positive().describe('Số tiền VND đúng như CÓ trong chữ của tin (không lấy STK/SĐT)'),
        noi_dung: z.string().min(1).max(120).describe('Diễn giải ngắn của khoản, tiếng Việt có dấu'),
        de_nghi_thanh_toan: z.boolean().optional().describe('true khi tin là người khác nhờ chị Trang chi/thanh toán hộ'),
      }).optional().describe('CHỈ kênh sổ-chị-trang, khi xem_tin_quy báo thieu_anh / cho / nhac "kênh Trang…" mà Bắp đọc chắc tin là một khoản (mục "Tin không theo cú pháp")'),
    },
  }, (a) => chay(a, (m) => m.ghi(a.chat_id, a.message_id, { quy: a.quy, loai: a.loai, ghiChuThem: a.ghi_chu_them, ...(a.so_tien_anh !== undefined && { soTienAnh: a.so_tien_anh }),
    ...(a.xac_nhan && { xacNhan: true }),
    ...(a.doc && { doc: { loai: a.doc.loai, soTien: a.doc.so_tien, noiDung: a.doc.noi_dung, deNghiThanhToan: a.doc.de_nghi_thanh_toan } }) })))

  s.registerTool('xem_anh_quy', {
    description: 'Khi xem_tin_quy báo nhac "không thấy số tiền" mà tin có ảnh, hoặc báo goi_bot: xem ảnh để đọc số tiền (goi_bot: ảnh tin gốc + ảnh reply của người chi). Chỉ đọc.',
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

  s.registerTool('hoi_ghi_quy', {
    description: 'CHỈ khi xem_tin_quy trả goi_bot: đăng câu hỏi xác nhận dưới tin tag (số tiền, nội dung, sổ do lệnh dựng). CHƯA ghi sổ. Chưa hiểu / thiếu thông tin / người ta hỏi → chỉ truyền loi_nhan: câu bạn tự viết, lệnh đăng nguyên văn.',
    inputSchema: {
      ...tin,
      so_tien: z.number().int().positive().optional().describe('Số tiền VND của khoản; không chắc → bỏ trống'),
      noi_dung: z.string().max(120).optional().describe('Diễn giải ngắn của khoản, tiếng Việt có dấu'),
      loai: z.enum(['thu', 'chi']).optional().describe('Chỉ kênh sổ-chị-trang; kênh chị Hiền lệnh tự biết'),
      loi_nhan: z.string().min(1).max(600).optional().describe('Lời bạn tự viết cho người tag. Đủ số liệu thì tuỳ chọn (đứng trước câu hỏi xác nhận)'),
      co_hoa_don: z.boolean().optional().describe('CHỈ khi người tag nói rõ có / không có hóa đơn'),
    },
  }, (a) => chay(a, (m) => m.hoi(a.chat_id, a.message_id, { soTien: a.so_tien, noiDung: a.noi_dung, loai: a.loai, coHoaDon: a.co_hoa_don, loiNhan: a.loi_nhan })))

  s.registerTool('hoi_bo_quy', {
    description: 'CHỈ khi xem_tin_quy trả goi_bot và người ta báo BỎ một khoản ra khỏi sổ: đăng câu hỏi xác nhận nêu đúng dòng sổ. CHƯA xoá gì; người ta xác nhận thì ghi_tin_quy mới xoá.',
    inputSchema: {
      ...tin,
      ma: z.string().min(3).max(80).describe('ma của dòng trong dong_so (xem_tin_quy vừa trả)'),
      so_tien: z.number().int().positive().describe('so_tien của chính dòng đó — lệnh đối chiếu'),
      loi_nhan: z.string().min(1).max(600).optional().describe('Một câu bạn tự viết, đứng trước câu hỏi'),
    },
  }, (a) => chay(a, (m) => m.hoiBo(a.chat_id, a.message_id, { ma: a.ma, soTien: a.so_tien, loiNhan: a.loi_nhan })))

  s.registerTool('tin_chua_xu_ly_quy', {
    description: 'Quét bù khi phiên khởi động lại: { ds: [{chat_id, message_id}] cũ → mới, loi: [kênh đọc hỏng] }. Xử lý từng tin bằng xem_tin_quy.',
    inputSchema: {},
  }, () => chay({}, (m) => m.chuaXuLy()))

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

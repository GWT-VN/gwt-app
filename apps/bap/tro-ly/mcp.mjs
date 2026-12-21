#!/usr/bin/env node
// MCP "troly" — lệnh CHỈ ĐỌC cho trợ lý nội bộ ERP (spec GWT-ERP docs/superpowers/specs/2026-10-07-tro-ly-noi-bo-session-design.md §3).
// Quyền KHÔNG lấy từ lời nhắn: worker ghi vào env của lần chạy (mcp.json riêng mỗi câu), theo vai của NGƯỜI HỎI:
//   TRO_LY_TAI_CHINH (tai_chinh) · TRO_LY_WIKI (wiki_reader) · TRO_LY_SHOPEE (work_user) · TRO_LY_RA (thư mục file xuất).
// Home của ERP mở cho mọi staff đang hoạt động (spec GWT-ERP 2026-10-08 §4): lệnh ĐƠN/BÁO CÁO Shopee đòi TRO_LY_SHOPEE, bài Wiki
// đòi TRO_LY_WIKI; giá + giảm giá đang bán trên Shopee, khuyến mại, FAQ, tài liệu sản phẩm mở cho mọi người. KHÔNG có lệnh sửa shop.
import { readFileSync } from 'node:fs'
import { join, dirname, isAbsolute } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { taoKhach } from '../shopee/api.mjs'
import { xuLyTraDon, xuLyCanXuLy } from '../shopee/don.mjs'
import { taoBaoCao } from '../shopee/bao-cao.mjs'
import { taoSua } from '../shopee/sua.mjs'
import { taoTriThuc, truyVanThat } from '../shopee/tri-thuc.mjs'

const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
const KENH = 'tro-ly' // chat_id giả: lệnh Shopee đòi tham số này; quyền theo vai ở donShopee
export const KHONG_QUYEN_SHOPEE = 'Anh/chị chưa có quyền xem đơn và báo cáo Shopee (cần vai work_user).'
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const docKhuyenMaiThat = () => readFileSync(join(GOC, 'du-lieu', 'khuyen-mai.md'), 'utf8')
const luonDuoc = async () => true
const khongDiscord = { layTin: async () => null, botId: async () => '' }

export function taoServerTroLy({ khach = taoKhach(), coWiki = process.env.TRO_LY_WIKI === '1',
  truyVan = truyVanThat(), triThuc = taoTriThuc({ truyVan, coWiki }), shopee = process.env.TRO_LY_SHOPEE === '1',
  taiChinh = process.env.TRO_LY_TAI_CHINH === '1', ra = process.env.TRO_LY_RA || '',
  docKhuyenMai = docKhuyenMaiThat, kho } = {}) {
  const s = new McpServer({ name: 'troly', version: '1.0.0' })
  const donShopee = (fn) => (a) => (shopee ? fn(a) : chu(KHONG_QUYEN_SHOPEE))
  const bc = taoBaoCao({ khach, discord: khongDiscord, kenhCha: async () => null, kho, duocKenh: luonDuoc,
    coQuyenTaiChinh: async () => taiChinh, thuMucXuat: ra })
  const sua = taoSua({ khach, discord: khongDiscord, kenhCha: async () => null, kho: { doc: () => ({}), ghi: () => {} },
    nhatKy: () => {}, duocKenh: luonDuoc })
  const thang = z.string().max(7).describe('"mm/yyyy"')

  s.registerTool('tim_tri_thuc', { description: 'Tìm tài liệu tri thức GWT (wiki, bài kỹ thuật, tài liệu sản phẩm) theo từ khoá, có/không dấu. Trả nguồn (slug), hạng wiki, đoạn khớp.',
    inputSchema: { tu_khoa: z.string().min(1).max(100) } }, (a) => triThuc.timTriThuc(a))
  s.registerTool('doc_tai_lieu', { description: 'Đọc nguyên văn một tài liệu: slug (vd wiki/kien-thuc-nen/clo-du) hoặc mã/tên máy (vd CTS10).',
    inputSchema: { ma: z.string().min(1).max(100) } }, (a) => triThuc.docTaiLieu(a))
  s.registerTool('so_lieu_may', { description: 'Giá, bảo hành, lõi lọc của một máy (Masterdata). Tên cột và giá trị nguyên văn.',
    inputSchema: { ten: z.string().min(1).max(60) } }, (a) => triThuc.soLieuMay(a))
  s.registerTool('doc_khuyen_mai', { description: 'Bảng khuyến mại hiện tại (xuất từ sheet Tracking CTKM mỗi 2 giờ; đầu file ghi giờ cập nhật).',
    inputSchema: {} }, async () => { try { return chu(docKhuyenMai()) } catch { return chu('Chưa có bảng khuyến mại trên máy chủ — báo người hỏi thử lại sau.', true) } })
  s.registerTool('tra_don', { description: 'Tra 1 đơn Shopee GWT theo mã: trạng thái, sản phẩm, hạn giao, mã vận đơn.',
    inputSchema: { order_sn: z.string().max(40) } }, donShopee((a) => xuLyTraDon(khach, { order_sn: a.order_sn, chat_id: KENH }, Date.now(), { duoc: luonDuoc })))
  s.registerTool('don_can_xu_ly', { description: 'Đơn Shopee GWT đang chờ chuẩn bị/giao lại, xếp theo hạn giao.',
    inputSchema: {} }, donShopee(() => xuLyCanXuLy(khach, { chat_id: KENH }, Date.now(), { duoc: luonDuoc })))
  s.registerTool('tim_san_pham', { description: 'Tìm sản phẩm Shopee GWT theo tên/SKU: phân loại, giá gốc, giá đang bán, tồn.',
    inputSchema: { tu_khoa: z.string().min(1).max(100) } }, (a) => sua.timSanPham({ chat_id: KENH, tu_khoa: a.tu_khoa }))
  s.registerTool('xem_giam_gia', { description: 'Chương trình giảm giá Shopee đang/sắp chạy, hoặc chi tiết 1 chương trình (discount_id).',
    inputSchema: { discount_id: z.number().int().optional() } }, (a) => sua.xemGiamGia({ chat_id: KENH, discount_id: a.discount_id }))
  s.registerTool('bao_cao_ban_hang', { description: 'Số liệu bán hàng Shopee theo tháng (tối đa 24 tháng): đơn, huỷ + lý do, giá trị, sản phẩm theo mã; thực nhận/phí chỉ khi người hỏi có quyền (lệnh tự biết).',
    inputSchema: { tu_thang: thang, den_thang: thang } }, donShopee((a) => bc.baoCao({ chat_id: KENH, message_id: '', ...a })))
  s.registerTool('xuat_don_hang', { description: 'Tạo file Excel đơn Shopee theo tháng (tối đa 24 tháng). File tự hiện thành nút "Tải về" dưới câu trả lời.',
    inputSchema: { tu_thang: thang, den_thang: thang } }, donShopee(async (a) => {
    if (!ra || !isAbsolute(ra)) return chu('Máy chủ trợ lý chưa cấu hình thư mục xuất file — báo quản trị, không xuất được.', true)
    const r = await bc.xuatDon({ chat_id: KENH, message_id: '', ...a })
    if (r.isError) return r
    const dau = String(r.content[0].text).split(' đã sẵn sàng')[0]
    return chu(`${dau} đã tạo xong. File tự hiện thành nút "Tải về" ngay dưới câu trả lời — KHÔNG ghi đường dẫn file vào câu trả lời.`)
  }))
  return s
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await taoServerTroLy().connect(new StdioServerTransport())
}

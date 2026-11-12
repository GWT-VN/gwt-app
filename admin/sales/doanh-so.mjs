// Bắp TRẢ LỜI câu hỏi doanh số trên Discord (Hiệp duyệt 10/11/2026): lệnh MCP `doanh_so` trong phiên kênh / phiên nhóm
// (shopee/mcp-kenh.mjs). CÙNG nguồn và CÙNG cách tính với tin tổng kết 20:00 (admin/sales/bao-don.mjs): hàm DB chỉ đọc
// bot_ds_don, mỗi mã một lần (Sheet thắng app), bỏ Huỷ / Hoàn hàng, gồm VAT, ngày theo "Ngày nhận đơn" → số Bắp trả lời
// khớp tin tổng kết. CHỈ ĐỌC. Chỉ ở kênh trong kenh/kho-nx.json `doanh_so_kenh` (doanh số là số nhạy cảm); không trả tên khách.
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { isoVN, khongTinh, ketNoiThat } from './bao-don.mjs'
import { dongSheet, SHEET } from '../chung/link-sheet.mjs'

const ID = /^\d{5,25}$/
const NGAY = /^\d{4}-\d{2}-\d{2}$/
const TRAN_NGAY = 400
const LOAI = { DON_POE: 'POE', DON_POU: 'POU', DON_OTHERS: 'Khác', DON_TANG: 'Đơn tặng' }
const KENH_DOANH_THU = '1517122864766124122'
export const KENH_DOANH_SO = (() => {
  try { const v = JSON.parse(readFileSync(new URL('../../kenh/kho-nx.json', import.meta.url), 'utf8')).doanh_so_kenh; if (Array.isArray(v)) return v.map(String) } catch {}
  return [KENH_DOANH_THU]
})()

const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const tien = (n) => `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0))}đ`
const vn = (iso) => iso.split('-').reverse().join('/')
const ngayUTC = (iso) => Date.parse(`${iso}T00:00:00Z`)

/** Doanh số các đơn có Ngày nhận đơn trong [tu, den] (YYYY-MM-DD giờ VN). Quy tắc như tongKet() của bao-don.mjs. */
export function doanhSo(ds, tu, den) {
  const theoMa = new Map()
  for (const d of ds) { const cu = theoMa.get(d.order_code); if (!cu || (d.nguon === 'sheet' && cu.nguon !== 'sheet')) theoMa.set(d.order_code, d) }
  const kq = { so: 0, tien: 0, huy: 0, kenh: new Map(), loai: new Map() }
  const cong = (m, k, t) => { const x = m.get(k) ?? { so: 0, tien: 0 }; x.so++; x.tien += t; m.set(k, x) }
  for (const d of theoMa.values()) {
    const nd = isoVN(d.order_date)
    if (nd < tu || nd > den) continue
    if (khongTinh(d)) { kq.huy++; continue }
    const t = Number(d.tong_vat) || 0
    kq.so++; kq.tien += t
    cong(kq.kenh, d.channel || 'Chưa ghi kênh', t)
    cong(kq.loai, LOAI[d.source_tab] ?? 'Khác', t)
  }
  return kq
}

/** Tin trả về cho Bắp (Bắp tự trình bày lại; giữ khoảng ngày để không nhầm "tháng này" / "hôm nay"). */
/** Tiêu đề theo khoảng: một ngày · cả tháng / tháng đến hôm nay · khoảng tuỳ ý. */
export function tieuDe(tu, den, homNay) {
  const [y, m] = tu.split('-'), cuoiThang = new Date(Date.UTC(+y, +m, 0)).toISOString().slice(0, 10)
  if (tu === den) return `Doanh số ngày ${vn(tu)}`
  if (tu.endsWith('-01') && den.slice(0, 7) === tu.slice(0, 7) && (den === cuoiThang || den === homNay))
    return `Doanh số tháng ${m}/${y}${den === cuoiThang ? '' : ` · tính đến ${vn(den).slice(0, 5)}`}`
  return `Doanh số ${vn(tu).slice(0, tu.slice(0, 4) === den.slice(0, 4) ? 5 : 10)} → ${vn(den)}`
}

/** Tin Discord dựng sẵn — Bắp gửi NGUYÊN VĂN. Tổng nổi bật; từng nhóm một dòng: tên · tiền · số đơn · tỷ trọng. */
export function tinDoanhSo(kq, tu, den, homNay) {
  const pt = (x) => { const p = kq.tien ? (x / kq.tien) * 100 : 0; return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%` }
  const nhom = (tieu, m) => [`**${tieu}**`, ...[...m.entries()].sort((a, b) => b[1].tien - a[1].tien)
    .map(([k, x]) => `> ${k} · **${tien(x.tien)}** · ${x.so} đơn · \`${pt(x.tien)}\``)]
  return [
    `📊 **${tieuDe(tu, den, homNay)}**`,
    `# ${tien(kq.tien)}`,
    `🧾 ${kq.so} đơn${kq.huy ? ` · ${kq.huy} đơn huỷ/hoàn không tính` : ''}`,
    ...(kq.so ? ['', ...nhom('🛍️ Theo kênh bán', kq.kenh), '', ...nhom('📦 Theo loại đơn', kq.loai)] : ['', 'Chưa có đơn nào trong khoảng này.']),
    '-# Gồm VAT · bỏ đơn huỷ/hoàn · theo Ngày nhận đơn · cùng cách tính tin tổng kết 20:00',
    dongSheet('Sheet Sales', SHEET.SALES),
  ].join('\n')
}

/** Khoảng ngày từ tham số lệnh. Mặc định đầu tháng → hôm nay; đến sau hôm nay → cắt về hôm nay. */
export function khoangNgay({ tu_ngay, den_ngay } = {}, homNay) {
  const tu = tu_ngay ?? `${homNay.slice(0, 7)}-01`
  let den = den_ngay ?? homNay
  if (![tu, den].every((x) => NGAY.test(x) && !Number.isNaN(ngayUTC(x)))) return { loi: 'Ngày phải dạng YYYY-MM-DD (vd 2026-11-01).' }
  if (tu > homNay) return { loi: 'Từ ngày nằm sau hôm nay: chưa có đơn.' }
  if (den > homNay) den = homNay
  if (tu > den) return { loi: 'Từ ngày phải trước (hoặc bằng) đến ngày.' }
  if ((ngayUTC(den) - ngayUTC(tu)) / 864e5 > TRAN_NGAY) return { loi: `Khoảng ngày tối đa ${TRAN_NGAY} ngày: chia nhỏ rồi hỏi lại.` }
  return { tu, den }
}

/** Xử lý lệnh doanh_so. `duoc` = kênh được phép; tin trong thread → tra kênh cha. Kênh không được phép → không đọc DB. */
export async function traDoanhSo(a, { duoc, api, ketNoi, homNay = () => isoVN(new Date()) }) {
  let id = String(a.kenh_id ?? '')
  if (!ID.test(id)) return chu('kenh_id BẮT BUỘC: chat_id của tin đang hỏi.', true)
  if (!duoc.has(id)) {
    try { const k = await api('GET', `/channels/${id}`); if (k.status === 200 && k.json?.parent_id) id = String(k.json.parent_id) } catch {}
  }
  if (!duoc.has(id)) return chu('Doanh số chỉ tra ở kênh #báo-cáo-doanh-thu. Trả lời: "Doanh số hỏi Bắp ở #báo-cáo-doanh-thu nhé."', true)
  const hn = homNay()
  const k = khoangNgay(a, hn)
  if (k.loi) return chu(k.loi, true)
  try {
    const ds = await ketNoi(k.tu)
    return chu(`GỬI NGUYÊN VĂN khối dưới đây bằng reply (không sửa số, không đổi định dạng):\n\n${tinDoanhSo(doanhSo(ds, k.tu, k.den), k.tu, k.den, hn)}`)
  } catch (e) {
    return chu(`Chưa tra được doanh số (${String(e?.message ?? e).slice(0, 80)}). Trả lời: "Chưa tra được doanh số, thử lại sau nhé", không đoán số.`, true)
  }
}

/**
 * Đăng ký lệnh vào MCP kenh nếu phiên có ít nhất một kênh được phép (phiên kênh riêng: kenhId; phiên nhóm: kenhIds).
 * Kết nối DB tạo lười (lần hỏi đầu) để phiên không có quyền DB vẫn khởi động được.
 */
export function dangKyDoanhSo(server, { kenhId, kenhIds, api, ketNoi, homNay, duocPhep = KENH_DOANH_SO } = {}) {
  const cua = new Set((kenhIds ?? [kenhId]).map(String))
  const duoc = new Set(duocPhep.filter((x) => cua.has(x)))
  if (!duoc.size) return false
  let kn = ketNoi
  const lay = async (tu) => { kn ??= await ketNoiThat(); return kn(tu) }
  server.registerTool('doanh_so', {
    description: 'CHỈ ĐỌC: doanh số (gồm VAT) các đơn có Ngày nhận đơn trong khoảng ngày, tổng + theo kênh bán + theo loại đơn (POU/POE/Khác). Cùng cách tính tin tổng kết 20:00. Bỏ trống ngày = đầu tháng này → hôm nay. "Hôm nay" → tu_ngay = den_ngay = hôm nay; "tháng 10" → 2026-10-01 → 2026-10-31.',
    inputSchema: {
      kenh_id: z.string().regex(ID).describe('BẮT BUỘC: chat_id của tin đang hỏi (kênh hoặc thread)'),
      tu_ngay: z.string().optional().describe('YYYY-MM-DD, giờ VN'),
      den_ngay: z.string().optional().describe('YYYY-MM-DD, giờ VN; sau hôm nay thì tự cắt về hôm nay'),
    },
  }, (a) => traDoanhSo(a, { duoc, api, ketNoi: lay, ...(homNay ? { homNay } : {}) }))
  return true
}

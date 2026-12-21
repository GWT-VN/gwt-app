// Báo cáo bán hàng Shopee nhiều tháng cho Bắp (Dũng chốt 2026-10-06: làm cả mức 2, hỏi Bắp trên Discord, Bắp tự tổng hợp).
//   Mức 1 (ai trong kênh Shopee cũng xem): số đơn, huỷ + lý do, giá trị đơn (không tính đơn huỷ), sản phẩm bán.
//   Mức 2 (CHỈ 3 người NGUOI_SUA — lệnh tự đọc tác giả tin từ Discord): thực nhận + phí sàn/thanh toán/voucher shop của đơn
//   đã hoàn thành (escrow). Trước đây tài chính cố ý không cho Bắp đọc — nay mở có rào người.
// Bộ đệm `shopee/.bao-cao.json` (KHÔNG có thông tin khách): đơn đã hoàn thành/huỷ + tài chính đã chốt thì không kéo lại.
import { z } from 'zod'
import { readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import ExcelJS from 'exceljs'
import { nhanTrangThai } from './ban-tin-logic.mjs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { duocTra } from './kenh.mjs'
import { TUOI_YEU_CAU_MS } from './duyet.mjs'
import { nguoiSua } from './quyen.mjs'

const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
const KHO_PATH = join(GOC, 'shopee', '.bao-cao.json')
// File xuất: hook chan-discord.mjs chỉ cho đính kèm file .xlsx ở ĐÚNG thư mục này, có thẻ {kênh, hạn} cạnh file.
export const THU_MUC_XUAT = join(GOC, 'shopee', 'xuat')
const FILE_SONG_MS = 30 * 60e3
const XONG = new Set(['COMPLETED', 'CANCELLED'])
const PHIEN = 2 // đổi cách tính tài chính → tăng số này để bộ đệm cũ tự bỏ
const PHIEN_DON = 2 // 2026-10-06: đơn lưu thêm mã SKU → bộ đệm đơn cũ (không có SKU) tự bỏ, kéo lại một lần

// Lý do huỷ Shopee trả tiếng Anh → tiếng Việt cho người đọc (Dũng: báo cáo "rất khó hiểu"). Lạ thì giữ nguyên.
const LY_DO_VN = {
  'Modify existing order (colour, size, address, voucher, etc.)': 'Khách sửa đơn (màu, size, địa chỉ, voucher)',
  'Need to Modify Order': 'Khách cần sửa đơn', 'Others / change of mind': 'Khác / đổi ý', 'Unpaid Order': 'Không thanh toán',
  "Don't Want to Buy Anymore": 'Không muốn mua nữa', 'Need to input / Change Voucher Code': 'Cần nhập/đổi voucher',
  'Seller did not Ship': 'Shop không giao kịp', 'Found Cheaper Elsewhere': 'Tìm được nơi rẻ hơn', 'Out of Stock': 'Hết hàng',
  'Failed Delivery': 'Giao không thành công', 'Customer request': 'Khách yêu cầu', 'Undeliverable area': 'Khu vực không giao được',
}
export const lyDoVN = (s) => LY_DO_VN[String(s || '').trim()] || String(s || '').trim() || '(không rõ)'
// Hiện sản phẩm bằng MÃ SKU (= mã nội bộ GWT), không tên Shopee dài (Dũng 2026-10-06). Thiếu SKU → tên gọn.
export const gon = (t, n = 24) => { const s = String(t || '').trim(); return s.length > n ? `${s.slice(0, n - 2).trimEnd()}…` : s }
export const maSp = (x) => x.sku || gon(x.pl ? `${x.ten} · ${x.pl}` : x.ten, 40)
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const tien = (n) => `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`
const che = (e) => String(e?.message ?? e).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 200)
const thangCua = (sec) => { const d = new Date(sec * 1000 + 7 * 3600e3); return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` }
const ngayCua = (sec) => { const d = new Date(sec * 1000 + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}` }

// "mm/yyyy" → [đầu tháng tu, đầu tháng sau den) theo giờ VN, giây Unix. Tối đa 24 tháng.
export function khoangThang(tuThang, denThang) {
  const doc = (x) => { const m = /^\s*(\d{1,2})\/(\d{4})\s*$/.exec(String(x || '')); return m && +m[1] >= 1 && +m[1] <= 12 ? [+m[2], +m[1]] : null }
  const a = doc(tuThang), b = doc(denThang)
  if (!a || !b) return { loi: 'tu_thang / den_thang phải dạng "mm/yyyy", vd "07/2026".' }
  const soThang = (b[0] - a[0]) * 12 + (b[1] - a[1]) + 1
  if (soThang < 1) return { loi: 'Tháng bắt đầu phải trước hoặc bằng tháng kết thúc.' }
  if (soThang > 24) return { loi: 'Tối đa 24 tháng mỗi lần.' }
  const nhan = (x) => `${x[0]}-${String(x[1]).padStart(2, '0')}`
  return { tu: Date.UTC(a[0], a[1] - 1, 1, -7) / 1000, den: Date.UTC(b[0], b[1], 1, -7) / 1000, soThang, tuNhan: nhan(a), denNhan: nhan(b),
    tieuDe: `${tuThang} → ${denThang}` }
}

// "dd/mm/yyyy" (den bỏ trống = 1 ngày) → [đầu ngày tu, đầu ngày sau den) giờ VN, giây Unix. Tối đa 31 ngày (dài hơn thì hỏi theo tháng).
export function khoangNgay(tuNgay, denNgay) {
  const doc = (x) => {
    const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(String(x || '')); if (!m) return null
    const t = Date.UTC(+m[3], +m[2] - 1, +m[1]); const d = new Date(t)
    return d.getUTCDate() === +m[1] && d.getUTCMonth() === +m[2] - 1 ? t : null // loại 31/11, 32/12
  }
  const a = doc(tuNgay), b = denNgay ? doc(denNgay) : a
  if (a == null || b == null) return { loi: 'tu_ngay / den_ngay phải dạng "dd/mm/yyyy", vd "12/12/2026".' }
  const soNgay = (b - a) / 864e5 + 1
  if (soNgay < 1) return { loi: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.' }
  if (soNgay > 31) return { loi: 'Theo ngày tối đa 31 ngày mỗi lần — dài hơn thì dùng tu_thang/den_thang.' }
  const nhan = (t) => new Date(t).toISOString().slice(0, 10), vn = (t) => nhan(t).split('-').reverse().join('/')
  return { tu: (a - 7 * 3600e3) / 1000, den: (b + 864e5 - 7 * 3600e3) / 1000, soNgay, theoNgay: true, tuNhan: nhan(a), denNhan: nhan(b),
    tieuDe: soNgay === 1 ? vn(a) : `${vn(a)} → ${vn(b)}` }
}

// Có tu_ngay → theo ngày; không thì theo tháng.
const khoang = ({ tu_ngay, den_ngay, tu_thang, den_thang }) => (tu_ngay ? khoangNgay(tu_ngay, den_ngay)
  : tu_thang ? khoangThang(tu_thang, den_thang || tu_thang) : { loi: 'Cần tu_ngay (dd/mm/yyyy) hoặc tu_thang (mm/yyyy).' })

// Chỉ trường bán hàng — KHÔNG lưu tên/SĐT/địa chỉ/username người mua.
export function donGon(d) {
  return { sn: String(d.order_sn), tao: Number(d.create_time) || 0, tt: d.order_status, tong: Number(d.total_amount) || 0,
    huy_boi: d.cancel_by || '', ly_do_huy: d.cancel_reason || '',
    sp: (d.item_list || []).map((i) => ({ item_id: i.item_id, model_id: i.model_id || 0, ten: i.item_name || '', pl: i.model_name || '', sku: i.model_sku || i.item_sku || '',
      sl: Number(i.model_quantity_purchased) || 1, gia: Number(i.model_discounted_price ?? i.model_original_price) || 0 })) }
}
export function taiGon(e) {
  const i = e?.order_income || e?.escrow_detail?.order_income || {}
  const n = (k) => Number(i[k]) || 0
  // Đo thật 2026-10-06 (6 đơn): escrow_amount = order_discounted_price − phí cố định − dịch vụ − thanh toán − bảo vệ ship −
  // hoa hồng affiliate (order_ams_commission_fee)… Cộng từng khoản là dễ sót (bản đầu sót affiliate) → phí = giá bán − thực nhận.
  // Hỗ trợ ship Shopee bằng phí ship thực tế (triệt tiêu) nên KHÔNG tính vào "Shopee bù" (bản đầu cộng vào → thổi phồng).
  const giaBan = n('order_discounted_price'), thucNhan = n('escrow_amount')
  return { gia_ban: giaBan, thuc_nhan: thucNhan, phi: giaBan ? giaBan - thucNhan : 0, hoa_hong_affiliate: n('order_ams_commission_fee'),
    // Voucher Shopee + xu: người mua trả ít hơn giá bán, phần đó Shopee trả shop → thực nhận có thể cao hơn "giá trị đơn".
    shopee_bu: n('voucher_from_shopee') + n('coins') }
}

export function tongHop(dsDon, tai, { coTaiChinh, theoNgay = false }) {
  const thang = new Map(), lyDo = new Map(), sp = new Map() // theoNgay: mỗi dòng "thang" là một ngày "dd/mm"
  for (const d of [...dsDon].sort((a, b) => a.tao - b.tao)) {
    const k = (theoNgay ? ngayCua : thangCua)(d.tao)
    const o = thang.get(k) || { thang: k, don: 0, huy: 0, gia_tri: 0, ...(coTaiChinh ? { thuc_nhan: 0, phi: 0, shopee_bu: 0, cho_doi_soat: 0 } : {}) }
    o.don++
    if (d.tt === 'CANCELLED') { o.huy++; const l = d.ly_do_huy || '(không rõ)'; lyDo.set(l, (lyDo.get(l) || 0) + 1) } else {
      o.gia_tri += d.tong
      for (const x of d.sp) { const key = `${x.item_id}/${x.model_id}`; const s = sp.get(key) || { ten: maSp(x), sl: 0, doanh_so: 0 }
        s.sl += x.sl; s.doanh_so += x.gia * x.sl; sp.set(key, s) }
      if (coTaiChinh) { const t = tai[d.sn]; if (d.tt === 'COMPLETED' && t) { o.thuc_nhan += t.thuc_nhan; o.phi += t.phi; o.shopee_bu += t.shopee_bu || 0 } else o.cho_doi_soat++ }
    }
    thang.set(k, o)
  }
  return { thang: [...thang.values()], ly_do_huy: [...lyDo].map(([ly_do, so]) => ({ ly_do, so })).sort((a, b) => b.so - a.so),
    san_pham: [...sp.values()].sort((a, b) => b.sl - a.sl || b.doanh_so - a.doanh_so) }
}

export function khoBaoCao(p = KHO_PATH) {
  return { doc: () => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return {} } },
    ghi: (o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(`${p}.tmp`, JSON.stringify(o)); renameSync(`${p}.tmp`, p) } }
}

export function taoBaoCao({ khach, discord, kenhCha, kho = khoBaoCao(), now = () => Date.now(), thuMucXuat = THU_MUC_XUAT,
  duocKenh = null, coQuyenTaiChinh: quyenTaiChinhNgoai = null }) {
  // Mức 2 chỉ cho người có quyền: đọc tác giả tin yêu cầu (mới ≤ 10 phút) từ Discord — Claude không khai người được.
  async function coQuyenTaiChinh(chat_id, message_id) {
    if (!message_id) return false
    try { if (now() - Number((BigInt(message_id) >> 22n) + 1420070400000n) > TUOI_YEU_CAU_MS) return false } catch { return false }
    let m = await discord.layTin(String(chat_id), String(message_id))
    if (!m) { const cha = await kenhCha(String(chat_id)).catch(() => null); if (cha) m = await discord.layTin(String(cha), String(message_id)) }
    return !!m && !m.author?.bot && nguoiSua().has(String(m.author?.id))
  }

  // Trợ lý ERP (tro-ly/mcp.mjs) gác kênh/quyền ở ERP + env của lần chạy → truyền hàm vào; không truyền = luật Discord.
  const kenhOk = (ch) => (duocKenh ? duocKenh(ch) : duocTra(ch, kenhCha))
  const taiChinhOk = (ch, id) => (quyenTaiChinhNgoai ? quyenTaiChinhNgoai(ch, id) : coQuyenTaiChinh(ch, id))

  // Kéo đơn (+ tài chính nếu có quyền) của khoảng tháng về bộ đệm; dùng chung cho báo cáo và xuất file.
  async function dongBo(k, coTaiChinh) {
    const b = kho.doc(); b.don ??= {}; b.tai ??= {}
    // Phiên 2 (2026-10-06): phí = giá bán − thực nhận, Shopee bù không gồm hỗ trợ ship. Bộ đệm công thức cũ → bỏ tài chính.
    if (b.phien !== PHIEN) { b.tai = {}; b.phien = PHIEN }
    if (b.phienDon !== PHIEN_DON) { b.don = {}; b.phienDon = PHIEN_DON }
    const sns = await khach.listOrderSns(k.tu, Math.min(k.den, Math.floor(now() / 1000)))
    const can = sns.filter((sn) => !b.don[sn] || !XONG.has(b.don[sn].tt))
    if (can.length) for (const d of await khach.chiTietDon(can)) b.don[String(d.order_sn)] = donGon(d)
    if (coTaiChinh) {
      const canTai = sns.filter((sn) => b.don[sn]?.tt === 'COMPLETED' && !b.tai[sn])
      if (canTai.length) for (const e of await khach.escrowLo(canTai)) { const sn = String(e.order_sn || e.escrow_detail?.order_sn || ''); if (sn) b.tai[sn] = taiGon(e) }
    }
    kho.ghi(b)
    return { dsDon: sns.map((sn) => b.don[sn]).filter((d) => d && d.tao >= k.tu && d.tao < k.den).sort((x, y) => x.tao - y.tao), tai: b.tai }
  }

  async function baoCao({ chat_id, message_id, ...a }) {
    if (!(await kenhOk(chat_id))) return chu('Chỉ xem báo cáo Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
    const k = khoang(a); if (k.loi) return chu(k.loi, true)
    try {
      const coTaiChinh = await taiChinhOk(chat_id, message_id)
      const { dsDon, tai } = await dongBo(k, coTaiChinh)
      return chu(viet(tongHop(dsDon, tai, { coTaiChinh, theoNgay: k.theoNgay }), { k, coTaiChinh }))
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}. Không đoán số — báo người hỏi thử lại sau.`, true) }
  }

  // Bảng đều cột (Dũng chọn 2026-10-06 — dồn 5 số một dòng "rất khó xem"): khối ``` dựng SẴN ở đây để cột luôn thẳng và
  // Bắp không tự gõ lại số. Số theo triệu, 1 chữ số lẻ. Discord không vẽ bảng markdown, chỉ giữ đều cột trong ```.
  function viet(r, { k, coTaiChinh }) {
    const tr = (n) => (Number(n || 0) / 1e6).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const pt = (a, b) => `${b ? Math.round(a / b * 100) : 0}%`
    const nhieuNam = new Set(r.thang.map((x) => x.thang.slice(3))).size > 1
    const nhan = (t) => (k.theoNgay ? t : nhieuNam ? `${t.slice(0, 2)}/${t.slice(5)}` : t.slice(0, 2))
    const tong = r.thang.reduce((a, x) => ({ don: a.don + x.don, huy: a.huy + x.huy, gia_tri: a.gia_tri + x.gia_tri,
      thuc_nhan: a.thuc_nhan + (x.thuc_nhan || 0), phi: a.phi + (x.phi || 0), bu: a.bu + (x.shopee_bu || 0), cho: a.cho + (x.cho_doi_soat || 0) }), { don: 0, huy: 0, gia_tri: 0, thuc_nhan: 0, phi: 0, bu: 0, cho: 0 })
    const c0 = [k.theoNgay ? 'Ngày' : 'Tháng', 5, 'l']
    const cot = coTaiChinh ? [c0, ['Đơn', 4], ['Huỷ', 4], ['Giá trị', 8], ['Thực nhận', 10], ['Phí', 7]] : [c0, ['Đơn', 4], ['Huỷ', 4], ['Giá trị', 8]]
    const dong = (gt) => gt.map((v, k) => (cot[k][2] === 'l' ? String(v).padEnd(cot[k][1]) : String(v).padStart(cot[k][1]))).join(' ')
    const so = (x) => [x.don, pt(x.huy, x.don), tr(x.gia_tri), ...(coTaiChinh ? [tr(x.thuc_nhan), tr(x.phi)] : [])]
    const hang = [dong(cot.map((c) => c[0])), ...r.thang.map((x) => dong([nhan(x.thang), ...so(x)])), '─'.repeat(dong(cot.map((c) => c[0])).length), dong(['Tổng', ...so(tong)])]
    const ghiChu = coTaiChinh
      ? `Thực nhận/phí chỉ tính đơn đã HOÀN THÀNH${tong.cho ? ` (${tong.cho} đơn còn chờ đối soát)` : ''}. Phí = giá bán − thực nhận (phí cố định, dịch vụ, thanh toán, bảo vệ ship, affiliate…). Giá trị = tiền NGƯỜI MUA trả; Shopee bù = voucher Shopee + xu → thực nhận có thể cao hơn giá trị.`
      : 'Số tài chính (thực nhận, phí) chỉ dành cho anh Dũng, chị Tuyết Trang, Thanh Hiền — người khác hỏi thì nói vậy.'
    return [`ĐĂNG NGUYÊN VĂN khối sau (giữ nguyên dấu \`\`\` để cột thẳng), rồi tối đa 4 gạch đầu dòng ngắn bên dưới — không viết lại số từng ${k.theoNgay ? 'ngày' : 'tháng'}:`,
      `📊 **Shopee GWT · ${k.tieuDe}** (triệu đồng)`, '```', ...hang, '```',
      `Dữ liệu cho gạch đầu dòng (chọn ý chính, gộp lý do giống nhau, dịch tiếng Việt):`,
      coTaiChinh ? `- Shopee bù: ${tr(tong.bu)}tr` : '',
      r.ly_do_huy.length ? `- Lý do huỷ: ${r.ly_do_huy.slice(0, 8).map((x) => `${lyDoVN(x.ly_do)} (${x.so})`).join('; ')}` : '',
      r.san_pham.length ? `- Sản phẩm bán theo MÃ SP (không tính đơn huỷ, theo số cái — ghi đúng mã, không thêm tên): ${r.san_pham.slice(0, 8).map((x) => `${x.ten} — ${x.sl} cái, ${tr(x.doanh_so)}tr`).join(' | ')}` : '',
      `- Ghi chú số liệu: ${ghiChu}`,
      `(đọc Shopee lúc ${new Date(now()).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })})`,
    ].filter(Boolean).join('\n')
  }

  // Xuất .xlsx: sheet "Đơn hàng" (1 dòng / mặt hàng; tiền theo ĐƠN chỉ ở dòng đầu để cộng cột không đếm trùng) +
  // "Tổng hợp tháng". Cột tiền (thực nhận, phí, Shopee bù) chỉ khi người yêu cầu có quyền. File + thẻ {kênh, 30 phút}.
  async function xuatDon({ chat_id, message_id, ...a }) {
    if (!(await kenhOk(chat_id))) return chu('Chỉ xuất file đơn Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
    const k = khoang(a); if (k.loi) return chu(k.loi, true)
    try {
      const coTaiChinh = await taiChinhOk(chat_id, message_id)
      const { dsDon, tai } = await dongBo(k, coTaiChinh)
      const wb = new ExcelJS.Workbook()
      const ws = wb.addWorksheet('Đơn hàng', { views: [{ state: 'frozen', ySplit: 1 }] })
      ws.columns = [
        { header: 'Mã đơn', key: 'sn', width: 18 }, { header: 'Thời gian đặt', key: 'ngay', width: 17, style: { numFmt: 'dd/mm/yyyy hh:mm' } },
        { header: 'Trạng thái', key: 'tt', width: 16 }, { header: 'Lý do huỷ', key: 'ly_do', width: 30 }, { header: 'Mã SP', key: 'sku', width: 18 },
        { header: 'Sản phẩm', key: 'ten', width: 50 }, { header: 'Phân loại', key: 'pl', width: 20 },
        { header: 'SL', key: 'sl', width: 6 }, { header: 'Đơn giá', key: 'gia', width: 13, style: { numFmt: '#,##0' } },
        { header: 'Thành tiền', key: 'tien', width: 14, style: { numFmt: '#,##0' } },
        { header: 'Giá trị đơn', key: 'gt', width: 14, style: { numFmt: '#,##0' } },
        ...(coTaiChinh ? [{ header: 'Thực nhận', key: 'tn', width: 14, style: { numFmt: '#,##0' } }, { header: 'Phí', key: 'phi', width: 13, style: { numFmt: '#,##0' } },
          { header: 'Shopee bù', key: 'bu', width: 13, style: { numFmt: '#,##0' } }] : []),
      ]
      for (const d of dsDon) {
        const t = coTaiChinh && d.tt === 'COMPLETED' ? tai[d.sn] : null
        const ngayVN = new Date(d.tao * 1000 + 7 * 3600e3) // giờ VN ghi thẳng vào ô (Excel không có múi giờ) — ngày + giờ khách đặt
        const sp = d.sp.length ? d.sp : [{ ten: '', pl: '', sl: '', gia: '' }]
        sp.forEach((x, i) => ws.addRow({ sn: d.sn, ngay: ngayVN, tt: nhanTrangThai(d.tt), ly_do: d.ly_do_huy ? lyDoVN(d.ly_do_huy) : '', sku: x.sku || '', ten: x.ten, pl: x.pl, sl: x.sl, gia: x.gia,
          tien: x.gia && x.sl ? x.gia * x.sl : '', gt: i === 0 && d.tt !== 'CANCELLED' ? d.tong : '',
          ...(coTaiChinh && i === 0 && t ? { tn: t.thuc_nhan, phi: t.phi, bu: t.shopee_bu } : {}) }))
      }
      ws.getRow(1).font = { bold: true }; ws.autoFilter = { from: 'A1', to: { row: 1, column: ws.columns.length } }
      const r = tongHop(dsDon, tai, { coTaiChinh, theoNgay: k.theoNgay })
      const wt = wb.addWorksheet(k.theoNgay ? 'Tổng hợp ngày' : 'Tổng hợp tháng', { views: [{ state: 'frozen', ySplit: 1 }] })
      wt.columns = [{ header: k.theoNgay ? 'Ngày' : 'Tháng', key: 'thang', width: 10 }, { header: 'Đơn', key: 'don', width: 8 }, { header: 'Huỷ', key: 'huy', width: 8 },
        { header: 'Giá trị đơn', key: 'gia_tri', width: 16, style: { numFmt: '#,##0' } },
        ...(coTaiChinh ? [{ header: 'Thực nhận', key: 'thuc_nhan', width: 16, style: { numFmt: '#,##0' } }, { header: 'Phí', key: 'phi', width: 14, style: { numFmt: '#,##0' } },
          { header: 'Shopee bù', key: 'shopee_bu', width: 14, style: { numFmt: '#,##0' } }, { header: 'Chờ đối soát', key: 'cho_doi_soat', width: 12 }] : [])]
      for (const x of r.thang) wt.addRow(x)
      wt.getRow(1).font = { bold: true }
      mkdirSync(thuMucXuat, { recursive: true })
      for (const f of readdirSync(thuMucXuat)) { try { if (statSync(join(thuMucXuat, f)).mtimeMs < now() - 86400e3) unlinkSync(join(thuMucXuat, f)) } catch {} }
      const ten = `don-hang-${k.tuNhan}-${k.denNhan}-${randomBytes(2).toString('hex')}`
      const f = join(thuMucXuat, `${ten}.xlsx`)
      await wb.xlsx.writeFile(f)
      writeFileSync(join(thuMucXuat, `${ten}.json`), JSON.stringify({ chat_id: String(chat_id), het_han: now() + FILE_SONG_MS }))
      return chu(`File Excel ${dsDon.length} đơn (${r.thang.length} ${k.theoNgay ? 'ngày' : 'tháng'})${coTaiChinh ? ', có cột thực nhận/phí' : ', KHÔNG có cột tiền (chỉ 3 người có quyền)'} đã sẵn sàng. ` +
        `Gửi NGAY bằng reply với chat_id ${chat_id} và files: ["${f}"] — gửi được trong 30 phút, chỉ ở kênh này.`)
    } catch (e) { return chu(`Không xuất được file: ${che(e)}`, true) }
  }

  return { baoCao, xuatDon, dongBoKhoang: dongBo }
}

// Router mcp.mjs gọi.
export function dangKy(s, { khach, discord, kenhCha, chatId, tuyChon }) {
  const bc = tuyChon.baoCao ?? taoBaoCao({ khach, discord, kenhCha })
  const ky = { tu_thang: z.string().max(7).optional().describe('"mm/yyyy" — theo tháng'), den_thang: z.string().max(7).optional().describe('"mm/yyyy"'),
    tu_ngay: z.string().max(10).optional().describe('"dd/mm/yyyy" — theo ngày (vd hỏi "12.12" → "12/12/<năm nay>"); có tu_ngay thì bỏ qua tháng'),
    den_ngay: z.string().max(10).optional().describe('"dd/mm/yyyy"; bỏ trống = chỉ ngày tu_ngay') }
  s.registerTool('bao_cao_ban_hang', { description: 'Số liệu bán hàng Shopee GWT theo NGÀY (tu_ngay/den_ngay, tối đa 31 ngày) hoặc theo THÁNG (tu_thang/den_thang, tối đa 24 tháng): số đơn, huỷ + lý do, giá trị đơn, sản phẩm bán; THỰC NHẬN + phí sàn chỉ khi người hỏi là anh Dũng/chị Tuyết Trang/Thanh Hiền (lệnh tự kiểm). Lần đầu một khoảng dài có thể chậm ~1 phút. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin người hỏi VỪA nhắn (để kiểm quyền xem tài chính)'),
      ...ky } },
  (a) => bc.baoCao(a))
  s.registerTool('xuat_don_hang', { description: 'Xuất file Excel (.xlsx) đơn Shopee GWT theo ngày (tối đa 31 ngày) hoặc theo tháng (tối đa 24 tháng): mỗi dòng 1 mặt hàng — mã đơn, ngày, trạng thái, lý do huỷ, sản phẩm, SL, giá, giá trị đơn; cột thực nhận/phí/Shopee bù chỉ khi người hỏi có quyền. Không có thông tin khách. Trả đường dẫn để gửi bằng reply files:[…] trong 30 phút.',
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin người hỏi VỪA nhắn'), ...ky } },
  (a) => bc.xuatDon(a))
}

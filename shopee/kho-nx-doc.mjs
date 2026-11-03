// Bộ tách tin kênh kho Nguyễn Xiển (anh Dũng chốt 03/11/2026): anh kỹ thuật nhắn như vẫn quen, KHÔNG gọi Bắp —
//   <ngày> kho xuất | kho nhập | kho nhận        (một tin có thể nhiều đoạn; ngày có thể ở dòng riêng phía trên)
//   Tên hàng : SL [đơn vị] [lý do / cho ai]     ·  SL [đơn vị] tên hàng [(lý do) | - lý do]  ·  Tên hàng SL [đơn vị]
// Thuần, không IO. Không đoán mã hàng: chỉ tách tên + số lượng; ghép mã ở bước sau (wh_alias / người duyệt).
// Sửa 3 lỗi của bộ tách kho v2 (Portal bots/kho/parse.mjs) đo trên tin thật: mất lý do sau SL, sai ngày khi ngày ở dòng
// riêng, bỏ sót dòng "tên SL đơn vị".

/** Chuẩn hoá tên giống HỆT kho v2 (normalize.mjs norm) — khoá của wh_alias.raw_norm. */
export const chuanTen = (s) => (s ?? '').toString().toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ')

// Bỏ dấu + chữ thường, GIỮ độ dài và vị trí từng ký tự (để cắt lại đúng chữ gốc có dấu).
function boDau(s) {
  let n = ''
  for (const ch of s) {
    const b = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
    const c = (b === 'đ' || b === 'Đ' ? 'd' : b).toLowerCase()
    n += c.length === ch.length ? c : (c + ' '.repeat(ch.length)).slice(0, ch.length)
  }
  return n
}

const DON_VI = 'cai|chiec|c|b|binh|hop|may|nay|cuon|tui|kien|thung|bo|cap|goi|chai|met|m|ong|lo|bich|cay|tam|vien|bao|kg|cuc|hu|lit'
const SO = String.raw`(\d+(?:[.,]\d+)?)`
// Năm tuỳ chọn; chịu được gõ thừa / gõ nhầm năm ("9/4/", "15/7/\`026") — khi đó lấy năm theo ngày gửi tin.
const NGAY = String.raw`(\d{1,2})\s*[/.]\s*(\d{1,2})(?:\s*[/.]\s*(\d{4}|\d{2})(?!\d)|\s*[/.][^\s\d]*\d*)?`
const RE_DAU_1 = new RegExp(String.raw`^(?:ngay\s*)?(?:${NGAY}\s*[-:–,]*\s*)?kho\s*(xuat|nhap|nhan|giao)\b\s*[:\-–—,]*\s*(.*)$`, 'd')
const RE_DAU_2 = new RegExp(String.raw`^(xuat|nhap|nhan)(?:\s*kho)?\s+${NGAY}\s*[:\-–—,]*\s*(.*)$`, 'd')
// "Nhập :" / "Kho xuất" đứng riêng một dòng (không ngày) — mở đoạn mới, ngày theo đoạn trước.
const RE_DAU_3 = /^(xuat|nhap|nhan)(?:\s*kho)?\s*[:\-–—]*\s*$/
const RE_CHI_NGAY = new RegExp(String.raw`^${NGAY}\s*[:\-–—]?\s*$`)
const RE_A = new RegExp(String.raw`^(.+?)\s*[:：]\s*[x×]?\s*${SO}\s*(?:(${DON_VI})\.?(?![a-z0-9]))?\s*(.*)$`, 'd')
// "SL tên": chữ ngay sau số thường LÀ tên ("01 bình gas", "2 kiện hàng") → chỉ nhận đơn vị viết tắt.
const RE_B = new RegExp(String.raw`^${SO}\s*(?:(cai|chiec|c)(?![a-z0-9]))?\s+(.+)$`, 'd')
const RE_D = new RegExp(String.raw`^(.+?)(?:\s+[-–—]\s*|\s*[-–—]\s+)${SO}\s*(?:(${DON_VI})(?![a-z0-9]))?\s*(?:[-–—:]\s*(.*))?$`, 'd')
const RE_C = new RegExp(String.raw`^(.*[a-z].*?)\s+[x×]?(\d{1,3}(?:[.,]\d+)?)\s*(?:(${DON_VI})(?![a-z0-9]))?\s*\.?$`, 'd')
// Lý do đứng TRƯỚC số lượng ngay sau tiêu đề: "kho xuất trả khách 01 máy ctd50".
const RE_E = new RegExp(String.raw`^(.*?[a-z].*?)\s(\d{1,3})\s*(?:(cai|chiec|c)(?![a-z0-9]))?\s+([a-z].*)$`, 'd')
// Tách lý do khỏi tên ở kiểu "SL tên …": "61 bình gas mang đi nạp".
const TU_LY_DO = /\s(mang|cho|ship|gui|lap|thay|tang|giao)\b/
const LY_DO_DAU = /^(cho|ship|lap|thay|giao|gui|mang|tang|test|tra|bao hanh|bh|di|ve|nha)\b/

const soLuong = (s) => Number(String(s).replace(',', '.'))
const sach = (s) => (s ?? '').replace(/^[\s:;,.\-–—]+|[\s:;,.\-–—]+$/g, '').replace(/^\((.*)\)$/, '$1').trim() || undefined
const cat = (goc, d, i) => (d.indices[i] ? goc.slice(d.indices[i][0], d.indices[i][1]) : undefined)

const ngayVN = (iso) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso))
function ngayTu(d, m, y, gui) {
  const homNay = ngayVN(gui)
  let nam = y ? (String(y).length === 2 ? 2000 + Number(y) : Number(y)) : Number(homNay.slice(0, 4))
  const iso = (n) => `${n}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  if (!y && iso(nam) > homNay) nam -= 1           // "30/12" nhắn ngày 2/1 → năm trước
  return iso(nam)
}

/** Một dòng hàng → {ten, sl, don_vi?, ly_do?} hoặc null. */
export function tachDongHang(goc) {
  const s = goc.replace(/^[\s\-•+*·>]+/, '').replace(/^(và|va|\+)\s+/i, '').trim()
  if (!s) return null
  const n = boDau(s)
  let m = RE_A.exec(n)
  if (m && /[a-z]/.test(m[1])) return { ten: cat(s, m, 1).trim(), sl: soLuong(m[2]), don_vi: m[3], ly_do: sach(cat(s, m, 4)) }
  m = RE_B.exec(n)
  if (m) {
    let ten = cat(s, m, 3).trim(), ly_do
    const ngoac = /^(.*?)\s*\(([^)]*)\)\s*\.?$/.exec(ten)
    const gach = /^(.*?)\s+[-–—]\s+(.+)$/.exec(ten)
    if (ngoac && ngoac[1]) { ten = ngoac[1]; ly_do = ngoac[2] } else if (gach) { ten = gach[1]; ly_do = gach[2] }
    else { const k = TU_LY_DO.exec(boDau(ten)); if (k && k.index > 0) { ly_do = ten.slice(k.index); ten = ten.slice(0, k.index) } }
    return { ten: sach(ten) ?? ten, sl: soLuong(m[1]), don_vi: m[2], ly_do: sach(ly_do) }
  }
  m = RE_D.exec(n)
  if (m && /[a-z]/.test(m[1])) return { ten: cat(s, m, 1).trim(), sl: soLuong(m[2]), don_vi: m[3], ly_do: sach(cat(s, m, 4)) }
  m = RE_C.exec(n)
  if (m) return { ten: cat(s, m, 1).trim(), sl: soLuong(m[2]), don_vi: m[3] }
  return null
}

/**
 * Tách một tin. Trả { la_phieu, doan: [{loai: 'Nhập'|'Xuất', ngay, nguon_ngay, ly_do?, hang: [{ten, sl, don_vi?, ly_do?, ghi_chu?, dong_goc}]}],
 *   loi: [{dong, ly_do}] }. la_phieu=false: không có dòng "kho xuất/nhập/nhận" → trò chuyện, bỏ qua.
 */
export function tachTin(noiDung, { thoiDiemGui = new Date().toISOString() } = {}) {
  const dong = String(noiDung ?? '').replace(/<@[!&]?\d+>/g, ' ').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
  const doan = [], loi = []
  let ngayCho = null, ngayTruoc = null, hien = null
  const moDoan = (verb, ngay) => {
    hien = { loai: verb === 'xuat' || verb === 'giao' ? 'Xuất' : 'Nhập', ngay: ngay ?? ngayTruoc ?? ngayVN(thoiDiemGui),
      nguon_ngay: ngay ? 'trong_tin' : ngayTruoc ? 'doan_truoc' : 'ngay_gui_tin', hang: [] }
    ngayTruoc = hien.ngay
    doan.push(hien)
  }
  for (const goc of dong) {
    const n = boDau(goc)
    const h3 = hien || doan.length === 0 ? RE_DAU_3.exec(n) : null
    if (h3 && (hien || ngayCho)) { moDoan(h3[1], ngayCho); ngayCho = null; continue }
    const h1 = RE_DAU_1.exec(n), h = h1 ?? RE_DAU_2.exec(n)
    if (h) {
      const laMau1 = !!h1
      const [d, m, y, verb, du] = laMau1 ? [h[1], h[2], h[3], h[4], 5] : [h[2], h[3], h[4], h[1], 5]
      const ngay = d ? ngayTu(d, m, y, thoiDiemGui) : ngayCho
      ngayCho = null
      moDoan(verb, ngay)
      const conLai = cat(goc, h, du)?.trim()
      if (conLai) {
        let it = tachDongHang(conLai)
        if (!it) {
          const e = RE_E.exec(boDau(conLai))
          if (e) it = { ten: cat(conLai, e, 4).trim(), sl: soLuong(e[2]), ly_do: sach(cat(conLai, e, 1)) }
        }
        if (it) hien.hang.push({ ...it, dong_goc: goc })
        else if (!/\d/.test(conLai)) hien.ly_do = sach(conLai)
        else loi.push({ dong: goc, ly_do: 'không tách được tên / số lượng sau dòng tiêu đề' })
      }
      continue
    }
    const cn = RE_CHI_NGAY.exec(n)
    if (cn) { ngayCho = ngayTu(cn[1], cn[2], cn[3], thoiDiemGui); continue }
    if (!hien) continue                                    // chữ trước dòng tiêu đề (chào hỏi…) — bỏ qua
    const it = tachDongHang(goc)
    if (it) { hien.hang.push({ ...it, dong_goc: goc }); continue }
    const coGach = /^[-•+*·]/.test(goc), noi = sach(goc.replace(/^[-•+*·]+/, ''))
    const soTu = (noi ?? '').split(/\s+/).length
    // Câu trò chuyện xen trong phiếu đã có hàng ("Chị báo khách nha") → ghi chú của đoạn, không thả ❌.
    if (hien.hang.length && !coGach && !LY_DO_DAU.test(boDau(noi ?? '')) && (soTu >= 6 || (!/\d/.test(goc) && soTu > 3))) {
      hien.ghi_chu = hien.ghi_chu ? `${hien.ghi_chu}; ${noi}` : noi; continue
    }
    // "Cho showroom" / "Thay thế cho nhà khách … 55 …" sau các món → lý do chung của đoạn (kể cả có số nhà).
    if (hien.hang.length && !coGach && LY_DO_DAU.test(boDau(noi ?? ''))) { hien.ly_do = noi; continue }
    if (/\d/.test(goc) && !coGach) { loi.push({ dong: goc, ly_do: 'không thấy số lượng' }); continue }
    if (coGach) {
      const cuoi = hien.hang.at(-1)
      if (cuoi) cuoi.ghi_chu = cuoi.ghi_chu ? `${cuoi.ghi_chu}; ${noi}` : noi
      else hien.ly_do = hien.ly_do ? `${hien.ly_do}; ${noi}` : noi
      continue
    }
    if (hien.hang.length && LY_DO_DAU.test(boDau(noi ?? ''))) { hien.ly_do = noi; continue }
    loi.push({ dong: goc, ly_do: 'không thấy số lượng' })
  }
  for (const d of doan) if (d.ly_do) for (const x of d.hang) x.ly_do ??= d.ly_do
  for (const d of doan) for (const x of d.hang) { if (x.ly_do === undefined) delete x.ly_do; if (x.don_vi === undefined) delete x.don_vi }
  return { la_phieu: doan.length > 0, doan, loi }
}

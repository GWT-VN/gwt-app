// ĐỒNG BỘ HAI CHIỀU Sheet lỗi CTS20 ("261026-CTS20 Updated Issues") ↔ ticket CSKH trên app GWT (Hiệp duyệt 09/11/2026, chạy trên Sheet THẬT).
// Chạy trong vòng thường trực bot kho (admin/kho/nx-chay.mjs theo-doi) ~10 phút một lần, bật bằng kenh/ticket-sheet-cts20.json.
// Chạy tay một lượt: node admin/ticket/sheet-cts20.mjs chay-mot-lan [--thu] (--thu = chỉ in việc sẽ làm, không ghi gì).
//
//  1. Cấu trúc (một lần, chạy lại vô hại): tab "Chi tiết máy" thêm cột "Loại lỗi" + "Mã ticket" ở cuối bên phải (không dời cột / công
//     thức cũ); lúc thêm cột, các dòng có sẵn được ghi Loại lỗi "Rò nước đáy". STT, công thức F (thời gian chạy) / G (cách lần trước)
//     luôn đúng theo hàng. Tab "Tần suất báo lỗi": C5 đếm cả cột (E4:E), khối tháng sinh từ tháng báo lỗi đầu tiên đến tháng hiện
//     tại (giờ VN), bảng nhỏ "Theo loại lỗi", biểu đồ theo tháng nối đúng vùng; bảng song ngữ cuối tab dựng lại từ các dòng chi tiết
//     (giữ phần dịch tiếng Anh đã có của từng máy). Ô cần ghi mà có nội dung lạ (không phải thứ bot tự sinh) → DỪNG, ghi log.
//  2. Sheet → ticket (cần hàm DB db/ticket/bot-dong-bo-cts20.sql): dòng có serial đúng dạng → nối ticket (mã trên Sheet / ticket bot đã
//     tạo cho dòng / ticket rò nước có sẵn của serial / tạo mới), "Hướng xử lý" tách thành ghi chú có ngày (không trùng), mã ticket ghi
//     lại cột "Mã ticket". Serial sai / không có → tô vàng ô serial + liệt kê số dòng trong log, không tạo ticket.
//  3. Ticket → Sheet: ticket máy CTS20 tạo mới / có ghi chú mới từ lượt trước → chưa có trên Sheet thì CHÈN dòng đúng vị trí theo ngày
//     báo lỗi (Sheet ghi "sắp theo ngày báo lỗi"; chèn hàng rồi viết lại STT + công thức F/G cả khối — không sắp lại dòng người nhập);
//     dòng đã có thì NỐI THÊM ghi chú còn thiếu vào "Hướng xử lý" (không sửa chữ cũ).
//  Hàm DB chưa áp → chỉ làm phần Sheet (1 + tô serial sai), log "chưa áp db/ticket/bot-dong-bo-cts20.sql — chỉ cập nhật Sheet".
//  Log chỉ ghi số đếm / mã ticket / số dòng — không tên khách, không SĐT.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const TAB_CT = 'Chi tiết máy', TAB_TS = 'Tần suất báo lỗi'
export const LOAI_MAC_DINH = 'Rò nước đáy'
const FILE_CH = fileURLToPath(new URL('../../kenh/ticket-sheet-cts20.json', import.meta.url))
const FILE_TT = join(homedir(), 'Bots', '.state', 'ticket-sheet-cts20.json')
export const CHUA_AP_DB = 'chưa áp db/ticket/bot-dong-bo-cts20.sql — chỉ cập nhật Sheet'
export const cauHinhCts20 = (f = FILE_CH) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { bat: false })

// ───────────── ngày ─────────────
/** 'YYYY-MM-DD' → số ngày kiểu Sheet (30/12/1899 = 0). */
export const soTuIso = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / 864e5) + 25569
export const isoTuSo = (n) => new Date((n - 25569) * 864e5).toISOString().slice(0, 10)
/** Thời điểm (timestamptz) → ngày giờ VN 'YYYY-MM-DD'. */
export const ngayVN = (ts) => new Date(Date.parse(ts) + 7 * 36e5).toISOString().slice(0, 10)
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const ddmmyyyy = (iso) => `${ddmm(iso)}/${iso.slice(0, 4)}`
/** Ô ngày trên Sheet (số hoặc chữ dd/mm/yyyy) → số ngày; trống / lạ → null. */
export function soNgay(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  const m = String(v ?? '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  return m ? soTuIso(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : null
}

// ───────────── serial ─────────────
// Dạng serial máy CTS20 trong installed_base / serial_registry (đo 09/11/2026: 297 serial CTS20NG, tất cả 20 ký tự):
// 1 chữ + 8 số + 3 chữ/số + 8 số, vd F00000266V9400030093, F00000446W7T00010123.
export const MAU_SERIAL = /^[A-Z]\d{8}[A-Z0-9]{3}\d{8}$/
export function kiemSerial(v) {
  const s = String(v ?? '').trim().toUpperCase().replace(/\s+/g, '')
  if (!s || /KHÔNG\s*CÓ|KHONG\s*CO|^\(?NONE\)?$|^[-—–]$/.test(s)) return { hop_le: false, serial: s, ly_do: 'không có serial' }
  if (MAU_SERIAL.test(s)) return { hop_le: true, serial: s }
  return { hop_le: false, serial: s, ly_do: s.length !== 20 ? `sai độ dài (${s.length} ký tự, chuẩn 20)` : 'sai dạng (chuẩn: 1 chữ + 8 số + 3 chữ/số + 8 số)' }
}
/** Khoảng cách sửa chữ (Levenshtein) — chặn thêm dòng trùng khi serial trên Sheet gõ lệch 1 ký tự. */
export function khoangCach(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let truoc = d[0]; d[0] = i
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, truoc + (a[i - 1] === b[j - 1] ? 0 : 1)); truoc = t }
  }
  return d[b.length]
}

// ───────────── ghi chú có ngày ─────────────
const RE_NGAY = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\s*[:：]\s*/
function ngayCuaMuc(m, ngayGoc) {
  const d = Number(m[1]), mo = Number(m[2])
  const goc = ngayGoc ?? new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10)
  let y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number(goc.slice(0, 4))
  const iso = (yy) => `${yy}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const hopLe = (s) => { const t = new Date(`${s}T00:00:00Z`); return !Number.isNaN(t.getTime()) && t.getUTCDate() === d && t.getUTCMonth() + 1 === mo }
  if (!hopLe(iso(y))) return null
  // không ghi năm: ghi chú sau ngày báo lỗi — sớm hơn ngày báo lỗi quá 60 ngày thì là năm sau (báo 12/2026, ghi "05/01" = 2027)
  if (!m[3] && Date.parse(iso(y)) < Date.parse(goc) - 60 * 864e5) y += 1
  return iso(y)
}
/**
 * Ô "Hướng xử lý" → [{ ngay: 'YYYY-MM-DD' | null, noi_dung }]. Mỗi mục bắt đầu bằng "dd/mm:" hoặc "dd/mm/yyyy:" (đầu dòng, hoặc sau
 * "|" / ";"); dòng không có ngày là phần tiếp của mục trước (chữ trước mục có ngày đầu tiên = mục không ngày).
 */
export function tachGhiChu(text, ngayGoc = null) {
  const muc = []
  for (const dong of String(text ?? '').split(/\r?\n/)) {
    for (const manh of dong.split(/\s*[|;]\s*(?=\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*[:：])/)) {
      const t = manh.trim(); if (!t) continue
      const m = t.match(RE_NGAY), ngay = m ? ngayCuaMuc(m, ngayGoc) : null
      if (ngay) muc.push({ ngay, noi_dung: t.slice(m[0].length).trim() })
      else if (muc.length) muc.at(-1).noi_dung = `${muc.at(-1).noi_dung}\n${t}`.trim()
      else muc.push({ ngay: null, noi_dung: t })
    }
  }
  return muc.filter((x) => x.noi_dung)
}
/** Mục ghi chú → nội dung lưu ở ticket_note ("dd/mm/yyyy: …", giống bot ticket Discord). */
export const ghiChuDb = (x) => (x.ngay ? `${ddmmyyyy(x.ngay)}: ${x.noi_dung}` : x.noi_dung)
/** So trùng ghi chú: bỏ ngày đầu, chữ thường, gộp khoảng trắng. */
// Ngày đầu ghi chú ở mọi dạng hai chiều sinh ra: "dd/mm", "dd/mm/yyyy", "Ngày dd/mm[/yyyy]", có thể có "+"/"-" đầu dòng.
// Cùng quy tắc với bot__chuan_ghi_chu trong db/ticket/bot-dong-bo-cts20-v2.sql.
const RE_DAU_NGAY = /^\s*[+•-]?\s*(?:ngày\s+)?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\s*[:：–-]?\s*/
export const chuanGhiChu = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(RE_DAU_NGAY, '').replace(/\s+/g, ' ').trim().replace(/[\s.,;:!?…]+$/, '')
/**
 * Ghi chú (dạng "dd/mm/yyyy: …") định gửi lên app → bỏ mục rỗng, mục đã có trên ticket (so chuẩn hoá), mục vốn TỪ APP xuống Sheet
 * (tuApp = dạng chuẩn hoá các dòng bot đã chép từ app), và mục trùng nhau trong chính danh sách.
 */
export function locGhiChuGui(gui, tren = [], tuApp = []) {
  const bo = new Set([...tren.map((n) => chuanGhiChu(n.noi_dung)), ...tuApp])
  return gui.filter((g) => { const c = chuanGhiChu(g); if (!c || bo.has(c)) return false; bo.add(c); return true })
}
/** Ngày → nhãn dòng trên Sheet: "dd/mm" hai chữ số; thêm "/yyyy" khi khác năm của ngày báo lỗi, hoặc sớm hơn ngày báo lỗi quá 60 ngày
 *  (đọc lại "dd/mm" không năm sẽ bị hiểu là năm sau — xem ngayCuaMuc). */
const nhanNgay = (ngay, ngayGoc) => {
  if (!ngayGoc) return ddmm(ngay)
  const khacNam = ngay.slice(0, 4) !== ngayGoc.slice(0, 4) || Date.parse(ngay) < Date.parse(ngayGoc) - 60 * 864e5
  return khacNam ? ddmmyyyy(ngay) : ddmm(ngay)
}
/** Ngày của ghi chú trên app: ngày đầu nội dung, không có thì ngày tạo (giờ VN). */
const ngayGhiChuApp = (n) => {
  const m = String(n.noi_dung).match(RE_NGAY), ngay = m ? ngayCuaMuc(m, ngayVN(n.created_at)) : null
  return ngay ? { ngay, chu: String(n.noi_dung).slice(m[0].length).trim() } : { ngay: ngayVN(n.created_at), chu: String(n.noi_dung).trim() }
}
/** Ghi chú trên app → một dòng trên Sheet "dd/mm: …" (ngayGoc = ngày báo lỗi của dòng, để biết khi nào ghi thêm năm). */
export function dongSheetTuGhiChu(n, ngayGoc = null) {
  const { ngay, chu: c } = ngayGhiChuApp(n)
  return `${nhanNgay(ngay, ngayGoc)}: ${c}`
}
/** Ngày của một dòng trên Sheet ("dd/mm: …", "dd/mm/yyyy: …"); không phải dòng có ngày → null. */
const ngayDong = (dong, ngayGoc) => { const m = String(dong).trim().match(RE_NGAY); return m ? ngayCuaMuc(m, ngayGoc) : null }
/** Ô → các khối: mỗi khối = một dòng có ngày + các dòng không ngày ngay sau nó; dòng không ngày ở đầu ô = khối đầu (ngay null). */
function khoiO(o, ngayGoc) {
  const khoi = []
  for (const dong of String(o ?? '').replace(/\s+$/, '').split('\n')) {
    if (dong === '' && !khoi.length) continue
    const ngay = ngayDong(dong, ngayGoc)
    if (ngay || !khoi.length) khoi.push({ ngay, dong: [dong] }); else khoi.at(-1).dong.push(dong)
  }
  return khoi
}
const noiKhoi = (khoi) => khoi.flatMap((k) => k.dong).join('\n')
/** Sắp lại ô theo ngày (ổn định): KHÔNG đổi chữ dòng nào; dòng không ngày đi theo dòng có ngày trước nó; khối đầu không ngày giữ ở đầu. */
export function sapXepO(o, ngayGoc) {
  const khoi = khoiO(o, ngayGoc)
  const dau = khoi[0] && !khoi[0].ngay ? [khoi.shift()] : []
  return noiKhoi([...dau, ...khoi.map((k, i) => ({ ...k, i })).sort((a, b) => (a.ngay < b.ngay ? -1 : a.ngay > b.ngay ? 1 : a.i - b.i))])
}
/** Chèn các dòng mới (đã có nhãn ngày) vào ô: mỗi dòng đặt NGAY SAU khối cuối cùng có ngày ≤ ngày của nó (không có → đầu ô, sau khối
 *  đầu không ngày; dòng không ngày → cuối ô). Dòng cũ giữ nguyên chữ và thứ tự. */
export function chenDongTheoNgay(o, moi, ngayGoc) {
  const khoi = khoiO(o, ngayGoc)
  for (const m of moi) {
    const ngay = ngayDong(String(m).split('\n')[0], ngayGoc), k = { ngay, dong: [m] }
    if (!ngay) { khoi.push(k); continue }
    let vt = -1
    khoi.forEach((x, i) => { if (x.ngay && x.ngay <= ngay) vt = i })
    if (vt < 0) vt = khoi[0] && !khoi[0].ngay ? 0 : -1
    khoi.splice(vt + 1, 0, k)
  }
  return noiKhoi(khoi)
}
/** Ghi chú gửi DB bản 3: "dd/mm/yyyy: …" → { noi_dung, ngay } (ngày đầu nội dung; không có → null). */
export const ghiChuCoNgay = (ds) => ds.map((g) => { const m = String(g).match(RE_NGAY); return { noi_dung: g, ngay: m ? ngayCuaMuc(m, null) : null } })
/** Ghi chú trên app chưa có trong ô "Hướng xử lý" → các dòng cần NỐI THÊM (chữ cũ giữ nguyên). */
export function ghiChuThieu(o, ghiChu, ngayGoc = null) {
  const co = new Set(tachGhiChu(o, ngayGoc).map((x) => chuanGhiChu(x.noi_dung))), ca = chuanGhiChu(String(o ?? '').replace(/\n/g, ' '))
  const ra = []
  for (const n of ghiChu ?? []) {
    const c = chuanGhiChu(n.noi_dung)
    if (!c || co.has(c) || ca.includes(c)) continue
    co.add(c); ra.push(dongSheetTuGhiChu(n, ngayGoc))
  }
  return ra
}

// ───────────── tab "Chi tiết máy" ─────────────
const cotChu = (i) => (i < 26 ? String.fromCharCode(65 + i) : cotChu(Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)))
export { cotChu }
const chu = (v) => String(v ?? '').trim()
const TIEU_DE = { stt: /^stt$/, khach: /^khách hàng/, serial: /^serial/, mua: /^ngày mua/, bao: /^ngày báo lỗi/, tg: /^thời gian chạy/,
  cach: /^cách lần/, tinh_trang: /^tình trạng/, huong: /^hướng xử lý/, loai: /^loại lỗi/, ma: /^mã ticket/ }
const CAN = ['stt', 'khach', 'serial', 'mua', 'bao', 'tg', 'cach', 'tinh_trang', 'huong']

/** values (đọc kiểu FORMULA) → { hang_td, cot: {khoá: chỉ số cột}, dong: [{ hang, ... }] } hoặc { loi }. */
export function docChiTiet(values) {
  const i0 = values.findIndex((r) => (r ?? []).some((c) => /^stt$/i.test(chu(c))) && (r ?? []).some((c) => /^serial/i.test(chu(c))))
  if (i0 < 0) return { loi: `tab "${TAB_CT}": không thấy hàng tiêu đề (STT … Serial)` }
  const cot = {}
  values[i0].forEach((c, i) => { const t = chu(c).toLowerCase(); for (const [k, re] of Object.entries(TIEU_DE)) if (cot[k] === undefined && re.test(t)) cot[k] = i })
  const thieu = CAN.filter((k) => cot[k] === undefined)
  if (thieu.length) return { loi: `tab "${TAB_CT}": thiếu cột ${thieu.join(', ')}` }
  const dong = []
  for (let i = i0 + 1; i < values.length; i++) {
    const r = values[i] ?? []
    if (!r.some((c) => chu(c) !== '')) break
    const g = (k) => (cot[k] === undefined ? '' : r[cot[k]] ?? '')
    dong.push({ hang: i + 1, r, stt: g('stt'), khach: chu(g('khach')), serial: chu(g('serial')), mua: soNgay(g('mua')), bao: soNgay(g('bao')),
      tg: g('tg'), cach: g('cach'), tinh_trang: chu(g('tinh_trang')), huong: String(g('huong') ?? ''), loai: chu(g('loai')), ma: chu(g('ma')).toUpperCase() })
  }
  return { hang_td: i0 + 1, cot, dong, so_cot_td: values[i0].length, tieu_de: chu(values[0]?.[0]) }
}

/**
 * Kế hoạch cấu trúc tab chi tiết → { loi } hoặc { o: [[hàng, cột, giá trị]], cot_moi: [chỉ số cột vừa thêm], dien_loai: n }.
 * Ô công thức F/G chỉ ghi đè khi đang trống / là công thức / "—"; chữ người gõ tay → dừng.
 */
export function keHoachChiTiet(values, ct) {
  const o = [], cotMoi = []
  let dienLoai = 0
  const cot = { ...ct.cot }
  const hd = values[ct.hang_td - 1] ?? []
  let tiep = Math.max(...Object.values(cot), hd.reduce((m, c, i) => (chu(c) ? i : m), -1)) + 1
  for (const [k, ten] of [['loai', 'Loại lỗi'], ['ma', 'Mã ticket']]) {
    if (cot[k] !== undefined) continue
    const c = tiep++
    const ban = [ct.hang_td, ...ct.dong.map((d) => d.hang)].filter((h) => chu(values[h - 1]?.[c]) !== '')
    if (ban.length) return { loi: `tab "${TAB_CT}": cột ${cotChu(c)} (định thêm "${ten}") đang có nội dung ở hàng ${ban.join(', ')} — bot không ghi đè` }
    cot[k] = c; cotMoi.push(c); o.push([ct.hang_td, c, ten])
    if (k === 'loai') for (const d of ct.dong) { o.push([d.hang, c, LOAI_MAC_DINH]); dienLoai++ }
  }
  const D = cotChu(cot.mua), E = cotChu(cot.bao)
  for (const [i, d] of ct.dong.entries()) {
    if (d.stt === '' || typeof d.stt === 'number') { if (d.stt !== i + 1) o.push([d.hang, cot.stt, i + 1]) }
    const F = `=IF(${D}${d.hang}="";"";ROUND((${E}${d.hang}-${D}${d.hang})/30,44;1))`
    const G = i === 0 ? '—' : `=${E}${d.hang}-${E}${d.hang - 1}`
    for (const [c, muon] of [[cot.tg, F], [cot.cach, G]]) {
      const hien = chu(d.r[c])
      if (hien === muon) continue
      if (hien !== '' && hien !== '—' && !hien.startsWith('=')) return { loi: `tab "${TAB_CT}": ô ${cotChu(c)}${d.hang} có chữ gõ tay (không phải công thức) — bot không ghi đè` }
      o.push([d.hang, c, muon])
    }
  }
  const td = chu(values[0]?.[0]), m = td.match(/^CHI TIẾT (\d+) MÁY/)
  if (m && Number(m[1]) !== ct.dong.length) o.push([1, 0, td.replace(/^CHI TIẾT \d+ MÁY/, `CHI TIẾT ${ct.dong.length} MÁY`)])
  return { o, cot, cot_moi: cotMoi, dien_loai: dienLoai }
}

/** Dòng có serial sai / không có → [{ hang, ly_do }]. */
export const serialSai = (ct) => ct.dong.map((d) => ({ hang: d.hang, ...kiemSerial(d.serial) })).filter((x) => !x.hop_le).map(({ hang, ly_do }) => ({ hang, ly_do }))

/** Vị trí chèn dòng mới (giữ thứ tự ngày báo lỗi tăng dần): hàng của dòng đầu tiên có ngày > bao; không có → sau dòng cuối. */
export function viTriChen(ct, bao) {
  const sau = ct.dong.find((d) => d.bao !== null && d.bao > bao)
  return sau ? sau.hang : (ct.dong.at(-1)?.hang ?? ct.hang_td) + 1
}

// ───────────── tab "Tần suất báo lỗi" ─────────────
const THANG_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const RE_THANG = /^[A-Z][a-z]{2} \d{4}\nTháng \d{1,2}\/\d{4}$/
export const NHAN_LOAI_TD = 'BY ISSUE TYPE\nSỐ CA THEO LOẠI LỖI', NHAN_LOAI_COT = ['Issue type\nLoại lỗi', 'Cases\nSố ca', 'Chart\nBiểu đồ']
export const CHUA_GHI_LOAI = '(Chưa ghi loại lỗi)'

/** Các tháng từ tháng báo lỗi đầu tiên tới tháng hiện tại: [{ y, m }]. */
export function cacThang(ct, homNay) {
  const ds = ct.dong.map((d) => d.bao).filter((x) => x !== null)
  const den = { y: Number(homNay.slice(0, 4)), m: Number(homNay.slice(5, 7)) }
  let t = ds.length ? (() => { const s = isoTuSo(Math.min(...ds)); return { y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)) } })() : den
  const ra = []
  while (t.y < den.y || (t.y === den.y && t.m <= den.m)) { ra.push(t); t = t.m === 12 ? { y: t.y + 1, m: 1 } : { y: t.y, m: t.m + 1 } }
  return ra
}
/** Loại lỗi đang có (nhiều ca trước) + "(Chưa ghi loại lỗi)" nếu có dòng trống loại. */
export function cacLoai(ct) {
  const dem = new Map(); let trong = 0
  for (const d of ct.dong) { if (d.bao === null) continue; if (!d.loai) trong++; else dem.set(d.loai, (dem.get(d.loai) ?? 0) + 1) }
  return [...[...dem].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi')).map(([k]) => k), ...(trong ? [CHUA_GHI_LOAI] : [])]
}

/**
 * values tab tần suất (FORMULA) + chi tiết đã đọc (có cột loai) → kế hoạch:
 *  { loi } | { chen: { truoc: hàng, so } } (thiếu chỗ: chèn hàng TRƯỚC hàng đó rồi gọi lại) |
 *  { o: [[hàng, cột, giá trị]], dinh_dang: null | {...}, bieu_do: { tu, den } }.
 * Vùng bot quản lý = từ hàng tháng đầu tiên tới trước hàng đầu tiên bot không nhận ra (đoạn chữ "→ …") — chữ lạ không bao giờ bị ghi đè.
 */
export function keHoachTanSuat(values, ct, homNay) {
  const s = (r, c) => chu(values[r - 1]?.[c])
  const n = values.length, o = []
  const muon = (r, c, v) => { if (s(r, c) !== chu(v)) o.push([r, c, v]) }
  const rE = `'${TAB_CT}'!$${cotChu(ct.cot.bao)}$${ct.hang_td + 1}:$${cotChu(ct.cot.bao)}`
  const rJ = `'${TAB_CT}'!$${cotChu(ct.cot.loai)}$${ct.hang_td + 1}:$${cotChu(ct.cot.loai)}`
  // C5 tổng số máy báo lỗi
  let hTong = 0
  for (let r = 1; r <= n; r++) if (/^Total reported units/.test(s(r, 1))) { hTong = r; break }
  if (!hTong) return { loi: `tab "${TAB_TS}": không thấy hàng "Total reported units"` }
  if (!s(hTong, 2).startsWith('=COUNT(')) return { loi: `tab "${TAB_TS}": ô C${hTong} không phải công thức COUNT — bot không ghi đè` }
  muon(hTong, 2, `=COUNT(${rE})`)
  // khối theo tháng
  let hTd = 0
  for (let r = 1; r <= n; r++) if (s(r, 1).includes('MONTHLY REPORTED ISSUES')) { hTd = r; break }
  if (!hTd || !/^Month/.test(s(hTd + 1, 1))) return { loi: `tab "${TAB_TS}": không thấy khối "MONTHLY REPORTED ISSUES"` }
  const dau = hTd + 2
  const ngoai = (r, ...cs) => cs.every((c) => s(r, c) === '')
  const vaiTroHien = []
  let r = dau, moc = null, trongLoai = false
  for (; r <= n; r++) {
    let v = null
    if ([0, 1, 2, 3, 4].every((c) => s(r, c) === '')) v = 'trong'
    else if (RE_THANG.test(s(r, 1)) && /^=COUNTIFS\(/.test(s(r, 2)) && ngoai(r, 0, 4)) v = 'thang'
    else if (/^Total\n/.test(s(r, 1)) && /^=SUM\(/.test(s(r, 2)) && ngoai(r, 0, 3, 4)) v = 'tong'
    else if (s(r, 1).includes('THEO LOẠI LỖI') && ngoai(r, 0, 2, 3, 4)) { v = 'loai_td'; trongLoai = true }
    else if (s(r, 1) === NHAN_LOAI_COT[0] && ngoai(r, 0, 4)) v = 'loai_cot'
    else if (trongLoai && s(r, 1) && /^=COUNTIFS?\('Chi tiết máy'!/.test(s(r, 2)) && ngoai(r, 0, 4) && (s(r, 3) === '' || /^=REPT\(/.test(s(r, 3)))) v = 'loai'
    if (!v) { moc = r; break }
    vaiTroHien.push(v)
  }
  const thang = cacThang(ct, homNay), loai = cacLoai(ct)
  const vaiTro = [...thang.map(() => 'thang'), 'tong', 'trong', 'loai_td', 'loai_cot', ...loai.map(() => 'loai'), 'trong']
  const coSan = moc === null ? Infinity : moc - dau
  if (coSan < vaiTro.length) return { chen: { truoc: moc, so: vaiTro.length - coSan } }
  const cuoi = moc === null ? dau + vaiTro.length - 1 : moc - 1
  let h = dau
  for (const t of thang) {
    const sau = t.m === 12 ? { y: t.y + 1, m: 1 } : { y: t.y, m: t.m + 1 }
    muon(h, 0, ''); muon(h, 1, `${THANG_EN[t.m - 1]} ${t.y}\nTháng ${t.m}/${t.y}`)
    muon(h, 2, `=COUNTIFS(${rE};">="&DATE(${t.y};${t.m};1);${rE};"<"&DATE(${sau.y};${sau.m};1))`); muon(h, 3, `=REPT("█";C${h})`); muon(h, 4, ''); h++
  }
  const hTongThang = h
  for (const [c, v] of ['', 'Total\nTổng số', `=SUM(C${dau}:C${dau + thang.length - 1})`, '', ''].entries()) muon(h, c, v)
  h++
  for (let c = 0; c < 5; c++) muon(h, c, ''); h++
  for (const [c, v] of ['', NHAN_LOAI_TD, '', '', ''].entries()) muon(h, c, v)
  const hLoaiTd = h++
  for (const [c, v] of ['', ...NHAN_LOAI_COT, ''].entries()) muon(h, c, v)
  h++
  for (const l of loai) {
    muon(h, 0, ''); muon(h, 1, l)
    muon(h, 2, l === CHUA_GHI_LOAI ? `=COUNTIFS(${rE};"<>";${rJ};"")` : `=COUNTIF(${rJ};B${h})`); muon(h, 3, `=REPT("█";C${h})`); muon(h, 4, ''); h++
  }
  for (; h <= cuoi; h++) for (let c = 0; c < 5; c++) muon(h, c, '')
  // định dạng: chỉ khi vai trò các hàng đổi (vd thêm tháng mới, thêm loại lỗi)
  const daiHien = [...vaiTroHien, ...Array(Math.max(0, cuoi - dau + 1 - vaiTroHien.length)).fill('trong')].slice(0, cuoi - dau + 1)
  const daiMoi = [...vaiTro, ...Array(Math.max(0, cuoi - dau + 1 - vaiTro.length)).fill('trong')]
  const dinhDang = JSON.stringify(daiHien) === JSON.stringify(daiMoi) ? null : {
    tu: dau, den: cuoi, vai_tro: daiMoi,
    mau: { thang: vaiTroHien[0] === 'thang' ? dau : hTd + 1, tong: dau + vaiTroHien.indexOf('tong'), td: hTd, cot: hTd + 1, trong: hTd - 1 },
    gop: [hLoaiTd],
  }
  if (dinhDang && !vaiTroHien.includes('tong')) dinhDang.mau.tong = hTd + 1
  // dòng phụ đề B2: "Period mm/yyyy – mm/yyyy | n units | Updated dd/mm/yyyy - Giai đoạn … | n máy | Cập nhật dd/mm/yyyy"
  const p1 = `${String(thang[0].m).padStart(2, '0')}/${thang[0].y}`, p2 = `${String(thang.at(-1).m).padStart(2, '0')}/${thang.at(-1).y}`
  const soMay = ct.dong.filter((d) => d.bao !== null).length
  const b2 = chu(values[1]?.[1]), m2 = b2.match(/^Period (\d{2}\/\d{4}) – (\d{2}\/\d{4}) \| (\d+) units \| Updated \d{2}\/\d{2}\/\d{4} - Giai đoạn/)
  if (m2 && (m2[1] !== p1 || m2[2] !== p2 || Number(m2[3]) !== soMay)) {
    const nay = ddmmyyyy(homNay)
    o.push([2, 1, `Period ${p1} – ${p2} | ${soMay} units | Updated ${nay} - Giai đoạn ${p1} – ${p2} | ${soMay} máy | Cập nhật ${nay}\n`])
  }
  return { o, dinh_dang: dinhDang, bieu_do: { tu: hTd + 1, den: hTongThang - 1 }, phu_de: !!m2 }
}

/** Biểu đồ theo tháng (miền bắt đầu ở hàng tiêu đề khối tháng, cột B) chưa phủ đủ các tháng → yêu cầu updateChartSpec. */
export function suaBieuDo(charts, sheetId, { tu, den }) {
  const rq = []
  for (const ch of charts ?? []) {
    const bc = ch.spec?.basicChart, src = bc?.domains?.[0]?.domain?.sourceRange?.sources?.[0]
    if (!src || src.sheetId !== sheetId || src.startColumnIndex !== 1 || src.startRowIndex !== tu - 1) continue
    const ss = bc.series?.[0]?.series?.sourceRange?.sources?.[0]
    if (src.endRowIndex === den && (!ss || ss.endRowIndex === den)) continue
    const spec = structuredClone(ch.spec)
    spec.basicChart.domains[0].domain.sourceRange.sources[0].endRowIndex = den
    for (const se of spec.basicChart.series ?? []) for (const x of se.series?.sourceRange?.sources ?? []) if (x.startRowIndex === tu - 1) x.endRowIndex = den
    rq.push({ updateChartSpec: { chartId: ch.chartId, spec } })
  }
  return rq
}

// ───────────── bảng song ngữ cuối tab tần suất ─────────────
const KHONG_SERIAL = '*(None)*\n*(Không có)*', CHUA_MUA = '*(Pending)*\n*(Chưa có)*', CHUA_RO = '*(Unknown)*\n*(Chưa rõ)*'
export function thoiGianChay(mua, bao) {
  if (mua === null || bao === null) return CHUA_RO
  const x = (Math.round(((bao - mua) / 30.44) * 10) / 10).toFixed(1)
  return `${x} months\n${x.replace('.', ',')} tháng`
}
const khoaSN = (khach, bao) => `${chu(khach).normalize('NFC').toLowerCase().replace(/\s+/g, ' ')}|${bao}`
/**
 * Dựng lại bảng "STT | Customer | Serial | Purchase | Report | Run time | Condition" từ các dòng chi tiết. Máy đã có trong bảng (khớp
 * tên khách + ngày báo lỗi) giữ nguyên tên + "Tình trạng ghi nhận" (bản dịch người viết); máy mới lấy tình trạng tiếng Việt.
 * → { loi } | { o, them: n, mau: hàng mẫu định dạng, hang_moi: [hàng], thua: n }
 */
export function keHoachSongNgu(values, ct) {
  const s = (r, c) => chu(values[r - 1]?.[c])
  let hs = 0
  for (let r = 1; r <= values.length; r++) if (s(r, 0) === 'STT' && /^Customer/.test(s(r, 1))) { hs = r; break }
  if (!hs) return { loi: `tab "${TAB_TS}": không thấy bảng song ngữ (STT | Customer …)` }
  const cu = []
  for (let r = hs + 1; r <= values.length && [0, 1, 2, 3, 4, 5, 6].some((c) => s(r, c) !== ''); r++) cu.push({ hang: r, v: values[r - 1] })
  const theoKhoa = new Map(cu.map((x) => [khoaSN(x.v[1], soNgay(x.v[4])), x.v]))
  const o = [], hangMoi = []
  for (const [i, d] of ct.dong.entries()) {
    const r = hs + 1 + i, cuR = theoKhoa.get(khoaSN(d.khach, d.bao))
    const sv = kiemSerial(d.serial)
    const muon = [i + 1, cuR ? cuR[1] : d.khach, sv.ly_do === 'không có serial' ? KHONG_SERIAL : d.serial, d.mua ?? CHUA_MUA, d.bao ?? '',
      thoiGianChay(d.mua, d.bao), cuR ? cuR[6] : (d.tinh_trang || '—')]
    if (i >= cu.length) {
      if ([0, 1, 2, 3, 4, 5, 6].some((c) => s(r, c) !== '')) return { loi: `tab "${TAB_TS}": hàng ${r} dưới bảng song ngữ có nội dung — bot không ghi đè` }
      hangMoi.push(r)
    }
    muon.forEach((v, c) => { if (chu(values[r - 1]?.[c]) !== chu(v)) o.push([r, c, v]) })
  }
  return { o, them: hangMoi.length, hang_moi: hangMoi, mau: cu.at(-1)?.hang ?? hs, thua: Math.max(0, cu.length - ct.dong.length) }
}

/**
 * Dòng Sheet có thể chính là máy của ticket dù serial khác: CHỈ dòng chưa có mã ticket mà serial SAI (thiếu / sai độ dài / sai dạng —
 * gõ nhầm) và lệch ≤1 ký tự so với serial ticket. Hai serial đúng dạng 20 ký tự cùng lô chỉ khác vài số cuối là HAI MÁY KHÁC NHAU
 * (vd …030041 và …030047) → không bao giờ coi là trùng.
 */
export function dongGanTrung(ct, serialTicket) {
  const st = kiemSerial(serialTicket)
  if (!st.serial) return null
  return ct.dong.find((x) => { const k = kiemSerial(x.serial); return !x.ma && !k.hop_le && k.serial && khoangCach(k.serial, st.serial) <= 1 }) ?? null
}

/** Ticket cùng serial (đúng dạng) với một dòng, ngày tạo (giờ VN) trong ±7 ngày của "Ngày báo lỗi" = cùng ca → dòng đó. */
export function dongCungCa(ct, t) {
  const st = kiemSerial(t.serial)
  if (!st.hop_le || !t.created_at) return null
  const ngay = soTuIso(ngayVN(t.created_at))
  return ct.dong.find((x) => x.bao !== null && kiemSerial(x.serial).serial === st.serial && Math.abs(x.bao - ngay) <= 7) ?? null
}

// ───────────── nối Sheet ↔ ticket ─────────────
const thoatRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Loại lỗi trên Sheet → loại ticket trên app (cấu hình "loai"), và ngược lại. */
export const loaiTicket = (loai, ch) => (ch.loai ?? {})[loai || LOAI_MAC_DINH] ?? (loai || LOAI_MAC_DINH)
export const loaiSheet = (tt, ch) => Object.entries(ch.loai ?? {}).find(([, v]) => v === tt)?.[0] ?? (tt || LOAI_MAC_DINH)
/** Mẫu tìm ticket có sẵn cùng loại lỗi (theo loại / mô tả). */
export const mauLoai = (loai, ch) => (ch.mau ?? {})[loai || LOAI_MAC_DINH] ?? thoatRegex(loaiTicket(loai, ch))

/** Dòng chi tiết (serial đúng dạng) → gói gửi bot_dong_bo_cts20_ghi. */
export function goiGhiTicket(d, ch, tranh = []) {
  const serial = kiemSerial(d.serial).serial, ngay = d.bao !== null ? isoTuSo(d.bao) : null
  return { khoa: `sheet-cts20:${serial}:${ngay ?? 'khong-ngay'}`, ...(d.ma ? { ticket_code: d.ma } : {}), serial,
    ticket_type: loaiTicket(d.loai, ch), mau: mauLoai(d.loai, ch), tranh, description: d.tinh_trang || '(Sheet CTS20 chưa ghi tình trạng)',
    ngay_tao: ngay, ghi_chu: tachGhiChu(d.huong, ngay).map(ghiChuDb), tac_gia: 'Sheet CTS20' }
}

/** Dấu của một dòng (bỏ "tranh" — đổi theo dòng khác) để lượt sau bỏ qua dòng không đổi. */
export const dauDong = (p) => JSON.stringify(Object.keys(p).filter((k) => k !== 'tranh').sort().map((k) => [k, p[k]]))

/** Ticket (từ bot_dong_bo_cts20_doc) → giá trị dòng mới trên tab chi tiết theo khoá cột. */
export function dongTuTicket(t, ch) {
  const bao = soTuIso(ngayVN(t.created_at))
  const moTa = String(t.description ?? '').split('\n').filter((x) => !/^\s*\[Bot\]/.test(x)).join('\n').trim()
  return { bao, gia_tri: { khach: t.ten_khach ?? '', serial: t.serial ?? '', mua: t.install_date ? soTuIso(String(t.install_date).slice(0, 10)) : '', bao,
    tinh_trang: moTa, huong: chenDongTheoNgay('', (t.ghi_chu ?? []).map((n) => dongSheetTuGhiChu(n, isoTuSo(bao))), isoTuSo(bao)), loai: loaiSheet(t.ticket_type, ch), ma: t.ticket_code } }
}
/** Ticket nên bỏ qua khi đưa lên Sheet lỗi (ticket thử / loại không phải lỗi máy). */
export const boQuaTicket = (t, ch) => String(t.description ?? '').startsWith('[THỬ') || (ch.loai_bo_qua ?? []).includes(t.ticket_type)
  || (ch.bo_qua_ticket ?? []).includes(t.ticket_code)                     // ticket dữ liệu thử (cấu hình bo_qua_ticket)

// ───────────── chạy một lượt ─────────────
const VANG = { red: 1, green: 1, blue: 0 }
const dinhDangNgay = (range) => ({ repeatCell: { range, cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } } }, fields: 'userEnteredFormat.numberFormat' } })
const laVang = (bg) => (bg?.red ?? 0) === 1 && (bg?.green ?? 0) === 1 && (bg?.blue ?? 0) === 0

/**
 * Một lượt. api = google.sheets v4; db = null | { coHam(), doc(tu, serials), ghi(p) }; tt = trạng thái lượt trước.
 * thu = true → không ghi gì, chỉ ghi lại việc sẽ làm. Trả { kq, tt }.
 */
export async function chayCts20({ ch, api, db = null, tt = {}, homNay = ngayVN(new Date().toISOString()), thu = false }) {
  const sid = ch.sheet
  const kq = { viec: [], canh_bao: [] }
  tt = tt.sheet === sid ? { ...tt } : { sheet: sid }
  tt.dau ??= {}
  const meta = async () => Object.fromEntries((await api.spreadsheets.get({ spreadsheetId: sid, fields: 'sheets(properties(sheetId,title),charts(chartId,spec))' }))
    .data.sheets.map((x) => [x.properties.title, { id: x.properties.sheetId, charts: x.charts ?? [] }]))
  const doc = async (tab) => (await api.spreadsheets.values.get({ spreadsheetId: sid, range: `'${tab}'!A1:Z`, valueRenderOption: 'FORMULA' })).data.values ?? []
  const ghiO = async (tab, o) => {
    if (!o.length) return
    if (thu) { kq.viec.push(`[thử] ghi ${o.length} ô tab ${tab}: ${o.map(([r, c]) => `${cotChu(c)}${r}`).join(' ')}`); return }
    const cong = o.filter(([, , v]) => typeof v === 'string' && v.startsWith('=')), tho = o.filter(([, , v]) => !(typeof v === 'string' && v.startsWith('=')))
    for (const [nhom, kieu] of [[tho, 'RAW'], [cong, 'USER_ENTERED']]) if (nhom.length) {
      await api.spreadsheets.values.batchUpdate({ spreadsheetId: sid, requestBody: { valueInputOption: kieu,
        data: nhom.map(([r, c, v]) => ({ range: `'${tab}'!${cotChu(c)}${r}`, values: [[v]] })) } })
    }
  }
  const bu = async (requests, mo) => {
    if (!requests.length) return
    if (thu) { kq.viec.push(`[thử] ${mo}: ${requests.map((x) => Object.keys(x)[0]).join(', ')}`); return }
    await api.spreadsheets.batchUpdate({ spreadsheetId: sid, requestBody: { requests } })
  }
  const vung = (id, r1, r2, c1, c2) => ({ sheetId: id, startRowIndex: r1 - 1, endRowIndex: r2, startColumnIndex: c1, endColumnIndex: c2 + 1 })

  let m = await meta()
  if (!m[TAB_CT] || !m[TAB_TS]) { kq.loi = `Sheet thiếu tab "${TAB_CT}" / "${TAB_TS}"`; return { kq, tt } }
  const idCT = m[TAB_CT].id, idTS = m[TAB_TS].id

  // 1) cấu trúc tab chi tiết
  let vCT = await doc(TAB_CT), ct = docChiTiet(vCT)
  if (ct.loi) { kq.loi = ct.loi; return { kq, tt } }
  const kh = keHoachChiTiet(vCT, ct)
  if (kh.loi) { kq.loi = kh.loi; return { kq, tt } }
  if (kh.cot_moi.length) {
    const cuoiTd = Math.min(...kh.cot_moi) - 1, hCuoi = ct.dong.at(-1)?.hang ?? ct.hang_td
    await bu([
      { copyPaste: { source: vung(idCT, ct.hang_td, ct.hang_td, cuoiTd, cuoiTd), destination: vung(idCT, ct.hang_td, ct.hang_td, Math.min(...kh.cot_moi), Math.max(...kh.cot_moi)), pasteType: 'PASTE_FORMAT' } },
      ...(hCuoi > ct.hang_td ? [{ copyPaste: { source: vung(idCT, ct.hang_td + 1, hCuoi, cuoiTd, cuoiTd), destination: vung(idCT, ct.hang_td + 1, hCuoi, Math.min(...kh.cot_moi), Math.max(...kh.cot_moi)), pasteType: 'PASTE_FORMAT' } }] : []),
      ...kh.cot_moi.map((c) => ({ updateDimensionProperties: { range: { sheetId: idCT, dimension: 'COLUMNS', startIndex: c, endIndex: c + 1 }, properties: { pixelSize: 140 }, fields: 'pixelSize' } })),
    ], 'định dạng cột mới')
    kq.viec.push(`thêm cột ${kh.cot_moi.map(cotChu).join(', ')} (Loại lỗi / Mã ticket) tab ${TAB_CT}`)
  }
  if (kh.dien_loai) kq.viec.push(`ghi Loại lỗi "${LOAI_MAC_DINH}" cho ${kh.dien_loai} dòng có sẵn`)
  await ghiO(TAB_CT, kh.o)
  if (kh.o.length && !thu) { vCT = await doc(TAB_CT); ct = docChiTiet(vCT) }
  else ct = { ...ct, cot: kh.cot, dong: ct.dong.map((d) => (kh.dien_loai && !d.loai ? { ...d, loai: LOAI_MAC_DINH } : d)) }   // chạy thử: coi như đã ghi

  // 2) + 3) đồng bộ với ticket trên app
  let coHam = false, v2 = false, v3 = false
  if (db) {
    try { const h = await db.coHam(); coHam = typeof h === 'object' ? !!h?.co : !!h; v2 = typeof h === 'object' ? !!h?.v2 : false; v3 = v2 && !!h?.v3 }
    catch (e) { kq.canh_bao.push(`DB: ${String(e.message).slice(0, 120)}`) }
  }
  if (!coHam) kq.chua_ap_db = true
  else {
    const dem = { tao: 0, noi: 0, ghi_chu_app: 0, ma_ghi: 0, dong_moi: 0, ghi_chu_sheet: 0 }
    tt.tu_app ??= {}
    // Đọc MỘT lần mọi ticket CTS20 kèm ghi chú (để lọc ghi chú đã có) — thay đổi từ lượt trước lọc theo mốc ở dưới.
    const moc = tt.moc ?? (ch.tu ? `${ch.tu}T00:00:00+07:00` : '1970-01-01T00:00:00Z')
    const r = await db.doc('1970-01-01T00:00:00Z', [])
    const ghiChuCua = new Map((r.doi ?? []).map((t) => [t.ticket_code, t.ghi_chu ?? []]))
    const boQua = new Set(ch.bo_qua_ticket ?? [])
    const maTrenSheet = new Map(ct.dong.filter((d) => d.ma).map((d) => [d.ma, d.hang]))
    const oMa = []
    let chuaV2 = 0
    for (const d of ct.dong) {
      if (!kiemSerial(d.serial).hop_le || boQua.has(d.ma)) continue        // dòng của ticket thử: không gửi gì
      if (!v2 && !d.ma) { chuaV2++; continue }                            // bản 1 có thể tạo ticket trùng → chỉ đồng bộ dòng đã có mã
      const p = goiGhiTicket(d, ch, [...new Set([...maTrenSheet.keys(), ...boQua])].filter((x) => x !== d.ma))
      p.cho_tao = v2
      if (d.ma) p.ghi_chu = locGhiChuGui(p.ghi_chu, ghiChuCua.get(d.ma) ?? [], tt.tu_app[d.ma] ?? [])
      if (v3) p.ghi_chu = ghiChuCoNgay(p.ghi_chu)                          // bản 3: created_at = ngày của ghi chú
      const dau = dauDong(p)
      if (d.ma && tt.dau[p.khoa] === dau) continue                       // dòng không đổi từ lượt trước
      if (thu) { kq.viec.push(`[thử] nối ticket dòng ${d.hang}${d.ma ? ` (${d.ma})` : ''}, gửi ${p.ghi_chu.length} ghi chú`); continue }
      const r = await db.ghi(p)
      if (r.loi === 'khong_tao') { kq.canh_bao.push(`dòng ${d.hang}: không có ticket cùng serial ±7 ngày, DB không cho tạo`); continue }
      if (r.loi) { kq.canh_bao.push(`dòng ${d.hang}: mã ${r.ticket_code} không có trên app`); continue }
      if (boQua.has(r.ticket_code)) { kq.canh_bao.push(`dòng ${d.hang}: DB trả ticket bỏ qua ${r.ticket_code} — không ghi mã`); continue }
      if (r.moi) dem.tao++; else if (!d.ma) dem.noi++
      dem.ghi_chu_app += r.them_ghi_chu
      if (r.moi || !d.ma) kq.viec.push(`dòng ${d.hang} → ${r.ticket_code} (${r.lien_ket})`)
      if (d.ma !== r.ticket_code) { oMa.push([d.hang, ct.cot.ma, r.ticket_code]); maTrenSheet.set(r.ticket_code, d.hang); dem.ma_ghi++ }
      tt.dau[p.khoa] = dauDong({ ...p, ticket_code: r.ticket_code })
    }
    if (chuaV2) kq.canh_bao.push(`chưa áp db/ticket/bot-dong-bo-cts20-v2.sql — bỏ qua ${chuaV2} dòng chưa có mã ticket (không tạo / nối ticket mới)`)
    await ghiO(TAB_CT, oMa)
    if (oMa.length) { vCT = await doc(TAB_CT); ct = docChiTiet(vCT) }
    // ticket → Sheet: ticket tạo mới / có ghi chú mới từ mốc
    const doi = (r.doi ?? []).filter((t) => Date.parse(t.created_at) >= Date.parse(moc) || (t.ghi_chu ?? []).some((n) => Date.parse(n.created_at) >= Date.parse(moc)))
    const theoMa = new Map(ct.dong.filter((d) => d.ma).map((d) => [d.ma, d]))
    const ctSo = { ...ct, dong: ct.dong.filter((d) => !boQua.has(d.ma)) }         // so trùng: bỏ dòng của ticket thử
    tt.bao_huy ??= []
    const oNoi = [], moi = []
    const ghiNguon = (code, ds) => { tt.tu_app[code] = [...new Set([...(tt.tu_app[code] ?? []), ...ds.map((n) => chuanGhiChu(n.noi_dung)).filter(Boolean)])] }
    for (const t of doi) {
      if (boQuaTicket(t, ch)) continue
      const d = theoMa.get(t.ticket_code)
      if (t.state === 'Cancel') {                                           // Cancel: không thêm dòng; dòng đã nối giữ nguyên, báo một lần
        if (d && !tt.bao_huy.includes(t.ticket_code)) { kq.canh_bao.push(`${t.ticket_code} (dòng ${d.hang}) đã Cancel trên app — dòng giữ nguyên`); if (!thu) tt.bao_huy.push(t.ticket_code) }
        continue
      }
      if (d) {
        const them = ghiChuThieu(d.huong, t.ghi_chu, d.bao !== null ? isoTuSo(d.bao) : null)
        if (them.length) {
          const goc = d.bao !== null ? isoTuSo(d.bao) : null
          oNoi.push([d.hang, ct.cot.huong, chenDongTheoNgay(d.huong, them, goc)]); dem.ghi_chu_sheet += them.length
          if (!thu) ghiNguon(t.ticket_code, (t.ghi_chu ?? []).filter((n) => them.includes(dongSheetTuGhiChu(n, goc))))
        }
        continue
      }
      const ca = dongCungCa(ctSo, t)
      if (ca) { kq.canh_bao.push(`${t.ticket_code}: cùng serial, ngày tạo ±7 ngày với dòng ${ca.hang}${ca.ma ? ` (${ca.ma})` : ''} — ticket trùng ca, không thêm dòng`); continue }
      const gan = dongGanTrung(ctSo, t.serial)
      if (gan) { kq.canh_bao.push(`${t.ticket_code}: có thể trùng dòng ${gan.hang} (serial trên Sheet sai dạng, lệch ≤1 ký tự, chưa có mã ticket) — không thêm dòng`); continue }
      moi.push(t)
    }
    if (thu) { if (oNoi.length || moi.length) kq.viec.push(`[thử] nối ghi chú ${oNoi.length} dòng, thêm ${moi.length} dòng: ${moi.map((t) => t.ticket_code).join(' ')}`) }
    else {
      await ghiO(TAB_CT, oNoi)
      for (const t of moi) {
        vCT = await doc(TAB_CT); ct = docChiTiet(vCT)
        const { bao, gia_tri } = dongTuTicket(t, ch)
        const h = viTriChen(ct, bao), mau = ct.dong.at(-1)?.hang ?? ct.hang_td + 1
        const mauSau = mau >= h ? mau + 1 : mau, maxC = Math.max(...Object.values(ct.cot))
        await bu([{ insertDimension: { range: { sheetId: idCT, dimension: 'ROWS', startIndex: h - 1, endIndex: h }, inheritFromBefore: h - 1 > ct.hang_td } },
          ...(ct.dong.length ? [{ copyPaste: { source: vung(idCT, mauSau, mauSau, 0, maxC), destination: vung(idCT, h, h, 0, maxC), pasteType: 'PASTE_FORMAT' } }] : []),
          dinhDangNgay(vung(idCT, h, h, ct.cot.mua, ct.cot.mua)), dinhDangNgay(vung(idCT, h, h, ct.cot.bao, ct.cot.bao))], 'chèn dòng')
        await ghiO(TAB_CT, Object.entries(gia_tri).filter(([k]) => ct.cot[k] !== undefined).map(([k, v]) => [h, ct.cot[k], v]))
        ghiNguon(t.ticket_code, t.ghi_chu ?? [])
        dem.dong_moi++; kq.viec.push(`thêm dòng ${h} ← ${t.ticket_code}`)
      }
      if (moi.length) {                                                     // STT + công thức F/G sau khi chèn
        vCT = await doc(TAB_CT); ct = docChiTiet(vCT)
        const k2 = keHoachChiTiet(vCT, ct)
        if (k2.loi) kq.canh_bao.push(k2.loi); else await ghiO(TAB_CT, k2.o)
      }
      if (oNoi.length || moi.length) { vCT = await doc(TAB_CT); ct = docChiTiet(vCT) }
      tt.moc = r.luc
    }
    kq.dong_bo = dem
  }

  // tô vàng ô serial sai / bỏ tô khi đã sửa
  const sai = serialSai(ct)
  if (sai.length) kq.serial_sai = sai
  if (ct.dong.length) {
    const h1 = ct.dong[0].hang, h2 = ct.dong.at(-1).hang, cs = ct.cot.serial
    const g = await api.spreadsheets.get({ spreadsheetId: sid, ranges: [`'${TAB_CT}'!${cotChu(cs - 1)}${h1}:${cotChu(cs)}${h2}`], fields: 'sheets(data(rowData(values(userEnteredFormat(backgroundColor)))))' })
    const rows = g.data.sheets?.[0]?.data?.[0]?.rowData ?? []
    const rq = []
    for (const d of ct.dong) {
      const v = rows[d.hang - h1]?.values ?? [], nen = v[1]?.userEnteredFormat?.backgroundColor, ben = v[0]?.userEnteredFormat?.backgroundColor
      const hl = kiemSerial(d.serial).hop_le
      if (!hl && !laVang(nen)) rq.push([d.hang, VANG])
      else if (hl && laVang(nen)) rq.push([d.hang, ben ?? { red: 1, green: 1, blue: 1 }])
    }
    await bu(rq.map(([h, mau]) => ({ repeatCell: { range: vung(idCT, h, h, cs, cs), cell: { userEnteredFormat: { backgroundColor: mau } }, fields: 'userEnteredFormat.backgroundColor' } })), 'tô ô serial')
    if (rq.length) kq.viec.push(`tô/bỏ tô ô serial hàng ${rq.map(([h]) => h).join(', ')}`)
  }

  // 4) tab tần suất
  let vTS = await doc(TAB_TS), ts = keHoachTanSuat(vTS, ct, homNay)
  if (ts.chen) {
    await bu([{ insertDimension: { range: { sheetId: idTS, dimension: 'ROWS', startIndex: ts.chen.truoc - 1, endIndex: ts.chen.truoc - 1 + ts.chen.so }, inheritFromBefore: true } }], 'chèn hàng tab tần suất')
    kq.viec.push(`chèn ${ts.chen.so} hàng trước hàng ${ts.chen.truoc} tab ${TAB_TS}`)
    if (thu) ts = { loi: '[thử] dừng phần tần suất sau bước chèn hàng' }
    else { vTS = await doc(TAB_TS); ts = keHoachTanSuat(vTS, ct, homNay) }
  }
  if (ts.loi || ts.chen) kq.canh_bao.push(ts.loi ?? 'tab tần suất: vẫn thiếu chỗ sau khi chèn')
  else {
    if (ts.dinh_dang) {
      const dd = ts.dinh_dang, rq = [{ unmergeCells: { range: vung(idTS, dd.tu, dd.den, 1, 3) } }]
      const chep = (tu, den) => rq.push({ copyPaste: { source: vung(idTS, tu, tu, 0, 4), destination: vung(idTS, den, den, 0, 4), pasteType: 'PASTE_FORMAT' } })
      const hTong = dd.tu + dd.vai_tro.indexOf('tong')
      chep(dd.mau.tong, hTong)                                                // hàng Tổng trước: hàng mẫu cũ có thể bị ghi đè sau
      dd.vai_tro.forEach((v, i) => {
        const h = dd.tu + i
        if (v === 'tong') return
        chep({ thang: dd.mau.thang, loai: dd.mau.thang, loai_td: dd.mau.td, loai_cot: dd.mau.cot, trong: dd.mau.trong }[v], h)
      })
      for (const h of dd.gop) rq.push({ mergeCells: { range: vung(idTS, h, h, 1, 3), mergeType: 'MERGE_ALL' } })
      await bu(rq, 'định dạng khối tháng / loại lỗi')
      kq.viec.push(`dựng lại khối tháng + "Theo loại lỗi" hàng ${dd.tu}–${dd.den} tab ${TAB_TS}`)
    }
    if (ts.o.length) kq.viec.push(`tab ${TAB_TS}: ghi ${ts.o.length} ô (${ts.o.map(([r, c]) => `${cotChu(c)}${r}`).join(' ')})`)
    await ghiO(TAB_TS, ts.o)
    if (!ts.phu_de) kq.canh_bao.push(`tab ${TAB_TS}: ô B2 không đúng mẫu "Period … | n units | Updated …" — không cập nhật`)
    m = thu ? m : await meta()
    const rqBd = suaBieuDo(m[TAB_TS].charts, idTS, ts.bieu_do)
    await bu(rqBd, 'nối lại vùng biểu đồ')
    if (rqBd.length) kq.viec.push(`biểu đồ theo tháng: vùng B${ts.bieu_do.tu}:C${ts.bieu_do.den}`)
    // 5) bảng song ngữ
    if (!thu && (ts.o.length || ts.dinh_dang)) vTS = await doc(TAB_TS)
    const sn = keHoachSongNgu(vTS, ct)
    if (sn.loi) kq.canh_bao.push(sn.loi)
    else {
      // định dạng theo dòng cuối bảng + ép ô ngày D:E dạng dd/mm/yyyy (dòng mẫu có thể là chữ "*(Pending)*" không mang định dạng ngày)
      if (sn.hang_moi.length) await bu(sn.hang_moi.flatMap((h) => [{ copyPaste: { source: vung(idTS, sn.mau, sn.mau, 0, 6), destination: vung(idTS, h, h, 0, 6), pasteType: 'PASTE_FORMAT' } },
        dinhDangNgay(vung(idTS, h, h, 3, 4))]), 'định dạng dòng song ngữ mới')
      await ghiO(TAB_TS, sn.o)
      if (sn.o.length) kq.viec.push(`bảng song ngữ: ${sn.o.length} ô, thêm ${sn.them} dòng`)
      if (sn.thua) kq.canh_bao.push(`bảng song ngữ dư ${sn.thua} dòng so với chi tiết — bot không xoá`)
    }
  }
  tt.lan_cuoi = new Date().toISOString()
  return { kq, tt }
}

/** Sắp lại một lần ô "Hướng xử lý" theo ngày cho các dòng có serial được chọn → [{ hang, cot, cu, moi }] (chỉ ô đổi; kiểm đủ dòng chữ). */
export function keHoachSapXep(ct, serials) {
  const chon = new Set(serials.map((x) => kiemSerial(x).serial))
  const ra = []
  for (const d of ct.dong) {
    if (!chon.has(kiemSerial(d.serial).serial) || !d.huong.trim()) continue
    const moi = sapXepO(d.huong, d.bao !== null ? isoTuSo(d.bao) : null)
    const a = d.huong.replace(/\s+$/, '').split('\n').filter((x) => x !== '').sort(), b = moi.split('\n').filter((x) => x !== '').sort()
    if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`dòng ${d.hang}: sắp xếp làm đổi chữ — dừng`)
    if (moi !== d.huong.replace(/\s+$/, '')) ra.push({ hang: d.hang, cot: ct.cot.huong, cu: d.huong, moi })
  }
  return ra
}

// ───────────── kết nối thật + vòng định kỳ ─────────────
const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((x) => [x[1], x[2].trim().replace(/^"|"$/g, '')])) : {})

/** Google Sheets bằng OAuth sẵn của bot (admin/bo-may token.json = ai@gwt.vn, quyền sửa Sheet CTS20), mỗi lệnh tối đa 60 s. */
export async function sheetsApiCts20() {
  const admin = fileURLToPath(new URL('..', import.meta.url))
  for (const [k, f] of [['GOOGLE_OAUTH_CREDENTIALS_JSON', 'credentials.json'], ['GOOGLE_OAUTH_TOKEN_JSON', 'token.json']]) {
    const p = join(admin, 'bo-may', f); if (!process.env[k] && existsSync(p)) process.env[k] = readFileSync(p, 'utf8')
  }
  const { google } = await import('googleapis')
  const { getAuthClient } = await import('../bo-may/lib/google-auth.mjs')
  return google.sheets({ version: 'v4', auth: getAuthClient(), timeout: 60_000 })
}

/** DB app (role kho_bot_serial): kiểm hàm đã áp chưa, đọc, ghi. */
export async function ketNoiCts20() {
  const url = env(join(homedir(), 'Bots', '.secrets', 'kho-bot-serial.env')).KHO_BOT_SERIAL_DB_URL
  if (!url) throw new Error('Thiếu KHO_BOT_SERIAL_DB_URL')
  const { default: pg } = await import('../../shopee/node_modules/pg/lib/index.js')
  const { cauHinhSsl } = await import('../../shopee/tri-thuc.mjs')
  const q = async (sql, a) => { const c = new pg.Client({ connectionString: url, ssl: cauHinhSsl().ssl, connectionTimeoutMillis: 15_000, query_timeout: 30_000, keepAlive: true }); await c.connect(); try { return (await c.query(sql, a)).rows } finally { await c.end() } }
  return {
    // co = có hàm bản 1; v2 = đã áp bot-dong-bo-cts20-v2.sql (nối ±7 ngày, so ghi chú chuẩn hoá) — chỉ khi đó bot mới cho tạo ticket.
    // v3 = bot_dong_bo_cts20_phien_ban() ≥ 3 (bot-dong-bo-cts20-v3.sql: ghi chú có ngày → created_at đúng ngày).
    coHam: async () => {
      const h = (await q(`select to_regprocedure('public.bot_dong_bo_cts20_doc(timestamptz,text[])') is not null
        and to_regprocedure('public.bot_dong_bo_cts20_ghi(jsonb)') is not null as co,
        to_regprocedure('public.bot_dong_bo_cts20_phien_ban()') is not null as v2`))[0]
      return { ...h, v3: h.v2 ? (await q('select public.bot_dong_bo_cts20_phien_ban() v'))[0].v >= 3 : false }
    },
    doc: async (tu, serials) => (await q('select bot_dong_bo_cts20_doc($1, $2) r', [tu, serials]))[0].r,
    // Ghi phải mở giao dịch READ WRITE: role của bot mặc định read-only (09/11: "cannot execute INSERT in a read-only transaction").
    ghi: async (p) => {
      const c = new pg.Client({ connectionString: url, ssl: cauHinhSsl().ssl, connectionTimeoutMillis: 15_000, query_timeout: 30_000, keepAlive: true }); await c.connect()
      try {
        await c.query('begin read write')
        const r = (await c.query('select bot_dong_bo_cts20_ghi($1::jsonb) r', [JSON.stringify(p)])).rows[0].r
        await c.query('commit'); return r
      } catch (e) { await c.query('rollback').catch(() => {}); throw e } finally { await c.end() }
    },
  }
}

export const docTT = (f = FILE_TT) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {})
export const luuTT = (tt, f = FILE_TT) => { const tam = `${f}.tam`; writeFileSync(tam, JSON.stringify(tt, null, 1)); renameSync(tam, f) }

/** Gọi từ vòng nx-chay mỗi lượt: tới hạn (ch.phut, mặc định 10) thì chạy một lượt → { kq } ; chưa tới hạn / tắt → null. */
export async function chayDinhKy({ ch = cauHinhCts20(), ketNoi = globalThis } = {}) {
  if (!ch.bat || !ch.sheet) return null
  const tt = docTT()
  if (tt.sheet === ch.sheet && tt.lan_cuoi && Date.now() - Date.parse(tt.lan_cuoi) < (ch.phut ?? 10) * 60e3 - 15e3) return null
  ketNoi.__cts20Api ??= await sheetsApiCts20()
  if (!ketNoi.__cts20Db) { try { ketNoi.__cts20Db = await ketNoiCts20() } catch { ketNoi.__cts20Db = null } }
  const { kq, tt: moi } = await chayCts20({ ch, api: ketNoi.__cts20Api, db: ketNoi.__cts20Db, tt })
  if (!kq.loi) luuTT(moi); else luuTT({ ...tt, sheet: ch.sheet, lan_cuoi: new Date().toISOString() })
  return kq
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const [viec, ...a] = process.argv.slice(2)
  if (viec === 'sap-xep-huong') {
    // MỘT LẦN (09/11/2026): sắp lại theo ngày ô "Hướng xử lý" các dòng có serial cho trước. Sao lưu ô cũ vào file --sao trước khi ghi.
    const ch = cauHinhCts20(), thu = a.includes('--thu'), sao = a.includes('--sao') ? a[a.indexOf('--sao') + 1] : null
    const serials = a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--sao')
    ;(async () => {
      const api = await sheetsApiCts20()
      const v = (await api.spreadsheets.values.get({ spreadsheetId: ch.sheet, range: `'${TAB_CT}'!A1:Z`, valueRenderOption: 'FORMULA' })).data.values ?? []
      const ct = docChiTiet(v); if (ct.loi) throw new Error(ct.loi)
      const k = keHoachSapXep(ct, serials)
      console.log(JSON.stringify(k.map((x) => ({ o: `${cotChu(x.cot)}${x.hang}`, so_dong: x.moi.split('\n').length })), null, 1))
      if (thu || !k.length) return
      if (!sao) throw new Error('thiếu --sao <file> (sao lưu ô cũ trước khi ghi)')
      writeFileSync(sao, JSON.stringify({ luc: new Date().toISOString(), sheet: ch.sheet, tab: TAB_CT, o: k.map((x) => ({ o: `${cotChu(x.cot)}${x.hang}`, cu: x.cu, moi: x.moi })) }, null, 1))
      await api.spreadsheets.values.batchUpdate({ spreadsheetId: ch.sheet, requestBody: { valueInputOption: 'RAW', data: k.map((x) => ({ range: `'${TAB_CT}'!${cotChu(x.cot)}${x.hang}`, values: [[x.moi]] })) } })
      console.log(`đã sắp ${k.length} ô; sao lưu: ${sao}`)
    })().catch((e) => { console.error(String(e?.message ?? e)); process.exit(1) })
  } else if (viec !== 'chay-mot-lan') { console.error('dùng: node admin/ticket/sheet-cts20.mjs chay-mot-lan [--thu] [--khong-db] | sap-xep-huong <serial…> [--thu] --sao <file>'); process.exit(2) }
  else {
  const ch = cauHinhCts20(), thu = a.includes('--thu')
  if (!ch.sheet) { console.error('kenh/ticket-sheet-cts20.json thiếu "sheet"'); process.exit(2) }
  ;(async () => {
    let db = null
    if (!a.includes('--khong-db')) { try { db = await ketNoiCts20() } catch (e) { console.error('không nối được DB:', String(e.message).slice(0, 120)) } }
    const { kq, tt } = await chayCts20({ ch, api: await sheetsApiCts20(), db, tt: docTT(), thu })
    if (kq.chua_ap_db) console.log(CHUA_AP_DB)
    console.log(JSON.stringify(kq, null, 1))
    if (!thu && !kq.loi) luuTT(tt)
  })().catch((e) => { console.error(String(e?.message ?? e).replace(/(key|token|secret)["'=:\s]+[^\s"',}]+/gi, '$1=***')); process.exit(1) })
  }
}

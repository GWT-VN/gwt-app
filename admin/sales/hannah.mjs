// ĐƠN HANNAH OLALA (HO) → báo Discord + ghi sổ GWT Sales Tracking (chị Trang giao 16/11/2026, mục 3.1 doc việc AI team;
// Hiệp chốt 19/11/2026: báo ở kênh ghi nhận doanh thu, "ĐÃ GIAO" → đã giao (máy cần lắp: chờ lắp), Hiền dán link file mỗi tháng).
//
//  * Mỗi tháng HO gửi 1–2 file Google Sheet vào nhóm Zalo "GE Water x HO FB". Hiền dán link vào tab HANNAH_FILE của sổ Sales
//    (cột A Tháng MM/YYYY, cột B Link). Bot đọc file của tháng này + tháng trước (đơn cuối tháng còn đổi tình trạng).
//    Ngày 3 hằng tháng chưa có link tháng mới → nhắc một lần.
//  * Mã đơn HO mới (kể cả CHƯA XỬ LÝ) → MỘT tin "Đơn Hannah Olala mới" (mỗi mã một lần).
//  * Đơn từ ĐANG ĐÓNG GÓI trở đi → thêm dòng vào DON_POU (lọc tổng → DON_POE), Kênh KOL · HANNAH, Mã đơn đối tác = mã HO.
//    CHƯA XỬ LÝ / YÊU CẦU HỦY không ghi. Khoá chống trùng = mã HO (cả trên sổ lẫn trong bộ nhớ bot).
//  * Đơn Hiền đã nhập tay (khớp mã HO, hoặc cùng SĐT + kênh HANNAH + chưa có mã HO, ngày gần nhau): CHỈ điền mã HO còn trống,
//    lệch tình trạng / máy → cảnh báo một lần, KHÔNG sửa.
//  * Dòng bot tự ghi: HO đổi tình trạng / có mã vận đơn → bot cập nhật ô đó NẾU ô vẫn là giá trị bot ghi lần trước (hoặc trống);
//    người đã sửa tay → chỉ cảnh báo.
// Chạy trong vòng thường trực của bot kho (admin/kho/nx-chay.mjs theo-doi), mỗi ~15 phút. Cấu hình: kenh/hannah.json.
// Hàm thuần ở trên (test được), IO ở dưới.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { boDau, chuanSdt, docTab, vungGhi, ngaySerial, oNgay, TRUONG_DON } from './ghi-sheet.mjs'
import { urlSheet } from '../chung/link-sheet.mjs'

export const TAB_FILE = 'HANNAH_FILE'
export const TAB_GHI = ['DON_POU', 'DON_POE', 'DON_OTHERS']
const CHU_TAB = { DON_POE: 'E', DON_POU: 'U', DON_OTHERS: 'O' }
export const TT_GHI = ['DANG DONG GOI', 'DANG GIAO', 'DA GIAO', 'HOAN HANG']   // bỏ dấu; CHƯA XỬ LÝ + YÊU CẦU HỦY không ghi

// ---------------------------------------------------------------- Đọc file HO
/** Cột file HO → khoá. So bằng chữ bỏ dấu, "bắt đầu bằng" (tiêu đề HO có xuống dòng "BRAND INPUT\nTình trạng lên đơn"). */
const COT_HO = [
  ['ngay', 'ngay dat hang'], ['ten', 'ten nguoi nhan'], ['sdt', 'so dien thoai'], ['duong', 'shipping street'],
  ['phuong', 'phuong/xa'], ['quan', 'quan/huyen'], ['tinh', 'tinh/tp'], ['tt_toan', 'phuong thuc thanh toan'],
  ['ma', 'ma don hang'], ['ten_sp', 'ten san pham'], ['sl', 'so luong'], ['gia', 'gia san pham'], ['giam', 'so tien giam'],
  ['ghi_chu', 'ghi chu'], ['gmv_sau', 'gmv sau voucher'], ['trang_thai', 'brand input tinh trang'],
  ['van_don', 'brand input ma van don'], ['note_brand', 'brand input note'], ['cs_note', 'cs note'],
]
export const soHO = (v) => { const s = String(v ?? '').replace(/[^\d-]/g, ''); return s ? Number(s) : 0 }
/** "05/11/2026 09:28:00" → { iso: '2026-11-05', gio: '09:28' }. */
export function ngayHO(v) {
  const m = String(v ?? '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/)
  if (!m) return { iso: '', gio: '' }
  return { iso: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, gio: m[4] ? `${m[4].padStart(2, '0')}:${m[5]}` : '' }
}

/** values của tab ORDER (từ A1) → [đơn] gộp theo mã HO (mỗi sản phẩm một dòng trên file). */
export function docFileHO(values) {
  const iTd = values.slice(0, 6).findIndex((r) => (r ?? []).some((x) => boDau(x) === 'ma don hang'))
  if (iTd < 0) throw new Error('file HO không có cột "Mã đơn hàng" ở 6 dòng đầu')
  const td = values[iTd].map(boDau), c = {}
  for (const [k, ten] of COT_HO) { const i = td.findIndex((x) => x === ten || x.startsWith(ten)); if (i >= 0) c[k] = i }
  const don = new Map()
  for (const r of values.slice(iTd + 1)) {
    const g = (k) => (c[k] === undefined ? '' : String(r?.[c[k]] ?? '').trim())
    const ma = g('ma'); if (!/^HO\d+/i.test(ma)) continue
    const sl = soHO(g('sl')) || 1, gmvSau = soHO(g('gmv_sau')) || (soHO(g('gia')) * sl - soHO(g('giam')))
    if (!don.has(ma)) {
      const n = ngayHO(g('ngay'))
      don.set(ma, { ma, ngay: n.iso, gio: n.gio, ten: g('ten'), sdt: chuanSdt(g('sdt')), tinh: g('tinh'),
        dia_chi: [g('duong'), g('phuong'), g('quan')].filter(Boolean).join(', '), tt_toan: g('tt_toan'), ghi_chu: g('ghi_chu'),
        trang_thai: g('trang_thai').toUpperCase(), van_don: g('van_don'), note_brand: g('note_brand'), cs_note: g('cs_note'), dong: [] })
    }
    const d = don.get(ma)
    d.dong.push({ ten_sp: g('ten_sp'), sl, gia: Math.round(gmvSau / sl), tien: gmvSau })
    for (const k of ['trang_thai', 'van_don', 'note_brand', 'cs_note']) if (!d[k] && g(k)) d[k] = k === 'trang_thai' ? g(k).toUpperCase() : g(k)
  }
  return [...don.values()]
}

// ---------------------------------------------------------------- Quy đổi sang sổ Sales
/** Tên sản phẩm HO → { ma (Mã SP trên sổ), tab, lap (máy cần lắp), ten (tên gọn để báo) }. Không nhận ra → ma ''. */
const MAY = [
  [/WH30A\s*ECO/, 'WH30AECO', 'DON_POE', true, 'GE WH30A ECO'], [/WH30A/, 'WH30A', 'DON_POE', true, 'GE WH30A'],
  [/WH15A\s*ECO/, 'WH15AECO', 'DON_POE', true, 'GE WH15A ECO'], [/WH15A/, 'WH15A', 'DON_POE', true, 'GE WH15A'],
  [/CTS20/, 'CTS20NG', 'DON_POU', true, 'GE CTS20'], [/CTD50/, 'CTD50NG', 'DON_POU', false, 'GE CTD50'],
  [/GN610/, 'GPUN-4000XEN-G', 'DON_POU', true, 'GE GN610'], [/GN620/, 'GTUN-5800EN-G', 'DON_POU', true, 'GE GN620'],
  [/DN810/, 'GTUN-8500XDS-G', 'DON_POU', true, 'GE DN810'], [/USH10/, 'GTUN-8600HP-G', 'DON_POU', true, 'GE USH10'],
  [/\bB04\b/, 'GEUT-50B04-G', 'DON_POU', false, 'GE B04'],
]
export function maySP(tenSp) {
  const t = boDau(tenSp).toUpperCase()
  if (/CTS10/.test(t)) {
    const ma = /\bDEN\b|BLACK/.test(t) ? 'CTS10NB' : /\bTRANG\b|WHITE/.test(t) ? 'CTS10NW' : ''
    return { ma, tab: 'DON_POU', lap: false, ten: 'GE CTS10', mo_ho: !ma }
  }
  for (const [re, ma, tab, lap, ten] of MAY) if (re.test(t)) return { ma, tab, lap, ten }
  return { ma: '', tab: 'DON_OTHERS', lap: false, ten: String(tenSp).slice(0, 60) }
}

/** Tình trạng HO → "Tình trạng hàng" trên sổ (DM_TTHANG). null = không ghi. ĐÃ GIAO: máy cần lắp → chờ lắp; còn lại → hoàn thành. */
export function tinhTrangSo(ttHO, canLap) {
  switch (boDau(ttHO).toUpperCase()) {
    case 'DANG DONG GOI': return 'Chuẩn bị hàng'
    case 'DANG GIAO': return 'Đang giao'
    case 'DA GIAO': return canLap ? 'Đã giao chờ lắp' : 'Hoàn thành (Không lắp)'
    case 'HOAN HANG': return 'Hoàn hàng'
    default: return null
  }
}
export const canGhi = (d) => TT_GHI.includes(boDau(d.trang_thai).toUpperCase())
const ttToan = (s) => (/cod|khi giao/i.test(boDau(s)) ? 'COD' : /chuyen khoan|bank/i.test(boDau(s)) ? 'Chuyển khoản' : s)

/** Đơn HO → { tab, truong (khoá TRUONG_DON), dong [{ ma, sl, gia, vat }], may[], canh_bao[] }. */
export function phangHO(d) {
  const may = d.dong.map((x) => maySP(x.ten_sp))
  const tab = may.some((m) => m.tab === 'DON_POE') ? 'DON_POE' : may.some((m) => m.tab === 'DON_POU') ? 'DON_POU' : 'DON_OTHERS'
  const canLap = may.some((m) => m.lap)
  const ghiChu = [d.ghi_chu, d.note_brand && `HO: ${d.note_brand}`, ...d.dong.filter((_, i) => !may[i].ma).map((x) => `SP HO: ${x.ten_sp}`), `[Bot] từ file Hannah Olala${d.file ? ` ${nhanFile(d.file)}` : ''}`]
  const truong = {
    partner_order_code: d.ma, order_date: ngaySerial(d.ngay), kenh: 'KOL', kenh_chi_tiet: 'HANNAH', customer_name: d.ten, phone: d.sdt,
    address: d.dia_chi, province: d.tinh, status: tinhTrangSo(d.trang_thai, canLap) ?? '', note: ghiChu.filter(Boolean).join(' · '),
    shipping_code: d.van_don, payment_method: ttToan(d.tt_toan),
  }
  const canhBao = d.dong.flatMap((x, i) => (may[i].mo_ho ? [`${d.ma}: CTS10 không ghi màu → để trống Mã SP, cần điền CTS10NB/CTS10NW`]
    : !may[i].ma ? [`${d.ma}: không nhận ra máy "${x.ten_sp}" → để trống Mã SP`] : []))
  return { tab, truong, dong: d.dong.map((x, i) => ({ ma: may[i].ma, sl: x.sl, gia: x.gia, vat: 0.08 })), may, can_lap: canLap, canh_bao: canhBao }
}

/** Mã nội bộ kế tiếp cho ngày + tab: 261115-U001… (khuôn nextSeqCode của app). */
export function maKeTiep(maCo, isoNgay, tab) {
  const tienTo = `${isoNgay.slice(2).replace(/-/g, '')}-${CHU_TAB[tab] ?? 'O'}`
  let max = 0
  for (const m of maCo) { const k = String(m ?? '').match(new RegExp(`^${tienTo}(\\d+)$`)); if (k) max = Math.max(max, Number(k[1])) }
  return `${tienTo}${String(max + 1).padStart(3, '0')}`
}

/** Tìm đơn HO trên các tab đã đọc. → { tab, hang: [số dòng], ma_noi_bo, cach: 'ma' | 'sdt' } | null. */
export function timTrenSo(d, bang) {
  for (const [tab, b] of Object.entries(bang)) {
    const c = b.cot; if (c.partner_order_code === undefined) continue
    const hang = []
    for (let i = 1; i < b.values.length; i++) if (String(b.values[i]?.[c.partner_order_code] ?? '').trim().toUpperCase() === d.ma.toUpperCase()) hang.push(i + 1)
    if (hang.length) return { tab, hang, ma_noi_bo: String(b.values[hang[0] - 1]?.[c._ma ?? 0] ?? ''), cach: 'ma' }
  }
  if (!d.sdt) return null
  const ngayD = Date.parse(d.ngay)
  for (const [tab, b] of Object.entries(bang)) {
    const c = b.cot
    for (let i = 1; i < b.values.length; i++) {
      const r = b.values[i] ?? []
      if (chuanSdt(r[c.phone]) !== d.sdt || boDau(r[c.kenh_chi_tiet]) !== 'hannah' || String(r[c.partner_order_code] ?? '').trim()) continue
      const ngayR = typeof r[c.order_date] === 'number' ? Date.UTC(1899, 11, 30) + r[c.order_date] * 864e5 : Date.parse(ngayHO(r[c.order_date]).iso)
      if (Number.isFinite(ngayD) && Number.isFinite(ngayR) && Math.abs(ngayR - ngayD) > 20 * 864e5) continue
      const ma = String(r[c._ma ?? 0] ?? '').trim()
      const hang = ma ? (b.dong.get(ma) ?? [i + 1]) : [i + 1]
      return { tab, hang, ma_noi_bo: ma, cach: 'sdt' }
    }
  }
  return null
}

// ---------------------------------------------------------------- Tin Discord
const ngu = (ms) => new Promise((ok) => setTimeout(ok, ms))
const tien = (n) => `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0))}đ`
const ngayVN = (iso) => (iso ? iso.split('-').reverse().join('/') : '')
export function tinDonMoi(d, file) {
  const may = d.dong.map((x) => `• ${maySP(x.ten_sp).ten} × ${x.sl} · ${tien(x.tien)}`)
  return [
    `🛒 **Đơn Hannah Olala mới** · ${d.ma}`,
    [`${ngayVN(d.ngay)}${d.gio ? ` ${d.gio}` : ''}`, d.ten, d.sdt, d.tinh].filter(Boolean).join(' · '),
    ...may,
    `Thanh toán: ${ttToan(d.tt_toan) || '—'} · Tình trạng trên file HO: ${d.trang_thai || 'chưa điền'}`,
    d.ghi_chu && `Ghi chú khách: ${d.ghi_chu}`,
    `📊 [Mở file HO ${nhanFile(file)}](<${file.url}>)`,
  ].filter(Boolean).join('\n')
}

// ---------------------------------------------------------------- Lượt chạy
const GOC = dirname(dirname(dirname(fileURLToPath(import.meta.url))))
const FILE_CH = join(GOC, 'kenh', 'hannah.json')
const FILE_TT = join(homedir(), 'Bots', '.state', 'hannah.json')
export const cauHinhHannah = () => (existsSync(FILE_CH) ? JSON.parse(readFileSync(FILE_CH, 'utf8')) : { bat: false })
const docTT = () => (existsSync(FILE_TT) ? JSON.parse(readFileSync(FILE_TT, 'utf8')) : null)
function luuTT(o) { const tam = `${FILE_TT}.tam`; writeFileSync(tam, JSON.stringify(o)); renameSync(tam, FILE_TT) }
export const idSheet = (link) => String(link ?? '').match(/\/d\/([A-Za-z0-9_-]{20,})/)?.[1] ?? (/^[A-Za-z0-9_-]{30,}$/.test(String(link ?? '').trim()) ? String(link).trim() : '')
const thangVN = (d) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]))
  return { thang: `${p.month}/${p.year}`, ngay: Number(p.day), iso: `${p.year}-${p.month}-${p.day}`, gio: Number(p.hour) }
}
/** "11/2026", "T11/2026", "Tháng 11.2026", "1/2027" → "MM/YYYY"; không nhận ra → '' */
const chuanThang = (s) => { const m = String(s ?? '').match(/(\d{1,2})\s*[/.-]\s*(\d{4})/); return m ? `${m[1].padStart(2, '0')}/${m[2]}` : '' }
/** Nhãn file để đối soát: "11/2026 · GE ORDER MIX". */
export const nhanFile = (f) => [f?.thang, f?.camp].filter(Boolean).join(' · ')
/**
 * Hàng tab HANNAH_FILE (Tháng | Tên campaign | Link | Ghi chú — tìm cột theo tiêu đề; một tháng nhiều campaign = nhiều dòng)
 * → các file cần đọc: MỌI dòng tháng này; dòng tháng trước chỉ trong `ngay_ra_thang_cu` ngày đầu tháng (mặc định 5),
 * mỗi ngày một lần (daRaCu = hôm nay đã rà rồi). Cột Tháng trống hết → lấy 2 dòng có link cuối cùng.
 */
export function fileCanDoc(values, bayGio = new Date(), { ngayRaCu = 5, daRaCu = false } = {}) {
  const { thang, ngay } = thangVN(bayGio)
  const [m, y] = thang.split('/').map(Number), truoc = `${String(m === 1 ? 12 : m - 1).padStart(2, '0')}/${m === 1 ? y - 1 : y}`
  const td = (values[0] ?? []).map((x) => boDau(String(x ?? '')).toLowerCase())
  const cot = (re, mac) => { const i = td.findIndex((x) => re.test(x)); return i < 0 ? mac : i }
  const cT = cot(/thang/, 0), cL = cot(/link|file/, 1), cC = cot(/camp/, -1)
  const ds = values.slice(1).map((r) => ({ thang: chuanThang(r?.[cT]), camp: cC < 0 ? '' : String(r?.[cC] ?? '').trim(), id: idSheet(r?.[cL]) })).filter((x) => x.id)
  const raCu = ngay <= ngayRaCu && !daRaCu
  const chon = ds.filter((x) => x.thang === thang || (raCu && x.thang === truoc))
  const out = (ds.some((x) => x.thang) ? chon : ds.slice(-2)).map((x) => ({ ...x, url: urlSheet(x.id) }))
  return { files: out, co_thang_nay: ds.some((x) => x.thang === thang), thang, ra_cu: out.some((x) => x.thang === truoc) }
}
/** Khung giờ quét (giờ VN, mặc định 9h, 11h, 15h, 17h — giờ gọi được khách) → khoá "2026-11-20 9h", ngoài khung → null. */
export function khungQuet(ch, bayGio = new Date()) {
  const { iso, gio } = thangVN(bayGio)
  return (ch?.gio_quet ?? [9, 11, 15, 17]).map(Number).includes(gio) ? `${iso} ${gio}h` : null
}
/** Khung giờ này đã chạy xong chưa (nhớ trong file trạng thái → vòng bot khởi động lại giữa giờ cũng không chạy lặp). */
export const denLuot = (ch, bayGio = new Date(), doc = docTT) => { const k = khungQuet(ch, bayGio); return k && doc()?.luot_xong !== k ? k : null }

/**
 * Một lượt. io: { docVung(sheetId, range, render?) → values, tabDau(sheetId) → tên tab đơn, ghi(sheetId, data, cotNgay),
 * themDong(sheetId, tab, dòng cuối cần có) }. gui(noiDung, kenh?) gửi Discord. Trả { bao, ghi, dien_ma, cap_nhat, canh_bao, loi }.
 */
export async function chayHannah({ ch = cauHinhHannah(), io, gui, doc = docTT, luu = luuTT, bayGio = new Date(), luot = null } = {}) {
  const kq = { bao: [], ghi: [], dien_ma: [], cap_nhat: [], canh_bao: [], loi: [] }
  let tt = doc()
  if (!tt || tt.sheet_dich !== ch.sheet_dich) tt = { khoi_tao: null, sheet_dich: ch.sheet_dich, da_bao: {}, don: {}, nhac: '', da_canh_bao: {} }
  // 19/11/2026: lượt gửi 10 tin liền bị Discord chặn 429 → cả lượt dừng, bộ nhớ chưa lưu → lượt sau gửi lặp + chưa ghi sổ.
  // Giờ: giãn tin, gặp 429 chờ retry_after rồi thử lại; gửi hỏng hẳn thì ghi lỗi, KHÔNG dừng lượt; lưu bộ nhớ ngay sau mỗi việc.
  const gian = ch.cach_tin_ms ?? 1500
  let lucGui = 0
  const guiAnToan = async (noiDung) => {
    for (let lan = 0; lan < 4; lan++) {
      const cho = lucGui + gian - Date.now(); if (cho > 0) await ngu(cho)
      try { await gui(noiDung); lucGui = Date.now(); return true } catch (e) {
        lucGui = Date.now()
        const m = String(e?.message ?? e), sau = Number(m.match(/"retry_after":\s*([\d.]+)/)?.[1])
        if (!/429/.test(m) || lan === 3) { kq.loi.push(`gửi Discord: ${m.slice(0, 120)}`); return false }
        await ngu(Math.ceil((Number.isFinite(sau) ? sau : 2) * 1000) + 500)
      }
    }
    return false
  }
  const ghiNho = () => { try { luu(tt) } catch {} }
  // 1) Danh sách file
  let vFile = []
  try { vFile = await io.docVung(ch.sheet_link, `'${TAB_FILE}'!A1:F80`) } catch (e) {
    if (!/Unable to parse range|not found/i.test(String(e?.message))) throw e      // chưa có tab → coi như chưa có link nào
  }
  const homNay = thangVN(bayGio).iso
  const { files, co_thang_nay, thang, ra_cu } = fileCanDoc(vFile, bayGio, { ngayRaCu: ch.ngay_ra_thang_cu ?? 5, daRaCu: tt.ra_cu === homNay })
  if (!co_thang_nay && thangVN(bayGio).ngay >= (ch.ngay_nhac ?? 3) && tt.nhac !== thang) {
    if (await guiAnToan(`📎 Chưa có link file đơn Hannah Olala tháng ${thang}. Khi HO gửi file trong nhóm Zalo, dán link vào tab **${TAB_FILE}** của sổ Sales (một dòng mỗi campaign: tháng ${thang} · tên campaign · link).\n📊 [Mở sổ Sales](<${urlSheet(ch.sheet_link)}>)`)) { tt.nhac = thang; ghiNho() }
  }
  // 2) Đọc các file HO
  const donHO = []
  let loiCu = false
  for (const f of files) {
    try { const tab = await io.tabDau(f.id); donHO.push(...docFileHO(await io.docVung(f.id, `'${tab}'!A1:Z`)).map((d) => ({ ...d, file: f }))) }
    catch (e) { if (f.thang !== thang) loiCu = true; kq.loi.push(`file HO ${nhanFile(f) || f.id}: ${String(e?.message ?? e).slice(0, 160)}`) }
  }
  const lanDau = !tt.khoi_tao
  // 3) Báo đơn mới (lần đầu: chỉ ghi nhớ, trừ khi cấu hình bao_don_cu)
  for (const d of donHO) {
    if (tt.da_bao[d.ma]) continue
    if (!lanDau || ch.bao_don_cu) { if (!(await guiAnToan(tinDonMoi(d, d.file)))) continue; kq.bao.push(d.ma) }   // gửi hỏng → lượt sau gửi lại
    tt.da_bao[d.ma] = new Date().toISOString(); ghiNho()
  }
  // 4) Ghi sổ
  const canXet = donHO.filter((d) => canGhi(d) || tt.don[d.ma])
  if (canXet.length) {
    const bang = {}
    for (const tab of TAB_GHI) bang[tab] = docTab(await io.docVung(ch.sheet_dich, `'${tab}'!A1:AZ`, 'UNFORMATTED_VALUE'))
    const canhBao = (khoa, chu) => { if (!tt.da_canh_bao[khoa]) { tt.da_canh_bao[khoa] = 1; kq.canh_bao.push(chu) } }
    for (const d of canXet) {
      const p = phangHO(d), nho = tt.don[d.ma]
      const thay = timTrenSo(d, bang)
      const ttSo = tinhTrangSo(d.trang_thai, p.can_lap)
      if (!thay) {
        if (!canGhi(d)) continue                                       // đã ghi rồi mà dòng bị xoá tay + HO huỷ → thôi
        if (nho?.nguon === 'bot') { canhBao(`mat:${d.ma}`, `⚠️ ${d.ma}: bot đã ghi vào ${nho.tab} (${nho.ma_noi_bo}) nhưng không còn thấy trên sổ — không ghi lại, cần xem tay.`); continue }
        const b = bang[p.tab]
        const ma = maKeTiep([...b.dong.keys()], d.ngay || new Date().toISOString().slice(0, 10), p.tab)
        const tu = b.cuoi + 1, data = []
        p.dong.forEach((sp, i) => {
          const o = []; const dat = (k, v) => { if (b.cot[k] !== undefined) o[b.cot[k]] = v }
          dat('_ma', ma); dat('_thang', d.ngay.slice(0, 7))
          for (const [k] of TRUONG_DON) if (k in p.truong) dat(k, p.truong[k])
          dat('ma', sp.ma); dat('sl', sp.sl); dat('gia', sp.gia); dat('vat', sp.vat)
          data.push(...vungGhi(p.tab, tu + i, o))
        })
        await io.themDong(ch.sheet_dich, p.tab, tu + p.dong.length - 1)
        await io.ghi(ch.sheet_dich, data, new Set(TRUONG_DON.filter(([, , k]) => k === 'd').map(([k]) => b.cot[k]).filter((i) => i !== undefined)))
        for (let i = 0; i < p.dong.length; i++) b.values[tu - 1 + i] ??= []    // giữ chỗ để đơn sau trong cùng lượt không đè
        b.dong.set(ma, p.dong.map((_, i) => tu + i)); b.cuoi = tu + p.dong.length - 1
        tt.don[d.ma] = { nguon: 'bot', tab: p.tab, ma_noi_bo: ma, tt: p.truong.status, vd: p.truong.shipping_code }
        kq.ghi.push({ ho: d.ma, file: nhanFile(d.file), tab: p.tab, ma, dong: `${tu}${p.dong.length > 1 ? `–${tu + p.dong.length - 1}` : ''}`, khach: d.ten }); ghiNho()
        p.canh_bao.forEach((x) => canhBao(`sp:${x}`, `⚠️ ${x}`))
        continue
      }
      const b = bang[thay.tab], c = b.cot, r0 = b.values[thay.hang[0] - 1] ?? []
      if (thay.cach === 'sdt') {                                         // đơn Hiền nhập tay, chưa có mã HO → điền mã HO
        const data = thay.hang.flatMap((h) => { const o = []; o[c.partner_order_code] = d.ma; return vungGhi(thay.tab, h, o) })
        await io.ghi(ch.sheet_dich, data, new Set())
        thay.hang.forEach((h) => { (b.values[h - 1] ??= [])[c.partner_order_code] = d.ma })
        kq.dien_ma.push({ ho: d.ma, tab: thay.tab, ma: thay.ma_noi_bo, khach: r0[c.customer_name] }); ghiNho()
      }
      if (!nho) tt.don[d.ma] = { nguon: 'tay', tab: thay.tab, ma_noi_bo: thay.ma_noi_bo }
      const n = tt.don[d.ma], ttHien = String(r0[c.status] ?? '').trim(), vdHien = String(r0[c.shipping_code] ?? '').trim()
      if (n.nguon === 'bot') {                                           // dòng bot ghi: theo HO nếu ô chưa bị sửa tay
        const data = []
        if (ttSo && ttSo !== n.tt) {
          if (!ttHien || ttHien === n.tt) { thay.hang.forEach((h) => { const o = []; o[c.status] = ttSo; data.push(...vungGhi(thay.tab, h, o)) }); kq.cap_nhat.push(`${d.ma} (${n.ma_noi_bo}): ${n.tt || 'trống'} → ${ttSo}`); n.tt = ttSo }
          else canhBao(`tt:${d.ma}:${ttSo}`, `⚠️ ${d.ma} (${n.ma_noi_bo}): HO đổi sang ${d.trang_thai}, sổ đang "${ttHien}" (đã sửa tay) — bot không đè.`)
        }
        if (d.van_don && d.van_don !== n.vd && c.shipping_code !== undefined) {
          if (!vdHien || vdHien === n.vd) { thay.hang.forEach((h) => { const o = []; o[c.shipping_code] = d.van_don; data.push(...vungGhi(thay.tab, h, o)) }); kq.cap_nhat.push(`${d.ma} (${n.ma_noi_bo}): mã vận đơn ${d.van_don}`); n.vd = d.van_don }
        }
        if (data.length) { await io.ghi(ch.sheet_dich, data, new Set()); ghiNho() }
        if (!canGhi(d)) canhBao(`huy:${d.ma}`, `⚠️ ${d.ma} (${n.ma_noi_bo}): trên file HO giờ là "${d.trang_thai}" — bot không tự huỷ dòng, cần xem tay.`)
      } else {                                                           // dòng nhập tay: chỉ so, không sửa
        if (ttSo && ttHien && ttHien !== ttSo) canhBao(`tt:${d.ma}:${ttSo}:${ttHien}`, `ℹ️ ${d.ma} (${thay.ma_noi_bo}, ${r0[c.customer_name] ?? ''}): file HO "${d.trang_thai}", sổ đang "${ttHien}" — Hiền xem cập nhật.`)
        const maSo = thay.hang.map((h) => String(b.values[h - 1]?.[c.ma] ?? '').trim()).filter(Boolean)
        const maHO = p.dong.map((x) => x.ma).filter(Boolean)
        if (maHO.length && maSo.length && maHO.some((m) => !maSo.includes(m))) canhBao(`sp:${d.ma}:${maHO}:${maSo}`, `ℹ️ ${d.ma} (${thay.ma_noi_bo}): file HO ghi ${p.may.map((m) => m.ten).join(', ')}, sổ ghi ${maSo.join(', ')}${d.note_brand ? ` (HO note: ${d.note_brand})` : ''}.`)
      }
    }
  }
  if (lanDau) tt.khoi_tao = new Date().toISOString()
  if (ra_cu && !loiCu) tt.ra_cu = homNay                                 // file tháng trước: mỗi ngày rà một lần (đọc lỗi → khung sau rà lại)
  if (luot) tt.luot_xong = luot
  // 5) Một tin tổng kết lượt có ghi / cảnh báo
  if (kq.ghi.length || kq.dien_ma.length || kq.cap_nhat.length || kq.canh_bao.length || kq.loi.length) {
    const dong = [
      ...kq.ghi.map((g) => `📝 Ghi ${g.ho}${g.file ? ` (${g.file})` : ''} → ${g.tab} dòng ${g.dong} (${g.ma}) · ${g.khach}`),
      ...kq.dien_ma.map((g) => `🔗 Điền mã ${g.ho} vào đơn nhập tay ${g.ma} (${g.tab}) · ${g.khach}`),
      ...kq.cap_nhat.map((x) => `🔄 ${x}`), ...kq.canh_bao, ...kq.loi.map((x) => `❌ ${x}`),
    ]
    // Tin dài (nhiều đơn) → chia khúc < 1900 ký tự
    const khuc = [`**Đơn Hannah Olala → sổ Sales**`]
    for (const x of [...dong, `📊 [Mở sổ Sales](<${urlSheet(ch.sheet_dich)}>)`]) {
      if ((khuc.at(-1) + '\n' + x).length > 1900) khuc.push(x); else khuc[khuc.length - 1] += '\n' + x
    }
    for (const k of khuc) await guiAnToan(k)
  }
  luu(tt)
  return kq
}

// ---------------------------------------------------------------- IO thật
export async function ioThat(api) {
  const o = { timeout: 30000 }
  return {
    docVung: async (id, range, render = 'FORMATTED_VALUE') => (await api.spreadsheets.values.get({ spreadsheetId: id, range, valueRenderOption: render }, o)).data.values ?? [],
    tabDau: async (id) => {
      const s = (await api.spreadsheets.get({ spreadsheetId: id, fields: 'sheets(properties(title))' }, o)).data.sheets.map((x) => x.properties.title)
      return s.find((t) => boDau(t) === 'order') ?? s[0]
    },
    themDong: async (id, tab, can) => {
      const m = (await api.spreadsheets.get({ spreadsheetId: id, fields: 'sheets(properties(sheetId,title,gridProperties(rowCount)))' }, o)).data.sheets.map((x) => x.properties).find((x) => x.title === tab)
      if (m && can > m.gridProperties.rowCount) await api.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ appendDimension: { sheetId: m.sheetId, dimension: 'ROWS', length: can - m.gridProperties.rowCount + 50 } }] } }, o)
    },
    ghi: async (id, data, cotNgay) => {
      if (!data.length) return
      await api.spreadsheets.values.batchUpdate({ spreadsheetId: id, requestBody: { valueInputOption: 'RAW', data } }, o)
      const oN = oNgay(data, cotNgay); if (!oN.length) return
      const m = Object.fromEntries((await api.spreadsheets.get({ spreadsheetId: id, fields: 'sheets(properties(sheetId,title))' }, o)).data.sheets.map((x) => [x.properties.title, x.properties.sheetId]))
      await api.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: oN.map(([tab, r, c]) => ({ repeatCell: {
        range: { sheetId: m[tab], startRowIndex: r - 1, endRowIndex: r, startColumnIndex: c, endColumnIndex: c + 1 },
        cell: { userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } } }, fields: 'userEnteredFormat.numberFormat' } })) } }, o)
    },
  }
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  // Chạy tay: node admin/sales/hannah.mjs [--thu]   (--thu: không gửi Discord, không lưu bộ nhớ, in tin ra màn hình; VẪN ghi sổ đích)
  const thu = process.argv.includes('--thu')
  const { sheetsApi, guiDiscordKenh } = await import('./ghi-sheet.mjs')
  const ch = cauHinhHannah()
  const envF = join(homedir(), '.claude', 'channels', 'discord', '.env')
  const token = existsSync(envF) ? readFileSync(envF, 'utf8').match(/DISCORD_BOT_TOKEN=(.+)/)?.[1]?.trim() : ''
  const gui = thu ? async (s) => console.log(`--- tin ---\n${s}`) : guiDiscordKenh(token, ch.kenh_bao)
  chayHannah({ ch, io: await ioThat(await sheetsApi()), gui, ...(thu ? { luu: () => {} } : {}) })
    .then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e.message); process.exit(1) })
}

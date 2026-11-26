// Sổ kho Nguyễn Xiển trên Google Sheet — các tab mà tab "📘 Hướng dẫn" nhắc tới, dựng từ sổ kho v2 (wh_master, DB GWT-Masterdata).
// DB là nguồn; Sheet là bảng theo dõi. Ô người dùng gõ: "Mã duyệt" (tab Chờ duyệt) và "SL đếm" (tab Kiểm kê) — mỗi lượt đồng bộ
// ĐỌC + ÁP các ô đó trước (duyệt mã → học tên gọi; kiểm kê → bút toán Điều chỉnh), rồi mới ghi lại bảng.
// Dựng dòng = hàm thuần (test); dongBoSheet() = IO (Sheets + REST Supabase truyền vào).

import { createHash } from 'node:crypto'
import { APP_URL, APP_HOST } from '../app-url.mjs'

export const KENH_NX = '1484056527173062737'
/** Dấu vân tay nội dung một tab (tiêu đề + dòng) — giống lần trước thì KHÔNG ghi lại tab đó (tiết kiệm lượt ghi Google, chạy được mỗi ~20 giây). */
export const dauTab = (t) => createHash('sha1').update(JSON.stringify([t.cot, t.dong, t.tieu_de ?? null])).digest('hex').slice(0, 16)
/** Tab nào cần ghi lại: nội dung đổi, tab mới, tab vừa có ô người dùng gõ được xử lý (phải xoá ô đó), hoặc ép ghi toàn bộ. */
export const tabCanGhi = (tabs, dauCu = {}, { ep = false, buoc = new Set() } = {}) =>
  new Set(tabs.filter((t) => ep || buoc.has(t.ten) || dauCu[t.ten] !== dauTab(t)).map((t) => t.ten))
const GUILD = '1484009253831315456'

// Cột "Sửa bởi (tự ghi)": script gắn trong Sheet (admin/kho/sheet-dong-dau.gs) tự đóng dấu "email · giờ" khi ai sửa ô trên dòng đó.
export const SUA_BOI = 'Sửa bởi (tự ghi)'
export const TAB_NX = {
  ton: { ten: 'Tồn — Nguyễn Xiển', mau: '#1F4E79', cot: ['Mã', 'Tên', 'Danh mục', 'ĐVT', 'Tổng nhập', 'Tổng xuất', 'Tồn cuối', 'Tồn tối thiểu', 'Cảnh báo', 'Cập nhật gần nhất'],
    rong: [140, 280, 120, 60, 80, 80, 80, 90, 90, 120] },
  cho_duyet: { ten: 'Chờ duyệt', mau: '#C55A11', cot: ['id', 'Ngày', 'Nhập/Xuất', 'Tên ghi trong tin', 'SL', 'Lý do / cho ai', 'Gợi ý mã', 'Gợi ý tên', 'Người nhắn', 'Link tin', 'Mã duyệt (chọn / gõ)', 'Kết quả (bot ghi)', 'Ảnh', SUA_BOI],
    rong: [50, 90, 75, 200, 50, 180, 130, 220, 100, 70, 260, 200, 80, 170], nhap: 10 },
  kiem_ke: { ten: 'Kiểm kê', mau: '#C55A11', cot: ['Mã', 'Tên', 'ĐVT', 'Tồn hệ thống', 'SL đếm (gõ)', 'Kết quả (bot ghi)', SUA_BOI], rong: [140, 280, 60, 100, 100, 260, 170], nhap: 4 },
  bao_cao: { ten: 'Báo cáo tháng', mau: '#1F4E79', cot: ['Mã', 'Tên', 'ĐVT', 'Đầu kỳ', 'Nhập', 'Xuất', 'Điều chỉnh', 'Cuối kỳ'], rong: [140, 280, 60, 80, 80, 80, 90, 80] },
  danh_muc: { ten: 'Danh mục mã', mau: '#7F7F7F', cot: ['Tên — Mã', 'Mã', 'Tên', 'Danh mục'], rong: [340, 150, 280, 140] },
}
// Nhật ký: MỖI THÁNG MỘT TAB "Nhật ký MM/YYYY" (tháng mới nhất đứng trước), gom theo ngày nhập xuất thực tế.
// Đợt 3: SỬA THẲNG các ô Ngày / Nhập-Xuất / Mã / SL / Lý do / Ghi chú, hoặc gõ lý do vào "Huỷ dòng" → lượt sau bot áp vào sổ (lịch sử sửa ghi
// nguồn Sheet + email người sửa). Cột id (ẩn) = khoá dòng sổ.
export const NHAT_KY = { mau: '#1F4E79', cot: ['Ngày', 'Nhập/Xuất', 'Mã', 'Tên mã', 'Tên ghi trong tin', 'SL', 'Lý do / cho ai', 'Ghi chú', 'Người nhắn', 'Trạng thái',
  'Link tin Discord', 'Ảnh / video', 'Huỷ dòng (gõ lý do)', SUA_BOI, 'id'],
  rong: [180, 85, 140, 220, 170, 55, 220, 180, 100, 110, 70, 80, 150, 170, 50] }
export const NK = { ngay: 0, loai: 1, ma: 2, sl: 5, ly_do: 6, ghi_chu: 7, huy: 12, sua_boi: 13, id: 14 }
export const NK_SUA_DUOC = [NK.ngay, NK.loai, NK.ma, NK.sl, NK.ly_do, NK.ghi_chu, NK.huy]
export const LICH_SU_SUA = { ten: 'Lịch sử sửa', mau: '#7030A0', cot: ['Lúc', 'Hành động', 'Nguồn', 'Người', 'Dòng sổ', 'Mã', 'Tên ghi trong tin', 'Trước → Sau', 'Lý do'],
  rong: [120, 90, 70, 170, 60, 130, 170, 360, 220] }
// Serial (Đợt 2): danh sách chuẩn serial_registry của app GWT + lịch sử máy bot ghi. Chỉ xem.
export const TAB_SERIAL = {
  serial_ma: { ten: 'Serial theo mã', mau: '#375623', cot: ['Mã', 'Tên', 'Serial', 'Trạng thái (app)', 'Sự kiện gần nhất', 'Ngày', 'Ghi chú gần nhất', 'Xem máy trên app'],
    rong: [130, 240, 190, 150, 120, 90, 320, 90] },
  lich_su_may: { ten: 'Lịch sử máy', mau: '#375623', cot: ['Ngày giờ', 'Serial', 'Mã', 'Sự kiện', 'Ghi chú', 'Người nhắn', 'Link tin Discord', 'Ảnh / video', 'Dữ liệu'],
    rong: [120, 190, 120, 100, 420, 110, 80, 90, 70] },
}
const NHAN_SK = { kho_nhap: 'Nhập kho', kho_xuat: 'Xuất kho', tinh_trang: 'Tình trạng', lap_dat: 'Lắp đặt', dat_trung_bay: 'Trưng bày', dat_thu_hoi_bao_hanh: 'Thu hồi bảo hành' }
const gioVi = (iso) => (iso ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)) : '')
const ngayVN = (iso) => (iso ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso)) : '')
export const APP_MAY = `${APP_URL}/may/`
// Ghi chú sự kiện trong DB kèm link (app hiện đủ); trên Sheet tách link ra cột riêng cho gọn.
const RE_ANH = /\s*·?\s*Ảnh\/video:\s*(https?:\/\/\S+)/, RE_TIN = /\s*·?\s*Tin:\s*https?:\/\/\S+/g
export const tachLinkGhiChu = (g) => ({ chu: String(g ?? '').replace(RE_ANH, '').replace(RE_TIN, '').trim(), anh: RE_ANH.exec(String(g ?? ''))?.[1] ?? '' })
export const dongSerialTheoMa = (rows) => [...rows]
  .sort((a, b) => String(a.internal_code ?? '').localeCompare(String(b.internal_code ?? '')) || a.serial.localeCompare(b.serial))
  .map((r) => [r.internal_code ?? '', r.ten ?? '', r.serial, r.trang_thai_nhan ?? r.trang_thai ?? '', NHAN_SK[r.su_kien_cuoi] ?? r.su_kien_cuoi ?? '',
    ngayVN(r.luc_cuoi), tachLinkGhiChu(r.ghi_chu_cuoi).chu, r.cho_duyet ? '' : APP_MAY + encodeURIComponent(r.serial)])
export const dongLichSuMay = (rows) => rows.map((r) => {
  const g = tachLinkGhiChu(r.ghi_chu)
  return [gioVi(r.luc), r.serial, r.internal_code ?? '', NHAN_SK[r.su_kien] ?? r.su_kien, g.chu,
    String(r.boi ?? '').replace(/^bot-kho:/, ''), linkTin(r.discord_msg_id), g.anh, r.test_batch ? 'TEST' : '']
})

// Cột link: thay URL dài (tràn ô, xấu) bằng nhãn ngắn bấm được.
export const NHAN_LINK = { 'Link tin Discord': 'tin ↗', 'Link tin': 'tin ↗', 'Ảnh / video': 'ảnh/video ↗', 'Ảnh': 'ảnh ↗', 'Xem máy trên app': 'mở máy ↗' }
export const oLink = (v, nhan) => (/^https?:\/\//.test(String(v ?? ''))
  ? { userEnteredValue: { stringValue: nhan }, textFormatRuns: [{ startIndex: 0, format: { link: { uri: String(v) } } }] }
  : { userEnteredValue: { stringValue: String(v ?? '') } })

const LA_TAB_NHAT_KY = /^Nhật ký( \d{2}\/\d{4})?$/
const BO_QUA = /^b[oỏ]\s*qua$/i

const so = (x) => (x == null || x === '' ? '' : Number(x))
const ngayVi = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')
let KENH_LINK = KENH_NX   // kênh để dựng link tin (đổi theo chế độ test/thật trong dongBoSheet)
const linkTin = (id) => (/^\d{15,22}$/.test(String(id ?? '')) ? `https://discord.com/channels/${GUILD}/${KENH_LINK}/${id}` : '')
const TRANG_THAI = { approved: 'đã vào sổ', need_review: 'chờ duyệt mã', rejected: 'bỏ qua / huỷ', none: '' }

export const dongTon = (rows) => [...rows].sort((a, b) => a.internal_code.localeCompare(b.internal_code)).map((r) => {
  const ton = so(r.ton_cuoi), min = so(r.ton_toi_thieu)
  return [r.internal_code, r.name ?? '', r.category_l2 ?? '', r.don_vi ?? '', so(r.tong_nhap), so(r.tong_xuat), ton, min,
    min !== '' && ton < min ? 'Sắp hết' : ton < 0 ? 'Âm — kiểm lại' : '', ngayVi(r.cap_nhat_gan_nhat ?? r.cap_nhat)]
})

export const dongNhatKy = (rows, { giuThuTu = false } = {}) => (giuThuTu ? [...rows] : [...rows]
  .sort((a, b) => String(b.ngay).localeCompare(String(a.ngay)) || String(b.created_at).localeCompare(String(a.created_at))))
  .map((r) => [ngayVi(r.ngay), r.loai, r.internal_code ?? '', r.name ?? '', r.raw_name ?? '', so(r.qty), r.purpose ?? '', r.note ?? '',
    r.keeper ?? '', (TRANG_THAI[r.review_status] ?? r.review_status ?? '') + (r.sua_tay_boi ? ' · sửa tay' : ''), linkTin(r.discord_msg_id), r.image_folder_url ?? '',
    '', '', r.id ?? ''])

/** Dòng sổ → [{thang, ten, dong, tieu_de}] — tháng mới nhất trước; trong tháng: ngày mới nhất trước, mỗi ngày một dòng tiêu đề
 *  "📅 dd/mm/yyyy · x nhập · y xuất" (tieu_de = chỉ số các dòng đó, để tô màu); trong ngày giữ thứ tự ghi. */
export function nhatKyTheoThang(rows) {
  const theoNgay = new Map()
  for (const r of rows) { const k = String(r.ngay).slice(0, 10); if (!theoNgay.has(k)) theoNgay.set(k, []); theoNgay.get(k).push(r) }
  const thang = new Map()
  for (const ngay of [...theoNgay.keys()].sort().reverse()) {
    const ds = theoNgay.get(ngay).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
    const t = ngay.slice(0, 7)
    if (!thang.has(t)) thang.set(t, { thang: t, ten: `Nhật ký ${t.slice(5)}/${t.slice(0, 4)}`, dong: [], tieu_de: [] })
    const o = thang.get(t)
    const dem = (l) => ds.filter((r) => r.loai === l).length
    o.tieu_de.push(o.dong.length)
    o.dong.push([`📅 ${ngayVi(ngay)} · ${dem('Nhập')} nhập · ${dem('Xuất')} xuất${dem('Điều chỉnh') ? ` · ${dem('Điều chỉnh')} điều chỉnh` : ''}`, ...Array(NHAT_KY.cot.length - 1).fill('')])
    o.dong.push(...dongNhatKy(ds, { giuThuTu: true }))
  }
  return [...thang.values()]
}

export const dongChoDuyet = (rows) => [...rows].sort((a, b) => String(a.ngay).localeCompare(String(b.ngay)) || a.id - b.id)
  .map((r) => [r.id, ngayVi(r.ngay), r.loai, r.raw_name ?? '', so(r.qty), r.purpose ?? '', r.suggest_code ?? '', r.suggest_name ?? '',
    r.keeper ?? '', linkTin(r.discord_msg_id), '', '', r.image_folder_url ?? '', ''])

export const dongKiemKe = (rows) => [...rows].sort((a, b) => a.internal_code.localeCompare(b.internal_code))
  .map((r) => [r.internal_code, r.name ?? '', r.don_vi ?? '', so(r.ton_cuoi), '', '', ''])

export const dongBaoCao = (rows) => rows.map((r) => [r.internal_code, r.name ?? '', r.don_vi ?? '', so(r.dau_ky), so(r.nhap), so(r.xuat), so(r.dieu_chinh), so(r.cuoi_ky)])

export const dongDanhMuc = (rows) => [...rows].sort((a, b) => String(a['Mã nội bộ']).localeCompare(String(b['Mã nội bộ'])))
  .map((r) => [`${r['Tên ngắn gọn (đề xuất)'] ?? ''} — ${r['Mã nội bộ']}`, r['Mã nội bộ'], r['Tên ngắn gọn (đề xuất)'] ?? '', r['Danh mục cấp 2'] ?? ''])

/** Ô "Mã duyệt" người dùng gõ → việc cần làm. `maCo`: Set mã có trong danh mục. Dòng đã có "Kết quả" thì bỏ (đã xử lý). */
export function docMaDuyet(values, maCo) {
  const ra = [], c = TAB_NX.cho_duyet.nhap
  const hoa = new Map([...maCo].map((m) => [m.toUpperCase(), m]))
  values.slice(1).forEach((r, i) => {
    const o = String(r[c] ?? '').trim(), daXong = String(r[c + 1] ?? '').trim()
    if (!o || daXong || r[0] === '' || r[0] == null) return
    const base = { id: Number(r[0]), ten: r[3], hang: i + 2, nguoi: nguoiSua(r[13]) }
    if (BO_QUA.test(o.normalize('NFC'))) return ra.push({ ...base, bo_qua: true })
    const ma = hoa.get((o.includes(' — ') ? o.split(' — ').at(-1) : o).trim().toUpperCase())
    ra.push(ma ? { ...base, ma } : { ...base, loi: `Mã "${o}" không có trong danh mục` })
  })
  return ra
}

/** Ô "SL đếm" ở tab Kiểm kê → [{ma, so_dem, hang}] (chỉ số ≥ 0). */
export function docSoDem(values) {
  const c = TAB_NX.kiem_ke.nhap, ra = []
  values.slice(1).forEach((r, i) => {
    const s = String(r[c] ?? '').trim().replace(',', '.')
    if (!/^\d+(\.\d+)?$/.test(s) || !r[0]) return
    ra.push({ ma: String(r[0]).trim(), so_dem: Number(s), hang: i + 2, nguoi: nguoiSua(r[6]) })
  })
  return ra
}

/** Ô "Sửa bởi (tự ghi)" = "email · dd/mm hh:mm" → email; trống → 'sheet (không rõ người)'. */
export const nguoiSua = (o) => {
  const t = String(o ?? '').split(' · ')[0].trim()
  return !t || t.startsWith('❌') ? 'sheet (không rõ người)' : t     // ô đang chứa lời báo lỗi của bot → không phải tên người
}

const LOAI = { nhap: 'Nhập', 'nhập': 'Nhập', xuat: 'Xuất', 'xuất': 'Xuất', 'dieu chinh': 'Điều chỉnh', 'điều chỉnh': 'Điều chỉnh' }
const chuoi = (x) => String(x ?? '').trim()
/** Giá trị các ô sửa được của một dòng Nhật ký (để so lần sau). */
export const anhChupDong = (r) => NK_SUA_DUOC.filter((c) => c !== NK.huy).map((c) => chuoi(r[c]))
/** Ảnh chụp các dòng bot vừa ghi: { id: [ngày, loại, mã, SL, lý do, ghi chú] }. */
export const anhChupNhatKy = (tabs) => Object.fromEntries(tabs.flatMap((t) => t.dong).filter((r) => r[NK.id] !== '' && r[NK.id] != null)
  .map((r) => [String(r[NK.id]), anhChupDong(r)]))

/**
 * Ô người dùng SỬA ở các tab Nhật ký (so với ảnh chụp lần ghi trước) → việc cần làm:
 * [{id, nguoi, hang, tab, huy?: lý do} | {id, nguoi, hang, tab, sua: {ngay?, loai?, internal_code?, qty?, purpose?, note?}} | {..., loi}].
 */
export function docSuaNhatKy(tab, values, anhChup, maCo) {
  const ra = []
  const hoa = new Map([...maCo].map((m) => [m.toUpperCase(), m]))
  values.slice(1).forEach((r, i) => {
    const id = chuoi(r[NK.id]), cu = anhChup[id]
    if (!/^\d+$/.test(id) || !cu) return
    const base = { id: Number(id), nguoi: nguoiSua(r[NK.sua_boi]), hang: i + 2, tab }
    const huy = chuoi(r[NK.huy])
    if (huy) return ra.push({ ...base, huy })
    const moi = anhChupDong(r), sua = {}, loi = []
    const [ngay, loai, ma, sl, lyDo, ghiChu] = moi
    if (ngay !== cu[0]) {
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ngay)
      if (m) sua.ngay = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; else loi.push(`Ngày "${ngay}" phải dạng dd/mm/yyyy`)
    }
    if (loai !== cu[1]) { const l = LOAI[loai.toLowerCase().normalize('NFC')]; if (l) sua.loai = l; else loi.push(`Loại "${loai}" phải là Nhập / Xuất / Điều chỉnh`) }
    if (ma !== cu[2]) { const x = hoa.get((ma.includes(' — ') ? ma.split(' — ').at(-1) : ma).trim().toUpperCase()); if (x) sua.internal_code = x; else loi.push(`Mã "${ma}" không có trong danh mục`) }
    if (sl !== cu[3]) { const n = Number(sl.replace(',', '.')); if (sl !== '' && Number.isFinite(n) && n !== 0) sua.qty = n; else loi.push(`SL "${sl}" không hợp lệ`) }
    if (lyDo !== cu[4]) sua.purpose = lyDo
    if (ghiChu !== cu[5]) sua.note = ghiChu
    if (loi.length) ra.push({ ...base, loi: loi.join('; ') })
    else if (Object.keys(sua).length) ra.push({ ...base, sua })
  })
  return ra
}

const NHAN_HD = { sua: 'Sửa', huy: 'Huỷ dòng', duyet: 'Duyệt mã', bo_qua: 'Bỏ qua', kiem_ke: 'Kiểm kê' }
const NHAN_NGUON = { sheet: 'Sheet', app: 'App', portal: 'Portal', bot: 'Bot', discord: 'Discord' }
const NHAN_TRUONG = { ngay: 'ngày', loai: 'loại', internal_code: 'mã', qty: 'SL', purpose: 'lý do', note: 'ghi chú', trang_thai: 'trạng thái', ton: 'tồn sổ',
  so_dem: 'đếm', chenh: 'chênh', nho_ten: 'nhớ tên' }
const giaTri = (v) => (v == null || v === '' ? '(trống)' : TRANG_THAI[v] || String(v))   // approved → đã vào sổ…
/** "SL: 5 → 4; lý do: (trống) → hàng về". */
export function truocSau(truoc = {}, sau = {}) {
  const k = [...new Set([...Object.keys(truoc ?? {}), ...Object.keys(sau ?? {})])]
    .filter((x) => !(x in (truoc ?? {}) && x in (sau ?? {})) || JSON.stringify(truoc[x]) !== JSON.stringify(sau[x]))   // bỏ trường không đổi
  return k.map((x) => (x in (truoc ?? {}) && x in (sau ?? {}) ? `${NHAN_TRUONG[x] ?? x}: ${giaTri(truoc[x])} → ${giaTri(sau[x])}`
    : `${NHAN_TRUONG[x] ?? x}: ${giaTri((sau ?? {})[x] ?? (truoc ?? {})[x])}`)).join('; ')
}
export const dongLichSuSua = (rows) => rows.map((r) => [gioVi(r.luc), NHAN_HD[r.hanh_dong] ?? r.hanh_dong ?? '', NHAN_NGUON[r.nguon] ?? r.nguon ?? '', r.nguoi ?? '',
  r.dong_id ?? '', r.internal_code ?? '', r.raw_name ?? '', truocSau(r.truoc, r.sau), r.ly_do && r.ly_do !== r.hanh_dong ? r.ly_do : ''])

// ---------------------------------------------------------------- Tóm tắt cho CEO (tab "📊 Tóm tắt")
// Người KHÔNG dùng sổ hằng ngày đọc vẫn hiểu: vài con số chính + ý nghĩa + mấy câu bằng lời. Chi tiết vẫn ở các tab khác.
export const TOM_TAT = { ten: '📊 Tóm tắt', mau: '#38761D', cot: ['Chỉ số', 'Giá trị', 'Ý nghĩa / chi tiết'], rong: [300, 140, 620] }
const ngayIso = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d)
const soVi = (n) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(n) || 0)
/** ton: v_wh_stock_nguyen_xien; nhatKy: dòng sổ (ngay, loai, internal_code, name, raw_name, qty, review_status); choDuyet: dòng chờ.
 *  Trả { so: [[chỉ số, giá trị, ý nghĩa]], cau: [câu], canhBao } — thuần (test). */
export function tomTatKho({ ton = [], nhatKy = [], choDuyet = [], homNay = new Date(), daChotDauKy = false }) {
  const hn = ngayIso(homNay), lui = (n) => ngayIso(new Date(homNay.getTime() - n * 864e5))
  const coTon = ton.filter((r) => Number(r.ton_cuoi) > 0)
  const sapHet = ton.filter((r) => r.ton_toi_thieu != null && r.ton_toi_thieu !== '' && Number(r.ton_cuoi) < Number(r.ton_toi_thieu) && Number(r.ton_cuoi) >= 0)
  const am = ton.filter((r) => Number(r.ton_cuoi) < 0)
  const daVao = nhatKy.filter((r) => r.review_status === 'approved')
  const trong = (r, n) => String(r.ngay).slice(0, 10) >= lui(n) && String(r.ngay).slice(0, 10) <= hn
  const tong = (ds) => ds.reduce((a, r) => a + Math.abs(Number(r.qty) || 0), 0)
  const nhap7 = daVao.filter((r) => r.loai === 'Nhập' && trong(r, 7)), xuat7 = daVao.filter((r) => r.loai === 'Xuất' && trong(r, 7))
  const xuat30 = new Map()
  for (const r of daVao.filter((x) => x.loai === 'Xuất' && trong(x, 30))) {
    const k = r.internal_code; const o = xuat30.get(k) ?? { ten: r.name || r.raw_name || k, sl: 0 }; o.sl += Number(r.qty) || 0; xuat30.set(k, o)
  }
  const top = [...xuat30.values()].sort((a, b) => b.sl - a.sl).slice(0, 3)
  const ten = (r) => r.name || r.internal_code
  const ds = (l, n = 5) => l.slice(0, n).map((r) => `${ten(r)} (${soVi(r.ton_cuoi)})`).join('; ') + (l.length > n ? `; … và ${l.length - n} mã nữa` : '')
  const so = [
    ['Mã hàng đang có tồn', coTon.length, `Tổng số lượng các mã: ${soVi(tong(coTon.map((r) => ({ qty: r.ton_cuoi }))))}. Danh sách đủ ở tab "Tồn — Nguyễn Xiển".`],
    ['Mã sắp hết (dưới mức tối thiểu)', sapHet.length, sapHet.length ? `Cần đặt thêm: ${ds(sapHet)}` : 'Không có mã nào dưới mức tối thiểu.'],
    ['Mã tồn ÂM (sổ đang lệch)', am.length, am.length ? `Xuất nhiều hơn nhập — thường do thiếu tồn đầu kỳ hoặc nhắn sai: ${ds(am)}` : 'Không có.'],
    ['Nhập 7 ngày qua', `${nhap7.length} lần`, `Tổng ${soVi(tong(nhap7))} đơn vị hàng.`],
    ['Xuất 7 ngày qua', `${xuat7.length} lần`, `Tổng ${soVi(tong(xuat7))} đơn vị hàng.`],
    ['Xuất nhiều nhất 30 ngày', top.length ? top[0].ten : '—', top.length ? top.map((t) => `${t.ten}: ${soVi(t.sl)}`).join('; ') : 'Chưa có phiếu xuất.'],
    ['Đang chờ xác nhận mã', `${choDuyet.length} dòng`, choDuyet.length ? 'Tên hàng bot chưa nhận ra — CHƯA tính vào tồn. Người quản lý chọn mã ở tab "Chờ duyệt" hoặc trên app.' : 'Không có dòng nào chờ.'],
  ]
  const cau = [
    `Kho Nguyễn Xiển hiện có ${coTon.length} mã hàng còn tồn.`,
    `7 ngày qua: nhập ${nhap7.length} lần, xuất ${xuat7.length} lần${top.length ? `; hàng xuất nhiều nhất tháng này là ${top[0].ten}` : ''}.`,
    sapHet.length ? `Có ${sapHet.length} mã xuống dưới mức tối thiểu, cần lên kế hoạch nhập thêm.` : 'Chưa có mã nào xuống dưới mức tối thiểu.',
    am.length ? `${am.length} mã đang âm trên sổ — cần kiểm kê để sửa số.` : null,
    choDuyet.length ? `${choDuyet.length} dòng nhập/xuất đang chờ người quản lý xác nhận mã hàng.` : null,
  ].filter(Boolean)
  const canhBao = daChotDauKy ? null : '⚠️ Số tồn CHƯA CHỐT ĐẦU KỲ (chưa kiểm kê lại kho) — các con số chỉ phản ánh nhập/xuất bot ghi được, CHƯA phải tồn thực tế. Dùng để theo dõi xu hướng, chưa dùng để ra quyết định mua hàng.'
  return { so, cau, canhBao }
}
/** Bảng ghi lên tab Tóm tắt: [hàng, kiểu] — kiểu: tieu_de | canh_bao | muc | so | cau. */
export function dongTomTat(t, { luc = new Date() } = {}) {
  const gio = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(luc)
  return [
    [['TÓM TẮT KHO NGUYỄN XIỂN', `cập nhật ${gio}`, 'Bot tự cập nhật. Đọc 1 phút là nắm tình hình; muốn xem chi tiết mở các tab bên cạnh.'], 'tieu_de'],
    ...(t.canhBao ? [[[t.canhBao, '', ''], 'canh_bao']] : []),
    [['TÓM TẮT BẰNG LỜI', '', ''], 'muc'],
    ...t.cau.map((c) => [[`• ${c}`, '', ''], 'cau']),
    [['CON SỐ CHÍNH', 'Giá trị', 'Ý nghĩa / chi tiết'], 'muc'],
    ...t.so.map((r) => [r.map((x) => (typeof x === 'number' ? x : String(x))), 'so']),
    [['XEM CHI TIẾT Ở ĐÂU', '', ''], 'muc'],
    [['Tồn từng mã', 'tab', '"Tồn — Nguyễn Xiển" (lọc / sắp xếp được)'], 'so'],
    [['Từng lần nhập / xuất', 'tab', '"Nhật ký MM/YYYY" — mỗi tháng một tab, gom theo ngày'], 'so'],
    [['Đầu kỳ · nhập · xuất · cuối kỳ', 'tab', '"Báo cáo tháng"'], 'so'],
    [['Ai sửa gì', 'tab', '"Lịch sử sửa"'], 'so'],
    [['Trên app', 'web', `${APP_HOST}/kho`], 'so'],
  ]
}

// ---------------------------------------------------------------- IO
async function ghiTomTat(api, sheetId, tt) {
  const meta = (await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(sheetId,title),merges)' })).data.sheets
  let tab = meta.find((x) => x.properties.title === TOM_TAT.ten)
  if (!tab) {
    const r = await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [{ addSheet: { properties: { title: TOM_TAT.ten, index: 0 } } }] } })
    tab = { properties: r.data.replies[0].addSheet.properties, merges: [] }
  }
  const sid = tab.properties.sheetId, hang = dongTomTat(tt)
  await api.spreadsheets.values.clear({ spreadsheetId: sheetId, range: `${q(TOM_TAT.ten)}!A1:C200` })
  await api.spreadsheets.values.update({ spreadsheetId: sheetId, range: `${q(TOM_TAT.ten)}!A1`, valueInputOption: 'RAW', requestBody: { values: hang.map((h) => h[0]) } })
  const vung = (i, c0 = 0, c1 = 3) => ({ sheetId: sid, startRowIndex: i, endRowIndex: i + 1, startColumnIndex: c0, endColumnIndex: c1 })
  const dd = (i, f) => ({ repeatCell: { range: vung(i), cell: { userEnteredFormat: f }, fields: `userEnteredFormat(${Object.keys(f).join(',')})` } })
  const rq = [
    ...(tab.merges ?? []).map((m) => ({ unmergeCells: { range: m } })),
    { updateSheetProperties: { properties: { sheetId: sid, index: 0, tabColor: rgb(TOM_TAT.mau), gridProperties: { frozenRowCount: 1, hideGridlines: true } },
      fields: 'index,tabColor,gridProperties.frozenRowCount,gridProperties.hideGridlines' } },
    { repeatCell: { range: { sheetId: sid, startRowIndex: 0, endRowIndex: 200, startColumnIndex: 0, endColumnIndex: 3 },
      cell: { userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE', backgroundColor: rgb('#FFFFFF'), textFormat: { fontSize: 11, bold: false, foregroundColor: rgb('#202124') } } },
      fields: 'userEnteredFormat(wrapStrategy,verticalAlignment,backgroundColor,textFormat)' } },
    ...TOM_TAT.rong.map((px, i) => ({ updateDimensionProperties: { range: { sheetId: sid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } })),
    { addProtectedRange: { protectedRange: { range: { sheetId: sid }, description: 'kho-nx: chỉ xem', warningOnly: true } } },
  ]
  hang.forEach(([, kieu], i) => {
    if (kieu === 'tieu_de') rq.push(dd(i, { backgroundColor: rgb(TOM_TAT.mau), textFormat: { bold: true, fontSize: 14, foregroundColor: rgb('#FFFFFF') } }))
    if (kieu === 'canh_bao') rq.push({ mergeCells: { range: vung(i), mergeType: 'MERGE_ALL' } }, dd(i, { backgroundColor: rgb('#FCE8E6'), textFormat: { bold: true, fontSize: 11, foregroundColor: rgb('#A50E0E') } }))
    if (kieu === 'muc') rq.push(dd(i, { backgroundColor: rgb('#D9EAD3'), textFormat: { bold: true, fontSize: 11, foregroundColor: rgb('#274E13') } }))
    if (kieu === 'cau') rq.push({ mergeCells: { range: vung(i), mergeType: 'MERGE_ALL' } }, dd(i, { textFormat: { fontSize: 12, bold: false, foregroundColor: rgb('#202124') } }))
    if (kieu === 'so') rq.push({ repeatCell: { range: vung(i, 1, 2), cell: { userEnteredFormat: { textFormat: { bold: true, fontSize: 12 }, horizontalAlignment: 'CENTER' } },
      fields: 'userEnteredFormat(textFormat,horizontalAlignment)' } })
  })
  const bv = (await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(sheetId),protectedRanges(protectedRangeId,description))' })).data.sheets
    .find((x) => x.properties.sheetId === sid)?.protectedRanges ?? []
  for (const p of bv) if (p.description === 'kho-nx: chỉ xem') rq.unshift({ deleteProtectedRange: { protectedRangeId: p.protectedRangeId } })
  await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: rq } })
}
const rgb = (hex) => ({ red: parseInt(hex.slice(1, 3), 16) / 255, green: parseInt(hex.slice(3, 5), 16) / 255, blue: parseInt(hex.slice(5, 7), 16) / 255 })
const q = (t) => `'${t.replaceAll("'", "''")}'`
const THU_TU = ['📊 Tóm tắt', '📘 Hướng dẫn', 'ton', 'NHAT_KY', 'cho_duyet', 'kiem_ke', 'bao_cao', 'Lịch sử sửa', 'Serial theo mã', 'Lịch sử máy', 'Ghép tên gọi', 'Xem trước bot', 'danh_muc']

/**
 * Một lượt: áp ô người gõ (duyệt mã, kiểm kê, sửa / huỷ ở Nhật ký) → đọc lại sổ → ghi các tab + định dạng.
 * `db`: {tonNX, nhatKyNX, choDuyetNX, baoCao(thang), danhMuc, duyet(id, ma, rawNorm, nguoi), boQua(id, nguoi), kiemKe(items, nguoi),
 *        sua(id, sua, nguoi), huy(id, lyDo, nguoi), lichSuSua()}. `dot3` = DB đã có hàm sửa hai chiều (bật sửa ở Nhật ký + tab Lịch sử sửa).
 * `anhChup` = ảnh chụp Nhật ký lần ghi trước (để biết ô nào người dùng sửa). Trả tóm tắt + `anh_chup` mới.
 */
export async function dongBoSheet({ api, db, sheetId, chuanTen, kenh = KENH_NX, serial = null, dot3 = false, anhChup = {}, dauCu = {}, epGhi = false, daChotDauKy = false }) {
  KENH_LINK = kenh
  const get = async (r) => (await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: r })).data.values ?? []
  const docMeta = async () => (await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(sheetId,title,index))' })).data.sheets.map((s) => s.properties)
  let meta = await docMeta()
  const thieu = Object.values(TAB_NX).filter((t) => !meta.some((p) => p.title === t.ten))
  if (thieu.length) {
    await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: thieu.map((t) => ({ addSheet: { properties: { title: t.ten } } })) } })
    meta = await docMeta()
  }
  const id = (t) => meta.find((p) => p.title === t.ten).sheetId

  // 1) Áp ô người gõ — trước khi ghi lại bảng (ghi lại sẽ xoá ô gõ).
  const danhMuc = await db.danhMuc()
  const maCo = new Set(danhMuc.map((r) => r['Mã nội bộ']))
  const ketQua = { duyet: 0, bo_qua: 0, kiem_ke: 0, loi: [] }
  const ghiKQ = [], buoc = new Set()
  // Ảnh chụp các tab có ô người gõ, đọc LÚC ĐẦU lượt — trước khi ghi đè, đọc lại: khác → có người vừa gõ trong lúc bot chạy → KHÔNG ghi đè
  // tab đó lượt này (lượt sau ~20 giây xử lý ô vừa gõ). Lỗi 04/11: gõ "Mã duyệt" đúng lúc bot đang chạy → ô bị xoá mất.
  const docLuc = new Map(), VUNG_GO = { [TAB_NX.cho_duyet.ten]: 'A1:N', [TAB_NX.kiem_ke.ten]: 'A1:G' }
  const docVung = async (ten, vung, tho = false) => (await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: `${q(ten)}!${vung}`,
    ...(tho ? { valueRenderOption: 'UNFORMATTED_VALUE' } : {}) })).data.values ?? []   // buoc: tab vừa có ô người dùng gõ được xử lý → bắt buộc ghi lại (xoá ô đã áp)
  const vCho = thieu.includes(TAB_NX.cho_duyet) ? [] : await docVung(TAB_NX.cho_duyet.ten, 'A1:N'); docLuc.set(TAB_NX.cho_duyet.ten, JSON.stringify(vCho))
  for (const v of docMaDuyet(vCho, maCo)) {
    try {
      buoc.add(TAB_NX.cho_duyet.ten)
      if (v.bo_qua) { await db.boQua(v.id, v.nguoi); ketQua.bo_qua++ }
      else if (v.ma) { await db.duyet(v.id, v.ma, chuanTen(v.ten), v.nguoi); ketQua.duyet++ }
      else { ketQua.loi.push(`Chờ duyệt dòng ${v.hang}: ${v.loi}`); ghiKQ.push({ range: `${q(TAB_NX.cho_duyet.ten)}!L${v.hang}`, values: [[`❌ ${v.loi}`]] }) }
    } catch (e) { ketQua.loi.push(`Chờ duyệt dòng ${v.hang}: ${String(e.message).slice(0, 120)}`) }
  }
  const vKk = thieu.includes(TAB_NX.kiem_ke) ? [] : await docVung(TAB_NX.kiem_ke.ten, 'A1:G'); docLuc.set(TAB_NX.kiem_ke.ten, JSON.stringify(vKk))
  const dem = docSoDem(vKk)
  const demHop = dem.filter((d) => maCo.has(d.ma))
  if (demHop.length) buoc.add(TAB_NX.kiem_ke.ten)
  for (const ai of [...new Set(demHop.map((d) => d.nguoi))]) {          // mỗi người một lượt (lịch sử ghi đúng người)
    const cua = demHop.filter((d) => d.nguoi === ai)
    try { await db.kiemKe(cua.map((d) => ({ internal_code: d.ma, so_dem: d.so_dem })), ai); ketQua.kiem_ke += cua.length }
    catch (e) { ketQua.loi.push(`Kiểm kê: ${String(e.message).slice(0, 160)}`) }
  }
  // Nhật ký: ô người dùng sửa / huỷ (Đợt 3). Lỗi → ghi "❌ …" vào cột Sửa bởi của đúng dòng sau khi ghi lại bảng.
  const loiDong = new Map()
  ketQua.sua = 0; ketQua.huy = 0
  if (dot3) {
    for (const p of meta.filter((x) => LA_TAB_NHAT_KY.test(x.title))) {
      const vals = await docVung(p.title, 'A1:O', true); docLuc.set(p.title, JSON.stringify(vals)); VUNG_GO[p.title] = 'A1:O'
      for (const v of docSuaNhatKy(p.title, vals, anhChup, maCo)) {
        buoc.add(p.title)   // sửa đúng hay sai đều ghi lại tab (sai → trả ô về giá trị trong sổ + báo ❌)
        try {
          if (v.loi) throw new Error(v.loi)
          if (v.huy) { await db.huy(v.id, v.huy, v.nguoi); ketQua.huy++ } else { await db.sua(v.id, v.sua, v.nguoi); ketQua.sua++ }
        } catch (e) { const m = String(e.message).slice(0, 140); loiDong.set(String(v.id), m); ketQua.loi.push(`Nhật ký dòng sổ #${v.id}: ${m}`) }
      }
    }
  }

  // 2) Đọc lại sổ, ghi 6 tab (xoá vùng cũ, ghi mới).
  const thang = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()).slice(0, 7)
  const [ton, nhatKy, choDuyet, baoCao] = await Promise.all([db.tonNX(), db.nhatKyNX(), db.choDuyetNX(), db.baoCao(thang)])
  const data = {
    ton: dongTon(ton), cho_duyet: dongChoDuyet(choDuyet), kiem_ke: dongKiemKe(ton),
    bao_cao: dongBaoCao(baoCao), danh_muc: dongDanhMuc(danhMuc),
  }
  // Nhật ký theo tháng: tạo tab tháng còn thiếu, xoá tab "Nhật ký" chung cũ + tab tháng không còn dòng nào (vd sau khi dọn dữ liệu test).
  const nk = nhatKyTheoThang(nhatKy)
  if (!nk.length) nk.push({ thang: thang, ten: `Nhật ký ${thang.slice(5)}/${thang.slice(0, 4)}`, dong: [], tieu_de: [] })
  // serial = { ds, lichSu } (đã đọc từ DB app) → thêm 2 tab; null = chưa bật serial, không đụng.
  const tabSerial = serial ? [{ k: 'serial_ma', ...TAB_SERIAL.serial_ma, dong: dongSerialTheoMa(serial.ds) },
    { k: 'lich_su_may', ...TAB_SERIAL.lich_su_may, dong: dongLichSuMay(serial.lichSu) }] : []
  if (dot3) tabSerial.push({ k: 'lich_su_sua', ...LICH_SU_SUA, dong: dongLichSuSua(await db.lichSuSua()) })
  const rqTab = [
    ...[...nk, ...tabSerial].filter((t) => !meta.some((p) => p.title === t.ten)).map((t) => ({ addSheet: { properties: { title: t.ten } } })),
    ...meta.filter((p) => LA_TAB_NHAT_KY.test(p.title) && !nk.some((t) => t.ten === p.title)).map((p) => ({ deleteSheet: { sheetId: p.sheetId } })),
  ]
  if (rqTab.length) { await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: rqTab } }); meta = await docMeta() }
  const tabs = [...Object.entries(TAB_NX).map(([k, t]) => ({ k, ...t, dong: data[k] })),
    ...nk.map((t) => ({ k: 'nhat_ky', ...NHAT_KY, ten: t.ten, dong: t.dong, tieu_de: t.tieu_de })), ...tabSerial]
  const moiTao = new Set(rqTab.filter((r) => r.addSheet).map((r) => r.addSheet.properties.title))
  const canGhi = tabCanGhi(tabs, dauCu, { ep: epGhi, buoc: new Set([...buoc, ...moiTao]) })
  const dauMoi = Object.fromEntries(tabs.map((t) => [t.ten, dauTab(t)]))
  ketQua.hoan = []
  for (const ten of [...canGhi]) {
    if (!docLuc.has(ten)) continue
    const lai = await docVung(ten, VUNG_GO[ten], /^Nhật ký/.test(ten))
    if (JSON.stringify(lai) !== docLuc.get(ten)) { canGhi.delete(ten); dauMoi[ten] = dauCu[ten] ?? ''; ketQua.hoan.push(ten) }   // ai vừa gõ → để lượt sau
  }
  // Tab "📊 Tóm tắt" (CEO): dựng từ cùng số liệu; nội dung đổi (hoặc ép ghi) mới ghi lại.
  const tt = tomTatKho({ ton, nhatKy, choDuyet, daChotDauKy })
  const dauTT = createHash('sha1').update(JSON.stringify(tt)).digest('hex').slice(0, 16)
  dauMoi[TOM_TAT.ten] = dauTT
  if (epGhi || dauCu[TOM_TAT.ten] !== dauTT) {
    try { await ghiTomTat(api, sheetId, tt); ketQua.tom_tat = true } catch (e) { ketQua.loi.push(`Tóm tắt: ${String(e.message).slice(0, 120)}`); dauMoi[TOM_TAT.ten] = '' }
  }
  if (!canGhi.size && !ghiKQ.length) {          // không có gì đổi → không ghi gì lên Google
    return { ...ketQua, ghi: [], dong: {}, anh_chup: anhChupNhatKy(tabs.filter((t) => t.k === 'nhat_ky')), dau: dauMoi }
  }
  // GỠ Ô GỘP TRƯỚC khi ghi: dòng tiêu đề ngày (📅) của lần ghi trước gộp cả hàng — dòng mới đẩy xuống mà ghi vào chỗ còn gộp thì Google
  // BỎ các ô phía sau ô đầu (lỗi 04/11: dòng "test C1" chỉ còn ô ngày). Gộp lại đúng chỗ ở bước định dạng.
  const goGop = tabs.filter((t) => t.k === 'nhat_ky' && canGhi.has(t.ten))
    .map((t) => ({ unmergeCells: { range: { sheetId: id(t), startRowIndex: 0, startColumnIndex: 0, endColumnIndex: t.cot.length } } }))
  if (goGop.length) await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: goGop } })
  for (const t of tabs.filter((x) => canGhi.has(x.ten))) {
    await api.spreadsheets.values.clear({ spreadsheetId: sheetId, range: `${q(t.ten)}!A1:Z` })
    await api.spreadsheets.values.update({ spreadsheetId: sheetId, range: `${q(t.ten)}!A1`, valueInputOption: 'RAW',
      requestBody: { values: [t.cot, ...(t.dong.length ? t.dong : [[t.k === 'cho_duyet' ? '(không có dòng nào chờ duyệt)' : '(chưa có dữ liệu)']])] } })
  }
  for (const t of tabs.filter((x) => x.k === 'nhat_ky' && canGhi.has(x.ten))) t.dong.forEach((r, i) => {
    if (loiDong.has(String(r[NK.id]))) ghiKQ.push({ range: `${q(t.ten)}!N${i + 2}`, values: [[`❌ ${loiDong.get(String(r[NK.id]))} — sửa lại ô cho đúng`]] })
  })
  if (ghiKQ.length) await api.spreadsheets.values.batchUpdate({ spreadsheetId: sheetId, requestBody: { valueInputOption: 'RAW', data: ghiKQ } })

  // 3) Định dạng (chạy lại được: đặt lại toàn bộ thuộc tính mỗi lượt).
  const full = await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(sheetId,title),bandedRanges(bandedRangeId),protectedRanges(protectedRangeId,description))' })
  const rq = [], daGhi = tabs.filter((t) => canGhi.has(t.ten))
  for (const s of full.data.sheets) {
    // Chống tràn chữ cả ở các tab bot không dựng lại (Hướng dẫn, Ghép tên gọi, Xem trước bot): xuống dòng trong ô.
    if (epGhi && ['📘 Hướng dẫn', 'Ghép tên gọi', 'Xem trước bot'].includes(s.properties.title))
      rq.push({ repeatCell: { range: { sheetId: s.properties.sheetId }, cell: { userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'TOP' } },
        fields: 'userEnteredFormat(wrapStrategy,verticalAlignment)' } })
    if (!daGhi.some((t) => t.ten === s.properties.title)) continue
    for (const b of s.bandedRanges ?? []) rq.push({ deleteBanding: { bandedRangeId: b.bandedRangeId } })
    for (const p of s.protectedRanges ?? []) if (p.description === 'kho-nx: chỉ xem') rq.push({ deleteProtectedRange: { protectedRangeId: p.protectedRangeId } })
  }
  for (const t of daGhi) {
    const k = t.k, sid = id(t), n = t.cot.length, mau = rgb(t.mau)
    rq.push(
      { updateSheetProperties: { properties: { sheetId: sid, tabColor: mau, gridProperties: { frozenRowCount: 1, frozenColumnCount: k === 'cho_duyet' || k === 'nhat_ky' ? 0 : 1   /* Nhật ký: gộp ô dòng ngày — không gộp qua cột cố định được */ } },
        fields: 'tabColor,gridProperties.frozenRowCount,gridProperties.frozenColumnCount' } },
      { repeatCell: { range: { sheetId: sid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: n }, cell: { userEnteredFormat: {
        backgroundColor: mau, wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE', horizontalAlignment: 'CENTER', textFormat: { bold: true, foregroundColor: rgb('#FFFFFF') } } },
        fields: 'userEnteredFormat(backgroundColor,wrapStrategy,verticalAlignment,horizontalAlignment,textFormat)' } },
      { addBanding: { bandedRange: { range: { sheetId: sid, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: n },
        rowProperties: { headerColor: mau, firstBandColor: rgb('#FFFFFF'), secondBandColor: rgb(t.nhap != null ? '#FDF0E6' : '#EAF1F8') } } } },
      { setBasicFilter: { filter: { range: { sheetId: sid, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: n } } } },
      ...t.rong.map((px, i) => ({ updateDimensionProperties: { range: { sheetId: sid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } })),
      // Không để chữ tràn sang ô bên: xuống dòng trong ô, căn trên.
      { repeatCell: { range: { sheetId: sid, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: n }, cell: { userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'TOP' } },
        fields: 'userEnteredFormat(wrapStrategy,verticalAlignment)' } },
    )
    if (t.nhap != null) rq.push({ repeatCell: { range: { sheetId: sid, startRowIndex: 1, startColumnIndex: t.nhap, endColumnIndex: t.nhap + 1 },
      cell: { userEnteredFormat: { backgroundColor: rgb('#FFF2CC') } }, fields: 'userEnteredFormat.backgroundColor' } })
    else if (k === 'nhat_ky' && dot3) {
      // Cột sửa được: tiêu đề vàng đậm, không cảnh báo khi gõ; cột khác vẫn cảnh báo "chỉ xem". Cột id ẩn.
      for (const c of NK_SUA_DUOC) rq.push({ repeatCell: { range: { sheetId: sid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: c, endColumnIndex: c + 1 },
        cell: { userEnteredFormat: { backgroundColor: rgb('#BF8F00') } }, fields: 'userEnteredFormat.backgroundColor' } })
      rq.push({ addProtectedRange: { protectedRange: { range: { sheetId: sid }, description: 'kho-nx: chỉ xem', warningOnly: true,
        unprotectedRanges: [...NK_SUA_DUOC, NK.sua_boi].map((c) => ({ sheetId: sid, startRowIndex: 1, startColumnIndex: c, endColumnIndex: c + 1 })) } } })
      rq.push({ updateDimensionProperties: { range: { sheetId: sid, dimension: 'COLUMNS', startIndex: NK.id, endIndex: NK.id + 1 }, properties: { hiddenByUser: true }, fields: 'hiddenByUser' } },
        { setDataValidation: { range: { sheetId: sid, startRowIndex: 1, endRowIndex: 1 + t.dong.length, startColumnIndex: NK.loai, endColumnIndex: NK.loai + 1 },
          rule: { condition: { type: 'ONE_OF_LIST', values: ['Nhập', 'Xuất', 'Điều chỉnh'].map((x) => ({ userEnteredValue: x })) }, strict: false, showCustomUi: true } } },
        { setDataValidation: { range: { sheetId: sid, startRowIndex: 1, endRowIndex: 1 + t.dong.length, startColumnIndex: NK.ma, endColumnIndex: NK.ma + 1 },
          rule: { condition: { type: 'ONE_OF_RANGE', values: [{ userEnteredValue: `=${q(TAB_NX.danh_muc.ten)}!$B$2:$B` }] }, strict: false, showCustomUi: true,
            inputMessage: 'Sửa mã: chọn trong danh sách hoặc gõ mã. Lượt sau (≤ 5 phút) bot ghi vào sổ + lịch sử sửa.' } } })
    }
    else rq.push({ addProtectedRange: { protectedRange: { range: { sheetId: sid }, description: 'kho-nx: chỉ xem', warningOnly: true } } })
    // Cột link → nhãn ngắn bấm được (giá trị đã ghi RAW là URL ở bước trên).
    t.cot.forEach((ten, c) => {
      if (!NHAN_LINK[ten] || !t.dong.length) return
      rq.push({ updateCells: { range: { sheetId: sid, startRowIndex: 1, endRowIndex: 1 + t.dong.length, startColumnIndex: c, endColumnIndex: c + 1 },
        rows: t.dong.map((r) => ({ values: [oLink(r[c], NHAN_LINK[ten])] })), fields: 'userEnteredValue,textFormatRuns' } })
    })
    // Nhật ký: dòng tiêu đề mỗi ngày — gộp ô cả hàng, nền xanh nhạt, chữ đậm (dòng 0 của dữ liệu = hàng 2 trên Sheet).
    if (k === 'nhat_ky') {
      rq.push({ unmergeCells: { range: { sheetId: sid, startRowIndex: 1, startColumnIndex: 0, endColumnIndex: n } } })
      for (const i of t.tieu_de ?? []) {
        const range = { sheetId: sid, startRowIndex: i + 1, endRowIndex: i + 2, startColumnIndex: 0, endColumnIndex: n }
        rq.push({ mergeCells: { range, mergeType: 'MERGE_ALL' } },
          { repeatCell: { range, cell: { userEnteredFormat: { backgroundColor: rgb('#D9E2F3'), textFormat: { bold: true, foregroundColor: rgb('#1F3864') } } },
            fields: 'userEnteredFormat(backgroundColor,textFormat)' } })
      }
    }
  }
  // Ô "Mã duyệt": chọn từ tab Danh mục mã (vẫn gõ tay được); cột id ẩn.
  if (canGhi.has(TAB_NX.cho_duyet.ten)) rq.push({ setDataValidation: { range: { sheetId: id(TAB_NX.cho_duyet), startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 10, endColumnIndex: 11 },
    rule: { condition: { type: 'ONE_OF_RANGE', values: [{ userEnteredValue: `=${q(TAB_NX.danh_muc.ten)}!$A$2:$A` }] }, strict: false, showCustomUi: true,
      inputMessage: 'Chọn "Tên — Mã" hoặc gõ mã. Gõ BỎ QUA nếu không phải hàng kho.' } } })
  if (canGhi.has(TAB_NX.cho_duyet.ten)) rq.push({ updateDimensionProperties: { range: { sheetId: id(TAB_NX.cho_duyet), dimension: 'COLUMNS', startIndex: 0, endIndex: 1 }, properties: { hiddenByUser: true }, fields: 'hiddenByUser' } })
  // Thứ tự tab: Hướng dẫn → sổ → Ghép tên gọi → Xem trước bot → Danh mục mã.
  if (epGhi || moiTao.size || rqTab.length) THU_TU.flatMap((k) => (k === 'NHAT_KY' ? nk.map((t) => t.ten) : [TAB_NX[k]?.ten ?? k]))
    .map((ten) => meta.find((x) => x.title === ten)).filter(Boolean)
    .forEach((p, i) => rq.push({ updateSheetProperties: { properties: { sheetId: p.sheetId, index: i }, fields: 'index' } }))
  if (rq.length) await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: rq } })
  return { ...ketQua, ghi: daGhi.map((t) => t.ten), dong: Object.fromEntries(daGhi.map((t) => [t.ten, t.dong.length])),
    anh_chup: anhChupNhatKy(tabs.filter((t) => t.k === 'nhat_ky')), dau: dauMoi }
}

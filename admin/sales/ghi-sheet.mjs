// ĐƠN NHẬP TRÊN APP → ghi về Google Sheet Sales (việc 4, duyệt 04/11/2026). Sheet là NGUỒN CHUẨN; app là thêm một cửa nhập / sửa.
//  * Đơn mới trên app  → thêm dòng (mỗi sản phẩm một dòng) cuối tab DON_* của đơn. Ghi chú có "[App] nhập bởi <email>".
//  * Sửa đơn trên app  → CHỈ ghi các ô vừa đổi (so với bản app lần trước bot thấy) — ô người khác sửa trên Sheet giữ nguyên.
//                        Đổi danh sách sản phẩm → chèn / bớt dòng của đúng mã đơn đó.
//  * Xoá đơn trên app  → "Tình trạng hàng" = Huỷ + ghi chú, KHÔNG xoá dòng (chỉ với đơn bot đã ghi lên Sheet).
//  * Không bao giờ ghi vào cột công thức (Mã chuẩn, Tên SP, giá trước VAT, thành tiền, Còn cần thu — ARRAYFORMULA ở dòng 2):
//    chỉ ghi những cột có tên trong bảng ánh xạ dưới đây, tìm cột theo TÊN tiêu đề (tab DON_TANG bố cục khác vẫn đúng).
//  * Lần chạy đầu (hoặc đổi Sheet đích): chỉ chụp lại đơn app đang có, không ghi gì.
// Nhật ký: tab NHAT_KY_APP trong chính Sheet + một tin Discord mỗi lượt có việc. Nguồn dữ liệu: hàm chỉ đọc bot_ds_don_app (db/sales/bot-don-app.sql).
// Chạy trong vòng thường trực của bot kho (admin/kho/nx-chay.mjs theo-doi), mỗi ~60 giây. Cấu hình: kenh/don-app-sheet.json.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const TAB_DON = ['DON_POE', 'DON_POU', 'DON_OTHERS', 'DON_TANG']
export const TAB_NHAT_KY = 'NHAT_KY_APP'
const MAU_HUY = 'Huỷ'

/** Trường cấp ĐƠN (ghi giống nhau ở mọi dòng của đơn) → tiền tố tên cột trên Sheet. */
export const TRUONG_DON = [
  ['partner_order_code', 'Mã đơn đối tác'], ['order_date', 'Ngày nhận đơn'], ['kenh', 'Kênh'], ['kenh_chi_tiet', 'Chi tiết kênh'],
  ['customer_name', 'Khách hàng'], ['phone', 'SĐT'], ['address', 'Địa chỉ'], ['province', 'Tỉnh/Thành'], ['status', 'Tình trạng hàng'],
  ['payment_status', 'Tình trạng thanh toán'], ['note', 'Ghi chú'], ['shipping_code', 'Mã vận đơn'], ['tracking_url', 'Link Tracking'],
  ['install_date', 'Ngày lắp đặt'], ['kich_hoat_bh', 'Kích hoạt BH'], ['gui_hdsd', 'Gửi HDSD'], ['qua_tang', 'Quà tặng'],
  ['su_dung_qua_tang', 'Sử dụng quà tặng'], ['payment_method', 'Hình thức thanh toán'], ['tien_coc', 'Số tiền đã cọc'],
  ['xuat_hoa_don', 'Xuất hóa đơn'], ['da_doi_soat', 'Đã đối soát'],
]
/** Trường cấp SẢN PHẨM (mỗi dòng một sản phẩm). */
export const TRUONG_SP = [['ma', 'Mã SP'], ['sl', 'Số lượng'], ['gia', 'Đơn giá sau VAT'], ['vat', 'VAT %']]
const COT_MA = 'Mã đơn nội bộ', COT_THANG = 'Tháng báo cáo'
const TEN_TRUONG = Object.fromEntries([...TRUONG_DON, ...TRUONG_SP])

export const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim()

/** Dòng tiêu đề → { khoá trường: chỉ số cột (0-based) }. Cột không có trên tab (vd DON_TANG thiếu "Mã vận đơn") thì vắng mặt. */
export function chiSoCot(tieuDe) {
  const td = tieuDe.map(boDau), out = {}
  const tim = (ten) => { const b = boDau(ten); const i = td.findIndex((x) => x === b || x.startsWith(b)); return i < 0 ? undefined : i }
  for (const [k, ten] of [...TRUONG_DON, ...TRUONG_SP, ['_ma', COT_MA], ['_thang', COT_THANG]]) { const i = tim(ten); if (i !== undefined) out[k] = i }
  return out
}

export const ngaySerial = (iso) => {
  if (!iso) return ''
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5
}
/** Mã sản phẩm thật (không phải câu mô tả quà kiểu "01 lõi CFNC voucher (5.000.000) · …"). */
export const laMaSp = (s) => /^[A-Za-z0-9][A-Za-z0-9._/+-]{0,39}$/.test(String(s ?? '').trim())
const so = (v) => (v === null || v === undefined || v === '' ? '' : Number(v))

/** Đơn app (một phần tử của bot_ds_don_app) → giá trị ĐÚNG như sẽ nằm trên Sheet. */
export function phang(o) {
  const quaChu = (o.items ?? []).filter((i) => i.is_gift && !laMaSp(i.internal_code)).map((i) => String(i.internal_code || i.product_name || '').trim()).filter(Boolean)
  const truong = {
    partner_order_code: o.partner_order_code ?? '', order_date: ngaySerial(o.order_date), kenh: o.kenh ?? '', kenh_chi_tiet: o.kenh_chi_tiet ?? '',
    customer_name: o.customer_name ?? '', phone: o.phone ?? '', address: o.address ?? '', province: o.province ?? '', status: o.status ?? '',
    payment_status: o.payment_status ?? '', note: [o.note, `[App] nhập bởi ${o.created_by || '?'}`].filter(Boolean).join(' · '),
    shipping_code: o.shipping_code ?? '', tracking_url: o.tracking_url ?? '', install_date: ngaySerial(o.install_date),
    kich_hoat_bh: !!o.kich_hoat_bh, gui_hdsd: !!o.gui_hdsd, qua_tang: [o.qua_tang, ...quaChu].filter(Boolean).join(' · '),
    su_dung_qua_tang: o.su_dung_qua_tang ?? '', payment_method: o.payment_method ?? '', tien_coc: so(o.tien_coc),
    xuat_hoa_don: !!o.xuat_hoa_don, da_doi_soat: !!o.da_doi_soat,
  }
  const dong = (o.items ?? []).filter((i) => !(i.is_gift && !laMaSp(i.internal_code))).map((i) => ({
    ma: i.internal_code ?? '', sl: so(i.quantity), gia: so(i.unit_price_vat),
    vat: ['KCT', 'KAD'].includes(i.vat_loai) ? i.vat_loai : so(i.vat_pct),
  }))
  return { tab: TAB_DON.includes(o.source_tab) ? o.source_tab : 'DON_OTHERS', truong, dong, nguoi: o.created_by ?? '' }
}

/**
 * So đơn app hiện tại với bản bot đã chụp (tt.don) → việc cần làm. tt = null → lần đầu: chỉ chụp.
 * Bản chụp: { [mã]: { nguon: 'app' (bot đã thêm lên Sheet) | 'cu' (có trước khi bot chạy) | 'trung' (mã trùng đơn khác trên Sheet), ph, da_huy? } }
 */
export function thayDoi(ds, tt) {
  if (!tt) return { khoi_tao: true, viec: [] }
  const viec = [], dangCo = new Set()
  for (const o of ds) {
    const ma = o.order_code; dangCo.add(ma)
    const ph = phang(o), cu = tt.don[ma]
    if (!cu) { viec.push({ loai: 'tao', ma, ph }); continue }
    if (cu.nguon === 'trung') continue
    const truongDoi = TRUONG_DON.map(([k]) => k).filter((k) => JSON.stringify(ph.truong[k]) !== JSON.stringify(cu.ph.truong[k]))
    const dongDoi = JSON.stringify(ph.dong) !== JSON.stringify(cu.ph.dong)
    if (truongDoi.length || dongDoi) viec.push({ loai: 'sua', ma, ph, truongDoi, dongDoi, tab: cu.ph.tab })
  }
  for (const [ma, cu] of Object.entries(tt.don)) if (!dangCo.has(ma) && cu.nguon === 'app' && !cu.da_huy) viec.push({ loai: 'huy', ma, tab: cu.ph.tab })
  return { viec }
}

/** Giá trị các ô của MỘT dòng (mảng thưa theo chỉ số cột). sp = sản phẩm của dòng (null = không ghi phần sản phẩm). */
export function oDong(cot, ph, sp, { ma, thang, chiTruong } = {}) {
  const o = []
  const dat = (k, v) => { if (cot[k] !== undefined) o[cot[k]] = v }
  if (ma !== undefined) dat('_ma', ma)
  if (thang !== undefined) dat('_thang', thang)
  for (const [k] of TRUONG_DON) if (!chiTruong || chiTruong.includes(k)) dat(k, ph.truong[k])
  if (sp !== null) for (const [k] of TRUONG_SP) dat(k, sp?.[k] ?? '')
  return o
}

export const chuCot = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s }
/** Mảng thưa của dòng số `hang` (1-based) → các vùng liền nhau để values.batchUpdate (bỏ qua chỗ trống = cột công thức / không quản). */
export function vungGhi(tab, hang, o) {
  const out = []; let dau = -1
  for (let i = 0; i <= o.length; i++) {
    const co = i < o.length && o[i] !== undefined
    if (co && dau < 0) dau = i
    if (!co && dau >= 0) { out.push({ range: `'${tab}'!${chuCot(dau)}${hang}:${chuCot(i - 1)}${hang}`, values: [o.slice(dau, i)] }); dau = -1 }
  }
  return out
}

/** Bảng một tab đã đọc (values từ A1) → { cot, dong: Map mã → [số dòng 1-based], cuoi: dòng cuối có mã, hang(i) }. */
export function docTab(values) {
  const cot = chiSoCot(values[0] ?? []), dong = new Map(); let cuoi = 1
  for (let i = 1; i < values.length; i++) {
    const ma = String(values[i]?.[cot._ma ?? 0] ?? '').trim()
    if (!ma) continue
    cuoi = i + 1
    if (!dong.has(ma)) dong.set(ma, [])
    dong.get(ma).push(i + 1)
  }
  return { cot, dong, cuoi, values }
}

const ngayVN = (d = new Date()) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
const lucVN = (d = new Date()) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
export const tenTruong = (ks) => ks.map((k) => TEN_TRUONG[k] ?? k).join(', ')

// ---------------------------------------------------------------- IO
const GOC = dirname(dirname(dirname(fileURLToPath(import.meta.url))))
const FILE_CH = join(GOC, 'kenh', 'don-app-sheet.json')
const FILE_TT = join(homedir(), 'Bots', '.state', 'don-app-sheet.json')
const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})
export const cauHinhGhiSheet = () => (existsSync(FILE_CH) ? JSON.parse(readFileSync(FILE_CH, 'utf8')) : { bat: false })
const docTT = () => (existsSync(FILE_TT) ? JSON.parse(readFileSync(FILE_TT, 'utf8')) : null)
function luuTT(o) { const tam = `${FILE_TT}.tam`; writeFileSync(tam, JSON.stringify(o)); renameSync(tam, FILE_TT) }

/**
 * Một lượt. ketNoi() → mảng đơn app; api = google.sheets v4; gui(noiDung) gửi Discord. Trả { khoi_tao? , lam: [...], canh_bao: [...] }.
 * fileTT cho test (mặc định ~/Bots/.state/don-app-sheet.json).
 */
export async function ghiSheet({ ch = cauHinhGhiSheet(), ketNoi, api, gui, doc = docTT, luu = luuTT } = {}) {
  const ds = await ketNoi()
  let tt = doc()
  if (tt && tt.sheet_id !== ch.sheet_id) tt = null                    // đổi Sheet đích (bản sao → thật): chụp lại từ đầu
  const { khoi_tao, viec } = thayDoi(ds, tt)
  if (khoi_tao) {
    luu({ sheet_id: ch.sheet_id, khoi_tao: new Date().toISOString(), don: Object.fromEntries(ds.map((o) => [o.order_code, { nguon: 'cu', ph: phang(o) }])) })
    return { khoi_tao: ds.length, lam: [], canh_bao: [] }
  }
  if (!viec.length) return { lam: [], canh_bao: [] }

  const sid = ch.sheet_id
  const meta = async () => Object.fromEntries((await api.spreadsheets.get({ spreadsheetId: sid, fields: 'sheets(properties(sheetId,title,gridProperties(rowCount)))' })).data.sheets.map((s) => [s.properties.title, s.properties]))
  const docBang = async (tab) => docTab((await api.spreadsheets.values.get({ spreadsheetId: sid, range: `'${tab}'!A1:AZ`, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values ?? [])
  const ghi = async (data) => { if (data.length) await api.spreadsheets.values.batchUpdate({ spreadsheetId: sid, requestBody: { valueInputOption: 'RAW', data } }) }
  const timTab = async (ma, uuTien) => { for (const t of [uuTien, ...TAB_DON.filter((x) => x !== uuTien)]) { const b = await docBang(t); if (b.dong.has(ma)) return [t, b] } return [uuTien, null] }

  const lam = [], canhBao = [], nhatKy = []
  for (const v of viec) {
    try {
      if (v.loai === 'tao') {
        const [tab, b0] = await timTab(v.ma, v.ph.tab)
        if (b0) {                                                         // mã đã có trên Sheet
          const tenSheet = b0.values[b0.dong.get(v.ma)[0] - 1]?.[b0.cot.customer_name]
          const cungKhach = boDau(tenSheet) === boDau(v.ph.truong.customer_name)
          tt.don[v.ma] = { nguon: cungKhach ? 'app' : 'trung', ph: { ...v.ph, tab } }
          if (cungKhach) lam.push({ viec: 'Đã có sẵn', ma: v.ma, tab, chi_tiet: 'mã + khách đã có trên Sheet, không ghi thêm' })
          else canhBao.push(`⚠️ ${v.ma}: mã này trên Sheet (${tab}) là đơn của khách khác — bot KHÔNG ghi, cần đổi mã một bên.`)
          continue
        }
        const b = await docBang(v.ph.tab), m = await meta()
        const n = Math.max(v.ph.dong.length, 1), tu = b.cuoi + 1
        const thieu = tu + n - 1 - m[v.ph.tab].gridProperties.rowCount
        if (thieu > 0) await api.spreadsheets.batchUpdate({ spreadsheetId: sid, requestBody: { requests: [{ appendDimension: { sheetId: m[v.ph.tab].sheetId, dimension: 'ROWS', length: thieu + 50 } }] } })
        const thang = v.ph.truong.order_date ? String(ds.find((o) => o.order_code === v.ma)?.order_date ?? '').slice(0, 7) : ''
        const data = []
        for (let i = 0; i < n; i++) data.push(...vungGhi(v.ph.tab, tu + i, oDong(b.cot, v.ph, v.ph.dong[i] ?? {}, { ma: v.ma, thang })))
        await ghi(data)
        tt.don[v.ma] = { nguon: 'app', ph: v.ph }
        lam.push({ viec: 'Tạo', ma: v.ma, tab: v.ph.tab, chi_tiet: `${n} dòng (dòng ${tu}${n > 1 ? `–${tu + n - 1}` : ''})`, nguoi: v.ph.nguoi })
      } else if (v.loai === 'sua') {
        const [tab, b] = await timTab(v.ma, v.tab)
        if (!b) {
          if (!tt.don[v.ma].mat_dong) canhBao.push(`⚠️ ${v.ma} vừa sửa trên app nhưng không thấy dòng nào trên Sheet — bot không ghi.`)
          tt.don[v.ma] = { ...tt.don[v.ma], ph: v.ph, mat_dong: true }
          continue
        }
        let hang = b.dong.get(v.ma), bang = b
        const n = Math.max(v.ph.dong.length, 1)
        if (v.dongDoi && n !== hang.length) {
          const sheetId = (await meta())[tab].sheetId, cuoi = hang[hang.length - 1]
          const rq = n > hang.length
            ? [{ insertDimension: { range: { sheetId, dimension: 'ROWS', startIndex: cuoi, endIndex: cuoi + n - hang.length }, inheritFromBefore: true } }]
            : hang.slice(n).reverse().map((h) => ({ deleteDimension: { range: { sheetId, dimension: 'ROWS', startIndex: h - 1, endIndex: h } } }))
          await api.spreadsheets.batchUpdate({ spreadsheetId: sid, requestBody: { requests: rq } })
          const thangCu = b.values[hang[0] - 1]?.[b.cot._thang] ?? ''
          bang = await docBang(tab)
          const daCo = bang.dong.get(v.ma) ?? []
          hang = n > daCo.length ? [...daCo, ...Array.from({ length: n - daCo.length }, (_, i) => daCo[daCo.length - 1] + 1 + i)] : daCo
          const moi = hang.slice(daCo.length)                              // dòng vừa chèn (chưa có mã): ghi đủ
          const data = []
          hang.forEach((h, i) => data.push(...vungGhi(tab, h, moi.includes(h)
            ? oDong(bang.cot, v.ph, v.ph.dong[i] ?? {}, { ma: v.ma, thang: thangCu })
            : oDong(bang.cot, v.ph, v.ph.dong[i] ?? {}, { chiTruong: v.truongDoi }))))
          await ghi(data)
        } else {
          const data = []
          hang.forEach((h, i) => data.push(...vungGhi(tab, h, oDong(bang.cot, v.ph, v.dongDoi ? (v.ph.dong[i] ?? {}) : null, { chiTruong: v.truongDoi }))))
          await ghi(data)
        }
        tt.don[v.ma] = { ...tt.don[v.ma], ph: { ...v.ph, tab }, mat_dong: false }
        const doi = [...(v.truongDoi.length ? [tenTruong(v.truongDoi)] : []), ...(v.dongDoi ? [`sản phẩm (${n} dòng)`] : [])]
        lam.push({ viec: 'Sửa', ma: v.ma, tab, chi_tiet: doi.join('; '), nguoi: v.ph.nguoi })
      } else if (v.loai === 'huy') {
        const [tab, b] = await timTab(v.ma, v.tab)
        tt.don[v.ma] = { ...tt.don[v.ma], da_huy: true }
        if (!b) { canhBao.push(`⚠️ ${v.ma} vừa xoá trên app nhưng không thấy trên Sheet — không có gì để đánh dấu Huỷ.`); continue }
        const huy = (b.values.slice(1).map((r) => r?.[b.cot.status]).find((x) => boDau(x) === boDau(MAU_HUY))) ?? MAU_HUY
        const ghiChu = `[App] Đã xoá trên app ${ngayVN()} → Huỷ`
        const data = []
        for (const h of b.dong.get(v.ma)) {
          const cu = String(b.values[h - 1]?.[b.cot.note] ?? '')
          const o = []; o[b.cot.status] = huy; if (b.cot.note !== undefined) o[b.cot.note] = cu.includes(ghiChu) ? cu : [ghiChu, cu].filter(Boolean).join(' · ')
          data.push(...vungGhi(tab, h, o))
        }
        await ghi(data)
        lam.push({ viec: 'Huỷ', ma: v.ma, tab, chi_tiet: `${b.dong.get(v.ma).length} dòng → Tình trạng hàng = Huỷ (không xoá dòng)` })
      }
    } catch (e) { canhBao.push(`❌ ${v.ma} (${v.loai}): ${String(e?.message ?? e).slice(0, 200)}`) }
  }
  for (const x of lam) nhatKy.push([lucVN(), x.ma, x.tab, x.viec, x.chi_tiet, x.nguoi ?? ''])
  for (const c of canhBao) nhatKy.push([lucVN(), '', '', 'Cảnh báo', c, ''])
  luu(tt)                                                                  // lưu bản chụp TRƯỚC khi báo (báo lỗi không làm ghi lại lần nữa)
  if (nhatKy.length) {
    try {
      const m = await meta()
      if (!m[TAB_NHAT_KY]) {
        await api.spreadsheets.batchUpdate({ spreadsheetId: sid, requestBody: { requests: [{ addSheet: { properties: { title: TAB_NHAT_KY } } }] } })
        await api.spreadsheets.values.update({ spreadsheetId: sid, range: `'${TAB_NHAT_KY}'!A1`, valueInputOption: 'RAW', requestBody: { values: [['Lúc', 'Mã đơn', 'Tab', 'Việc', 'Chi tiết', 'Người nhập (app)']] } })
      }
      await api.spreadsheets.values.append({ spreadsheetId: sid, range: `'${TAB_NHAT_KY}'!A:F`, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: nhatKy } })
    } catch (e) { canhBao.push(`❌ ghi nhật ký: ${String(e?.message ?? e).slice(0, 120)}`) }
    if (gui) {
      const link = `https://docs.google.com/spreadsheets/d/${sid}/edit`
      await gui([`📝 **App → Sheet Sales**${ch.ten_sheet ? ` (${ch.ten_sheet})` : ''}`,
        ...lam.map((x) => `• ${x.viec} **${x.ma}** · ${x.tab} · ${x.chi_tiet}`), ...canhBao, `[mở Sheet](<${link}>) · nhật ký ở tab ${TAB_NHAT_KY}`].join('\n'))
    }
  }
  return { lam, canh_bao: canhBao }
}

/** Kết nối thật: role kho_bot_serial gọi bot_ds_don_app. */
export async function ketNoiThat() {
  const url = env(join(homedir(), 'Bots', '.secrets', 'kho-bot-serial.env')).KHO_BOT_SERIAL_DB_URL
  if (!url) throw new Error('Thiếu KHO_BOT_SERIAL_DB_URL')
  const { default: pg } = await import('../../shopee/node_modules/pg/lib/index.js')
  const { cauHinhSsl } = await import('../../shopee/tri-thuc.mjs')
  return async () => {
    const c = new pg.Client({ connectionString: url, ssl: cauHinhSsl().ssl }); await c.connect()
    try { return (await c.query('select bot_ds_don_app() as j')).rows[0].j } finally { await c.end() }
  }
}

export async function sheetsApi() {
  for (const [k, f] of [['GOOGLE_OAUTH_CREDENTIALS_JSON', 'credentials.json'], ['GOOGLE_OAUTH_TOKEN_JSON', 'token.json']]) {
    const p = join(GOC, 'admin', 'bo-may', f); if (!process.env[k] && existsSync(p)) process.env[k] = readFileSync(p, 'utf8')
  }
  const { google } = await import('googleapis')
  const { getAuthClient } = await import('../bo-may/lib/google-auth.mjs')
  return google.sheets({ version: 'v4', auth: getAuthClient() })
}

export function guiDiscordKenh(token, kenh) {
  return async (noiDung) => {
    const r = await fetch(`https://discord.com/api/v10/channels/${kenh}/messages`, {
      method: 'POST', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: noiDung.slice(0, 1990), allowed_mentions: { parse: [] } }) })
    if (!r.ok) throw new Error(`gửi Discord ${r.status}: ${(await r.text()).slice(0, 120)}`)
  }
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const ch = cauHinhGhiSheet()
  const token = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
  ghiSheet({ ch, ketNoi: await ketNoiThat(), api: await sheetsApi(), gui: ch.kenh_bao ? guiDiscordKenh(token, ch.kenh_bao) : null })
    .then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e.message); process.exit(1) })
}

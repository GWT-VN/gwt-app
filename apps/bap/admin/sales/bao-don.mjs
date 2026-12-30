// Báo ĐƠN MỚI vào Discord #chăm-sóc-khách-hàng (giao 04/11/2026). Nguồn: DB app GWT (hàm chỉ đọc bot_ds_don — db/sales/bot-bao-don.sql)
// gộp đơn từ Google Sheet Sales (chị Hiền nhập + bấm Đồng bộ) và đơn nhập trên app. Mỗi mã đơn báo MỘT lần (nhớ trong
// ~/Bots/.state/bao-don.json). Lần chạy đầu: chỉ ghi nhớ đơn đang có, không báo (tránh dồn hàng trăm tin cũ).
// Chạy trong vòng thường trực của bot kho (admin/kho/nx-chay.mjs theo-doi), mỗi ~60 giây. Hàm thuần ở trên (test), IO ở dưới.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { dongSheet, SHEET } from '../chung/link-sheet.mjs'
import { APP_URL } from '../app-url.mjs'

// Kênh báo đơn: kenh/kho-nx.json bao_don_kenh (10/11/2026 Hiệp: #báo-cáo-doanh-thu, cùng kênh tổng kết). Quy tắc 05/11/2026: MỌI bot gửi vào Kho test trước, người dùng duyệt mới chuyển
// sang #chăm-sóc-khách-hàng (1484054530202271915).
const KENH_KHO_TEST = '1566765911690575983'
export const KENH_BAO_DON = (() => { try { return JSON.parse(readFileSync(new URL('../../kenh/kho-nx.json', import.meta.url), 'utf8')).bao_don_kenh || KENH_KHO_TEST } catch { return KENH_KHO_TEST } })()
// Tin TỔNG KẾT doanh số 20:00 → kênh riêng (kho-nx.json tong_ket_kenh; 09/11/2026 Hiệp: #báo-cáo-doanh-thu). Chưa đặt → như báo đơn.
export const KENH_TONG_KET = (() => { try { return JSON.parse(readFileSync(new URL('../../kenh/kho-nx.json', import.meta.url), 'utf8')).tong_ket_kenh || KENH_BAO_DON } catch { return KENH_BAO_DON } })()
const SHEET_SALES = SHEET.SALES
const GID = { DON_POE: 638190233, DON_POU: 1711217276, DON_OTHERS: 1555361261, DON_TANG: 457279497 }
const LOAI = { DON_POE: 'POE', DON_POU: 'POU', DON_OTHERS: 'Khác', DON_TANG: 'Đơn tặng' }
const GIO_TONG_KET = 20                                       // 20:00 giờ VN: tin tổng kết doanh số ngày + tháng (05/11/2026)
const CACH_TIN_MS = 1200                                      // mỗi đơn một tin (bỏ tin gộp 05/11) — giãn ra cho khỏi vượt giới hạn Discord

const tien = (n) => `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0))}đ`
const gio = (iso) => (iso ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(new Date(iso)) : '')
// order_date từ pg là Date (nửa đêm giờ máy) hoặc chuỗi 'YYYY-MM-DD' → dd/mm/yyyy. (05/11: String(Date) ra "Thu Nov 05".)
const ngay = (d) => {
  if (!d) return ''
  if (d instanceof Date) return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
  return String(d).slice(0, 10).split('-').reverse().join('/')
}

/** Đơn chưa báo (mỗi mã một lần; cùng mã có cả bản Sheet lẫn app → lấy bản app). Sắp theo ngày đơn. */
/** Tên khách chuẩn hoá để so (bỏ dấu, hoa thường, khoảng trắng thừa). */
export const tenKhach = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Đơn cần báo. `daBaoKhach` = { mã: tên khách lúc đã báo }: cùng mã mà KHÁC khách là một đơn khác dùng lại mã (05/11/2026:
 * đơn thử "Khách Thử Bot" trên app chiếm 261105-U001, tối đó đơn thật trên Sheet cũng là 261105-U001 → bị bỏ sót) → vẫn báo.
 * Mã cũ chưa ghi tên khách → coi như đã báo (như trước).
 */
export function donCanBao(ds, daBao, daBaoKhach = {}) {
  const theoMa = new Map()
  for (const d of ds) { const cu = theoMa.get(d.order_code); if (!cu || (d.nguon === 'app' && cu.nguon !== 'app')) theoMa.set(d.order_code, d) }
  const daBaoRoi = (d) => daBao.has(d.order_code) && (!(d.order_code in daBaoKhach) || daBaoKhach[d.order_code] === tenKhach(d.customer_name))
  return [...theoMa.values()].filter((d) => !daBaoRoi(d))
    .sort((a, b) => String(a.order_date).localeCompare(String(b.order_date)) || a.order_code.localeCompare(b.order_code))
}

/** Kênh dễ đọc: "Ecom (Shopee)", "Trực tiếp". */
const tenKenh = (d) => (d.channel ? `${d.channel}${d.channel_detail && d.channel_detail !== d.channel ? ` (${d.channel_detail})` : ''}` : d.channel_detail || '')

/**
 * Nội dung một tin báo đơn (Discord markdown). Mẫu CEO dễ theo dõi (05/11/2026): TIỀN · KHÁCH · TỈNH · KÊNH lên đầu, in đậm;
 * sản phẩm bằng tên; mã đơn + nguồn + link ở dòng cuối. Không có SĐT / địa chỉ.
 */
export function tinBaoDon(d) {
  const loai = LOAI[d.source_tab] ?? d.source_tab ?? ''
  const link = d.nguon === 'app' ? `${APP_URL}/sales/don/${encodeURIComponent(d.order_code)}`
    : `https://docs.google.com/spreadsheets/d/${SHEET_SALES}/edit#gid=${GID[d.source_tab] ?? 0}`
  const nguon = d.nguon === 'app' ? `nhập trên app (${d.nguoi_tao ?? '?'})` : 'nhập trên Sheet Sales'
  return [
    `🆕 **Đơn mới · ${tien(d.tong_vat)}**`,
    `👤 Khách: **${d.customer_name || 'chưa ghi tên'}** · 📍 **${d.province || 'chưa ghi tỉnh'}**`,
    `🛍️ Kênh: **${tenKenh(d) || 'chưa ghi kênh'}**`,
    `📦 ${d.san_pham || 'chưa có sản phẩm'}`,
    `-# ${d.order_code}${loai ? ` · ${loai}` : ''} · ngày ${ngay(d.order_date)} · ${nguon} · [xem đơn](<${link}>)`,
  ].join('\n')
}

/** Ngày theo giờ VN dạng YYYY-MM-DD (nhận Date của pg hoặc chuỗi). */
export const isoVN = (d) => (d instanceof Date ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d) : String(d ?? '').slice(0, 10))
const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase()
/** Đơn không tính doanh số: Huỷ, Hoàn hàng. */
export const khongTinh = (d) => /huy|hoan hang/.test(boDau(d.tinh_trang_hang))

/**
 * Tổng kết doanh số (gồm VAT) cho ngày `ngay` (YYYY-MM-DD giờ VN) và tháng chứa ngày đó. Mỗi mã đơn một lần; mã có cả bản
 * Sheet lẫn app → lấy bản SHEET (nguồn chuẩn). Bỏ đơn Huỷ / Hoàn hàng. Gom theo kênh.
 */
export function tongKet(ds, ngay) {
  const theoMa = new Map()
  for (const d of ds) { const cu = theoMa.get(d.order_code); if (!cu || (d.nguon === 'sheet' && cu.nguon !== 'sheet')) theoMa.set(d.order_code, d) }
  const moi = () => ({ so: 0, tien: 0, kenh: new Map() })
  const kq = { ngay: moi(), thang: moi(), huy_ngay: 0 }
  for (const d of theoMa.values()) {
    const nd = isoVN(d.order_date)
    if (nd.slice(0, 7) !== ngay.slice(0, 7)) continue
    if (khongTinh(d)) { if (nd === ngay) kq.huy_ngay++; continue }
    for (const [khoa, dung] of [['thang', true], ['ngay', nd === ngay]]) {
      if (!dung) continue
      const g = kq[khoa], k = d.channel || 'Chưa ghi kênh', t = Number(d.tong_vat) || 0
      g.so++; g.tien += t
      const x = g.kenh.get(k) ?? { so: 0, tien: 0 }; x.so++; x.tien += t; g.kenh.set(k, x)
    }
  }
  return kq
}

/** Tin tổng kết cuối ngày (Discord markdown) — dễ đọc cho CEO. */
export function tinTongKet(kq, ngay) {
  const [y, m, dd] = ngay.split('-')
  const kenh = (g) => [...g.kenh.entries()].sort((a, b) => b[1].tien - a[1].tien).map(([k, x]) => `   • ${k}: ${tien(x.tien)} (${x.so} đơn)`)
  return [
    `📊 **Tổng kết doanh số ngày ${dd}/${m}/${y}**`,
    `**Hôm nay: ${tien(kq.ngay.tien)}** · ${kq.ngay.so} đơn${kq.huy_ngay ? ` · ${kq.huy_ngay} đơn huỷ/hoàn (không tính)` : ''}`,
    ...(kq.ngay.so ? kenh(kq.ngay) : ['   • Chưa có đơn nào']),
    `**Tháng ${m}/${y} (đến hôm nay): ${tien(kq.thang.tien)}** · ${kq.thang.so} đơn`,
    ...kenh(kq.thang),
    `-# Gồm VAT · đơn Sheet Sales + app · bỏ đơn Huỷ / Hoàn hàng · ngày theo "Ngày nhận đơn"`,
    dongSheet('Sheet Sales', SHEET.SALES),
  ].join('\n')
}

// ---------------------------------------------------------------- IO
const FILE = join(homedir(), 'Bots', '.state', 'bao-don.json')
const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})

// Chờ đơn nhập xong (10/11/2026 Hiệp: đơn 261110-E001 bị báo lúc chị Hiền đang nhập dở → 151,6tr thay vì 230,9tr, "? ×0").
// Đơn chỉ báo khi "ký" (tiền | số dòng | sản phẩm) đứng yên ON_DINH_MS và không còn dòng dở; dở mãi quá CHO_TOI_DA_MS → vẫn báo.
const gioPhut = (d) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
export const ON_DINH_MS = 10 * 60e3
export const CHO_TOI_DA_MS = 60 * 60e3
/** Chữ ký nội dung đơn: đổi tiền / số dòng / sản phẩm → ký đổi. */
export const kyDon = (d) => `${Math.round(Number(d.tong_vat) || 0)}|${d.so_dong ?? ''}|${d.san_pham ?? ''}`
/** Đơn còn dòng nhập dở: dòng chưa có tên/mã SP ("? ×…") hoặc số lượng 0 ("×0"). */
export const donDo = (d) => !d.san_pham || /(^|, )\? ×|×0(?=,|$)/.test(d.san_pham)
/** Cập nhật mốc chờ của một đơn theo ký hiện tại: ký giữ nguyên → giữ mốc; ký đổi → mốc yên mới, giữ mốc thấy lần đầu. */
export const mocCho = (cu, d, nowIso) => (cu?.ky === kyDon(d) ? cu : { ky: kyDon(d), tu: nowIso, dau: cu?.dau ?? nowIso })
/** Đã đủ để báo / sửa: ký yên ≥ ON_DINH_MS, và hết dòng dở (hoặc đã chờ ≥ CHO_TOI_DA_MS kể từ lần đầu thấy). */
export const duBao = (moc, d, nowMs, { onDinh = ON_DINH_MS, toiDa = CHO_TOI_DA_MS } = {}) =>
  moc.ky === kyDon(d) && nowMs - Date.parse(moc.tu) >= onDinh && (!donDo(d) || nowMs - Date.parse(moc.dau) >= toiDa)

/**
 * Một lượt: đọc đơn 60 ngày gần đây → báo từng đơn chưa báo KHI ĐÃ NHẬP XONG (duBao); đơn đã báo mà sau đó đổi tiền /
 * sản phẩm → SỬA lại tin cũ (nhớ id tin trong `tin`); từ 20:00 gửi tổng kết ngày + tháng (một lần/ngày).
 */
export async function baoDon({ token, ketNoi, gui = guiDiscord, sua = suaDiscord, guiTongKet = guiTongKetDiscord, bayGio = () => new Date(), gioTongKet = GIO_TONG_KET, cho = (ms) => new Promise((ok) => setTimeout(ok, ms)), file = FILE, kenhBao = KENH_BAO_DON, canhBao = console.error } = {}) {
  const tt = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
  const tuNgay = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10)
  const ds = await ketNoi(tuNgay)
  if (!tt) {
    const o = { khoi_tao: new Date().toISOString(), da_bao: ds.map((d) => d.order_code), bao_khach: Object.fromEntries(ds.map((d) => [d.order_code, tenKhach(d.customer_name)])) }
    const tam = `${file}.tam`; writeFileSync(tam, JSON.stringify(o)); renameSync(tam, file)
    return { moi: 0, khoi_tao: ds.length }
  }
  const now = bayGio(), nowMs = now.getTime(), nowIso = now.toISOString()
  const daBao = new Set(tt.da_bao ?? []), baoKhach = { ...(tt.bao_khach ?? {}) }, tin = { ...(tt.tin ?? {}) }
  const choCu = tt.cho ?? {}, choMoi = {}
  const luu = (them = {}) => { const tam = `${file}.tam`; writeFileSync(tam, JSON.stringify({ ...tt, da_bao: [...daBao], bao_khach: baoKhach, tin, cho: choMoi, ...them })); renameSync(tam, file) }

  // 1) Đơn mới: chỉ báo khi đã đủ. Mỗi đơn một tin; ghi nhớ NGAY sau mỗi tin — lỗi giữa chừng không báo lại tin đã gửi.
  const moi = donCanBao(ds, daBao, baoKhach)
  const san = []
  for (const d of moi) { const m = mocCho(choCu[d.order_code], d, nowIso); if (duBao(m, d, nowMs)) san.push(d); else choMoi[d.order_code] = m }
  for (const [i, d] of san.entries()) {
    if (i) await cho(CACH_TIN_MS)
    const id = await gui(token, tinBaoDon(d)); daBao.add(d.order_code); baoKhach[d.order_code] = tenKhach(d.customer_name)
    if (id) tin[d.order_code] = { id: String(id), kenh: kenhBao, ky: kyDon(d) }
    luu()
  }

  // 2) Đơn đã báo mà nội dung đổi (nhập tiếp / sửa trên Sheet): sửa tin cũ khi bản mới đã yên. Cùng cách chọn bản như donCanBao.
  const theoMa = new Map()
  for (const d of ds) { const cu = theoMa.get(d.order_code); if (!cu || (d.nguon === 'app' && cu.nguon !== 'app')) theoMa.set(d.order_code, d) }
  let daSua = 0
  for (const [ma, t] of Object.entries(tin)) {
    const d = theoMa.get(ma)
    if (!d) { delete tin[ma]; continue }                                   // ra khỏi cửa sổ 60 ngày → thôi theo dõi
    if (san.includes(d) || kyDon(d) === t.ky || baoKhach[ma] !== tenKhach(d.customer_name)) continue
    const khoa = `sua:${ma}`, m = mocCho(choCu[khoa], d, nowIso)
    if (!duBao(m, d, nowMs)) { choMoi[khoa] = m; continue }
    try {
      await sua(token, t.kenh, t.id, `${tinBaoDon(d)}\n-# ✏️ đã cập nhật lúc ${gioPhut(now)}`)
      tin[ma] = { ...t, ky: kyDon(d) }; daSua++
    } catch (e) {
      if (/Discord 404:/.test(String(e?.message))) delete tin[ma]           // tin đã bị xoá → thôi
      else { choMoi[khoa] = m; canhBao(`Sửa tin báo đơn ${ma}: ${String(e?.message ?? e).slice(0, 120)}`) }
    }
  }
  luu()

  // 3) Tổng kết cuối ngày: từ GIO_TONG_KET giờ VN, mỗi ngày một lần.
  const homNay = isoVN(now)
  const gioVN = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', hourCycle: 'h23' }).format(now))
  let tongKetGui = false
  if (gioVN >= gioTongKet && tt.tong_ket_ngay !== homNay) {
    await guiTongKet(token, tinTongKet(tongKet(ds, homNay), homNay))
    tt.tong_ket_ngay = homNay; luu(); tongKetGui = true
  }
  return { moi: san.length, cho: Object.keys(choMoi).filter((k) => !k.startsWith('sua:')).length, ...(daSua ? { sua: daSua } : {}), ...(tongKetGui ? { tong_ket: homNay } : {}) }
}

export async function guiKenh(token, kenh, noiDung, tag = []) {
  const r = await fetch(`https://discord.com/api/v10/channels/${kenh}/messages`, {
    method: 'POST', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: noiDung, allowed_mentions: { parse: [], ...(tag.length ? { users: tag } : {}) } }) })
  if (!r.ok) throw new Error(`gửi Discord ${r.status}: ${(await r.text()).slice(0, 120)}`)
  try { return (await r.json()).id } catch { return undefined }
}
export const guiDiscord = (token, noiDung) => guiKenh(token, KENH_BAO_DON, noiDung)

/** Sửa tin bot đã gửi (chỉ tin của chính bot). Lỗi → ném "Discord <mã>:" (404 = tin đã bị xoá). */
export async function suaDiscord(token, kenh, id, noiDung) {
  const r = await fetch(`https://discord.com/api/v10/channels/${kenh}/messages/${id}`, {
    method: 'PATCH', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: noiDung, allowed_mentions: { parse: [] } }) })
  if (!r.ok) throw new Error(`sửa tin Discord ${r.status}: ${(await r.text()).slice(0, 120)}`)
}

/**
 * Gửi tin tổng kết vào kênh tổng kết. Kênh đó chặn bot (403 / 404 — chưa cấp quyền xem/gửi) → gửi TẠM vào kênh báo đơn kèm
 * cảnh báo log, để không mất tin 20:00. Lỗi khác (mạng, 5xx) → ném lên như cũ (lượt sau thử lại).
 */
export async function guiTongKetDiscord(token, noiDung, { kenh = KENH_TONG_KET, duPhong = KENH_BAO_DON, gui = guiKenh, canhBao = console.error } = {}) {
  try { await gui(token, kenh, noiDung) } catch (e) {
    if (kenh === duPhong || !/Discord (403|404):/.test(String(e?.message))) throw e
    canhBao(`Tổng kết doanh số: kênh ${kenh} chặn bot (${String(e.message).slice(0, 40)}) — gửi tạm kênh ${duPhong}. Cấp quyền Xem + Gửi tin cho bot ở kênh ${kenh}.`)
    await gui(token, duPhong, noiDung)
  }
}

/** Kết nối thật: role kho_bot_serial (cùng tài khoản DB app của bot), gọi hàm bot_ds_don. */
// Pool dùng chung (admin/kho/db-app.mjs). Mỗi phút chỉ hỏi dấu vân tay bot_ds_don_dau (~40 byte); danh sách đơn 60 ngày (~22 KB)
// chỉ tải lại khi dấu đổi — trước 20/11/2026 tải mỗi phút ≈ 32 MB/ngày. Chưa áp hàm dấu → tải mỗi lần như cũ.
export async function ketNoiThat() {
  const { qApp, laThieuHam } = await import('../kho/db-app.mjs')
  const { taoBoDem } = await import('../kho/bo-dem.mjs')
  let bd = null, ngay = null
  return async (tuNgay) => {
    if (ngay !== tuNgay) {
      ngay = tuNgay
      bd = taoBoDem({ tuoiDau: 0, tuoiKhongDau: 0, layDau: async () => {
        try { return (await qApp('select bot_ds_don_dau($1::date) d', [tuNgay]))[0].d } catch (e) { if (laThieuHam(e)) return null; throw e }
      } })
    }
    return bd.doc('ds', () => qApp('select * from bot_ds_don($1::date)', [tuNgay]))
  }
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const token = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
  baoDon({ token, ketNoi: await ketNoiThat() }).then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e.message); process.exit(1) })
}

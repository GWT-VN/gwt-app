// Báo ĐƠN MỚI vào Discord #chăm-sóc-khách-hàng (giao 04/11/2026). Nguồn: DB app GWT (hàm chỉ đọc bot_ds_don — db/sales/bot-bao-don.sql)
// gộp đơn từ Google Sheet Sales (chị Hiền nhập + bấm Đồng bộ) và đơn nhập trên app. Mỗi mã đơn báo MỘT lần (nhớ trong
// ~/Bots/.state/bao-don.json). Lần chạy đầu: chỉ ghi nhớ đơn đang có, không báo (tránh dồn hàng trăm tin cũ).
// Chạy trong vòng thường trực của bot kho (admin/kho/nx-chay.mjs theo-doi), mỗi ~60 giây. Hàm thuần ở trên (test), IO ở dưới.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const KENH_BAO_DON = '1484054530202271915'          // #chăm-sóc-khách-hàng
const SHEET_SALES = '1Ih-aXvN2nmqQ5LjNBmhQ4BQ4H3MzQ9qS57263yL2Hpk'
const GID = { DON_POE: 638190233, DON_POU: 1711217276, DON_OTHERS: 1555361261, DON_TANG: 457279497 }
const LOAI = { DON_POE: 'POE', DON_POU: 'POU', DON_OTHERS: 'Khác', DON_TANG: 'Đơn tặng' }
const TOI_DA_MOT_LUOT = 8                                     // nhiều hơn → gộp thành 1 tin tóm tắt (vd đồng bộ cả tháng một lúc)

const tien = (n) => `${new Intl.NumberFormat('vi-VN').format(Math.round(Number(n) || 0))}đ`
const gio = (iso) => (iso ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }).format(new Date(iso)) : '')
// order_date từ pg là Date (nửa đêm giờ máy) hoặc chuỗi 'YYYY-MM-DD' → dd/mm/yyyy. (05/11: String(Date) ra "Thu Nov 05".)
const ngay = (d) => {
  if (!d) return ''
  if (d instanceof Date) return new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
  return String(d).slice(0, 10).split('-').reverse().join('/')
}

/** Đơn chưa báo (mỗi mã một lần; cùng mã có cả bản Sheet lẫn app → lấy bản app). Sắp theo ngày đơn. */
export function donCanBao(ds, daBao) {
  const theoMa = new Map()
  for (const d of ds) { const cu = theoMa.get(d.order_code); if (!cu || (d.nguon === 'app' && cu.nguon !== 'app')) theoMa.set(d.order_code, d) }
  return [...theoMa.values()].filter((d) => !daBao.has(d.order_code))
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
  const link = d.nguon === 'app' ? `https://cs-admin.gwt.vn/sales/don/${encodeURIComponent(d.order_code)}`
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

/** Nhiều đơn một lúc → 1 tin gộp. */
export function tinGopDon(ds) {
  const tong = ds.reduce((a, d) => a + (Number(d.tong_vat) || 0), 0)
  return [`🆕 **${ds.length} đơn mới** vừa vào hệ thống · tổng ${tien(tong)} (gồm VAT)`,
    ...ds.slice(0, 20).map((d) => `• **${tien(d.tong_vat)}** · ${d.customer_name || 'chưa ghi tên'} · ${d.province || 'chưa ghi tỉnh'} · ${tenKenh(d) || 'chưa ghi kênh'} (${d.order_code})`),
    ...(ds.length > 20 ? [`… và ${ds.length - 20} đơn nữa`] : [])].join('\n')
}

// ---------------------------------------------------------------- IO
const FILE = join(homedir(), 'Bots', '.state', 'bao-don.json')
const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})

/** Một lượt: đọc đơn 60 ngày gần đây → báo đơn chưa báo. Trả { moi, da_bao }. */
export async function baoDon({ token, ketNoi, gui = guiDiscord } = {}) {
  const tt = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null
  const tuNgay = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10)
  const ds = await ketNoi(tuNgay)
  const daBao = new Set(tt?.da_bao ?? [])
  const moi = donCanBao(ds, daBao)
  if (!tt) { luu({ khoi_tao: new Date().toISOString(), da_bao: ds.map((d) => d.order_code) }); return { moi: 0, khoi_tao: ds.length } }
  if (moi.length > TOI_DA_MOT_LUOT) await gui(token, tinGopDon(moi))
  else for (const d of moi) await gui(token, tinBaoDon(d))
  for (const d of moi) daBao.add(d.order_code)
  luu({ ...tt, da_bao: [...daBao] })
  return { moi: moi.length }
}
function luu(o) { const tam = `${FILE}.tam`; writeFileSync(tam, JSON.stringify(o)); renameSync(tam, FILE) }

export async function guiDiscord(token, noiDung) {
  const r = await fetch(`https://discord.com/api/v10/channels/${KENH_BAO_DON}/messages`, {
    method: 'POST', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: noiDung, allowed_mentions: { parse: [] } }) })
  if (!r.ok) throw new Error(`gửi Discord ${r.status}: ${(await r.text()).slice(0, 120)}`)
}

/** Kết nối thật: role kho_bot_serial (cùng tài khoản DB app của bot), gọi hàm bot_ds_don. */
export async function ketNoiThat() {
  const url = env(join(homedir(), 'Bots', '.secrets', 'kho-bot-serial.env')).KHO_BOT_SERIAL_DB_URL
  if (!url) throw new Error('Thiếu KHO_BOT_SERIAL_DB_URL')
  const { default: pg } = await import('../../shopee/node_modules/pg/lib/index.js')
  const { cauHinhSsl } = await import('../../shopee/tri-thuc.mjs')
  return async (tuNgay) => {
    const c = new pg.Client({ connectionString: url, ssl: cauHinhSsl().ssl, connectionTimeoutMillis: 15_000, query_timeout: 30_000, keepAlive: true }); await c.connect()
    try { return (await c.query('select * from bot_ds_don($1::date)', [tuNgay])).rows } finally { await c.end() }
  }
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const token = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
  baoDon({ token, ketNoi: await ketNoiThat() }).then((r) => console.log(JSON.stringify(r))).catch((e) => { console.error(e.message); process.exit(1) })
}

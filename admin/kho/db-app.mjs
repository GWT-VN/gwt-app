// MỘT pool kết nối DB app GWT (GWT-SalesTracking, role kho_bot_serial) dùng chung cho mọi bot chạy trong vòng theo-doi:
// kho NX (serial), ticket, báo đơn, ghi Sheet Sales, Sheet CTS20.
// Trước 20/11/2026 mỗi lần gọi mở kết nối mới (bắt tay TLS + đăng nhập, ~5 KB lưu lượng/lần, ~3.000 lần/ngày) — nay giữ kết nối mở.
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { demLuuLuong, cobyte } from './bo-dem.mjs'

const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})
export const urlDbApp = () => env(join(homedir(), 'Bots', '.secrets', 'kho-bot-serial.env')).KHO_BOT_SERIAL_DB_URL

/** Pool dùng chung (tạo lần đầu gọi). idle 10 phút: vòng 20 giây không bao giờ phải nối lại; vòng tắt thì tự đóng. */
export async function poolApp({ url = urlDbApp() } = {}) {
  if (globalThis.__poolApp) return globalThis.__poolApp
  if (!url) throw new Error('Thiếu KHO_BOT_SERIAL_DB_URL (~/Bots/.secrets/kho-bot-serial.env)')
  const { default: pg } = await import('../../shopee/node_modules/pg/lib/index.js')
  const { cauHinhSsl } = await import('../../shopee/tri-thuc.mjs')
  const pool = new pg.Pool({ connectionString: url, ssl: cauHinhSsl().ssl, max: 3, idleTimeoutMillis: 10 * 60e3,
    connectionTimeoutMillis: 15_000, query_timeout: 30_000, keepAlive: true, allowExitOnIdle: true })
  pool.on('error', (e) => console.error(new Date().toISOString(), 'pool DB app:', String(e?.message ?? e).slice(0, 160)))   // kết nối rảnh bị đứt: pool tự bỏ, lần sau nối lại
  return (globalThis.__poolApp = pool)
}

/** Một câu truy vấn qua pool chung (đếm lưu lượng nhận về). */
export async function qApp(sql, a = []) {
  const rows = (await (await poolApp()).query(sql, a)).rows
  demLuuLuong('app', cobyte(rows))
  return rows
}

/** Hàm SQL chưa có trên DB (chưa dán migration) → true. */
export const laThieuHam = (e) => e?.code === '42883' || /function .* does not exist|PGRST202/i.test(String(e?.message ?? e))

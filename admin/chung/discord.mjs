// admin/chung/discord.mjs — REST Discord cho phiên Admin. Dùng LẠI hàm REST của bộ máy (scanner.mjs), không viết lại:
// retry 429 của react/unreact, 404 = xong của xoá, reply trả id tin rep — giữ y hành vi lượt quét.
import { fetchTin, fetchLoTin, react, unreact, reply, deleteMessage } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'

// Một tin theo id trong đúng kênh; null khi không có (404 — sai kênh hoặc đã xoá).
export async function layTin(chat_id, msgId) {
  const r = await fetchTin(chat_id, msgId)
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`layTin ${r.status}`)
  return r.json()
}
// Trang tin gần nhất (mới → cũ), tối đa `limit` (Discord ≤ 100).
export async function layGanDay(chat_id, limit = 100) {
  const r = await fetchLoTin(chat_id, { limit })
  const lo = r.ok ? await r.json() : null
  if (!Array.isArray(lo)) throw new Error(`layGanDay ${r.status}`)
  return lo
}
export { react, unreact, reply, deleteMessage as xoa }

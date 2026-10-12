// admin/chung/discord.mjs — REST Discord cho phiên Admin. Dùng LẠI hàm REST của bộ máy (scanner.mjs), không viết lại:
// retry 429 của react/unreact, 404 = xong của xoá, reply trả id tin rep — giữ y hành vi lượt quét.
import * as may from '../bo-may/xet-duyet-chi-phi/scanner.mjs'

// id đi thẳng vào đường dẫn URL → chỉ nhận snowflake (chặn '../' — fetch gộp đoạn '..' thành kênh khác).
const ID = /^\d{15,21}$/
// Thiếu token → báo rõ chỗ cần kiểm, KHÔNG gửi "Bot undefined" rồi nhận 401 khó hiểu (review M5). Mọi lệnh REST đi qua đây.
function idHopLe(...ids) {
  if (!process.env.DISCORD_BOT_TOKEN) throw new Error('thiếu DISCORD_BOT_TOKEN — kiểm ~/.claude/channels/discord-admin/.env')
  for (const x of ids) if (!ID.test(String(x))) throw new Error(`id Discord không hợp lệ: ${String(x).slice(0, 30)}`)
}

// Một tin theo id trong đúng kênh; null khi không có (404 — sai kênh hoặc đã xoá).
export async function layTin(chat_id, msgId) {
  idHopLe(chat_id, msgId)
  const r = await may.fetchTin(chat_id, msgId)
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`layTin ${r.status}`)
  return r.json()
}
// Trang tin gần nhất (mới → cũ), tối đa `limit` (Discord ≤ 100).
export async function layGanDay(chat_id, limit = 100) {
  idHopLe(chat_id)
  const r = await may.fetchLoTin(chat_id, { limit: Math.min(100, Math.max(1, Number(limit) || 100)) })
  const lo = r.ok ? await r.json() : null
  if (!Array.isArray(lo)) throw new Error(`layGanDay ${r.status}`)
  return lo
}
// Tin cùng kênh quanh một tin: tối đa 50 tin trước + 50 tin sau (chấm công mượn ảnh gửi rời cùng người cùng ngày).
export async function lanCan(chat_id, msgId) {
  idHopLe(chat_id, msgId)
  const lo = await Promise.all(['before', 'after'].map(async (k) => {
    const r = await may.fetchLoTin(chat_id, { [k]: msgId, limit: 50 })
    const x = r.ok ? await r.json() : null
    if (!Array.isArray(x)) throw new Error(`lanCan ${r.status}`)
    return x
  }))
  return lo.flat()
}
export async function react(chat_id, msgId, emoji) { idHopLe(chat_id, msgId); return may.react(chat_id, msgId, emoji) }
export async function unreact(chat_id, msgId, emoji) { idHopLe(chat_id, msgId); return may.unreact(chat_id, msgId, emoji) }
export async function reply(chat_id, msgId, text, opts) { idHopLe(chat_id, msgId); return may.reply(chat_id, msgId, text, opts) }
export async function xoa(chat_id, msgId) { idHopLe(chat_id, msgId); return may.deleteMessage(chat_id, msgId) }

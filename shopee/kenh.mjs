import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Kênh được dùng lệnh Shopee của Bắp (tra đơn + sửa shop). Tách riêng để mọi tính năng dùng chung một danh sách.
// #bắp-team thêm 2026-10-06 (chủ dự án: kênh riêng hỏi Bắp, cần test tra đơn) — ai được thêm vào kênh là tra được đơn.
export const KENH_DUOC_TRA = new Set(['1484059123959205948', '1484058295806459914', '1556863437219430491']) // #e-com, #ai-team, #bắp-team

// Thread của Discord có chat_id RIÊNG → xét kênh cha (kenhCha do bên gọi truyền, có cache). Không hỏi được → từ chối.
export async function duocTra(chatId, kenhCha) {
  const id = String(chatId || '')
  if (KENH_DUOC_TRA.has(id)) return true
  if (!/^\d{5,25}$/.test(id)) return false
  try { return KENH_DUOC_TRA.has(String(await kenhCha(id))) } catch { return false }
}

// Thread của Discord có chat_id RIÊNG; plugin xét quyền theo kênh CHA nhưng truyền id thread (review 2026-10-05).
// Không phải #e-com/#ai-team thì hỏi Discord kênh cha (có cache); không hỏi được thì từ chối (an toàn).
const _cha = new Map()
export async function kenhChaMacDinh(id) {
  if (_cha.has(id)) return _cha.get(id)
  const tk = /^DISCORD_BOT_TOKEN=(.+)$/m.exec(readFileSync(join(homedir(), '.claude', 'channels', 'discord', '.env'), 'utf8'))?.[1]?.trim()
  const r = await fetch(`https://discord.com/api/v10/channels/${id}`, { headers: { Authorization: `Bot ${tk}` }, signal: AbortSignal.timeout(10_000) })
  if (!r.ok) throw new Error(`Discord ${r.status}`)
  const cha = (await r.json()).parent_id || null
  _cha.set(id, cha)
  return cha
}

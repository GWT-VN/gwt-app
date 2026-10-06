// Lệnh mo_thread của Bắp: được tag ở kênh chính → mở thread riêng trên tin đó, chat tiếp trong thread KHÔNG cần tag
// (plugin Discord được vá bởi mac/va-plugin.mjs: tin trong thread do chính bot tạo = như có tag). Dũng chốt 2026-10-05.
// Discord REST bằng token của Bắp (~/.claude/channels/discord/.env) — plugin không có lệnh tạo thread.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const THU_MUC = join(homedir(), '.claude', 'channels', 'discord')
const ID = /^\d{5,25}$/
const DA_CO_THREAD = 160004 // "A thread has already been created for this message"
// Kênh riêng hỏi Bắp (#bắp-mkt): trả lời thẳng trong kênh, không mở thread (Dũng 2026-10-06 — kênh đã là chỗ riêng).
export const KENH_KHONG_THREAD = new Set(['1556863437219430491'])
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })

function docToken() {
  return /^DISCORD_BOT_TOKEN=(.+)$/m.exec(readFileSync(join(THU_MUC, '.env'), 'utf8'))?.[1]?.trim()
}
export async function apiThat(method, path, body) {
  const r = await fetch(`https://discord.com/api/v10${path}`, {
    method, signal: AbortSignal.timeout(15_000),
    headers: { Authorization: `Bot ${docToken()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: r.status, json: await r.json().catch(() => ({})) }
}
// Kênh Bắp có mặt = các nhóm trong access.json của plugin (một nguồn sự thật, không chép danh sách kênh sang đây).
const kenhBapThat = () => new Set(Object.keys(JSON.parse(readFileSync(join(THU_MUC, 'access.json'), 'utf8')).groups || {}))

export function tenThread(ten) {
  const sach = String(ten ?? '').replace(/<[@#][!&]?\d+>/g, ' ').replace(/@(everyone|here)/gi, ' ').replace(/\s+/g, ' ').trim()
  return `Bắp: ${sach || 'hỏi đáp'}`.slice(0, 100)
}

export async function moThread({ chat_id, message_id, ten }, { api = apiThat, kenhBap = kenhBapThat } = {}) {
  const ch = String(chat_id ?? ''), tin = String(message_id ?? '')
  if (!ID.test(ch) || !ID.test(tin)) return chu('chat_id / message_id không đúng dạng id Discord.', true)
  if (KENH_KHONG_THREAD.has(ch)) return chu(`Kênh này không mở thread — trả lời thẳng trong kênh bằng reply với chat_id ${ch}.`)
  try {
    const ds = kenhBap()
    if (!ds.has(ch)) {
      // Không phải kênh chính: nếu là thread trong kênh của Bắp thì trả lời tại chỗ (không mở thread lồng nhau).
      const k = await api('GET', `/channels/${ch}`)
      if (k.status === 200 && k.json.parent_id && ds.has(String(k.json.parent_id)))
        return chu(`Đang ở trong thread rồi — trả lời tại chỗ bằng reply với chat_id ${ch}, không mở thread mới.`)
      return chu('Kênh này không phải kênh của Bắp — không mở thread.', true)
    }
    let r = await api('POST', `/channels/${ch}/messages/${tin}/threads`, { name: tenThread(ten), auto_archive_duration: 1440 })
    if (r.status === 400 && r.json.code === DA_CO_THREAD) {
      const m = await api('GET', `/channels/${ch}/messages/${tin}`)
      if (m.status === 200 && m.json.thread?.id) r = { status: 201, json: { id: m.json.thread.id } }
    }
    if (r.status === 201 || r.status === 200)
      return chu(`Đã mở thread ${r.json.id}. Trả lời trong thread: reply với chat_id ${r.json.id} (không cần reply_to). Người hỏi chat tiếp trong đó không cần tag.`)
    if (r.status === 403)
      return chu('Bắp chưa có quyền tạo thread ở kênh này — trả lời ngay trong kênh như bình thường.', true)
    return chu(`Không mở được thread (Discord ${r.status}${r.json.message ? `: ${String(r.json.message).slice(0, 120)}` : ''}) — trả lời ngay trong kênh.`, true)
  } catch (e) {
    return chu(`Không mở được thread (${String(e?.message ?? e).slice(0, 120)}) — trả lời ngay trong kênh.`, true)
  }
}

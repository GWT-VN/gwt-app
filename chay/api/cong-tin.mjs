// chay/api/cong-tin.mjs — cổng tin vào + dựng tin ra của bộ chạy API (hàm thuần, không I/O).
// xetTin theo gate() của plugin Discord (server.ts), khác chỗ: (1) Gateway không cho biết kênh cha của thread → nơi gọi
// điền `tin.thread_parent_id` (từ GUILD/THREAD_CREATE hoặc GET /channels); (2) "trả lời tin của bot" dựa vào
// `referenced_message` Gateway gửi kèm, không có bộ nhớ recentSentIds; (3) thêm luật bỏ mọi tin bot.
import { chiaTin } from '../../thu-vien/chia-tin.mjs'

const TRAN = 2000
const TEP_MOT_TIN = 10
const MB = 1024 * 1024
const ANH = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])

export function xetTin(tin, access, botId) {
  const ai = tin.author
  if (!ai || ai.bot || ai.id === botId || tin.webhook_id) return false
  if (tin.type != null && tin.type !== 0 && tin.type !== 19) return false // tin hệ thống (ghim, vào nhóm…)
  if (access.dmPolicy === 'disabled') return false
  if (!tin.guild_id) return (access.allowFrom ?? []).includes(ai.id) // DM: allowlist rỗng → bỏ; chế độ pairing không hỗ trợ
  const nhom = access.groups?.[tin.thread_parent_id ?? tin.channel_id]
  if (!nhom) return false
  if ((nhom.allowFrom ?? []).length > 0 && !nhom.allowFrom.includes(ai.id)) return false
  if (!(nhom.requireMention ?? true)) return true
  if ((tin.mentions ?? []).some((m) => m.id === botId)) return true
  // Trả lời vào tin của bot mà tag người khác (không tag bot) → đang nói với người đó, bot im (anh Dũng 20/11: Nho trả lời thay chị Trang).
  if (tin.referenced_message?.author?.id === botId && !(tin.mentions ?? []).some((m) => m.id !== botId && !m.bot)) return true
  return (access.mentionPatterns ?? []).some((p) => { try { return new RegExp(p, 'i').test(tin.content ?? '') } catch { return false } })
}

export function anhDuocDung(attachments) {
  return (attachments ?? [])
    .map((a) => ({ url: a.url, media_type: String(a.content_type ?? '').split(';')[0].trim().toLowerCase(), size: a.size ?? 0 }))
    .filter((a) => ANH.has(a.media_type) && a.size <= 5 * MB)
    .slice(0, 4)
    .map(({ url, media_type }) => ({ url, media_type }))
}

// Lớp chặn thứ hai (ngoài hook): không để agent tag ai/role/cả kênh. `tep` do nơi gửi tự biến thành multipart;
// Discord nhận tối đa 10 tệp một tin → 10 tệp đầu ở phần chữ cuối, phần còn lại thành các tin chỉ có tệp.
export function taoTinGui({ chu, traLoi, tep }) {
  const sach = String(chu ?? '').replace(/<@[!&]?\d+>|@everyone|@here/g, '').trim()
  const phan = chiaTin(sach, TRAN)
  const nhom = []
  for (let i = 0; i < (tep?.length ?? 0); i += TEP_MOT_TIN) nhom.push(tep.slice(i, i + TEP_MOT_TIN))
  if (!phan.length && nhom.length) phan.push('')
  const ra = phan.map((content, i) => ({
    content,
    allowed_mentions: { parse: [] },
    ...(i === 0 && traLoi ? { message_reference: { message_id: String(traLoi), fail_if_not_exists: false } } : {}),
    ...(i === phan.length - 1 && nhom.length ? { files: nhom[0] } : {}),
  }))
  for (const files of nhom.slice(1)) ra.push({ content: '', allowed_mentions: { parse: [] }, files })
  return ra
}

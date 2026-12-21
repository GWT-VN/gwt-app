#!/usr/bin/env node
// Vá plugin Discord (claude-plugins-official/discord) cho Bắp: tin trong thread do CHÍNH bot tạo được coi như đã tag
// → chat liền mạch trong thread mà kênh chính vẫn bắt tag. start-bot.sh gọi TRƯỚC mỗi lần chạy claude (plugin tự
// cập nhật sẽ ghi đè cache → lần chạy sau vá lại). Không thấy chỗ neo (plugin đổi code) → KHÔNG đụng file, ghi
// cảnh báo; Bắp vẫn chạy, chỉ là trong thread phải tag như cũ. Dũng chốt 2026-10-05.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const DAU = '[GWT-bap-thread]'
const NEO = 'async function isMentioned(msg: Message, extraPatterns?: string[]): Promise<boolean> {\n'
const VA = `  // ${DAU} Thread do CHÍNH bot tạo = cuộc trò chuyện với bot → không cần tag (vá bởi gwt-discord-bot/mac/va-plugin.mjs).
  if (client.user && msg.channel.isThread()) {
    let owner = msg.channel.ownerId
    if (owner == null) { try { owner = (await msg.channel.fetch()).ownerId } catch {} }
    if (owner === client.user.id) return true
  }
`

export function vaServer(text) {
  if (text.includes(DAU)) return { trangThai: 'da-va', text }
  const i = text.indexOf(NEO)
  if (i < 0) return { trangThai: 'khong-khop', text }
  const j = i + NEO.length
  return { trangThai: 'vua-va', text: text.slice(0, j) + VA + text.slice(j) }
}

// ── Vá 2: đọc EMBED (2026-10-06) ─────────────────────────────────────────────────────────────────────────────
// Plugin chỉ đọc m.content → tin bot khác đăng bằng embed ("Bản tin AI" ở #ai: content rỗng, 5 embed) hiện TRỐNG.
// Ghép tiêu đề/mô tả/trường/link/chân embed vào nội dung ở cả fetch_messages lẫn tin mới. Thiếu chỗ neo nào thì
// không sửa gì (không vá nửa vời).
export const DAU_EMBED = '[GWT-bap-embed]'
const HAM_EMBED = `// ${DAU_EMBED} Nội dung đầy đủ = chữ + embed (vá bởi gwt-discord-bot/mac/va-plugin.mjs).
function noiDungDayDu(m: Message): string {
  const phan: string[] = [m.content || '']
  for (const e of m.embeds ?? []) {
    phan.push([e.title, e.description, ...(e.fields ?? []).map((f) => \`\${f.name}: \${f.value}\`), e.url, e.footer?.text]
      .filter(Boolean).join('\\n'))
  }
  return phan.filter(Boolean).join('\\n')
}

`
const NEO_HAM = 'async function isMentioned('
const THAY_EMBED = [
  ["const text = m.content.replace(", "const text = noiDungDayDu(m).replace("],
  ["const content = msg.content || (atts.length > 0 ? '(attachment)' : '')", "const content = noiDungDayDu(msg) || (atts.length > 0 ? '(attachment)' : '')"],
]
export function vaEmbed(text) {
  if (text.includes(DAU_EMBED)) return { trangThai: 'da-va', text }
  if (!text.includes(NEO_HAM) || THAY_EMBED.some(([cu]) => text.split(cu).length !== 2)) return { trangThai: 'khong-khop', text }
  let ra = text.replace(NEO_HAM, HAM_EMBED + NEO_HAM)
  for (const [cu, moi] of THAY_EMBED) ra = ra.replace(cu, moi)
  return { trangThai: 'vua-va', text: ra }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const goc = join(homedir(), '.claude', 'plugins', 'cache', 'claude-plugins-official', 'discord')
  const bans = existsSync(goc) ? readdirSync(goc).map((v) => join(goc, v, 'server.ts')).filter(existsSync) : []
  if (!bans.length) console.log(`${new Date().toISOString()} va-plugin: CHƯA thấy plugin Discord ở ${goc}`)
  for (const f of bans) {
    let text = readFileSync(f, 'utf8'), doi = false
    for (const [ten, va, canhBao] of [['thread', vaServer, 'thread vẫn phải tag; sửa NEO'], ['embed', vaEmbed, 'tin embed vẫn hiện trống; sửa THAY_EMBED']]) {
      const r = va(text)
      if (r.trangThai === 'vua-va') { text = r.text; doi = true }
      console.log(`${new Date().toISOString()} va-plugin[${ten}]: ${r.trangThai} ${f}${r.trangThai === 'khong-khop' ? ` — CẢNH BÁO: plugin đổi code, ${canhBao} trong mac/va-plugin.mjs` : ''}`)
    }
    if (doi) writeFileSync(f, text)
  }
}

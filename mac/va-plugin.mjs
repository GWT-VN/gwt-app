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

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const goc = join(homedir(), '.claude', 'plugins', 'cache', 'claude-plugins-official', 'discord')
  const bans = existsSync(goc) ? readdirSync(goc).map((v) => join(goc, v, 'server.ts')).filter(existsSync) : []
  if (!bans.length) console.log(`${new Date().toISOString()} va-plugin: CHƯA thấy plugin Discord ở ${goc}`)
  for (const f of bans) {
    const r = vaServer(readFileSync(f, 'utf8'))
    if (r.trangThai === 'vua-va') writeFileSync(f, r.text)
    console.log(`${new Date().toISOString()} va-plugin: ${r.trangThai} ${f}${r.trangThai === 'khong-khop' ? ' — CẢNH BÁO: plugin đổi code, thread vẫn phải tag; sửa NEO trong mac/va-plugin.mjs' : ''}`)
  }
}

// node --test hooks/  : kiểm hook chặn, cả đường chạy thật qua stdin (exit code).
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { xet } from './chan-discord.mjs'

const R = 'mcp__plugin_discord_discord__reply'
const HOOK = fileURLToPath(new URL('./chan-discord.mjs', import.meta.url))
const chay = (stdin) => spawnSync(process.execPath, [HOOK], { input: stdin, encoding: 'utf8' }).status

test('đính kèm file bị chặn', () => {
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'đây', files: ['D:/x/.env.local'] } }))
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'đây', files: 'D:/x/.env.local' } }))
})
test('mention bị chặn', () => {
  for (const t of ['chào <@123>', 'báo <@&456>', 'hi <@!789>', '@everyone', 'gọi @here'])
    assert.ok(xet({ tool_name: R, tool_input: { text: t } }), t)
})
test('khuôn câu trả lời ERP bị chặn', () => {
  for (const t of ['xx\nmã: L-12', 'Nguồn: [1] Bài · Hạng C', 'Tài liệu đã duyệt', 'GWT ERP · mã: L-1'])
    assert.ok(xet({ tool_name: R, tool_input: { text: t } }), t)
})
test('sửa tin, tải tệp bị chặn', () => {
  assert.ok(xet({ tool_name: 'mcp__plugin_discord_discord__edit_message', tool_input: {} }))
  assert.ok(xet({ tool_name: 'mcp__plugin_discord_discord__download_attachment', tool_input: {} }))
})
test('câu thường, câu web có Nguồn + link, react, fetch đi qua', () => {
  assert.equal(xet({ tool_name: R, tool_input: { text: 'CTD50 bảo hành 24 tháng (nguồn: CTD50NG.md)', files: [] } }), null)
  assert.equal(xet({ tool_name: R, tool_input: { text: 'Nguồn: https://example.com (web, không phải tri thức GWT)' } }), null)
  assert.equal(xet({ tool_name: 'mcp__plugin_discord_discord__react', tool_input: { emoji: '👀' } }), null)
  assert.equal(xet({ tool_name: 'mcp__plugin_discord_discord__fetch_messages', tool_input: { channel: '1' } }), null)
})
test('chạy thật: exit 2 khi chặn, 0 khi qua, 2 khi input hỏng', () => {
  assert.equal(chay(JSON.stringify({ tool_name: R, tool_input: { text: 'x', files: ['a'] } })), 2)
  assert.equal(chay(JSON.stringify({ tool_name: R, tool_input: { text: 'bình thường' } })), 0)
  assert.equal(chay('{hỏng'), 2)
  assert.equal(chay(JSON.stringify({ tool_name: R })), 2)
  assert.equal(chay(''), 2)
})

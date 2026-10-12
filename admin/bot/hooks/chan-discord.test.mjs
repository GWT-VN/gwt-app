// node --test admin/bot/hooks/ : hook PreToolUse + nhật ký của phiên Admin (chép khuôn test của Bắp/NP), cả đường chạy thật qua stdin.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { xet } from './chan-discord.mjs'

const R = 'mcp__plugin_discord_discord__reply'
const chay = (f, stdin, env = {}) => spawnSync(process.execPath, [fileURLToPath(new URL(f, import.meta.url))], { input: stdin, encoding: 'utf8', env: { ...process.env, ...env } })
const HOOK = './chan-discord.mjs'

test('đính kèm file bị chặn (plugin tự đọc file trên máy — lách deny Read)', () => {
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'đây', files: ['/Users/gwtai/.claude/channels/discord-admin/.env'] } }))
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'đây', files: '/etc/passwd' } }))
  assert.equal(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'đây', files: [] } }), null)
})
test('mention bị chặn — lời nhắc tag tác giả phải đi qua nhac_sua_*', () => {
  for (const t of ['chào <@123>', 'báo <@&456>', 'hi <@!789>', '@everyone', 'gọi @here', '@Everyone'])
    assert.ok(xet({ tool_name: R, tool_input: { text: t } }), t)
})
test('sửa tin, tải tệp bị chặn', () => {
  assert.ok(xet({ tool_name: 'mcp__plugin_discord_discord__edit_message', tool_input: {} }))
  assert.ok(xet({ tool_name: 'mcp__plugin_discord_discord__download_attachment', tool_input: { chat_id: '1', message_id: '2' } }))
})
test('câu thường, react, fetch đi qua; input hỏng bị chặn', () => {
  assert.equal(xet({ tool_name: R, tool_input: { text: 'Chị Hiền ơi, ghi 45.000đ nhé' } }), null)
  assert.equal(xet({ tool_name: 'mcp__plugin_discord_discord__react', tool_input: { emoji: '👀' } }), null)
  assert.equal(xet({ tool_name: 'mcp__plugin_discord_discord__fetch_messages', tool_input: { channel: '1' } }), null)
  assert.ok(xet(null)); assert.ok(xet({ tool_name: R }))
})
test('chạy thật: exit 2 khi chặn, 0 khi qua, 2 khi input hỏng', () => {
  const env = { NHAT_KY_DIR: mkdtempSync(join(tmpdir(), 'nk-')) } // nhật ký của lần chặn không rơi vào admin/bot/logs
  assert.equal(chay(HOOK, JSON.stringify({ tool_name: R, tool_input: { text: 'x', files: ['a'] } }), env).status, 2)
  assert.equal(chay(HOOK, JSON.stringify({ tool_name: R, tool_input: { text: 'bình thường' } }), env).status, 0)
  assert.equal(chay(HOOK, '{hỏng', env).status, 2)
  assert.equal(chay(HOOK, JSON.stringify({ tool_name: R }), env).status, 2)
  assert.equal(chay(HOOK, '', env).status, 2)
})
test('nhật ký: chỉ mã, không nội dung, không in stdout, input hỏng vẫn exit 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'nk-'))
  const e = { hook_event_name: 'PostToolUse', tool_name: 'mcp__admin__nhac_sua_quy',
    tool_input: { chat_id: '1500000000000000001', message_id: '1500000000000000002', loi_nhan: 'NOI-DUNG-BI-MAT' }, tool_response: 'KET-QUA-BI-MAT' }
  const r = chay('./nhat-ky.mjs', JSON.stringify(e), { NHAT_KY_DIR: dir })
  assert.equal(r.status, 0); assert.equal(r.stdout, '')
  const dong = readdirSync(dir).map((f) => readFileSync(join(dir, f), 'utf8')).join('')
  assert.doesNotMatch(dong, /BI-MAT/)
  const j = JSON.parse(dong.trim())
  assert.deepEqual({ ...j, ts: 'x' }, { ts: 'x', pha: 'xong', tool: 'mcp__admin__nhac_sua_quy', chat_id: '1500000000000000001', message_id: '1500000000000000002', ok: true })
  assert.equal(chay('./nhat-ky.mjs', '{hỏng', { NHAT_KY_DIR: dir }).status, 0)
})

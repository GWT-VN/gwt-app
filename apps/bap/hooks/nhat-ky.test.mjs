import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const SRC = join(dirname(fileURLToPath(import.meta.url)), 'nhat-ky.mjs')
const INPUT = JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'mcp__x__y', tool_input: { chat_id: '1' } })

// Chép hook vào thư mục tạm để logs/ nằm cạnh bản chép, không đụng logs/ thật.
function chay(env) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'nhatky-'))) // realpath: /var là symlink trên macOS, hook so import.meta.url với argv[1]
  mkdirSync(join(d, 'hooks'))
  copyFileSync(SRC, join(d, 'hooks', 'nhat-ky.mjs'))
  const e = { ...process.env, ...env }; if (!env.AGENT_TEN) delete e.AGENT_TEN
  const r = spawnSync('node', [join(d, 'hooks', 'nhat-ky.mjs')], { input: INPUT, env: e })
  assert.equal(r.status, 0)
  const f = readdirSync(join(d, 'logs'))[0]
  return readFileSync(join(d, 'logs', f), 'utf8').trim()
}

test('nhat-ky: không AGENT_TEN → dòng y như cũ, không có khoá agent', () => {
  const o = JSON.parse(chay({}))
  assert.deepEqual(Object.keys(o), ['ts', 'pha', 'tool', 'chat_id', 'message_id', 'ok'])
})

test('nhat-ky: có AGENT_TEN → thêm "agent" ở cuối, phần còn lại giữ nguyên', () => {
  const o = JSON.parse(chay({ AGENT_TEN: 'bo' }))
  assert.deepEqual(Object.keys(o), ['ts', 'pha', 'tool', 'chat_id', 'message_id', 'ok', 'agent'])
  assert.equal(o.agent, 'bo')
})

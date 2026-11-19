import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join, isAbsolute } from 'node:path'
import { docAgent, taoSettings, taoMcp, daTrust } from '../chay/phien/agent.mjs'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const TEN = ['bap', 'bo', 'nho', 'dau']
const bap = JSON.parse(readFileSync(join(GOC, 'bot-settings.json'), 'utf8'))
const A = Object.fromEntries(TEN.map((t) => [t, docAgent(t, GOC)]))
const PL = (x) => `mcp__plugin_discord_discord__${x}`

test('agent.json: 4 agent đủ trường; bot_id khớp /^\\d{17,20}$/; bot_id không trùng nhau', () => {
  for (const t of TEN) {
    assert.equal(A[t].ten, t)
    assert.ok(A[t].ten_hien_thi && A[t].duong_chay && 'model' in A[t] && A[t].discord.state)
    assert.match(A[t].discord.bot_id, /^\d{17,20}$/)
  }
  assert.equal(new Set(TEN.map((t) => A[t].discord.bot_id)).size, 4)
  assert.equal(A.dau.duong_chay, 'api')
  assert.equal(A.dau.model, '')
  assert.throws(() => docAgent('khong-co', GOC))
})

test('settings: deny ⊇ deny của bot-settings.json; allow không chứa công cụ nguy hiểm; có discord reply/fetch/react', () => {
  for (const t of ['bo', 'nho']) {
    const s = taoSettings(A[t], bap)
    for (const d of bap.permissions.deny) assert.ok(s.permissions.deny.includes(d), d)
    for (const a of s.permissions.allow) assert.doesNotMatch(a, /^(Bash|Write|Edit|WebFetch|Read)$/)
    for (const x of ['reply', 'fetch_messages', 'react']) assert.ok(s.permissions.allow.includes(PL(x)))
  }
})

test('settings: PreToolUse chặn Discord bằng chan-discord.mjs', () => {
  const h = taoSettings(A.bo, bap).hooks.PreToolUse.find((x) => x.matcher === `${PL('')}.*`)
  assert.equal(h.hooks[0].command, 'node "$BAP_REPO/hooks/chan-discord.mjs" || exit 2')
})

test('settings: enabledPlugins, deniedMcpServers, syncClaudeAiPlugins=false chép y từ bot-settings.json', () => {
  const s = taoSettings(A.nho, bap)
  assert.deepEqual(s.enabledPlugins, bap.enabledPlugins)
  assert.deepEqual(s.deniedMcpServers, bap.deniedMcpServers)
  assert.equal(s.syncClaudeAiPlugins, false)
})

test('mcp: file có thật, args là đường dẫn tuyệt đối, env không có khoá bí mật', () => {
  for (const t of ['bo', 'nho']) {
    const m = taoMcp(A[t], GOC, '/home/x').mcpServers
    assert.ok(Object.keys(m).length)
    for (const sv of Object.values(m)) {
      assert.ok(isAbsolute(sv.args[0]) && existsSync(sv.args[0]))
      for (const k of Object.keys(sv.env)) assert.doesNotMatch(k, /TOKEN|KEY|SECRET|PASS/)
    }
  }
  assert.equal(taoMcp(A.nho, GOC, '/home/x').mcpServers.kenh.env.KENH_DIR, '/home/x/Bots/agent-nho')
})

test('Bơ: TRO_LY_TAI_CHINH === "0"', () => {
  assert.equal(taoMcp(A.bo, GOC, '/h').mcpServers.doc.env.TRO_LY_TAI_CHINH, '0')
})

test('daTrust: đúng khi đã chấp nhận; thiếu dir / false / JSON hỏng → false', () => {
  const j = JSON.stringify({ projects: { '/a': { hasTrustDialogAccepted: true }, '/b': { hasTrustDialogAccepted: false } } })
  assert.equal(daTrust('/a', j), true)
  assert.equal(daTrust('/b', j), false)
  assert.equal(daTrust('/c', j), false)
  assert.equal(daTrust('/a', '{hỏng'), false)
})

test('vai-tro: bo/nho/dau có "việc này của", "không tag", @doi.md', () => {
  for (const t of ['bo', 'nho', 'dau']) {
    const v = readFileSync(join(GOC, 'agents', t, 'vai-tro.md'), 'utf8')
    assert.match(v, /việc này của/)
    assert.match(v, /không tag/)
    assert.match(v, /@doi\.md/)
  }
})

test('settings: Post hooks nhật ký có cho bo/nho, khớp Bắp, gắn AGENT_TEN', () => {
  for (const t of ['bo', 'nho']) {
    const s = taoSettings(A[t], bap)
    for (const ev of ['PostToolUse', 'PostToolUseFailure']) {
      const muon = bap.hooks[ev].map((g) => ({ ...g, hooks: g.hooks.map((h) => ({ ...h, command: `AGENT_TEN=${t} node "$BAP_REPO/hooks/nhat-ky.mjs"` })) }))
      assert.deepEqual(s.hooks[ev], muon)
    }
  }
})

test('settings: bap sinh được, dau (đường api) từ chối rõ ràng', () => {
  const s = taoSettings(A.bap, bap)
  assert.deepEqual(s.permissions.deny, bap.permissions.deny)
  assert.ok(s.permissions.allow.includes(PL('reply')))
  assert.throws(() => taoSettings(A.dau, bap), /api/)
})

test('docAgent: thiếu trường thì ném lỗi', () => {
  const d = mkdtempSync(join(tmpdir(), 'ag-'))
  mkdirSync(join(d, 'agents', 'bo'), { recursive: true })
  writeFileSync(join(d, 'agents', 'bo', 'agent.json'), JSON.stringify({ ten: 'bo', duong_chay: 'phien', model: 'm', discord: { state: 'bo', bot_id: '1' } }))
  assert.throws(() => docAgent('bo', d), /ten_hien_thi/)
})

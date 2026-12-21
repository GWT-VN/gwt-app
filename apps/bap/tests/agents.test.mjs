import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join, isAbsolute } from 'node:path'
import { docAgent, taoSettings, taoMcp, daTrust } from '../chay/phien/agent.mjs'
import { execFileSync } from 'node:child_process'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const TEN = ['bap', 'bo', 'nho', 'dau']
const bap = JSON.parse(readFileSync(join(GOC, 'bot-settings.json'), 'utf8'))
// Nhà Marketing-kit giả: bo + dau hình dạng như bản thật (o: mkt/agent-team, @rules lồng nhau).
const BO_JSON = { ten: 'bo', ten_hien_thi: 'Bơ Marketing', duong_chay: 'phien', model: 'claude-opus-5-5',
  discord: { state: 'bo', bot_id: '1572819445678608394' }, cong_cu_goc: ['WebSearch'],
  mcp: { doc: { o: 'agent-team', file: 'tro-ly/mcp.mjs', env: { TRO_LY_WIKI: '1', TRO_LY_SHOPEE: '1', TRO_LY_TAI_CHINH: '0' } },
         anh: { o: 'mkt', file: 'tools/mcp-anh.mjs' } },
  cho_phep: ['mcp__doc__tim_tri_thuc'] }
const DAU_JSON = { ten: 'dau', ten_hien_thi: 'Dâu Designer', duong_chay: 'api', model: '',
  discord: { state: 'dau', bot_id: '1572818941007630477' }, cong_cu_anh: { o: 'mkt', file: 'tools/gen_anh/local.py', cong: 8770 } }
function dungMkt() {
  const m = mkdtempSync(join(tmpdir(), 'mkt-'))
  const w = (f, t) => { mkdirSync(dirname(join(m, f)), { recursive: true }); writeFileSync(join(m, f), t) }
  w('agents/bo/agent.json', JSON.stringify(BO_JSON))
  w('agents/bo/vai-tro.md', '# Bơ\nviệc này của, không tag\n\n@rules/ad-compliance-vn.md\n@rules/giong-van/README.md\n@doi.md\n')
  w('agents/dau/agent.json', JSON.stringify(DAU_JSON))
  w('agents/dau/vai-tro.md', '# Dâu\n\n@rules/prompt-anh-ai.md\n@doi.md\n')
  for (const f of ['ad-compliance-vn.md', 'giong-van/README.md', 'prompt-anh-ai.md']) w(`rules/${f}`, `luật ${f}\n`)
  return m
}
const MKT = dungMkt()
process.env.MKT_REPO = MKT
const A = Object.fromEntries(TEN.map((t) => [t, docAgent(t, GOC)]))
const CLI = (...a) => execFileSync('node', [join(GOC, 'chay/phien/agent.mjs'), ...a], { encoding: 'utf8', env: { ...process.env, MKT_REPO: MKT, HOME: '/h' } })
const PL = (x) => `mcp__plugin_discord_discord__${x}`

test('agent.json: 4 agent đủ trường; bot_id khớp /^\\d{17,20}$/; bot_id không trùng nhau', () => {
  for (const t of TEN) {
    assert.equal(A[t].ten, t)
    assert.ok(A[t].ten_hien_thi && A[t].duong_chay && 'model' in A[t] && A[t].discord.state)
    assert.match(A[t].discord.bot_id, /^\d{17,20}$/)
    // ID cụt một chữ số vẫn khớp regex (đã gặp 20/11: cả 4 ID thiếu số cuối → tag @bot không gọi được): ngày tạo trong snowflake phải ≥ 2025
    assert.ok(Number(BigInt(A[t].discord.bot_id) >> 22n) + 1420070400000 >= Date.UTC(2025, 0, 1), `${t}: bot_id ${A[t].discord.bot_id} có vẻ bị cụt số`)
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
  for (const t of ['nho']) {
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
    const v = readFileSync(CLI('vai-tro', t).trim(), 'utf8')
    if (t !== 'dau') { assert.match(v, /việc này của/); assert.match(v, /không tag/) }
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

test('settings: bap sinh được, duong_chay lạ bị từ chối rõ ràng', () => {
  const s = taoSettings(A.bap, bap)
  assert.deepEqual(s.permissions.deny, bap.permissions.deny)
  assert.ok(s.permissions.allow.includes(PL('reply')))
  assert.throws(() => taoSettings({ ...A.dau, duong_chay: 'xyz' }, bap), /xyz/)
})

test('docAgent: thiếu trường thì ném lỗi', () => {
  const d = mkdtempSync(join(tmpdir(), 'ag-'))
  mkdirSync(join(d, 'agents', 'bo'), { recursive: true })
  writeFileSync(join(d, 'agents', 'bo', 'agent.json'), JSON.stringify({ ten: 'bo', duong_chay: 'phien', model: 'm', discord: { state: 'bo', bot_id: '1' } }))
  assert.throws(() => docAgent('bo', d), /ten_hien_thi/)
})

test('nha mkt: agent.json local chỉ là con trỏ, bo/dau đọc từ MKT_REPO', () => {
  assert.deepEqual(JSON.parse(readFileSync(join(GOC, 'agents/bo/agent.json'), 'utf8')), { ten: 'bo', nha: 'mkt' })
  assert.deepEqual(JSON.parse(readFileSync(join(GOC, 'agents/dau/agent.json'), 'utf8')), { ten: 'dau', nha: 'mkt' })
  for (const t of ['bo', 'dau']) assert.ok(!existsSync(join(GOC, 'agents', t, 'vai-tro.md')))
  assert.equal(A.bo.ten_hien_thi, 'Bơ Marketing')
  assert.equal(A.dau.cong_cu_anh.cong, 8770)
  assert.equal(CLI('vai-tro', 'bo').trim(), join(MKT, 'agents/bo/vai-tro.md'))
  assert.equal(CLI('vai-tro', 'nho').trim(), join(GOC, 'agents/nho/vai-tro.md'))
  assert.equal(CLI('nha', 'bo').trim(), MKT)
  assert.equal(CLI('duong', 'dau').trim(), 'api') // fixture dau
})

test('mcp: o mkt → MKT_REPO, o agent-team (hoặc thiếu o) → repo này', () => {
  const m = taoMcp(A.bo, GOC, '/h', MKT).mcpServers
  assert.equal(m.doc.args[0], join(GOC, 'tro-ly/mcp.mjs'))
  assert.equal(m.anh.args[0], join(MKT, 'tools/mcp-anh.mjs'))
  assert.equal(taoMcp(A.nho, GOC, '/h', MKT).mcpServers.kenh.args[0], join(GOC, 'shopee/mcp-kenh.mjs'))
  assert.throws(() => taoMcp({ mcp: { x: { o: 'la', file: 'a' } } }, GOC, '/h', MKT), /la/)
})

test('luat bo: liệt kê tuyệt đối cả đường dẫn lồng nhau, đúng thứ tự', () => {
  assert.deepEqual(CLI('luat', 'bo').trim().split('\n'), ['ad-compliance-vn.md', 'giong-van/README.md'].map((f) => join(MKT, 'rules', f)))
  assert.equal(CLI('luat', 'nho').trim(), '')
})

test('thiếu MKT_REPO hoặc file → ném lỗi rõ, không rơi về bản local', () => {
  assert.throws(() => docAgent('bo', GOC, join(tmpdir(), 'khong-co-mkt')), /Marketing-kit|MKT_REPO/)
  const m = dungMkt(); rmSync(join(m, 'agents/bo/agent.json'))
  assert.throws(() => docAgent('bo', GOC, m), /agent\.json/)
  const m2 = dungMkt(); rmSync(join(m2, 'rules/giong-van/README.md'))
  assert.throws(() => execFileSync('node', [join(GOC, 'chay/phien/agent.mjs'), 'luat', 'bo'], { env: { ...process.env, MKT_REPO: m2 }, stdio: 'pipe' }))
  const m3 = dungMkt(); writeFileSync(join(m3, 'agents/bo/vai-tro.md'), '@rules/../../etc/passwd\n')
  assert.throws(() => execFileSync('node', [join(GOC, 'chay/phien/agent.mjs'), 'luat', 'bo'], { env: { ...process.env, MKT_REPO: m3 }, stdio: 'pipe' }))
})

test('nho/bap vẫn nạp local khi MKT_REPO không tồn tại', () => {
  for (const t of ['nho', 'bap']) assert.equal(docAgent(t, GOC, '/khong/co').ten, t)
})

test('con trỏ local duong_chay (nếu có) phải khớp nhà, lệch thì ném lỗi', () => {
  const r = mkdtempSync(join(tmpdir(), 'ptr-')); mkdirSync(join(r, 'agents/dau'), { recursive: true })
  writeFileSync(join(r, 'agents/dau/agent.json'), JSON.stringify({ ten: 'dau', nha: 'mkt', duong_chay: 'phien' }))
  assert.throws(() => docAgent('dau', r, MKT), /duong_chay/) // fixture dau của nhà là api
  writeFileSync(join(r, 'agents/dau/agent.json'), JSON.stringify({ ten: 'dau', nha: 'mkt', duong_chay: 'api' }))
  assert.equal(docAgent('dau', r, MKT).duong_chay, 'api')
  assert.deepEqual(JSON.parse(readFileSync(join(GOC, 'agents/dau/agent.json'), 'utf8')), { ten: 'dau', nha: 'mkt' })
})

test('mcp: file tuyệt đối hoặc thoát khỏi repo bị từ chối', () => {
  for (const file of ['/etc/passwd', '../x.mjs', 'a/../../x.mjs'])
    assert.throws(() => taoMcp({ mcp: { x: { file } } }, GOC, '/h', MKT), /đường dẫn tương đối/)
  assert.doesNotThrow(() => taoMcp({ mcp: { x: { file: 'a..b/x.mjs' } } }, GOC, '/h', MKT))
})

test('luat: tên a..b.md được, ../ bị từ chối, symlink ra ngoài repo nhà bị từ chối', () => {
  const luat = (m) => execFileSync('node', [join(GOC, 'chay/phien/agent.mjs'), 'luat', 'bo'], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, MKT_REPO: m } })
  const m = dungMkt(); writeFileSync(join(m, 'rules/a..b.md'), 'x'); writeFileSync(join(m, 'agents/bo/vai-tro.md'), '@rules/a..b.md\n')
  assert.equal(luat(m).trim(), join(m, 'rules/a..b.md'))
  writeFileSync(join(m, 'agents/bo/vai-tro.md'), '@rules/../agents/bo/agent.json\n')
  assert.throws(() => luat(m))
  const ngoai = join(mkdtempSync(join(tmpdir(), 'ng-')), 'bi-mat.md'); writeFileSync(ngoai, 'bí mật')
  symlinkSync(ngoai, join(m, 'rules/lien-ket.md')); writeFileSync(join(m, 'agents/bo/vai-tro.md'), '@rules/lien-ket.md\n')
  assert.throws(() => luat(m), /ngoài repo nhà/)
})

// ---- kỹ năng: @.claude/skills/<tên>/SKILL.md xử lý như @rules/… ----
test('luat: @.claude/skills/x/SKILL.md được liệt kê cùng luật; chỉ .md; .. và symlink ra ngoài bị từ chối', () => {
  const luat = (m) => execFileSync('node', [join(GOC, 'chay/phien/agent.mjs'), 'luat', 'bo'], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, MKT_REPO: m } })
  const m = dungMkt()
  mkdirSync(join(m, '.claude/skills/x'), { recursive: true }); writeFileSync(join(m, '.claude/skills/x/SKILL.md'), 'KỸ NĂNG X\n')
  writeFileSync(join(m, 'agents/bo/vai-tro.md'), '@rules/ad-compliance-vn.md\n@.claude/skills/x/SKILL.md\n@doi.md\n')
  assert.deepEqual(luat(m).trim().split('\n'), [join(m, 'rules/ad-compliance-vn.md'), join(m, '.claude/skills/x/SKILL.md')])
  const loi = (dong, re) => { writeFileSync(join(m, 'agents/bo/vai-tro.md'), dong + '\n'); assert.throws(() => luat(m), re) }
  writeFileSync(join(m, 'secret.md'), 's'); writeFileSync(join(m, '.claude/skills/x/run.sh'), 'echo')
  loi('@.claude/skills/../../secret.md', /không hợp lệ/)
  loi('@.claude/skills/x/run.sh', /\.md/)
  loi('@.claude/skills/x/khong-co.md', /thiếu/)
  symlinkSync(join(m, 'secret.md'), join(m, '.claude/skills/x/lk.md')) // trong repo nhưng không ra ngoài → được
  mkdirSync(join(m, '..', 'ngoai-' + process.pid), { recursive: true }); writeFileSync(join(m, '..', 'ngoai-' + process.pid, 'o.md'), 'o')
  symlinkSync(join(m, '..', 'ngoai-' + process.pid, 'o.md'), join(m, '.claude/skills/x/ra.md'))
  loi('@.claude/skills/x/ra.md', /ngoài repo nhà/)
  writeFileSync(join(m, 'agents/bo/vai-tro.md'), '@.claude/settings.json\n@doi.md\n'); assert.equal(luat(m).trim(), '') // prefix khác không phải luật/kỹ năng: không nạp
})

// node --test tests/api-agent.test.mjs : bộ chạy API (Claude Agent SDK) cho Bơ/Nho/Dâu. query, fetch, Gateway đều giả —
// không gọi API thật, không gọi Discord.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { taoTuyChon, docDuong, docEnv, chuanBi, taoGui, chay, che } from '../chay/api/agent.mjs'
import { ngayMaiVN } from '../chay/api/so-chi.mjs'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const BAP = JSON.parse(readFileSync(join(GOC, 'bot-settings.json'), 'utf8'))
const BO_ID = '157281944567860839', KENH = '1556863437219430491', KENH2 = '1556863437219430492', KENH3 = '1556863437219430493'
const KEY = 'sk-ant-api03-' + 'A'.repeat(40)
const TOKEN = 'MTU3MjgxOTQ0NTY3ODYwODM5.GaBcDe.' + 'x'.repeat(38)
const BO = { ten: 'bo', ten_hien_thi: 'Bơ Marketing', duong_chay: 'api', model: 'claude-opus-5-5',
  discord: { state: 'bo', bot_id: BO_ID }, cong_cu_goc: ['WebSearch'],
  mcp: { doc: { o: 'agent-team', file: 'tro-ly/mcp.mjs', env: { TRO_LY_WIKI: '1' } } },
  cho_phep: ['mcp__doc__tim_tri_thuc', 'mcp__doc__doc_tai_lieu'] }
const DAU = { ten: 'dau', ten_hien_thi: 'Dâu Designer', duong_chay: 'api', model: '', discord: { state: 'dau', bot_id: '157281894100763047' } }
const ACCESS = { dmPolicy: 'allowlist', allowFrom: [], groups: { [KENH]: { requireMention: false }, [KENH2]: { requireMention: false },
  [KENH3]: { requireMention: false }, '999': { requireMention: true } }, mentionPatterns: ['^\\s*(bơ|bo)([\\s,:!?]|$)'] }
const NOW = new Date('2026-11-19T03:00:00Z')

const w = (f, t) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, t) }
function dung({ bo = BO } = {}) {
  const r = mkdtempSync(join(tmpdir(), 'api-'))
  const repo = join(r, 'repo'), mkt = join(r, 'mkt'), home = join(r, 'home'), logs = join(repo, 'logs')
  w(join(repo, 'agents/bo/agent.json'), JSON.stringify({ ten: 'bo', nha: 'mkt' }))
  w(join(repo, 'agents/dau/agent.json'), JSON.stringify({ ten: 'dau', nha: 'mkt' }))
  w(join(repo, 'agents/doi.md'), '# Đội agent GWT\nNội quy đội.\n')
  w(join(repo, 'bot-settings.json'), JSON.stringify(BAP))
  w(join(mkt, 'agents/bo/agent.json'), JSON.stringify(bo))
  w(join(mkt, 'agents/bo/vai-tro.md'), '# Bơ Marketing\nEm là Bơ.\n\n@rules/ad-compliance-vn.md\n@rules/giong-van/README.md\n@doi.md\n')
  w(join(mkt, 'agents/dau/agent.json'), JSON.stringify(DAU))
  w(join(mkt, 'agents/dau/vai-tro.md'), '# Dâu\n')
  w(join(mkt, 'rules/ad-compliance-vn.md'), 'LUẬT QUẢNG CÁO\n')
  w(join(mkt, 'rules/giong-van/README.md'), 'GIỌNG VĂN\n')
  mkdirSync(join(home, 'Bots/agent-bo'), { recursive: true })
  w(join(home, '.claude/channels/bo/access.json'), JSON.stringify(ACCESS))
  w(join(home, '.claude/channels/bo/.env'), `DISCORD_BOT_TOKEN=${TOKEN}\n`)
  w(join(home, 'Bots/.secrets/anthropic.env'), `# khoá công ty\nANTHROPIC_API_KEY="${KEY}"\n`)
  mkdirSync(logs, { recursive: true })
  return { r, repo, mkt, home, logs, wd: join(home, 'Bots/agent-bo') }
}

const doi = async (dk, n = 2000) => { for (let i = 0; i < n && !dk(); i++) await new Promise((r) => setImmediate(r)) }
const ketQua = (o = {}) => ({ type: 'result', subtype: 'success', is_error: false, result: 'Dạ em chào anh', session_id: 's1', total_cost_usd: 0.1, ...o })

// query giả: đọc 1 tin streaming input, ghi lại, trả init + result do kịch bản quyết.
function giaQuery(kichBan = () => ketQua()) {
  const goi = []
  const q = ({ prompt, options }) => (async function* () {
    const c = { options, tin: null }
    goi.push(c)
    for await (const m of prompt) { c.tin = m; break }
    const kq = await kichBan(c, goi.length)
    yield { type: 'system', subtype: 'init', session_id: kq.session_id ?? 's1' }
    yield kq
  })()
  q.goi = goi
  return q
}
function giaFetch() {
  const goi = []
  const f = async (url, init = {}) => {
    goi.push({ url, init })
    if (url.startsWith('https://cdn.discordapp.com/')) return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }
    return { ok: true, status: 200, json: async () => ({ id: 'm1' }) }
  }
  f.goi = goi
  f.tin = () => goi.filter((g) => g.url.endsWith('/messages')).map((g) => ({ kenh: g.url.split('/channels/')[1].split('/')[0],
    ...(typeof g.init.body === 'string' ? JSON.parse(g.init.body) : { form: g.init.body }) }))
  return f
}
function giaGw() {
  const g = { dung: false }
  g.mo = (o) => { g.o = o; return { dung: () => { g.dung = true } } }
  g.tin = (o = {}) => g.o.onDispatch('MESSAGE_CREATE', { id: String(Math.random()).slice(2, 12), type: 0, guild_id: 'g', channel_id: KENH,
    content: 'Bơ ơi viết giúp em bài đăng', author: { id: '7', username: 'lan', global_name: 'Lan' }, member: { nick: 'Lan GWT' }, mentions: [], attachments: [], ...o })
  return g
}
function batDau(d, { a = BO, query = giaQuery(), fetch = giaFetch(), gw = giaGw(), now = () => NOW } = {}) {
  const log = []
  const p = chay({ ten: 'bo', a, tuyChon: { model: a.model }, token: TOKEN, key: KEY, home: d.home, logsDir: d.logs,
    query, fetch, moGateway: gw.mo, now, log: (s) => log.push(s) })
  let xong; p.then((x) => { xong = x })
  return { p, log, query, fetch, gw, xong: () => xong }
}

// ---------- taoTuyChon ----------

test('taoTuyChon: đủ trường, settingSources rỗng, dontAsk, không bypassPermissions, MCP từ agent.json', () => {
  const d = dung()
  const o = taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY, ghi: () => {} })
  assert.equal(o.model, 'claude-opus-5-5')
  assert.equal(o.cwd, d.wd)
  assert.deepEqual(o.settingSources, [])
  assert.equal(o.permissionMode, 'dontAsk')
  assert.equal(o.strictMcpConfig, true)
  assert.doesNotMatch(JSON.stringify(o), /bypassPermissions/)
  assert.equal(o.allowDangerouslySkipPermissions, undefined)
  assert.deepEqual(o.tools, ['WebSearch'])
  assert.deepEqual(o.allowedTools, BO.cho_phep)
  assert.deepEqual(o.settings.permissions.allow, ['WebSearch', ...BO.cho_phep])
  assert.deepEqual(o.settings.permissions.deny, BAP.permissions.deny)
  assert.equal(o.settings.enabledPlugins, undefined) // không bật plugin Discord: một token chỉ một kết nối Gateway
  assert.deepEqual(o.mcpServers, { doc: { command: 'node', args: [join(d.repo, 'tro-ly/mcp.mjs')], env: { TRO_LY_WIKI: '1' } } })
  assert.equal(o.maxTurns, 12)
  assert.equal(o.maxBudgetUsd, 0.5)
  assert.equal(taoTuyChon({ ...BO, tran_chi_luot_usd: 0.3 }, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY }).maxBudgetUsd, 0.3)
  assert.deepEqual(Object.keys(o.hooks).sort(), ['PostToolUse', 'PostToolUseFailure', 'PreToolUse'])
})

test('taoTuyChon: env có key, CLAUDE_CONFIG_DIR riêng, tắt auto memory, gỡ token Discord/OAuth sót', () => {
  const d = dung()
  process.env.DISCORD_BOT_TOKEN = 'sot-tu-moi-truong'
  try {
    const { env } = taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY })
    assert.equal(env.ANTHROPIC_API_KEY, KEY)
    assert.equal(env.CLAUDE_CONFIG_DIR, join(d.wd, '.claude-api'))
    assert.equal(env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, '1')
    assert.equal(env.AGENT_TEN, 'bo')
    assert.equal(env.BAP_REPO, d.repo)
    assert.equal(env.MKT_REPO, d.mkt)
    assert.equal(env.PATH, process.env.PATH) // env THAY THẾ → phải spread process.env
    assert.equal(env.DISCORD_BOT_TOKEN, undefined)
    assert.equal(env.CLAUDE_CODE_OAUTH_TOKEN, undefined)
    assert.equal(env.ANTHROPIC_AUTH_TOKEN, undefined)
  } finally { delete process.env.DISCORD_BOT_TOKEN }
})

test('taoTuyChon: systemPrompt = đầu trang → vai trò → luật (tiêu đề đường dẫn) → doi.md → so-tay.md; ổn định, không @dòng', () => {
  const d = dung()
  const t = () => taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY }).systemPrompt
  const s = t()
  assert.equal(typeof s, 'string')
  const vt = s.indexOf('Em là Bơ'), l1 = s.indexOf('# rules/ad-compliance-vn.md\n\nLUẬT QUẢNG CÁO'),
    l2 = s.indexOf('# rules/giong-van/README.md\n\nGIỌNG VĂN'), doiMd = s.indexOf('Nội quy đội')
  assert.ok(vt > 0 && vt < l1 && l1 < l2 && l2 < doiMd, s)
  assert.match(s.slice(0, vt), /câu trả lời cuối/i)
  assert.match(s.slice(0, vt), /không (bao giờ )?tag/i)
  assert.doesNotMatch(s, /^@/m)
  assert.doesNotMatch(s, /so-tay/)
  assert.equal(t(), s) // không dấu thời gian → cache prompt được
  assert.doesNotMatch(s, /20\d\d-\d\d-\d\d/)
  w(join(d.wd, 'so-tay.md'), 'SỔ TAY BƠ\n')
  const s2 = t()
  assert.ok(s2.indexOf('SỔ TAY BƠ') > s2.indexOf('Nội quy đội'))
})

test('hook PreToolUse: chặn <@1>, @everyone, @here ở MỌI công cụ, fail-closed, ghi nhật ký có agent', async () => {
  const d = dung()
  const ghi = []
  const o = taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY, ghi: (x) => ghi.push(x) })
  const [m] = o.hooks.PreToolUse
  assert.equal(m.onFailure, 'block')
  assert.equal(m.matcher, undefined) // mọi công cụ
  const pre = (tool_name, tool_input) => m.hooks[0]({ hook_event_name: 'PreToolUse', tool_name, tool_input, tool_use_id: 'u' }, 'u', { signal: new AbortController().signal })
  for (const [tool, input] of [['WebSearch', { query: 'hỏi <@1> nhé' }], ['mcp__doc__tim_tri_thuc', { tu_khoa: '@everyone' }], ['X', { a: { b: ['@HERE'] } }]]) {
    const r = await pre(tool, input)
    assert.equal(r.hookSpecificOutput.hookEventName, 'PreToolUse')
    assert.equal(r.hookSpecificOutput.permissionDecision, 'deny', tool)
    assert.ok(r.hookSpecificOutput.permissionDecisionReason)
  }
  assert.deepEqual(await pre('WebSearch', { query: 'máy lọc nước GE' }), {})
  assert.equal(ghi.length, 3)
  assert.ok(ghi.every((x) => x.pha === 'pre' && x.agent === 'bo'))
})

test('hook PostToolUse / PostToolUseFailure: ghi nhật ký có agent, không ghi nội dung', async () => {
  const d = dung()
  const ghi = []
  const o = taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY, ghi: (x) => ghi.push(x) })
  await o.hooks.PostToolUse[0].hooks[0]({ hook_event_name: 'PostToolUse', tool_name: 'WebSearch', tool_input: { query: 'bí mật' }, tool_response: 'x' }, 'u', {})
  await o.hooks.PostToolUseFailure[0].hooks[0]({ hook_event_name: 'PostToolUseFailure', tool_name: 'mcp__doc__x', tool_input: {}, error: 'e' }, 'u', {})
  assert.deepEqual(ghi.map((x) => [x.pha, x.tool, x.ok, x.agent]), [['xong', 'WebSearch', true, 'bo'], ['loi', 'mcp__doc__x', false, 'bo']])
  assert.doesNotMatch(JSON.stringify(ghi), /bí mật/)
})

// ---------- đường chạy, khoá, khởi động ----------

test('docDuong: không file → duong_chay; api; phien|ngày mai → phien; hết hạn hay rác → duong_chay', () => {
  const d = dung()
  const f = join(d.wd, 'duong')
  const xem = () => docDuong('bo', 'api', { home: d.home, now: NOW })
  assert.equal(xem(), 'api')
  writeFileSync(f, 'api\n'); assert.equal(docDuong('bo', 'phien', { home: d.home, now: NOW }), 'api')
  writeFileSync(f, 'phien|2026-11-20\n'); assert.equal(xem(), 'phien')
  writeFileSync(f, 'phien|2026-11-19\n'); assert.equal(xem(), 'api') // hôm nay = hạn → hết hạn, về api
  writeFileSync(f, 'phien\n'); assert.equal(xem(), 'phien') // ép tay không hạn
  writeFileSync(f, 'linh tinh'); assert.equal(xem(), 'api')
})

test('docEnv: KEY=VALUE, bỏ comment, export, ngoặc kép', () => {
  const d = dung()
  assert.equal(docEnv(join(d.home, 'Bots/.secrets/anthropic.env')).ANTHROPIC_API_KEY, KEY)
  w(join(d.r, 'x.env'), "export A='1'\n# B=2\nC = 3\n")
  assert.deepEqual(docEnv(join(d.r, 'x.env')), { A: '1', C: '3' })
})

test('chuanBi: tên sai → lỗi; đường hiệu lực phien → từ chối; model rỗng (Dâu) → từ chối rõ ràng', () => {
  const d = dung()
  const o = { repo: d.repo, mkt: d.mkt, home: d.home, now: NOW }
  assert.equal(chuanBi('bo', o).ten, 'bo')
  assert.throws(() => chuanBi('../x', o), /tên agent không hợp lệ/)
  assert.throws(() => chuanBi('dau', o), /model/)
  writeFileSync(join(d.wd, 'duong'), 'phien|2026-11-20')
  assert.throws(() => chuanBi('bo', o), /phien/)
  const d2 = dung({ bo: { ...BO, duong_chay: 'phien' } })
  assert.throws(() => chuanBi('bo', { ...o, repo: d2.repo, mkt: d2.mkt, home: d2.home }), /phien/)
})

test('CLI: tên sai → exit 2, không in khoá', () => {
  let e
  try { execFileSync('node', [join(GOC, 'chay/api/agent.mjs'), '../x'], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'h-')) } }) } catch (x) { e = x }
  assert.equal(e?.status, 2)
  assert.match(e.stderr, /tên agent không hợp lệ/)
})

// ---------- vòng chạy ----------

test('Gateway: intents GUILDS|GUILD_MESSAGES|MESSAGE_CONTENT = 33281, token bot', async () => {
  const d = dung()
  const b = batDau(d)
  assert.equal(b.gw.o.intents, 33281)
  assert.equal(b.gw.o.token, TOKEN)
})

test('tin hợp lệ → một query: chữ có tiền tố người nói, trả lời đúng kênh, reply_to, không ping, có "đang gõ", lưu phiên kênh', async () => {
  const d = dung()
  const b = batDau(d)
  b.gw.tin({ id: '111' })
  await doi(() => b.fetch.tin().length === 1)
  const [c] = b.query.goi
  assert.equal(c.tin.type, 'user')
  assert.equal(c.tin.parent_tool_use_id, null)
  assert.equal(c.tin.message.role, 'user')
  assert.deepEqual(c.tin.message.content, [{ type: 'text', text: `[Lan GWT (7) trong #${KENH}]: Bơ ơi viết giúp em bài đăng` }])
  assert.equal(c.options.resume, undefined)
  assert.equal(c.options.model, 'claude-opus-5-5')
  const [t] = b.fetch.tin()
  assert.equal(t.kenh, KENH)
  assert.equal(t.content, 'Dạ em chào anh')
  assert.deepEqual(t.allowed_mentions, { parse: [] })
  assert.equal(t.message_reference.message_id, '111')
  const go = b.fetch.goi.find((g) => g.url === `https://discord.com/api/v10/channels/${KENH}/typing`)
  assert.ok(go && go.init.method === 'POST')
  const gui = b.fetch.goi.find((g) => g.url.endsWith('/messages'))
  assert.equal(gui.init.headers.Authorization, `Bot ${TOKEN}`)
  assert.equal(JSON.parse(readFileSync(join(d.wd, 'phien-kenh.json'), 'utf8'))[KENH].id, 's1')
})

test('phiên kênh được resume; kênh khác phiên khác', async () => {
  const d = dung()
  const q = giaQuery((c) => ketQua({ session_id: `s-${c.tin.message.content[0].text.includes(KENH2) ? 2 : 1}` }))
  const b = batDau(d, { query: q })
  b.gw.tin()
  await doi(() => b.fetch.tin().length === 1)
  b.gw.tin()
  await doi(() => b.fetch.tin().length === 2)
  b.gw.tin({ channel_id: KENH2 })
  await doi(() => b.fetch.tin().length === 3)
  assert.deepEqual(q.goi.map((c) => c.options.resume), [undefined, 's-1', undefined])
})

test('ảnh: tải về, đúng khối image base64, tối đa 4, bỏ tệp không phải ảnh', async () => {
  const d = dung()
  const b = batDau(d)
  const anh = (i, ct = 'image/png') => ({ id: String(i), url: `https://cdn.discordapp.com/a/${i}.png`, content_type: ct, size: 3, filename: `${i}.png` })
  b.gw.tin({ attachments: [anh(1), anh(2, 'application/pdf'), anh(3, 'image/jpeg'), anh(4), anh(5), anh(6)] })
  await doi(() => b.fetch.tin().length === 1)
  const nd = b.query.goi[0].tin.message.content
  assert.equal(nd.length, 5)
  assert.deepEqual(nd[1], { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AQID' } })
  assert.equal(nd[2].source.media_type, 'image/jpeg')
  assert.ok(!b.fetch.goi.some((g) => g.url.includes('/2.png')))
})

test('không tag ở kênh requireMention, DM, bot khác → không query', async () => {
  const d = dung()
  const b = batDau(d)
  b.gw.tin({ channel_id: '999', content: 'chào cả nhà' })
  b.gw.tin({ guild_id: undefined })
  b.gw.tin({ author: { id: '8', bot: true } })
  await doi(() => false, 200)
  assert.equal(b.query.goi.length, 0)
})

test('thread: kênh cha chưa biết → bỏ; THREAD_CREATE / GUILD_CREATE cho biết kênh cha → nhận, phiên theo thread', async () => {
  const d = dung()
  const b = batDau(d)
  b.gw.tin({ channel_id: '5001' })
  await doi(() => false, 200)
  assert.equal(b.query.goi.length, 0)
  b.gw.o.onDispatch('THREAD_CREATE', { id: '5001', parent_id: KENH, type: 11 })
  b.gw.tin({ channel_id: '5001' })
  await doi(() => b.fetch.tin().length === 1)
  assert.equal(b.fetch.tin()[0].kenh, '5001')
  b.gw.o.onDispatch('GUILD_CREATE', { id: 'g', threads: [{ id: '5002', parent_id: KENH }] })
  b.gw.tin({ channel_id: '5002' })
  await doi(() => b.fetch.tin().length === 2)
  b.gw.o.onDispatch('THREAD_CREATE', { id: '5003', parent_id: '424242' }) // kênh cha không trong groups
  b.gw.tin({ channel_id: '5003' })
  await doi(() => false, 200)
  assert.equal(b.query.goi.length, 2)
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(d.wd, 'phien-kenh.json'), 'utf8'))).sort(), ['5001', '5002'])
})

test('đồng thời: cùng kênh tuần tự, khác kênh song song, tối đa 2 lượt mỗi agent', async () => {
  const d = dung()
  const cho = []
  let dang = 0, max = 0
  const vao = []
  const q = giaQuery(async (c) => {
    vao.push(c.tin.message.content[0].text.match(/: (\S+)$/)[1])
    dang++; max = Math.max(max, dang)
    await new Promise((r) => cho.push(r))
    dang--
    return ketQua()
  })
  const b = batDau(d, { query: q })
  b.gw.tin({ content: 'A1' }); b.gw.tin({ content: 'A2' })
  b.gw.tin({ channel_id: KENH2, content: 'B1' }); b.gw.tin({ channel_id: KENH3, content: 'C1' })
  await doi(() => vao.length === 2)
  await doi(() => false, 100)
  assert.deepEqual(vao, ['A1', 'B1'])
  cho.shift()() // A1 xong → A2 (kênh A rảnh) vào trước C1 theo thứ tự hàng đợi
  await doi(() => vao.length === 3)
  assert.equal(vao[2], 'A2')
  for (let g = 0; (vao.length < 4 || cho.length) && g < 300; g++) { if (cho.length) cho.shift()(); await doi(() => false, 20) }
  await doi(() => b.fetch.tin().length === 4)
  assert.deepEqual(vao, ['A1', 'B1', 'A2', 'C1'])
  assert.equal(max, 2)
})

test('hàng đợi tối đa 10 mỗi agent: tin cũ nhất bị bỏ, có log', async () => {
  const d = dung()
  const cho = []
  const vao = []
  const q = giaQuery(async (c) => { vao.push(c.tin.message.content[0].text.match(/: (\S+)$/)[1]); await new Promise((r) => cho.push(r)); return ketQua() })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 13; i++) b.gw.tin({ content: `T${i}` }) // T0 chạy, T1..T12 xếp hàng → T1, T2 bị bỏ
  await doi(() => vao.length === 1)
  assert.equal(b.log.filter((l) => /hàng đợi đầy/.test(l)).length, 2)
  for (let g = 0; vao.length < 11 && g < 300; g++) { if (cho.length) cho.shift()(); await doi(() => false, 20) }
  cho.shift()()
  assert.deepEqual(vao, ['T0', ...Array.from({ length: 10 }, (_, i) => `T${i + 3}`)])
})

test('chi: phiên resume chỉ cộng chênh lệch total_cost_usd', async () => {
  const d = dung()
  const q = giaQuery((c, n) => ketQua({ total_cost_usd: n === 1 ? 0.2 : 0.5 }))
  const b = batDau(d, { query: q })
  b.gw.tin(); await doi(() => b.fetch.tin().length === 1)
  b.gw.tin(); await doi(() => b.fetch.tin().length === 2)
  const j = JSON.parse(readFileSync(join(d.logs, 'chi-bo-2026-11-19.json'), 'utf8'))
  assert.ok(Math.abs(j.tong - 0.5) < 1e-9, String(j.tong))
})

test('chạm trần ngày → trả lời lượt đó, 1 tin báo nghỉ, duong = phien|<mai>, dừng Gateway, kết thúc', async () => {
  const d = dung()
  const a = { ...BO, tran_chi_ngay_usd: 1 }
  const b = batDau(d, { a, query: giaQuery(() => ketQua({ total_cost_usd: 1.2 })) })
  b.gw.tin()
  const lyDo = await b.p
  assert.equal(lyDo, 'het-tien')
  assert.deepEqual(b.fetch.tin().map((t) => t.content), ['Dạ em chào anh', 'Em tạm nghỉ tới mai, anh/chị hỏi Bắp nhé'])
  assert.equal(readFileSync(join(d.wd, 'duong'), 'utf8').trim(), `phien|${ngayMaiVN(NOW)}`)
  assert.equal(b.gw.dung, true)
  b.gw.tin(); await doi(() => false, 100)
  assert.equal(b.query.goi.length, 1)
})

test('khởi động khi đã chạm trần → không mở Gateway, ghi duong, kết thúc ngay, không nhắn', async () => {
  const d = dung()
  writeFileSync(join(d.logs, 'chi-bo-2026-11-19.json'), JSON.stringify({ tong: 5.1, luot: 40 }))
  const gw = giaGw()
  const b = batDau(d, { gw })
  assert.equal(await b.p, 'het-tien')
  assert.equal(gw.o, undefined)
  assert.equal(b.fetch.goi.length, 0)
  assert.match(readFileSync(join(d.wd, 'duong'), 'utf8'), /^phien\|2026-11-20/)
})

test('3 lượt lỗi API liên tiếp → 1 tin "lỗi kết nối", duong = phien|<mai>, kết thúc; lỗi xen thành công thì đếm lại', async () => {
  const d = dung()
  const kb = ['loi', 'loi', 'ok', 'loi', 'loi', 'loi']
  const q = giaQuery((c, n) => {
    if (kb[n - 1] === 'loi') throw new Error('API 529 overloaded')
    return ketQua()
  })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 6; i++) { b.gw.tin(); await doi(() => q.goi.length === i + 1 && b.fetch.tin().length >= i + 1 || b.xong()) }
  assert.equal(await b.p, 'loi-api')
  const tin = b.fetch.tin().map((t) => t.content)
  assert.equal(tin.filter((t) => t === 'Em đang lỗi kết nối, anh/chị hỏi Bắp nhé').length, 1)
  assert.equal(tin.at(-1), 'Em đang lỗi kết nối, anh/chị hỏi Bắp nhé')
  assert.equal(q.goi.length, 6)
  assert.equal(readFileSync(join(d.wd, 'duong'), 'utf8').trim(), `phien|${ngayMaiVN(NOW)}`)
  assert.equal(b.gw.dung, true)
})

test('result is_error (không phải hết ngân sách) cũng tính là lỗi API', async () => {
  const d = dung()
  const q = giaQuery(() => ketQua({ subtype: 'error_during_execution', is_error: true, result: undefined }))
  const b = batDau(d, { query: q })
  for (let i = 0; i < 3; i++) { b.gw.tin(); await doi(() => q.goi.length === i + 1 && b.fetch.tin().length >= i + 1) }
  assert.equal(await b.p, 'loi-api')
})

test('error_max_budget_usd / error_max_turns → báo ngắn, không thử lại, không tính lỗi API', async () => {
  const d = dung()
  const q = giaQuery((c, n) => ketQua({ subtype: n % 2 ? 'error_max_budget_usd' : 'error_max_turns', is_error: true, result: undefined }))
  const b = batDau(d, { query: q })
  for (let i = 0; i < 4; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1) }
  assert.equal(q.goi.length, 4)
  assert.ok(b.fetch.tin().every((t) => t.content === 'Câu này dài quá, anh/chị tách nhỏ giúp em'))
  assert.equal(b.xong(), undefined)
  assert.equal(existsSync(join(d.wd, 'duong')), false)
})

test('lỗi, lỗi, hết ngân sách, lỗi → không dừng (hết ngân sách cắt chuỗi lỗi API)', async () => {
  const d = dung()
  const kb = ['loi', 'loi', 'budget', 'loi']
  const q = giaQuery((c, n) => {
    if (kb[n - 1] === 'loi') throw new Error('API 500')
    return ketQua({ subtype: 'error_max_budget_usd', is_error: true, result: undefined })
  })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 4; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1) }
  assert.equal(b.xong(), undefined)
  assert.equal(b.gw.dung, false)
})

test('một tin hỏng (gửi Discord ném lỗi) không làm chết vòng chạy', async () => {
  const d = dung()
  const f = giaFetch()
  let lan = 0
  const fetch = async (url, init) => { if (url.endsWith('/messages') && lan++ === 0) throw new Error('mạng rớt'); return f(url, init) }
  fetch.tin = f.tin
  const b = batDau(d, { fetch })
  b.gw.tin(); await doi(() => b.log.some((l) => /mạng rớt/.test(l)))
  b.gw.tin(); await doi(() => f.tin().length === 1)
  assert.equal(f.tin().length, 1)
})

// ---------- gửi tệp ----------

test('gửi tệp: chỉ file thật nằm trong ~/Bots/agent-<tên>/ (realpath), ngoài đó/symlink ra ngoài → không đính kèm', async () => {
  const d = dung()
  const trong = join(d.wd, 'anh', 'banner.png'); w(trong, 'PNG')
  const ngoai = join(d.r, 'mat.txt'); w(ngoai, 'bí mật')
  symlinkSync(ngoai, join(d.wd, 'lach.txt'))
  const f = giaFetch(), log = []
  const { gui } = taoGui({ fetch: f, token: TOKEN, ten: 'bo', home: d.home, log: (s) => log.push(s) })
  await gui(KENH, { content: 'ảnh đây', allowed_mentions: { parse: [] }, files: [trong, ngoai, join(d.wd, 'lach.txt'), join(d.wd, '../agent-bo/../../x')] })
  const { init } = f.goi[0]
  assert.ok(init.body instanceof FormData)
  const p = JSON.parse(init.body.get('payload_json'))
  assert.equal(p.content, 'ảnh đây')
  assert.deepEqual(p.attachments, [{ id: 0, filename: 'banner.png' }])
  assert.equal(p.files, undefined)
  assert.equal(await init.body.get('files[0]').text(), 'PNG')
  assert.equal(init.body.get('files[1]'), null)
  assert.equal(log.length, 3)
  await gui(KENH, { content: 'không tệp hợp lệ', files: [ngoai] })
  assert.equal(typeof f.goi[1].init.body, 'string')
  assert.equal(JSON.parse(f.goi[1].init.body).files, undefined)
  await assert.rejects(gui('../x', { content: 'a' }), /kênh/)
})

// ---------- bí mật ----------

test('bí mật: log, tin gửi, kết quả và file ghi ra không chứa sk-ant- hay chuỗi dạng token bot', async () => {
  const d = dung()
  const q = giaQuery((c, n) => {
    if (n <= 2) throw new Error(`401 invalid x-api-key ${KEY} token ${TOKEN}`)
    return ketQua({ result: `khoá là ${KEY} và ${TOKEN}` })
  })
  const b = batDau(d, { a: { ...BO, tran_chi_ngay_usd: 0.05 }, query: q })
  for (let i = 0; i < 3; i++) { b.gw.tin(); await doi(() => q.goi.length === i + 1 && (b.fetch.tin().length >= i + 1 || b.xong())) }
  const ra = await b.p
  const TOKEN_RE = /[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}/
  const quet = (s, noi) => { assert.doesNotMatch(s, /sk-ant-/, noi); assert.doesNotMatch(s, TOKEN_RE, noi); assert.ok(!s.includes(TOKEN), noi) }
  quet(b.log.join('\n'), 'log')
  quet(JSON.stringify(ra ?? ''), 'kết quả')
  for (const g of b.fetch.goi) quet(typeof g.init.body === 'string' ? g.init.body : '', `tin gửi ${g.url}`)
  const tep = (dir) => readdirSync(dir).flatMap((x) => { const p = join(dir, x); return statSync(p).isDirectory() ? tep(p) : [p] })
  for (const p of [...tep(d.wd), ...tep(d.logs)]) quet(readFileSync(p, 'utf8'), p)
  assert.equal(che(`a ${KEY} b ${TOKEN}`, [KEY, TOKEN]).includes('sk-ant-'), false)
})

// node --test tests/api-agent.test.mjs : bộ chạy API (Claude Agent SDK) cho Bơ/Nho/Dâu. query, fetch, Gateway đều giả —
// không gọi API thật, không gọi Discord.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, symlinkSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawnSync, spawn } from 'node:child_process'
import { taoTuyChon, docDuong, docEnv, chuanBi, taoGui, chay, che, giuKhoa, laLoiApi, phanLoaiLoi, maThoat, psThat } from '../chay/api/agent.mjs'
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
  // kichBan trả: result | { chuoi: [tin…] } | { treo: [tin…] } (đưa các tin đó rồi treo mãi, kể cả khi bị abort) | { nemSau: result } (đưa result rồi ném).
  const q = ({ prompt, options }) => {
    const c = { options, tin: null, dong: false }
    goi.push(c)
    const g = (async function* () {
      for await (const m of prompt) { c.tin = m; break }
      const kq = await kichBan(c, goi.length)
      if (kq.treo) { for (const m of kq.treo) yield m; await new Promise(() => {}) }
      if (kq.chuoi) { for (const m of kq.chuoi) yield m; return } // chuỗi tin tuỳ ý (gồm result)
      yield { type: 'system', subtype: 'init', session_id: (kq.nemSau ?? kq).session_id ?? 's1' }
      if (kq.nemSau) { yield kq.nemSau; throw new Error('Claude Code process exited with code 1') }
      yield kq
    })()
    g.close = () => { c.dong = true }
    return g
  }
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

test('ba result is_error HTTP 529 → về phien (lỗi phía API)', async () => {
  const d = dung()
  const q = giaQuery(() => ketQua({ subtype: 'success', is_error: true, api_error_status: 529, result: 'API Error: 529 Overloaded' }))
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
    if (kb[n - 1] === 'loi') throw new Error('API Error: 500 internal')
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

// ---------- vòng sửa 1 ----------

const LAU = 'Câu này lâu quá, anh/chị thử lại hoặc tách nhỏ giúp em'
const CHUA_TOI = new Promise(() => {})

test('quá giờ: query không bao giờ đưa tin → abort + close, báo "lâu quá", nhả chỗ, kênh chạy tiếp', async () => {
  const d = dung()
  const q = giaQuery((c, n) => n === 1 ? { treo: [] } : ketQua())
  const b = batDau(d, { a: { ...BO, thoi_gian_luot_giay: 0.05 }, query: q })
  b.gw.tin()
  await doi(() => b.fetch.tin().length === 1, 20000)
  assert.equal(b.fetch.tin()[0].content, LAU)
  const c = q.goi[0]
  assert.ok(c.options.abortController instanceof AbortController)
  assert.equal(c.options.abortController.signal.aborted, true)
  assert.equal(c.dong, true) // Query.close() → giết tiến trình con + MCP
  b.gw.tin() // cùng kênh: chỗ đã được nhả
  await doi(() => b.fetch.tin().length === 2, 20000)
  assert.equal(b.fetch.tin()[1].content, 'Dạ em chào anh')
  const goSau = b.fetch.goi.filter((g) => g.url.endsWith('/typing')).length
  await new Promise((r) => setTimeout(r, 100))
  assert.equal(b.fetch.goi.filter((g) => g.url.endsWith('/typing')).length, goSau) // hết gõ
})

test('quá giờ phía API (không có tin nào) ×3 → về phien; quá giờ vì công cụ treo ×3 → không', async () => {
  const d = dung()
  const b = batDau(d, { a: { ...BO, thoi_gian_luot_giay: 0.03 }, query: giaQuery(() => ({ treo: [] })) })
  for (let i = 0; i < 3; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1 || b.xong(), 20000) }
  assert.equal(await b.p, 'loi-api')
  assert.equal(b.fetch.tin().at(-1).content, 'Em đang lỗi kết nối, anh/chị hỏi Bắp nhé')

  const d2 = dung()
  const congCu = { type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'mcp__doc__tim_tri_thuc', input: {} }] } }
  const b2 = batDau(d2, { a: { ...BO, thoi_gian_luot_giay: 0.03 }, query: giaQuery(() => ({ treo: [{ type: 'system', subtype: 'init', session_id: 's1' }, congCu] })) })
  for (let i = 0; i < 3; i++) { b2.gw.tin(); await doi(() => b2.fetch.tin().length === i + 1, 20000) }
  assert.ok(b2.fetch.tin().every((t) => t.content === LAU))
  assert.equal(b2.xong(), undefined)
  assert.equal(existsSync(join(d2.wd, 'duong')), false)
})

test('phanLoaiLoi: mã từ trường có cấu trúc (status, error.type, "API Error: <mã>"); chữ chỉ khớp lỗi mạng rõ ràng', () => {
  for (const st of [401, 403, 429, 500, 503, 529]) assert.equal(phanLoaiLoi({ status: st }), 'api', String(st))
  for (const st of [400, 404, 413, 422]) assert.equal(phanLoaiLoi({ status: st }), 'nguoi', String(st))
  assert.equal(phanLoaiLoi({ type: 'overloaded_error' }), 'api')
  assert.equal(phanLoaiLoi({ type: 'rate_limit' }), 'api') // SDKAssistantMessage.error
  assert.equal(phanLoaiLoi({ type: 'invalid_request_error' }), 'nguoi')
  assert.equal(phanLoaiLoi({ text: 'API Error: 529 {"type":"error","error":{"type":"overloaded_error"}}' }), 'api')
  assert.equal(phanLoaiLoi({ text: 'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"Could not process image"}}' }), 'nguoi')
  assert.equal(phanLoaiLoi({ text: '{"type":"error","error":{"type":"rate_limit_error"}}' }), 'api')
  for (const t of ['fetch failed: ECONNRESET', 'getaddrinfo ENOTFOUND api.anthropic.com', 'connect ETIMEDOUT 1.2.3.4:443', 'socket hang up', 'Overloaded'])
    assert.equal(phanLoaiLoi({ text: t }), 'api', t)
  for (const t of ['ảnh 512 px quá lớn', 'lỗi 500 lần thử', 'Claude Code process exited with code 1', 'error_during_execution', ''])
    assert.equal(phanLoaiLoi({ text: t }), 'la', t)
  assert.equal(laLoiApi({ text: 'ảnh 512 px quá lớn' }), false)
  assert.equal(laLoiApi({ status: 529 }), true)
})

test('lỗi ném ra mang status có cấu trúc (e.status) → phân loại theo status, không theo chữ', async () => {
  const d = dung()
  const q = giaQuery(() => { throw Object.assign(new Error('ảnh 512 px quá lớn'), { status: 503 }) })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 3; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1 || b.xong()) }
  assert.equal(await b.p, 'loi-api')
})

test('ba lỗi 400 (ảnh hỏng) → báo ngắn, KHÔNG về phien; thành công đặt lại bộ đếm', async () => {
  const d = dung()
  const q = giaQuery((c, n) => {
    if (n <= 3) throw new Error('API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"Could not process image"}}')
    return ketQua()
  })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 4; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1) }
  assert.deepEqual(b.fetch.tin().map((t) => t.content), ['Em gặp lỗi, anh/chị hỏi lại giúp em sau ít phút nhé', 'Em gặp lỗi, anh/chị hỏi lại giúp em sau ít phút nhé',
    'Em gặp lỗi, anh/chị hỏi lại giúp em sau ít phút nhé', 'Dạ em chào anh'])
  assert.equal(b.xong(), undefined)
  assert.equal(existsSync(join(d.wd, 'duong')), false)
})

test('ba result 400 (api_error_status) → không về phien', async () => {
  const d = dung()
  const q = giaQuery(() => ketQua({ is_error: true, api_error_status: 400, result: 'API Error: 400 bad image' }))
  const b = batDau(d, { query: q })
  for (let i = 0; i < 3; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1) }
  assert.equal(b.xong(), undefined)
  assert.equal(b.gw.dung, false)
})

test('phiên kênh: một lỗi thường khi resume → giữ phiên; lỗi resume thứ hai liên tiếp → bỏ phiên', async () => {
  const d = dung()
  const q = giaQuery((c, n) => { if (n === 2 || n === 3) throw new Error('API Error: 500 internal'); return ketQua() })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 4; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1) }
  assert.deepEqual(q.goi.map((c) => c.options.resume), [undefined, 's1', 's1', undefined])
})

test('phiên kênh: lỗi "No conversation found" → bỏ phiên ngay', async () => {
  const d = dung()
  const q = giaQuery((c, n) => { if (n === 2) throw new Error('No conversation found with session ID: s1'); return ketQua() })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 3; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1) }
  assert.deepEqual(q.goi.map((c) => c.options.resume), [undefined, 's1', undefined])
})

test('ném lỗi SAU khi đã có result → vẫn ghi chi + phiên, vẫn trả lời', async () => {
  const d = dung()
  const q = giaQuery(() => ({ nemSau: ketQua({ total_cost_usd: 0.3 }) }))
  const b = batDau(d, { query: q })
  b.gw.tin(); await doi(() => b.fetch.tin().length === 1)
  assert.equal(b.fetch.tin()[0].content, 'Dạ em chào anh')
  assert.ok(Math.abs(JSON.parse(readFileSync(join(d.logs, 'chi-bo-2026-11-19.json'), 'utf8')).tong - 0.3) < 1e-9)
  assert.equal(JSON.parse(readFileSync(join(d.wd, 'phien-kenh.json'), 'utf8'))[KENH].id, 's1')
})

test('Gateway đóng hẳn (4004) → log "Gateway dừng hẳn: 4004", kết thúc lý do gateway, mã thoát 4, không ghi duong', async () => {
  const d = dung()
  const b = batDau(d)
  assert.equal(typeof b.gw.o.onThoi, 'function')
  b.gw.o.onThoi(4004)
  assert.equal(await b.p, 'gateway')
  assert.ok(b.log.some((l) => l.includes('Gateway dừng hẳn: 4004')))
  assert.equal(existsSync(join(d.wd, 'duong')), false)
  assert.equal(maThoat('gateway'), 4)
  assert.equal(maThoat('het-tien'), 0)
  assert.equal(maThoat('loi-api'), 0)
})

// ---------- khoá một bản ----------

const pidChet = () => spawnSync(process.execPath, ['-e', '0']).pid

test('khoá api.lock: bản đang sống → từ chối (ma 3), không đụng khoá; khoá cũ (pid chết) → chiếm', () => {
  const d = dung()
  const f = join(d.wd, 'api.lock')
  const cuaBo = () => '/usr/local/bin/node /x/GWT-Agent-Team/chay/api/agent.mjs bo'
  writeFileSync(f, String(process.pid))
  assert.throws(() => giuKhoa(d.wd, { ps: cuaBo }), (e) => e.ma === 3 && e.message.includes(`đã có bản đang chạy pid ${process.pid}`))
  assert.equal(readFileSync(f, 'utf8').trim(), String(process.pid))
  writeFileSync(f, '1') // pid 1 luôn sống; không phải root → kill(1, 0) ném EPERM, vẫn là "đang sống"
  assert.throws(() => giuKhoa(d.wd, { ps: cuaBo }), (e) => e.ma === 3 && /pid 1\b/.test(e.message))
  const chet = pidChet()
  writeFileSync(f, String(chet))
  const tha = giuKhoa(d.wd, { pid: 4242 })
  assert.equal(readFileSync(f, 'utf8').trim(), '4242')
  tha()
  assert.equal(existsSync(f), false)
  const tha2 = giuKhoa(d.wd, { pid: 4343 }) // chưa có khoá → lấy
  assert.equal(readFileSync(f, 'utf8').trim(), '4343')
  tha2()
})

test('khoá api.lock bị xoá khi tiến trình thoát thường, SIGTERM, SIGINT, SIGHUP', () => {
  const MOD = join(GOC, 'chay/api/agent.mjs')
  for (const cach of ['thuong', 'SIGTERM', 'SIGINT', 'SIGHUP']) {
    const d = dung()
    const s = `import { giuKhoa, khoaKhiThoat } from ${JSON.stringify(MOD)}
      khoaKhiThoat(giuKhoa(${JSON.stringify(d.wd)}))
      if (${JSON.stringify(cach)} === 'thuong') process.exit(0)
      process.kill(process.pid, ${JSON.stringify(cach)}); setTimeout(() => {}, 5000)`
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', s], { encoding: 'utf8', timeout: 10000 })
    assert.equal(r.error, undefined, cach)
    assert.equal(existsSync(join(d.wd, 'api.lock')), false, `${cach}: ${r.stderr}`)
  }
})

test('CLI: đã có bản đang chạy (dòng lệnh thật khớp chay/api/agent.mjs bo) → exit 3, log rõ pid', async () => {
  const d = dung()
  const gia = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)', 'chay/api/agent.mjs', 'bo'], { stdio: 'ignore' })
  try {
    await new Promise((r) => setTimeout(r, 200))
    writeFileSync(join(d.wd, 'api.lock'), String(gia.pid))
    const r = spawnSync(process.execPath, [join(GOC, 'chay/api/agent.mjs'), 'bo'], { encoding: 'utf8', env: { ...process.env, HOME: d.home, MKT_REPO: d.mkt } })
    assert.equal(r.status, 3, r.stderr)
    assert.match(r.stderr, new RegExp(`đã có bản đang chạy pid ${gia.pid}`))
  } finally { gia.kill() }
})

// ---------- --duong ----------

test('CLI --duong <tên>: in đường hiệu lực, exit 0, không cần khoá/token', () => {
  const d = dung()
  const home = mkdtempSync(join(tmpdir(), 'h-')) // không có .secrets, không có token
  const chay_ = (...a) => spawnSync(process.execPath, [join(GOC, 'chay/api/agent.mjs'), '--duong', ...a], { encoding: 'utf8', env: { ...process.env, HOME: home, MKT_REPO: d.mkt } })
  let r = chay_('bo')
  assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout, 'api\n')
  mkdirSync(join(home, 'Bots/agent-bo'), { recursive: true })
  writeFileSync(join(home, 'Bots/agent-bo/duong'), 'phien|2099-01-01\n')
  r = chay_('bo')
  assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout, 'phien\n')
  r = chay_('nho') // nho ở repo này: duong_chay = phien
  assert.equal(r.stdout, 'phien\n')
  r = chay_('../x')
  assert.equal(r.status, 2)
  assert.equal(existsSync(join(home, 'Bots/agent-bo/api.lock')), false)
})

// ---------- đính kèm (ảnh của Dâu, tao_anh) ----------

const veAnh = (f, n = 3) => { w(f, Buffer.alloc(n, 1)); return f }
const chayAnh = (tao, chu) => giaQuery(() => ({ chuoi: [
  { type: 'system', subtype: 'init', session_id: 's1' },
  { type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'tool_use', id: 't1', name: 'mcp__anh__tao_anh', input: { yeu_cau: 'x' } }] } },
  { type: 'user', parent_tool_use_id: null, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1',
    content: [{ type: 'text', text: `Đã tạo ${tao.length} ảnh.\n${tao.join('\n')}\nHãy đính kèm đúng các đường dẫn tệp trên vào tin trả lời.` }] }] } },
  ketQua({ result: chu }),
] }))

test('đính kèm: tao_anh trả 2 PNG trong agent-<tên> + dòng ĐÍNH KÈM → một tin multipart 2 tệp, chữ sạch', async () => {
  const d = dung()
  const a = veAnh(join(d.wd, 'anh/2026-11-19/a.png')), b2 = veAnh(join(d.wd, 'anh/2026-11-19/b.png'))
  const b = batDau(d, { query: chayAnh([a, b2], `Dạ đây là 2 ảnh banner ạ\nĐÍNH KÈM: ${a}\nĐÍNH KÈM: ${b2}`) })
  b.gw.tin(); await doi(() => b.fetch.tin().length === 1)
  const [t] = b.fetch.tin()
  assert.ok(t.form instanceof FormData)
  const p = JSON.parse(t.form.get('payload_json'))
  assert.equal(p.content, 'Dạ đây là 2 ảnh banner ạ')
  assert.deepEqual(p.attachments.map((x) => x.filename), ['a.png', 'b.png'])
  assert.ok(t.form.get('files[0]') && t.form.get('files[1]'))
  assert.equal(t.form.get('files[2]'), null)
  assert.equal(p.message_reference.message_id !== undefined, true)
})

test('đính kèm: chỉ có trong kết quả tao_anh (agent quên dòng ĐÍNH KÈM) → vẫn đính kèm', async () => {
  const d = dung()
  const a = veAnh(join(d.wd, 'anh/2026-11-19/a.png'))
  const b = batDau(d, { query: chayAnh([a], 'Dạ ảnh đây ạ') })
  b.gw.tin(); await doi(() => b.fetch.tin().length === 1)
  const p = JSON.parse(b.fetch.tin()[0].form.get('payload_json'))
  assert.deepEqual(p.attachments.map((x) => x.filename), ['a.png'])
})

test('đính kèm: đường dẫn ngoài agent-<tên>, đuôi lạ, quá 10MB → không bao giờ đính kèm; dòng ĐÍNH KÈM vẫn bị gỡ', async () => {
  const d = dung()
  const ngoai = veAnh(join(d.r, 'ngoai/x.png'))
  const txt = veAnh(join(d.wd, 'anh/ghi-chu.txt'))
  const to = veAnh(join(d.wd, 'anh/to.png'), 10 * 1024 * 1024 + 1)
  const b = batDau(d, { query: chayAnh([ngoai], `Dạ đây ạ\nĐÍNH KÈM: ${ngoai}\nĐÍNH KÈM: ${txt}\nĐÍNH KÈM: ${to}\nĐÍNH KÈM: ${join(d.wd, '../../ngoai/x.png')}`) })
  b.gw.tin(); await doi(() => b.fetch.tin().length === 1)
  const [t] = b.fetch.tin()
  assert.equal(t.form, undefined) // JSON, không tệp
  assert.equal(t.content, 'Dạ đây ạ')
  assert.ok(b.log.filter((l) => /không đính kèm/.test(l)).length >= 4)
})

test('đính kèm: 12 ảnh → 2 tin (10 + 2), tin sau không lặp chữ', async () => {
  const d = dung()
  const tep = Array.from({ length: 12 }, (_, i) => veAnh(join(d.wd, `anh/2026-11-19/${i}.png`)))
  const b = batDau(d, { query: chayAnh(tep, `12 ảnh ạ\n${tep.map((f) => `ĐÍNH KÈM: ${f}`).join('\n')}`) })
  b.gw.tin(); await doi(() => b.fetch.tin().length === 2)
  const p = b.fetch.tin().map((t) => JSON.parse(t.form.get('payload_json')))
  assert.deepEqual(p.map((x) => x.attachments.length), [10, 2])
  assert.deepEqual(p.map((x) => x.content), ['12 ảnh ạ', ''])
  assert.deepEqual(p.flatMap((x) => x.attachments.map((y) => y.filename)), tep.map((f) => f.split('/').pop()))
})

test('đính kèm: kết quả của công cụ KHÁC tao_anh có đường dẫn → không lấy', async () => {
  const d = dung()
  const a = veAnh(join(d.wd, 'anh/a.png'))
  const q = giaQuery(() => ({ chuoi: [
    { type: 'assistant', parent_tool_use_id: null, message: { content: [{ type: 'tool_use', id: 't9', name: 'mcp__doc__doc_tai_lieu', input: {} }] } },
    { type: 'user', parent_tool_use_id: null, message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't9', content: a }] } },
    ketQua({ result: 'xong' }),
  ] }))
  const b = batDau(d, { query: q })
  b.gw.tin(); await doi(() => b.fetch.tin().length === 1)
  assert.equal(b.fetch.tin()[0].form, undefined)
})

test('systemPrompt: đầu trang có dòng ĐÍNH KÈM', () => {
  const d = dung()
  const s = taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY }).systemPrompt
  assert.ok(s.indexOf('Muốn gửi ảnh/tệp, ghi mỗi tệp một dòng `ĐÍNH KÈM: <đường dẫn>`.') > 0)
  assert.ok(s.indexOf('ĐÍNH KÈM') < s.indexOf('Em là Bơ'))
})

// ---------- vòng sửa 2 ----------

test('5 lỗi không rõ loại liên tiếp → về phien (một tin, duong = phien|<mai>, mã thoát 0)', async () => {
  const d = dung()
  const q = giaQuery(() => { throw new Error('Claude Code process exited with code 1') })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 5; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1 || b.xong()) }
  const lyDo = await b.p
  assert.equal(lyDo, 'loi-la')
  assert.equal(maThoat(lyDo), 0)
  assert.equal(q.goi.length, 5)
  const tin = b.fetch.tin().map((t) => t.content)
  assert.equal(tin.filter((t) => t === 'Em đang lỗi kết nối, anh/chị hỏi Bắp nhé').length, 1)
  assert.equal(tin.at(-1), 'Em đang lỗi kết nối, anh/chị hỏi Bắp nhé')
  assert.equal(readFileSync(join(d.wd, 'duong'), 'utf8').trim(), `phien|${ngayMaiVN(NOW)}`)
  assert.equal(b.gw.dung, true)
})

test('4 lỗi không rõ loại rồi 1 lượt thành công rồi 4 lỗi nữa → không về phien', async () => {
  const d = dung()
  const q = giaQuery((c, n) => { if (n !== 5) throw new Error('lỗi gì đó không rõ'); return ketQua() })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 9; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1 || b.xong()) }
  assert.equal(b.xong(), undefined)
  assert.equal(existsSync(join(d.wd, 'duong')), false)
  assert.equal(b.fetch.tin()[4].content, 'Dạ em chào anh')
})

test('chuỗi lỗi API bị cắt bởi lỗi phía người gửi: 2 API + 1×400 + 1 API → KHÔNG về phien', async () => {
  const d = dung()
  const kb = ['api', 'api', '400', 'api']
  const q = giaQuery((c, n) => {
    if (kb[n - 1] === '400') throw new Error('API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"Could not process image"}}')
    throw new Error('API Error: 529 {"type":"error","error":{"type":"overloaded_error"}}')
  })
  const b = batDau(d, { query: q })
  for (let i = 0; i < 4; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1 || b.xong()) }
  assert.equal(b.xong(), undefined)
  assert.equal(existsSync(join(d.wd, 'duong')), false)
  b.gw.tin(); b.gw.tin() // thêm 2 lỗi API → đủ 3 liên tiếp sau lỗi 400 → về phien
  assert.equal(await b.p, 'loi-api')
})

test('khoá: pid còn sống nhưng là tiến trình KHÁC (sau reboot/SIGKILL pid bị dùng lại) → khoá cũ, chiếm', () => {
  const d = dung()
  const f = join(d.wd, 'api.lock')
  writeFileSync(f, String(process.pid)) // còn sống thật
  const tha = giuKhoa(d.wd, { pid: 5151, ps: () => '/usr/sbin/cupsd -l' })
  assert.equal(readFileSync(f, 'utf8').trim(), '5151')
  tha()
  writeFileSync(f, String(process.pid))
  assert.throws(() => giuKhoa(d.wd, { pid: 5252, ps: () => 'node /x/chay/api/agent.mjs bo' }), (e) => e.ma === 3)
  // bộ chạy của agent KHÁC (nho) giữ pid đó → không phải của bo → chiếm
  const tha2 = giuKhoa(d.wd, { pid: 5353, ps: () => 'node /x/chay/api/agent.mjs bon' })
  assert.equal(readFileSync(f, 'utf8').trim(), '5353')
  tha2()
  // ps không chạy được (null) → coi như đang chạy (fail-closed)
  writeFileSync(f, String(process.pid))
  assert.throws(() => giuKhoa(d.wd, { pid: 5454, ps: () => null }), (e) => e.ma === 3)
})

test('khoá: ps thật — tiến trình node giả có dòng lệnh "chay/api/agent.mjs bo" → từ chối; tiến trình node khác → chiếm', async () => {
  const d = dung()
  const f = join(d.wd, 'api.lock')
  const cua = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)', 'chay/api/agent.mjs', 'bo'], { stdio: 'ignore' })
  const khac = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { stdio: 'ignore' })
  try {
    await new Promise((r) => setTimeout(r, 200))
    writeFileSync(f, String(cua.pid))
    assert.throws(() => giuKhoa(d.wd, { pid: 6161 }), (e) => e.ma === 3)
    writeFileSync(f, String(khac.pid))
    giuKhoa(d.wd, { pid: 6262 })()
  } finally { cua.kill(); khac.kill() }
})

test('runner bỏ qua toi_da_anh_ngay / toi_da_luot_ngay (trần tính bằng USD)', async () => {
  const d = dung()
  const a = { ...BO, toi_da_luot_ngay: 1, toi_da_anh_ngay: 0 }
  const o = taoTuyChon(a, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY })
  assert.doesNotMatch(JSON.stringify({ ...o, env: undefined }), /toi_da/)
  const b = batDau(d, { a })
  for (let i = 0; i < 3; i++) { b.gw.tin(); await doi(() => b.fetch.tin().length === i + 1) }
  assert.deepEqual(b.fetch.tin().map((t) => t.content), ['Dạ em chào anh', 'Dạ em chào anh', 'Dạ em chào anh'])
  assert.equal(b.xong(), undefined)
})

test('psThat: dòng lệnh thật; ps thoát 1 (không có pid) → ""; ps không chạy được → null (fail-closed)', () => {
  assert.match(psThat(process.pid), /node/)
  assert.equal(psThat(1, () => { throw Object.assign(new Error('x'), { status: 1 }) }), '')
  assert.equal(psThat(1, () => { throw Object.assign(new Error('spawn ps ENOENT'), { code: 'ENOENT' }) }), null)
})

// ---- kỹ năng .claude/skills/… trong systemPrompt + trần kích thước ----
test('taoTuyChon: @.claude/skills/x/SKILL.md vào systemPrompt dưới tiêu đề đường dẫn tương đối, sau luật, trước doi.md', () => {
  const d = dung()
  w(join(d.mkt, '.claude/skills/x/SKILL.md'), 'QUY TRÌNH X\n')
  w(join(d.mkt, 'agents/bo/vai-tro.md'), '# Bơ Marketing\nEm là Bơ.\n\n@rules/giong-van/README.md\n@.claude/skills/x/SKILL.md\n@doi.md\n')
  const s = taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY }).systemPrompt
  const l = s.indexOf('# rules/giong-van/README.md'), k = s.indexOf('# .claude/skills/x/SKILL.md\n\nQUY TRÌNH X'), doiMd = s.indexOf('Nội quy đội')
  assert.ok(l > 0 && l < k && k < doiMd, s)
  assert.doesNotMatch(s, /^@/m)
})

test('taoTuyChon: kỹ năng .. / không phải .md → lỗi, không tạo prompt', () => {
  const d = dung()
  for (const dong of ['@.claude/skills/../../secret.md', '@.claude/skills/x/run.sh']) {
    w(join(d.mkt, 'secret.md'), 's'); w(join(d.mkt, '.claude/skills/x/run.sh'), 'echo')
    w(join(d.mkt, 'agents/bo/vai-tro.md'), `# Bơ\n${dong}\n`)
    assert.throws(() => taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY }), /không hợp lệ|\.md/)
  }
})

test('taoTuyChon: prompt vượt tran_prompt_ky_tu (mặc định 120000) → từ chối với dòng log rõ, không cắt', () => {
  const d = dung()
  w(join(d.mkt, 'rules/ad-compliance-vn.md'), 'A'.repeat(120001))
  assert.throws(() => taoTuyChon(BO, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY }), /system prompt.*quá lớn.*tran_prompt_ky_tu/)
  const nho = dung()
  w(join(nho.mkt, 'rules/ad-compliance-vn.md'), 'A'.repeat(5000))
  assert.throws(() => taoTuyChon({ ...BO, tran_prompt_ky_tu: 4000 }, { repo: nho.repo, mkt: nho.mkt, home: nho.home, key: KEY }), /quá lớn/)
  assert.ok(taoTuyChon({ ...BO, tran_prompt_ky_tu: 50000 }, { repo: nho.repo, mkt: nho.mkt, home: nho.home, key: KEY }).systemPrompt.includes('A'.repeat(5000)))
})

// ---------- lưu ảnh vào ~/Bots/agent-<tên>/vao/<ngày VN>/ ----------
test('ảnh: lưu đĩa vao/<ngày VN>/<id>-<i>.<ext> mode 600, dòng đường dẫn tuyệt đối thêm vào chữ, không lưu tệp không phải ảnh', async () => {
  const d = dung()
  const b = batDau(d)
  const anh = (i, ct = 'image/png') => ({ id: String(i), url: `https://cdn.discordapp.com/a/${i}.png`, content_type: ct, size: 3, filename: `${i}.png` })
  b.gw.tin({ id: 'M1', attachments: [anh(1), anh(2, 'application/pdf'), anh(3, 'image/jpeg')] })
  await doi(() => b.fetch.tin().length === 1)
  const dir = join(d.wd, 'vao', '2026-11-19')
  assert.deepEqual(readdirSync(dir).sort(), ['M1-0.png', 'M1-1.jpg'])
  assert.equal(statSync(join(dir, 'M1-0.png')).mode & 0o777, 0o600)
  assert.deepEqual([...readFileSync(join(dir, 'M1-0.png'))], [1, 2, 3])
  const nd = b.query.goi[0].tin.message.content
  assert.equal(nd[0].text.split('\n').pop(), `Ảnh gửi kèm đã lưu (dùng làm đầu vào công cụ): ${join(dir, 'M1-0.png')}, ${join(dir, 'M1-1.jpg')}`)
  assert.equal(nd.length, 3) // chữ + 2 ảnh base64 vẫn gửi
})

test('ảnh: không có ảnh → không tạo vao/, không thêm dòng', async () => {
  const d = dung()
  const b = batDau(d)
  b.gw.tin()
  await doi(() => b.fetch.tin().length === 1)
  assert.ok(!existsSync(join(d.wd, 'vao')))
  assert.ok(!b.query.goi[0].tin.message.content[0].text.includes('Ảnh gửi kèm'))
})

test('khởi động: xoá thư mục vao/ quá 7 ngày, giữ mới hơn, không đụng chỗ khác', async () => {
  const d = dung()
  for (const n of ['2026-11-10', '2026-11-11', '2026-11-12']) w(join(d.wd, 'vao', n, 'x.png'), 'x')
  w(join(d.wd, 'khac', '2020-01-01', 'y.txt'), 'y')
  const b = batDau(d)
  await doi(() => !!b.gw.o)
  assert.deepEqual(readdirSync(join(d.wd, 'vao')).sort(), ['2026-11-12'])
  assert.ok(existsSync(join(d.wd, 'khac', '2020-01-01', 'y.txt')))
})

test('taoTuyChon: MCP_TOOL_TIMEOUT theo thoi_gian_luot_giay (mặc định 300s)', () => {
  const d = dung()
  const t = (a) => taoTuyChon(a, { repo: d.repo, mkt: d.mkt, home: d.home, key: KEY }).env.MCP_TOOL_TIMEOUT
  assert.equal(t({ ...BO, thoi_gian_luot_giay: 1200 }), '1200000')
  assert.equal(t(BO), '300000')
})

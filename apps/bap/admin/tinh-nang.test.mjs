// Hợp đồng tính năng của router admin/mcp.mjs (khuôn shopee/tinh-nang.test.mjs) + mcp.mjs thật qua stdio.
// Tính năng mới thiếu test / chưa mở quyền / chưa có hướng dẫn / trùng tên lệnh → đỏ ở đây, không đợi lên Discord mới lộ.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServer, taoCtx, TINH_NANG, napGoogle } from './mcp.mjs'

const DIR = dirname(fileURLToPath(import.meta.url))
// Lệnh của từng tính năng, đọc bằng registry giả (không mở bộ máy — dangKy không được nạp bộ máy lúc đăng ký).
const lenhCua = (f) => { const ds = []; f.dangKy({ registerTool: (ten) => ds.push(ten) }, taoCtx({ env: {} })); return ds }

test('mỗi tính năng: thư mục riêng có lenh.mjs (dangKy) + lenh.test.mjs + huong-dan.md', () => {
  for (const [ten, f] of Object.entries(TINH_NANG)) {
    assert.equal(typeof f.dangKy, 'function', `${ten}/lenh.mjs thiếu dangKy`)
    assert.ok(existsSync(join(DIR, ten, 'lenh.test.mjs')), `thiếu ${ten}/lenh.test.mjs`)
    assert.ok(existsSync(join(DIR, ten, 'huong-dan.md')), `thiếu ${ten}/huong-dan.md`)
  }
})

test('tên lệnh không trùng giữa các tính năng (trùng = SDK ném lúc đăng ký, MCP không lên)', () => {
  const ds = Object.values(TINH_NANG).flatMap(lenhCua)
  assert.deepEqual(ds, [...new Set(ds)])
})

test('mọi lệnh MCP được mở trong bot/bot-settings.json, không quyền thừa; mỗi lệnh có trong huong-dan.md của tính năng', async () => {
  const [a, b] = InMemoryTransport.createLinkedPair()
  await taoServer({ env: {} }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const lenh = (await c.listTools()).tools.map((t) => t.name).sort()
  const mo = JSON.parse(readFileSync(join(DIR, 'bot', 'bot-settings.json'), 'utf8')).permissions.allow
    .filter((x) => x.startsWith('mcp__admin__')).map((x) => x.slice('mcp__admin__'.length)).sort()
  assert.deepEqual(mo, lenh)
  for (const [ten, f] of Object.entries(TINH_NANG)) {
    const huongDan = readFileSync(join(DIR, ten, 'huong-dan.md'), 'utf8')
    for (const t of lenhCua(f)) assert.match(huongDan, new RegExp(`\\b${t}\\b`), `${ten}/huong-dan.md chưa dạy ${t}`)
  }
})

test('huong-dan.md dạy các kết quả dễ sót: het_han (sổ quỹ), gan_anh (chấm công), thieu_anh đi qua ghi_tin_quy', () => {
  const sq = readFileSync(join(DIR, 'so-quy', 'huong-dan.md'), 'utf8'), cc = readFileSync(join(DIR, 'cham-cong', 'huong-dan.md'), 'utf8')
  assert.match(sq, /\bhet_han\b/); assert.match(cc, /\bgan_anh\b/)
  assert.ok(sq.split('\n').some((l) => /\bghi_tin_quy\b/.test(l) && /\bthieu_anh\b/.test(l)), 'so-quy/huong-dan.md: thieu_anh phải nằm ở dòng ghi_tin_quy')
})

test('bot/CLAUDE.md nạp huong-dan.md của từng tính năng', () => {
  const md = readFileSync(join(DIR, 'bot', 'CLAUDE.md'), 'utf8')
  for (const ten of Object.keys(TINH_NANG)) assert.ok(md.split('\n').includes(`@../${ten}/huong-dan.md`), `CLAUDE.md thiếu @../${ten}/huong-dan.md`)
})

test('napGoogle: creds/token đọc theo đường tuyệt đối của bo-may (không theo cwd); env có sẵn thì giữ', () => {
  const d = mkdtempSync(join(tmpdir(), 'g-'))
  writeFileSync(join(d, 'credentials.json'), '{"installed":{"client_id":"c"}}'); writeFileSync(join(d, 'token.json'), '{"refresh_token":"r"}')
  const env = napGoogle({ GOOGLE_OAUTH_TOKEN_JSON: '{"co":"san"}' }, d)
  assert.equal(env.GOOGLE_OAUTH_CREDENTIALS_JSON, '{"installed":{"client_id":"c"}}')
  assert.equal(env.GOOGLE_OAUTH_TOKEN_JSON, '{"co":"san"}')
  assert.deepEqual(napGoogle({}, join(d, 'khong-co')), {})
})

// stdout của MCP stdio = kênh JSON-RPC: một dòng rác là phiên Claude mất kết nối. Preload giả bộ máy in rác (console.log
// của logLine, out() của chamcong ghi thẳng stdout) đúng lúc tin đầu tới → stdout vẫn chỉ có JSON-RPC, rác sang stderr.
test('mcp.mjs thật qua stdio: initialize + tools/list, stdout chỉ có JSON-RPC (kể cả khi có code in rác)', async () => {
  const home = mkdtempSync(join(tmpdir(), 'h-')) // HOME giả: napBiMat không đọc bí mật thật của máy này
  const RAC = `process.stdin.once('data', () => { setTimeout(() => { throw new Error('NEM-DONG-BO ' + process.env.DISCORD_BOT_TOKEN) }); console.log('RAC-console-log'); console.info('RAC-info'); process.stdout.write('{"ok":true,"rac":1}\\n'); process.stderr.write('console-sang-stderr:' + ['log', 'info', 'warn', 'debug'].every((k) => console[k] === console.error) + '\\n') })`
  const p = spawn(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(RAC)}`, join(DIR, 'mcp.mjs')], {
    cwd: tmpdir(), env: { PATH: process.env.PATH, HOME: home, DISCORD_STATE_DIR: home, DISCORD_BOT_TOKEN: 'gia-token-khong-dung', CHE_DO: 'nhap', ADMIN_NGHE_SUA: '0' },
  })
  let out = '', err = ''
  const cho = (dk) => new Promise((ok, loi) => {
    const t = setTimeout(() => loi(new Error(`hết giờ — stdout: ${out} | stderr: ${err}`)), 10_000)
    const xem = () => { if (dk()) { clearTimeout(t); ok() } }
    p.stdout.on('data', (b) => { out += b; xem() }); p.stderr.on('data', (b) => { err += b; xem() }); xem()
  })
  const gui = (m) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n')
  try {
    await cho(() => /sẵn sàng/.test(err))
    gui({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })
    await cho(() => /"id":1\b/.test(out))
    gui({ method: 'notifications/initialized' })
    gui({ id: 2, method: 'tools/list' })
    await cho(() => /"id":2\b/.test(out) && /NEM-DONG-BO/.test(err))
  } finally { p.kill() }
  const dong = out.split('\n').filter(Boolean).map((l) => JSON.parse(l))
  for (const m of dong) assert.equal(m.jsonrpc, '2.0', JSON.stringify(m))
  assert.deepEqual(dong.find((m) => m.id === 2).result.tools.map((t) => t.name).sort(), Object.values(TINH_NANG).flatMap(lenhCua).sort())
  assert.match(err, /RAC-console-log/); assert.match(err, /RAC-info/); assert.match(err, /"rac":1/) // rác sang stderr, không mất
  assert.match(err, /uncaughtException[\s\S]*NEM-DONG-BO \*\*\*/); assert.doesNotMatch(err, /gia-token-khong-dung/) // sống tiếp, log đã che
  assert.match(err, /console-sang-stderr:true/) // console.* đổi hẳn sang stderr, không chỉ nhờ chặn stdout.write
})

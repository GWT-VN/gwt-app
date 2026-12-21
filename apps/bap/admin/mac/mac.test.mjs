// node --test admin/mac/mac.test.mjs : script Mac mini của phiên Admin (khuôn NP + mac/cau-hinh.test.mjs của Bắp).
// Không đụng Mac mini / launchd / Discord: lịch đọc qua `cai-launchd.sh --in` (in plist ra stdout), mcp.json qua
// `start-bot.sh --in-mcp`, job định kỳ chạy THẬT nhưng trên cây admin giả trong thư mục tạm (bộ máy + dm-loi là bản giả
// ghi lại đối số) với HOME tạm — khoá ~/Bots/.khoa/admin-ghi nằm trong HOME tạm.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, existsSync, symlinkSync, utimesSync, realpathSync } from 'node:fs'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const MAC = dirname(fileURLToPath(import.meta.url)), ADMIN = dirname(MAC)
const doc = (...p) => readFileSync(join(ADMIN, ...p), 'utf8')
const SCRIPT = ['env.sh', 'start-bot.sh', 'stop-bot.sh', 'watchdog.sh', 'chay-dinh-ky.sh', 'cai-launchd.sh']

test('mọi script qua kiểm cú pháp zsh (zsh -n)', () => {
  for (const f of SCRIPT) {
    const r = spawnSync('zsh', ['-n', join(MAC, f)], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${f}: ${r.stderr}`)
  }
})

test('chỉ đụng phiên/nhãn/thư mục của Admin — không lẫn Bắp (bap, discord) hay NP (np, discord-np)', () => {
  for (const f of SCRIPT) {
    const s = doc('mac', f)
    assert.doesNotMatch(s, /-t (bap|np)\b|-s (bap|np)\b|com\.gwt\.(bap|np)\.|discord-np|channels\/discord["/]/, f)
    assert.doesNotMatch(s, /ADMIN_ENV/, `${f}: napBiMat đọc ~/Bots/.secrets/admin.env mặc định, không có biến ADMIN_ENV`)
  }
  assert.match(doc('mac', 'watchdog.sh'), /tmux has-session -t admin\b/)
  assert.match(doc('mac', 'watchdog.sh'), /new-session -d -s admin\b/)
  assert.match(doc('mac', 'watchdog.sh'), /channels\/discord-admin\/inbox"? -type f -mtime \+7 -delete/)
  assert.match(doc('mac', 'stop-bot.sh'), /bootout "gui\/\$\(id -u\)\/com\.gwt\.admin\.watchdog"/)
  assert.match(doc('mac', 'stop-bot.sh'), /tmux kill-session -t admin\b/)
})

// ── cai-launchd.sh ────────────────────────────────────────────────────────────────────────────────────────────────
function lichIn(...them) {
  const ra = execFileSync('zsh', [join(MAC, 'cai-launchd.sh'), '--in', ...them], { encoding: 'utf8', env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'h-')) } })
  const d = mkdtempSync(join(tmpdir(), 'pl-')), ds = {}
  ra.split(/(?=<\?xml)/).filter((x) => x.trim()).forEach((x, i) => {
    const f = join(d, `${i}.plist`); writeFileSync(f, x)
    execFileSync('plutil', ['-lint', f])
    const p = JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', f], { encoding: 'utf8' }))
    ds[p.Label] = p
  })
  return ds
}

test('cai-launchd --in: đúng 5 nhãn, lịch có phút, plist hợp lệ, gọi đúng script', () => {
  const ds = lichIn()
  assert.deepEqual(Object.keys(ds).sort(), ['com.gwt.admin.chamcong', 'com.gwt.admin.soquy', 'com.gwt.admin.soquy-app', 'com.gwt.admin.soquy-bu', 'com.gwt.admin.watchdog'])
  const w = ds['com.gwt.admin.watchdog']
  assert.equal(w.StartInterval, 600); assert.equal(w.RunAtLoad, true)
  assert.deepEqual(w.ProgramArguments, ['/bin/zsh', join(realpathSync(ADMIN), 'mac', 'watchdog.sh')])
  assert.deepEqual(ds['com.gwt.admin.soquy'].StartCalendarInterval, [{ Hour: 20, Minute: 30 }])
  assert.deepEqual(ds['com.gwt.admin.chamcong'].StartCalendarInterval, [{ Hour: 0, Minute: 30 }])
  assert.deepEqual(ds['com.gwt.admin.soquy-bu'].StartCalendarInterval, Array.from({ length: 13 }, (_, i) => ({ Hour: 8 + i, Minute: 0 })))
  assert.equal(ds['com.gwt.admin.soquy-app'].StartInterval, 60)
  for (const job of ['soquy', 'soquy-bu', 'chamcong', 'soquy-app']) {
    const p = ds[`com.gwt.admin.${job}`]
    assert.equal(p.RunAtLoad, false, job)
    assert.deepEqual(p.ProgramArguments, ['/bin/zsh', join(realpathSync(ADMIN), 'mac', 'chay-dinh-ky.sh'), job])
    assert.equal(p.StandardOutPath, join(realpathSync(ADMIN), 'logs', `com.gwt.admin.${job}.log`))
  }
})

test('cai-launchd --chi-phien (final I2): giai đoạn nháp chỉ cài watchdog, KHÔNG job định kỳ nào; thứ tự cờ không quan trọng', () => {
  assert.deepEqual(Object.keys(lichIn('--chi-phien')), ['com.gwt.admin.watchdog'])
  const ra = execFileSync('zsh', [join(MAC, 'cai-launchd.sh'), '--chi-phien', '--in'], { encoding: 'utf8', env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'h-')) } })
  assert.equal((ra.match(/<key>Label<\/key>/g) || []).length, 1); assert.doesNotMatch(ra, /chay-dinh-ky/)
})

test('cai-launchd: 5 dòng lịch đúng như brief (regex, khuôn Bắp)', () => {
  const cai = doc('mac', 'cai-launchd.sh')
  assert.match(cai, /viet com\.gwt\.admin\.watchdog\s+600\s+true\s/)
  assert.match(cai, /viet com\.gwt\.admin\.soquy\s+lich:20:30\s+false\s/)
  assert.match(cai, /viet com\.gwt\.admin\.soquy-bu\s+lich:8-20:00\s+false\s/)
  assert.match(cai, /viet com\.gwt\.admin\.chamcong\s+lich:0:30\s+false\s/)
  assert.match(cai, /viet com\.gwt\.admin\.soquy-app\s+60\s+false\s/)
})

// ── start-bot.sh ──────────────────────────────────────────────────────────────────────────────────────────────────
test('start-bot: thư mục Discord riêng, unset token, timeout MCP, cờ claude đúng khuôn NP, gửi Quét bù vào tmux admin', () => {
  const sb = doc('mac', 'start-bot.sh')
  assert.match(sb, /export DISCORD_STATE_DIR="\$HOME\/\.claude\/channels\/discord-admin"/)
  assert.match(sb, /unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE/)
  assert.match(sb, /export MCP_TOOL_TIMEOUT=360000/)
  assert.match(sb, /cd "\$ADMIN\/bot"/)
  assert.match(sb, /claude --channels plugin:discord@claude-plugins-official --model claude-sonnet-5-5/)
  for (const c of ['--tools "Read"', '--add-dir "$INBOX"', '--settings bot-settings.json', '--mcp-config mcp.json', '--permission-mode dontAsk'])
    assert.ok(sb.includes(c), `thiếu ${c}`)
  assert.match(sb, /tmux send-keys -t admin -l "\$QUET_BU"/)
  assert.match(sb, /pgrep -P "\$cl" -f "admin\/mcp\.mjs"/)
})

test('start-bot: prompt Quét bù khớp chữ bot/CLAUDE.md và gọi đúng 2 lệnh quét bù', () => {
  const m = /QUET_BU="([^"]+)"/.exec(doc('mac', 'start-bot.sh'))
  assert.ok(m, 'thiếu QUET_BU')
  const c = doc('bot', 'CLAUDE.md'), cum = /prompt "([^"]+)"/.exec(c)?.[1]
  assert.equal(cum, 'Quét bù')
  assert.ok(m[1].startsWith(`${cum}:`), m[1])
  for (const t of ['tin_chua_xu_ly_quy', 'tin_chua_xu_ly_cham_cong']) { assert.ok(m[1].includes(t), t); assert.ok(c.includes(t), t) }
})

function inMcp(cheDo) {
  const home = mkdtempSync(join(tmpdir(), 'h-')), lien = join(mkdtempSync(join(tmpdir(), 'l-')), 'admin')
  symlinkSync(ADMIN, lien) // chạy qua đường symlink: mcp.json vẫn phải trỏ đường thật (guard main của mcp.mjs)
  mkdirSync(join(home, 'Bots', '.secrets'), { recursive: true })
  writeFileSync(join(home, 'Bots', '.secrets', 'admin.env'), 'SUPABASE_SERVICE_ROLE_KEY=khoa-bi-mat-gia-123456\n')
  if (cheDo !== undefined) writeFileSync(join(home, 'Bots', '.secrets', 'admin.che-do'), cheDo)
  const ra = execFileSync('zsh', [join(lien, 'mac', 'start-bot.sh'), '--in-mcp'], { encoding: 'utf8', env: { ...process.env, HOME: home, DISCORD_BOT_TOKEN: 'tok-sot' } })
  return { ra, home, j: JSON.parse(ra) }
}

test('start-bot --in-mcp: realpath admin/mcp.mjs, env chỉ DISCORD_STATE_DIR + CHE_DO, không bí mật', () => {
  const { ra, home, j } = inMcp(undefined)
  assert.deepEqual(Object.keys(j.mcpServers), ['admin'])
  const a = j.mcpServers.admin
  assert.equal(a.command, 'node')
  assert.deepEqual(a.args, [realpathSync(join(ADMIN, 'mcp.mjs'))])
  assert.deepEqual(a.env, { DISCORD_STATE_DIR: join(home, '.claude', 'channels', 'discord-admin'), CHE_DO: 'nhap' })
  assert.doesNotMatch(ra, /khoa-bi-mat|tok-sot/)
})

test('start-bot --in-mcp: CHE_DO từ ~/Bots/.secrets/admin.che-do — chỉ nhap/that, thứ khác → nhap', () => {
  for (const [vao, ra] of [['that\n', 'that'], [' that ', 'that'], ['nhap', 'nhap'], ['THAT', 'nhap'], ['thật', 'nhap'], ['', 'nhap']])
    assert.equal(inMcp(vao).j.mcpServers.admin.env.CHE_DO, ra, JSON.stringify(vao))
})

// ── chay-dinh-ky.sh: chạy thật trên cây admin giả ─────────────────────────────────────────────────────────────────
const KHOA_REL = join('Bots', '.khoa', 'admin-ghi')
const BO_MAY_GIA = `import { appendFileSync, existsSync } from 'node:fs'
import { relative } from 'node:path'
const H = process.env.HOME, buoc = [relative(process.cwd(), process.argv[1]), ...process.argv.slice(2)].join(' ')
const ghi = (s) => appendFileSync(H + '/thu.txt', JSON.stringify(s) + '\\n')
ghi({ buoc, cwd: process.cwd(), tz: process.env.TZ, tok: process.env.DISCORD_BOT_TOKEN, khac: process.env.KHAC_TRONG_ENV_DISCORD,
  bao: process.env.REPORT_RECIPIENTS, khoa: existsSync(H + '/Bots/.khoa/admin-ghi'), t: Date.now(), pha: 'dau',
  env: Object.fromEntries((process.env.GIA_KHOA ?? '').split(',').filter(Boolean).map((k) => [k, process.env[k]])) })
// GIA_NGU ms ngủ — chỉ ở bước khớp regex GIA_NGU_BUOC (nếu có)
const ngu = !process.env.GIA_NGU_BUOC || new RegExp(process.env.GIA_NGU_BUOC).test(buoc)
await new Promise((r) => setTimeout(r, ngu ? Number(process.env.GIA_NGU ?? 0) : 0))
if (process.env.GIA_IN) console.log(process.env.GIA_IN)
ghi({ buoc, t: Date.now(), pha: 'cuoi' })
process.exit(process.env.GIA_HONG && buoc.includes(process.env.GIA_HONG) ? 1 : 0)
`
function cayGia() {
  const g = mkdtempSync(join(tmpdir(), 'cay-')), a = join(g, 'admin'), home = join(g, 'home')
  for (const d of ['mac', 'chung', 'so-quy', 'bo-may/xet-duyet-chi-phi', 'bo-may/cham-cong']) mkdirSync(join(a, d), { recursive: true })
  for (const f of ['chay-dinh-ky.sh', 'env.sh']) copyFileSync(join(MAC, f), join(a, 'mac', f))
  writeFileSync(join(a, 'bo-may/xet-duyet-chi-phi/scanner.mjs'), BO_MAY_GIA)
  writeFileSync(join(a, 'bo-may/cham-cong/chamcong.mjs'), BO_MAY_GIA)
  writeFileSync(join(a, 'chung/kiem-quyen.mjs'), BO_MAY_GIA)
  writeFileSync(join(a, 'so-quy/tu-app.mjs'), BO_MAY_GIA)
  // dm-loi giả: ghi chữ DM + khoá có đang bị giữ lúc DM không (M4: DM phải SAU khi nhả khoá)
  writeFileSync(join(a, 'chung/dm-loi.mjs'), `import { appendFileSync, existsSync } from 'node:fs'
const H = process.env.HOME
appendFileSync(H + '/dm.txt', process.argv.slice(2).join(' ') + '\\n')
appendFileSync(H + '/dm-khoa.txt', existsSync(H + '/Bots/.khoa/admin-ghi') + '\\n')
`)
  mkdirSync(join(home, 'Bots', '.secrets'), { recursive: true }); mkdirSync(join(home, '.claude/channels/discord-admin'), { recursive: true })
  writeFileSync(join(home, 'Bots/.secrets/admin.env'), 'REPORT_RECIPIENTS=111,222\nDUNG_USER_ID=333\n')
  writeFileSync(join(home, '.claude/channels/discord-admin/.env'), 'KHAC_TRONG_ENV_DISCORD=x\nDISCORD_BOT_TOKEN = tok-gia \r\n')
  mkdirSync(join(home, '.local/bin'), { recursive: true }); symlinkSync(process.execPath, join(home, '.local/bin/node')) // env.sh đặt PATH theo HOME
  // ADMIN_KHOA_LUOT=3 (trần chờ 15s thay 25 phút): khoá không được nhả thì test đỏ nhanh thay vì treo.
  const env = (them = {}) => ({ HOME: home, PATH: '/usr/bin:/bin', ADMIN_KHOA_LUOT: '3', ...them })
  const chay = (job, them) => spawnSync('zsh', [join(a, 'mac', 'chay-dinh-ky.sh'), job], { encoding: 'utf8', env: env(them) })
  const chayNen = (job, them) => new Promise((ok) => spawn('zsh', [join(a, 'mac', 'chay-dinh-ky.sh'), job], { env: env(them) }).on('exit', ok))
  const doc2 = (f) => (existsSync(join(home, f)) ? readFileSync(join(home, f), 'utf8') : '')
  const thu = () => doc2('thu.txt').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  const dm = () => doc2('dm.txt').split('\n').filter(Boolean)
  const dmKhoa = () => doc2('dm-khoa.txt').split('\n').filter(Boolean)
  const log = (job) => readFileSync(join(a, 'logs', `com.gwt.admin.${job}.log`), 'utf8')
  return { a, home, chay, chayNen, thu, dm, dmKhoa, log, khoa: join(home, KHOA_REL) }
}

test('soquy / soquy-bu: đúng lệnh + cờ như workflow cũ, cwd bo-may, TZ VN, token CHỈ lấy khoá DISCORD_BOT_TOKEN, nạp admin.env, giữ khoá khi chạy', () => {
  const c = cayGia()
  assert.equal(c.chay('soquy').status, 0); assert.equal(c.chay('soquy-bu').status, 0)
  const dau = c.thu().filter((x) => x.pha === 'dau')
  assert.deepEqual(dau.map((x) => x.buoc), ['../chung/kiem-quyen.mjs', 'xet-duyet-chi-phi/scanner.mjs --days=7', '../chung/kiem-quyen.mjs', 'xet-duyet-chi-phi/scanner.mjs --days=7 --no-report'])
  for (const x of dau) {
    assert.equal(realpathSync(x.cwd), realpathSync(join(c.a, 'bo-may')))
    assert.equal(x.tz, 'Asia/Ho_Chi_Minh'); assert.equal(x.tok, 'tok-gia'); assert.equal(x.khac, undefined); assert.equal(x.bao, '111,222')
    assert.equal(x.khoa, true)
  }
  assert.ok(!existsSync(c.khoa), 'xong phải nhả khoá'); assert.deepEqual(c.dm(), [])
  assert.doesNotMatch(c.log('soquy') + c.log('soquy-bu'), /tok-gia/)
})

test('chamcong: 6 bước đúng thứ tự dưới MỘT lần giữ khoá; sync-supabase lỗi vẫn chạy nhac rồi DM; bước khác lỗi thì dừng chuỗi', () => {
  let c = cayGia()
  assert.equal(c.chay('chamcong').status, 0)
  const B = ['run', 'fill-absent', 'sort', 'totals', 'sync-supabase', 'nhac'].map((b) => `cham-cong/chamcong.mjs ${b}`)
  assert.deepEqual(c.thu().filter((x) => x.pha === 'dau').map((x) => x.buoc), B)
  assert.ok(c.thu().every((x) => x.pha !== 'dau' || x.khoa)); assert.deepEqual(c.dm(), [])
  assert.match(c.log('chamcong'), /▶ cham-cong\/chamcong\.mjs run/)

  c = cayGia()
  assert.notEqual(c.chay('chamcong', { GIA_HONG: 'sync-supabase' }).status, 0)
  assert.deepEqual(c.thu().filter((x) => x.pha === 'dau').map((x) => x.buoc), B, 'sync-supabase lỗi không chặn nhac (continue-on-error cũ)')
  assert.equal(c.dm().length, 1); assert.match(c.dm()[0], /^chamcong: .*sync-supabase/)

  c = cayGia()
  assert.notEqual(c.chay('chamcong', { GIA_HONG: 'sort' }).status, 0)
  assert.deepEqual(c.thu().filter((x) => x.pha === 'dau').map((x) => x.buoc), B.slice(0, 3))
  assert.equal(c.dm().length, 1); assert.match(c.dm()[0], /^chamcong: .*sort/)
  assert.ok(!existsSync(c.khoa))
})

test('kiểm quyền kênh (bước đầu soquy / soquy-bu, trong khoá): ✗ → DM anh Dũng MỘT lần (dm-loi), quét vẫn chạy; kiem-quyen hỏng không chặn quét; chamcong không kiểm', () => {
  let c = cayGia()
  assert.equal(c.chay('soquy-bu', { GIA_IN: '✗ Bắp mất quyền đọc kênh sổ-chi-chị-hiền (HTTP 403)' }).status, 0)
  assert.deepEqual(c.thu().filter((x) => x.pha === 'dau').map((x) => x.buoc), ['../chung/kiem-quyen.mjs', 'xet-duyet-chi-phi/scanner.mjs --days=7 --no-report'])
  assert.ok(c.thu().every((x) => x.pha !== 'dau' || x.khoa))
  assert.deepEqual(c.dm(), ['soquy-bu: ✗ Bắp mất quyền đọc kênh sổ-chi-chị-hiền (HTTP 403)'])
  assert.equal(c.chay('soquy-bu', { GIA_IN: '✗ Bắp mất quyền đọc kênh sổ-chi-chị-hiền (HTTP 403)' }).status, 0)
  assert.equal(c.dm().length, 1, 'cùng dòng lượt sau không DM lại')
  c = cayGia()
  assert.equal(c.chay('soquy', { GIA_HONG: 'kiem-quyen' }).status, 0, 'mã thoát lấy theo bước quét')
  assert.deepEqual(c.thu().filter((x) => x.pha === 'dau').map((x) => x.buoc), ['../chung/kiem-quyen.mjs', 'xet-duyet-chi-phi/scanner.mjs --days=7'])
  assert.match(c.dm()[0], /^soquy: ✗ \.\.\/chung\/kiem-quyen\.mjs thoát mã 1/)
  c = cayGia(); c.chay('chamcong'); assert.ok(c.thu().every((x) => !x.buoc.includes('kiem-quyen')))
})

test('lỗi trong log lượt NÀY (✗ / LỖI, exit 0) → DM dòng lỗi đầu, cắt ngắn, che chuỗi giống token; lượt sau sạch thì không DM lại', () => {
  const c = cayGia(), tok = ['MTIzNDU2Nzg5MDEyMzQ1Njc4', 'GaBcDe', 'abcdefghijklmnopqrstuvwxyz0123456789'].join('.') /* token giả ghép lúc chạy — tránh GitHub push protection */
  assert.equal(c.chay('soquy', { GIA_IN: `ok\n✗ report lỗi: Bot ${tok} ${'x'.repeat(600)}\nLỖI: thứ hai` }).status, 0)
  assert.equal(c.dm().length, 1)
  const d = c.dm()[0]
  assert.match(d, /^soquy: ✗ report lỗi: Bot \*\*\*/); assert.ok(!d.includes(tok.slice(0, 20))); assert.ok(!d.includes('thứ hai'))
  assert.ok(d.length < 400, `dài ${d.length}`)
  assert.equal(c.chay('soquy').status, 0); assert.equal(c.dm().length, 1, 'lượt sạch không DM lại lỗi của lượt trước')
  assert.equal(c.chay('soquy', { GIA_IN: 'LỖI: Thiếu DISCORD_BOT_TOKEN' }).status, 0); assert.match(c.dm()[1], /^soquy: LỖI: Thiếu DISCORD_BOT_TOKEN/)
})

test('khoá: hai lượt cùng lúc chạy nối đuôi, không xen', async () => {
  const c = cayGia()
  await Promise.all([c.chayNen('soquy', { GIA_NGU: '1500', GIA_NGU_BUOC: 'scanner' }), c.chayNen('soquy-bu', { GIA_NGU: '1500', GIA_NGU_BUOC: 'scanner' })])
  const t = c.thu()
  assert.equal(t.length, 8) // mỗi lượt: kiem-quyen + scanner, mỗi bước 2 dòng
  assert.equal(t[2].buoc, t[3].buoc, `xen nhau: ${t.map((x) => `${x.buoc}/${x.pha}`).join(', ')}`)
  assert.equal(t[3].pha, 'cuoi'); assert.ok(t[4].t >= t[3].t)
  assert.ok(!existsSync(c.khoa)); assert.deepEqual(c.dm(), [])
})

test('khoá: bỏ quên > 20 phút thì lấy lại ngay; khoá còn mới mà hết lượt chờ → DM lỗi, exit ≠ 0, KHÔNG gỡ khoá của người khác', () => {
  let c = cayGia()
  mkdirSync(c.khoa, { recursive: true }); const cu = (Date.now() - 21 * 60e3) / 1000; utimesSync(c.khoa, cu, cu)
  assert.equal(c.chay('soquy', { ADMIN_KHOA_LUOT: '1' }).status, 0, 'khoá chết phải gỡ ngay, không tốn lượt chờ')
  assert.equal(c.thu().length, 4); assert.ok(!existsSync(c.khoa))

  c = cayGia(); mkdirSync(c.khoa, { recursive: true })
  const r = c.chay('chamcong', { ADMIN_KHOA_LUOT: '1' })
  assert.notEqual(r.status, 0); assert.deepEqual(c.thu(), [], 'không chạy bộ máy khi chưa có khoá')
  assert.equal(c.dm().length, 1); assert.match(c.dm()[0], /^chamcong: ✗ .*khoá/)
  assert.ok(existsSync(c.khoa), 'khoá của lượt khác phải còn nguyên')
})

test('soquy-app: một bước so-quy/tu-app.mjs, cwd bo-may, TRONG khoá chung (tu-app không tự lấy khoá); ✗ → DM', () => {
  let c = cayGia()
  assert.equal(c.chay('soquy-app').status, 0)
  const dau = c.thu().filter((x) => x.pha === 'dau')
  assert.deepEqual(dau.map((x) => x.buoc), ['../so-quy/tu-app.mjs'])
  assert.equal(realpathSync(dau[0].cwd), realpathSync(join(c.a, 'bo-may'))); assert.equal(dau[0].khoa, true); assert.equal(dau[0].bao, '111,222')
  assert.ok(!existsSync(c.khoa)); assert.deepEqual(c.dm(), [])
  c = cayGia()
  assert.equal(c.chay('soquy-app', { GIA_IN: '✗ khoản abc: Lưu Drive lỗi — chưa ghi sổ, ảnh vẫn giữ' }).status, 0)
  assert.deepEqual(c.dm(), ['soquy-app: ✗ khoản abc: Lưu Drive lỗi — chưa ghi sổ, ảnh vẫn giữ'])
})

test('chay-dinh-ky: job lạ → exit 2, không chạy gì', () => {
  const c = cayGia()
  assert.equal(c.chay('xoa-het').status, 2); assert.deepEqual(c.thu(), [])
})

test('chay-dinh-ky: khoá CÙNG thư mục với admin/chung/khoa.mjs, cùng hạn 20 phút; mkdir trần (không -p) trên khoá; admin.env không source; dấu lỗi ngoài khoá', () => {
  const s = doc('mac', 'chay-dinh-ky.sh'), k = doc('chung', 'khoa.mjs')
  assert.match(k, /KHOA_GHI = `\$\{process\.env\.HOME\}\/Bots\/\.khoa\/admin-ghi`/)
  assert.match(s, /KHOA="\$HOME\/Bots\/\.khoa\/admin-ghi"/)
  assert.match(k, /CHET_MS = 20 \* 60e3/); assert.match(s, /> 1200 \)\)/)
  assert.match(s, /mkdir "\$KHOA" 2>\/dev\/null/); assert.doesNotMatch(s, /mkdir -p "\$KHOA"/)
  assert.doesNotMatch(s, /source "\$HOME\/Bots\/\.secrets|set -a/, 'admin.env đọc theo luật napBiMat, không source (review I2)')
  assert.match(s, /\[\[ -r \$SEC \]\] && nap_env/)
  assert.match(s, /DA_BAO="\$HOME\/Bots\/\.khoa\/admin-loi-\$job"/)
  assert.match(s, /export TZ=Asia\/Ho_Chi_Minh/)
  assert.match(s, /trap 'rmdir "\$KHOA"/)
})

test('hạn 15 phút (review I1): bước treo bị giết đúng hạn → lỗi, DM "<job>: quá 15 phút", nhả khoá trước khi DM', () => {
  const c = cayGia(), t0 = Date.now()
  const r = c.chay('soquy', { GIA_NGU: '8000', ADMIN_HAN_GIAY: '1' })
  assert.notEqual(r.status, 0); assert.ok(Date.now() - t0 < 5000, `chạy ${Date.now() - t0}ms — không bị giết đúng hạn`)
  assert.deepEqual(c.thu().map((x) => x.pha), ['dau'], 'bộ máy phải bị giết giữa chừng')
  assert.deepEqual(c.dm(), ['soquy: quá 15 phút']); assert.deepEqual(c.dmKhoa(), ['false'])
  assert.ok(!existsSync(c.khoa))
})

test('hạn 15 phút: chuỗi chấm công — mỗi bước chỉ được phần hạn CÒN LẠI, quá hạn thì dừng chuỗi', () => {
  // hạn 4s; run + fill-absent mỗi bước ngủ 2.5s: run xong, fill-absent (còn ≤ 1.5s) bị giết, không tới sort.
  // Nếu mỗi bước được nguyên 4s thì fill-absent chạy xong → test đỏ.
  const c = cayGia()
  const r = c.chay('chamcong', { GIA_NGU: '2500', GIA_NGU_BUOC: '(run|fill-absent)$', ADMIN_HAN_GIAY: '4' })
  assert.notEqual(r.status, 0)
  assert.deepEqual(c.thu().map((x) => `${x.buoc.split(' ').pop()}/${x.pha}`), ['run/dau', 'run/cuoi', 'fill-absent/dau'])
  assert.deepEqual(c.dm(), ['chamcong: quá 15 phút']); assert.ok(!existsSync(c.khoa))
})

test('admin.env đọc ĐÚNG luật napBiMat (review I2): nháy, JSON có dấu cách, giá trị có dấu cách tới node y hệt; không chạy gì; dòng sai → ✗ không lộ giá trị', async () => {
  const c = cayGia(), h = c.home
  const env = ['# chú thích', '', 'Q="co nhay"', 'J={"installed": {"client_id": "a b", "x": 1}}', `S=co dau cach; touch ${h}/bi-chay1`,
    '  T  =  v co cach   ', `C=$(touch ${h}/bi-chay2)`, `B=\`touch ${h}/bi-chay3\``, 'E=', 'PRE=moi', 'W=crlf\r',
    `touch ${h}/bi-chay4`, 'lower=x', 'Q=thu-hai', 'DUNG_USER_ID=333'].join('\n')
  const f = join(h, 'Bots/.secrets/admin.env'); writeFileSync(f, env)
  const KHOA = ['Q', 'J', 'S', 'T', 'C', 'B', 'E', 'PRE', 'W']
  assert.equal(c.chay('soquy', { PRE: 'giu', GIA_KHOA: KHOA.join(',') }).status, 0)
  const { napBiMat } = await import('../chung/bi-mat.mjs')
  const mong = napBiMat({ fileEnv: f, fileDiscord: join(h, 'khong-co'), env: { PRE: 'giu' } })
  assert.deepEqual(c.thu()[0].env, Object.fromEntries(KHOA.map((k) => [k, mong[k]])))
  assert.equal(c.thu()[0].env.J, '{"installed": {"client_id": "a b", "x": 1}}')
  for (const i of [1, 2, 3, 4]) assert.ok(!existsSync(join(h, `bi-chay${i}`)), `bi-chay${i}: admin.env không được chạy như lệnh`)
  assert.deepEqual(c.dm(), ['soquy: ✗ admin.env dòng 12 không hợp lệ'])
  assert.doesNotMatch(c.log('soquy'), /bi-chay4|lower=x/)
})

test('admin.env không đè biến của shell/script (re-review N1): UID, SEC, ADMIN_HAN_GIAY trong admin.env bị bỏ qua', () => {
  const c = cayGia(), f = join(c.home, 'Bots/.secrets/admin.env')
  writeFileSync(f, 'UID=5\nSEC=/khong-co\nADMIN_HAN_GIAY=1\nDUNG_USER_ID=333\n')
  const r = c.chay('soquy', { GIA_NGU: '1500' })
  assert.equal(r.status, 0, r.stderr); assert.deepEqual(c.dm(), [])
})

test('khử lặp DM (review M3): cùng dòng lỗi lượt sau không DM lại; lượt sạch xoá dấu → lỗi cũ tái phát lại DM; file dấu ngoài thư mục khoá', () => {
  const c = cayGia(), dau = join(c.home, 'Bots/.khoa/admin-loi-soquy')
  c.chay('soquy', { GIA_IN: '✗ react 123: Missing Permissions' }); c.chay('soquy', { GIA_IN: '✗ react 123: Missing Permissions' })
  assert.equal(c.dm().length, 1); assert.ok(existsSync(dau)); assert.ok(!existsSync(c.khoa))
  c.chay('soquy', { GIA_IN: '✗ react 456: khác' }); assert.equal(c.dm().length, 2, 'dòng lỗi khác → DM')
  c.chay('soquy'); assert.ok(!existsSync(dau), 'lượt sạch xoá dấu')
  c.chay('soquy', { GIA_IN: '✗ react 456: khác' }); assert.equal(c.dm().length, 3, 'hồi phục rồi hỏng lại → DM lại')
  assert.deepEqual(c.dmKhoa(), ['false', 'false', 'false'], 'DM chỉ sau khi nhả khoá (review M4)')
})

// ── chung/dm-loi.mjs ──────────────────────────────────────────────────────────────────────────────────────────────
test('dm-loi.mjs: thiếu token → không gọi mạng, không in gì (kể cả bí mật trong admin.env), exit 0', () => {
  const home = mkdtempSync(join(tmpdir(), 'h-'))
  mkdirSync(join(home, 'Bots', '.secrets'), { recursive: true })
  writeFileSync(join(home, 'Bots', '.secrets', 'admin.env'), 'DUNG_USER_ID=123456789012345678\nSUPABASE_SERVICE_ROLE_KEY=khoa-bi-mat-gia\n')
  // fetch bị thay: nếu dmDung đi tới mạng thì stderr có "MANG" (dmDung nuốt lỗi ném ra nên phải ghi trước khi ném).
  const r = spawnSync(process.execPath, ['--import', 'data:text/javascript,globalThis.fetch=()=>{process.stderr.write("MANG");throw new Error("MANG")}',
    join(ADMIN, 'chung', 'dm-loi.mjs'), 'soquy:', '✗ thử'], { encoding: 'utf8', env: { HOME: home, PATH: process.env.PATH } })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, ''); assert.equal(r.stderr, '')
})

test('dm-loi.mjs (đường báo lỗi của job, gồm ✗ mất quyền kênh): CHỈ DM anh Dũng — không bao giờ tới người nhận báo cáo (chị Hiền / chị Trang)', () => {
  const home = mkdtempSync(join(tmpdir(), 'h-'))
  mkdirSync(join(home, 'Bots', '.secrets'), { recursive: true }); mkdirSync(join(home, '.claude/channels/discord-admin'), { recursive: true })
  writeFileSync(join(home, 'Bots', '.secrets', 'admin.env'), 'DUNG_USER_ID=333333333333333333\nREPORT_RECIPIENTS=111111111111111111,222222222222222222\n')
  writeFileSync(join(home, '.claude/channels/discord-admin/.env'), 'DISCORD_BOT_TOKEN=tok-gia\n')
  // fetch giả ghi url + body từng lượt ra stderr; lượt 1 (mở kênh DM) trả id kênh DM.
  const gia = 'globalThis.fetch=async(u,o)=>{process.stderr.write(JSON.stringify({u:String(u),b:o&&o.body})+"\\n");return new Response(JSON.stringify({id:"444444444444444444"}))}'
  const r = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(gia)}`, join(ADMIN, 'chung', 'dm-loi.mjs'), 'soquy-bu:', '✗ Bắp mất quyền đọc kênh sổ-chi-chị-hiền (HTTP 403)'],
    { encoding: 'utf8', env: { HOME: home, PATH: process.env.PATH } })
  assert.equal(r.status, 0, r.stderr)
  const goi = r.stderr.split('\n').filter(Boolean).map((l) => JSON.parse(l))
  assert.equal(goi.length, 2)
  assert.deepEqual(JSON.parse(goi[0].b), { recipient_id: '333333333333333333' })
  assert.match(JSON.parse(goi[1].b).content, /mất quyền đọc kênh sổ-chi-chị-hiền/)
  assert.ok(goi.every((g) => !/111111111111111111|222222222222222222/.test(g.u + g.b)))
})

test('cai-launchd --in --chi: chỉ in đúng nhãn được chọn; nhãn lạ thì từ chối', () => {
  const ds = lichIn('--chi', 'com.gwt.admin.soquy')
  assert.deepEqual(Object.keys(ds), ['com.gwt.admin.soquy'])
  const r = spawnSync('zsh', [join(MAC, 'cai-launchd.sh'), '--in', '--chi', 'com.gwt.bap.ton'], { encoding: 'utf8', env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'h-')) } })
  assert.equal(r.status, 2)
})

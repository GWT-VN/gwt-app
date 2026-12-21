// node --test tests/doi-duong.test.mjs : chọn đường chạy api/phien + đổi đường an toàn (watchdog-agent.sh, chay-api.sh, start-agent.sh)
// Chạy script zsh THẬT trong repo giả; tmux/claude/sleep là stub, node là node thật (chỉ vòng chạy API bị thay bằng stub có mã thoát tuỳ ý).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, realpathSync, mkdtempSync, mkdirSync, writeFileSync, cpSync, symlinkSync, chmodSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const AGENT = (duong) => ({ ten: 'bo', ten_hien_thi: 'Bơ', duong_chay: duong, model: 'claude-opus-5-5', discord: { state: 'bo', bot_id: '1' },
  cong_cu_goc: ['WebSearch'], mcp: { doc: { o: 'agent-team', file: 'tro-ly/mcp.mjs', env: {} } }, cho_phep: ['mcp__doc__tim_tri_thuc'] })

// tmux stub có trạng thái: file `sess` = loại đang chạy (rỗng = phiên cũ không ghi loại); `pane` = pid khung; `chet-khi` = sleep thứ N thì giết pid khung.
function dung(duongChay = 'phien') {
  const r = realpathSync(mkdtempSync(join(tmpdir(), 'dd-'))), home = join(r, 'home'), bin = join(r, 'bin'), repo = join(r, 'repo'), mkt = join(r, 'mkt')
  for (const d of [home, bin, join(repo, 'mac'), join(mkt, 'agents/bo')]) mkdirSync(d, { recursive: true })
  const loc = (f) => !/node_modules/.test(f)
  for (const d of ['chay', 'thu-vien', 'hooks', 'agents']) cpSync(join(GOC, d), join(repo, d), { recursive: true, filter: loc })
  writeFileSync(join(repo, 'agents/bo/agent.json'), JSON.stringify({ ten: 'bo', nha: 'mkt' }))
  writeFileSync(join(mkt, 'agents/bo/agent.json'), JSON.stringify(AGENT(duongChay)))
  writeFileSync(join(mkt, 'agents/bo/vai-tro.md'), '# Bơ\n@doi.md\n')
  cpSync(join(GOC, 'bot-settings.json'), join(repo, 'bot-settings.json'))
  writeFileSync(join(repo, 'mac/va-plugin.mjs'), '')
  writeFileSync(join(repo, 'mac/env.sh'), `export PATH="${bin}:/usr/bin:/bin"\n`)
  const stub = (n, body) => { writeFileSync(join(bin, n), `#!/bin/zsh\n${body}\n`); chmodSync(join(bin, n), 0o755) }
  stub('claude', `print -r -- "$*" > "${r}/claude.args"`)
  // node: vòng chạy API (không phải --duong) lấy mã thoát từ file `ma`, hết mã thì giết vòng lặp; còn lại là node thật.
  stub('node', `if [[ $1 == *chay/api/agent.mjs && $2 != --duong ]]; then
  print run >> "${r}/runs.log"
  c=(\${(f)"$(<"${r}/ma")"}); (( \${#c} )) || kill -TERM $PPID
  print -l \${c[2,-1]} > "${r}/ma"; exit \${c[1]:-0}
fi
exec "${process.execPath}" "$@"`)
  // sleep: đếm số lần; sleep thứ N (file `giet-khi`) thì giết pid khung (mô phỏng tiến trình cũ tự tắt sau kill-session); `dung-khi` = giết shell cha
  stub('sleep', `print -r -- "$1" >> "${r}/sleep.log"; n=$(wc -l < "${r}/sleep.log")
[[ -f "${r}/giet-khi" && $n -ge $(<"${r}/giet-khi") ]] && kill -9 $(<"${r}/pane") 2>/dev/null
[[ -f "${r}/dung-khi" && $n -ge $(<"${r}/dung-khi") ]] && kill -TERM $PPID
exit 0`)
  stub('tmux', `print -r -- "$*" >> "${r}/tmux.log"
case $1 in
  has-session) [[ -f "${r}/sess" ]] ;;
  new-session) k=; a=($@); for ((i=1;i<=\${#a};i++)); do [[ $a[i] == -e ]] && k=\${a[i+1]#GWT_DUONG=}; done; print -r -- "$k" > "${r}/sess" ;;
  kill-session) print "kill-session" >> "${r}/su-kien.log"; rm -f "${r}/sess" ;;
  show-environment) k=$(<"${r}/sess"); [[ -n $k ]] && print "GWT_DUONG=$k" || { print "unknown variable: GWT_DUONG" >&2; exit 1 } ;;
  list-panes) cat "${r}/pane" ;;
esac`)
  // ps: \`ps -Eww\` trả các dòng test đặt trong ps.txt (pid + lệnh + env); mọi lệnh ps khác là ps thật
  stub('ps', `if [[ $1 == -Eww ]]; then cat "${r}/ps.txt" 2>/dev/null; exit 0; fi; exec /bin/ps "$@"`)
  const bots = join(home, 'Bots/agent-bo'); mkdirSync(bots, { recursive: true })
  const env = { PATH: '/usr/bin:/bin', HOME: home, MKT_REPO: mkt }
  const chay = (script, ...a) => spawnSync('zsh', [join(repo, script), ...a], { encoding: 'utf8', env })
  const duong = (s) => writeFileSync(join(bots, 'duong'), s + '\n')
  const set = (f, t) => writeFileSync(join(r, f), t)
  const log = (f) => (existsSync(join(r, f)) ? readFileSync(join(r, f), 'utf8') : '')
  // phiên đang chạy loại `kind` với tiến trình khung thật (sống tới khi bị giết); trả về pid
  const gio = (pid, kind, ten = 'bo') => (kind === 'api' ? `${String(pid).padStart(6)} node ${repo}/chay/api/agent.mjs ${ten} HOME=${home}\n` : `${String(pid).padStart(6)} claude --channels plugin:discord PATH=x DISCORD_STATE_DIR=${home}/.claude/channels/${ten} BAP_REPO=${repo}\n`)
  const them = (pid, kind, ten) => writeFileSync(join(r, 'ps.txt'), (existsSync(join(r, 'ps.txt')) ? readFileSync(join(r, 'ps.txt'), 'utf8') : '') + gio(pid, kind, ten))
  const mocoi = (kind, ten) => { const p = spawn('/bin/sleep', ['120'], { detached: true, stdio: 'ignore' }); p.unref(); them(p.pid, kind, ten); return p.pid }
  const phien = (kind) => { const p = spawn('/bin/sleep', ['120'], { detached: true, stdio: 'ignore' }); p.unref(); set('sess', kind + '\n'); set('pane', String(p.pid)); them(p.pid, kind); return p.pid }
  return { r, home, repo, mkt, bots, chay, duong, set, log, phien, mocoi, stub }
}
const song = (pid) => { const t = spawnSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim(); return t !== '' && !t.startsWith('Z') }
const dog = (d) => d.chay('chay/phien/watchdog-agent.sh', 'bo')
const dongTmux = (d) => d.log('tmux.log').split('\n')

test('đang chạy phien, đường hiệu lực phien → không làm gì', () => {
  const d = dung('phien'); const pid = d.phien('phien')
  const x = dog(d)
  assert.equal(x.status, 0, x.stderr)
  assert.doesNotMatch(d.log('tmux.log'), /kill-session|new-session/)
  assert.ok(song(pid)); process.kill(pid, 9)
})

test('phiên cũ không ghi loại (đang chạy từ trước bản này) + đường phien → không làm gì, không khởi động lại', () => {
  const d = dung('phien'); const pid = d.phien('')
  dog(d)
  assert.doesNotMatch(d.log('tmux.log'), /kill-session|new-session/)
  assert.ok(song(pid)); process.kill(pid, 9)
})

test('chưa có phiên + đường api → mở agent-bo loại api chạy chay-api.sh', () => {
  const d = dung('phien'); d.duong('api')
  dog(d)
  assert.match(d.log('tmux.log'), /new-session -d -s agent-bo -c \S.* -e GWT_DUONG=api .*chay\/api\/chay-api\.sh bo/)
  assert.equal(d.log('sess').trim(), 'api')
})

test('chưa có phiên + đường phien → mở start-agent.sh, ghi loại phien', () => {
  const d = dung('phien')
  dog(d)
  assert.match(d.log('tmux.log'), /new-session -d -s agent-bo .* -e GWT_DUONG=phien .*chay\/phien\/start-agent\.sh bo/)
})

test('phien chạy, đường hiệu lực api → kill-session (có dấu =) TRƯỚC khi mở api, và chờ tiến trình cũ chết', () => {
  const d = dung('phien'); d.duong('api'); const pid = d.phien('')
  d.set('giet-khi', '3\n')            // tiến trình cũ chỉ chết ở lần chờ thứ 3
  const x = dog(d)
  assert.equal(x.status, 0, x.stderr)
  const t = dongTmux(d)
  const k = t.findIndex((l) => l === 'kill-session -t =agent-bo'), n = t.findIndex((l) => /^new-session .*chay-api\.sh bo/.test(l))
  assert.ok(k >= 0 && n > k, t.join('\n'))
  assert.ok(d.log('sleep.log').trim().split('\n').length >= 3)
  assert.ok(!song(pid), 'tiến trình cũ phải chết trước khi mở loại mới')
  assert.equal(d.log('sess').trim(), 'api')
})

test('api chạy, đường hiệu lực phien (phien|ngày mai) → kill rồi mở start-agent.sh', () => {
  const d = dung('api'); d.duong('phien|2999-12-31'); const pid = d.phien('api')
  d.set('giet-khi', '1\n')
  dog(d)
  const t = dongTmux(d)
  const k = t.indexOf('kill-session -t =agent-bo'), n = t.findIndex((l) => /^new-session .*start-agent\.sh bo/.test(l))
  assert.ok(k >= 0 && n > k, t.join('\n'))
  assert.ok(!song(pid))
  assert.equal(d.log('sess').trim(), 'phien')
})

test('tiến trình cũ còn sống quá 60 lần chờ → ghi KẸT đổi đường, không mở loại mới', () => {
  const d = dung('phien'); d.duong('api'); const pid = d.phien('')
  const x = dog(d)
  assert.equal(x.status, 2, x.stderr)
  assert.match(readFileSync(join(d.repo, 'logs/watchdog-agent.log'), 'utf8'), /KẸT đổi đường/)
  assert.doesNotMatch(d.log('tmux.log'), /new-session/)
  assert.equal(d.log('sleep.log').trim().split('\n').length, 60)
  process.kill(pid, 9)
})

test('phien|ngày tương lai → phien (không đổi); qua ngày đó → về api và đổi đường', () => {
  const d = dung('api'); const pid = d.phien('')
  d.duong('phien|2999-01-01'); dog(d)
  assert.doesNotMatch(d.log('tmux.log'), /kill-session|new-session/)
  d.set('giet-khi', '1\n'); d.duong('phien|2000-01-01'); dog(d)
  assert.match(d.log('tmux.log'), /kill-session -t =agent-bo[\s\S]*new-session .*chay-api\.sh bo/)
  assert.ok(!song(pid))
})

test('đổi sang api: api.lock của pid đã chết bị xoá trước khi mở; lock của pid còn sống thì chặn (KẸT)', () => {
  const d = dung('phien'); d.duong('api'); const pid = d.phien('')
  d.set('giet-khi', '1\n')
  writeFileSync(join(d.bots, 'api.lock'), '2999999\n')
  dog(d)
  assert.ok(!existsSync(join(d.bots, 'api.lock')))
  assert.match(d.log('tmux.log'), /new-session/)
  // lock sống (không nằm trong phiên tmux): không đủ an toàn để mở
  const d2 = dung('phien'); d2.duong('api'); const p2 = d2.phien('')
  const lk = spawn('/bin/sleep', ['120'], { detached: true, stdio: 'ignore' }); lk.unref()
  d2.set('giet-khi', '1\n'); writeFileSync(join(d2.bots, 'api.lock'), `${lk.pid}\n`)
  dog(d2)
  assert.match(readFileSync(join(d2.repo, 'logs/watchdog-agent.log'), 'utf8'), /KẸT đổi đường/)
  assert.doesNotMatch(d2.log('tmux.log'), /new-session/)
  process.kill(lk.pid, 9)
})

// ---- chay-api.sh ----
const api = (d, ...ma) => { d.duong('api'); d.set('ma', ma.join('\n') + '\n'); return d.chay('chay/api/chay-api.sh', 'bo') }
const soLanChay = (d) => d.log('runs.log').trim().split('\n').filter(Boolean).length

test('chay-api: runner thoát 3 (đã có bản khác giữ khoá) → dừng vòng, không chạy lại, không sleep', () => {
  const d = dung(); const x = api(d, 3, 0, 0)
  assert.equal(x.status, 0, x.stderr)
  assert.equal(soLanChay(d), 1)
  assert.equal(d.log('sleep.log'), '')
  assert.match(readFileSync(join(d.repo, 'logs/agent-bo.log'), 'utf8'), /api\.lock|đã có bản/)
})

test('chay-api: thoát 0 rồi đường không còn là api (phien|mai) → dừng vòng', () => {
  const d = dung(); d.duong('api'); d.set('ma', '0\n0\n')
  writeFileSync(join(d.bots, 'duong'), 'phien|2999-12-31\n')
  const x = d.chay('chay/api/chay-api.sh', 'bo')
  assert.equal(x.status, 0, x.stderr)
  assert.equal(soLanChay(d), 1)
  assert.equal(d.log('sleep.log'), '')
})

test('chay-api: thoát 4 (Gateway đóng hẳn) → lùi nhịp gấp đôi mỗi lần: 30 rồi 60', () => {
  const d = dung(); d.set('dung-khi', '2\n')
  api(d, 4, 4, 4)
  assert.deepEqual(d.log('sleep.log').trim().split('\n'), ['30', '60'])
  assert.equal(soLanChay(d), 2)
})

test('chay-api: thoát 1 mà đường vẫn api → lùi nhịp rồi chạy lại', () => {
  const d = dung(); d.set('dung-khi', '2\n')
  api(d, 1, 0)
  assert.deepEqual(d.log('sleep.log').trim().split('\n'), ['30', '60'])
  assert.equal(soLanChay(d), 2)
})

test('chay-api: tên sai → exit 2', () => {
  const d = dung()
  for (const t of ['../x', 'Bo', '']) assert.equal(d.chay('chay/api/chay-api.sh', t).status, 2)
})

// ---- start-agent.sh: đường lùi ----
const cay = (d) => writeFileSync(join(d.home, '.claude.json'), JSON.stringify({ projects: { [join(d.bots)]: { hasTrustDialogAccepted: true } } }))

test('start-agent: duong_chay=api nhưng đường hiệu lực phien (phien|mai) → chạy claude (đường lùi)', () => {
  const d = dung('api'); cay(d); d.duong('phien|2999-12-31'); d.set('dung-khi', '1\n')
  const x = d.chay('chay/phien/start-agent.sh', 'bo')
  assert.ok(existsSync(join(d.r, 'claude.args')), x.stdout + x.stderr)
})

test('start-agent: đường hiệu lực api → từ chối, exit 1, không chạy claude', () => {
  const d = dung('api'); cay(d)
  const x = d.chay('chay/phien/start-agent.sh', 'bo')
  assert.equal(x.status, 1)
  assert.ok(!existsSync(join(d.r, 'claude.args')))
})

test('start-agent: duong_chay không phải api|phien → từ chối dù file duong nói phien', () => {
  const d = dung('xyz'); cay(d); d.duong('phien')
  const x = d.chay('chay/phien/start-agent.sh', 'bo')
  assert.equal(x.status, 1)
  assert.ok(!existsSync(join(d.r, 'claude.args')))
})

// ---- fix round 1: rào conTienTrinh trước mọi lần mở ----
const logDog = (d) => readFileSync(join(d.repo, 'logs/watchdog-agent.log'), 'utf8')

test('KẸT một nhịp, nhịp sau chỉ còn tiến trình mồ côi (không phiên tmux) → vẫn không mở gì', () => {
  const d = dung('phien'); d.duong('api'); const pid = d.phien('')   // phiên cũ không chịu chết
  dog(d)
  assert.match(logDog(d), /KẸT đổi đường/)
  assert.doesNotMatch(d.log('tmux.log'), /new-session/)
  assert.ok(!existsSync(join(d.r, 'sess')), 'phiên đã bị kill')
  d.set('tmux.log', '')
  dog(d)                                                             // nhịp sau: has-session false, claude mồ côi còn sống
  assert.doesNotMatch(d.log('tmux.log'), /new-session/)
  assert.match(logDog(d), /KẸT: còn tiến trình của agent bo: \d+/)
  process.kill(pid, 9)
})

test('tiến trình mồ côi của agent KHÁC (channels/nho; channels/bot) → bo mở bình thường', () => {
  const d = dung('phien'); d.duong('api')
  const a = d.mocoi('', 'nho'), b = d.mocoi('', 'bot')
  dog(d)
  assert.match(d.log('tmux.log'), /new-session .*chay-api\.sh bo/)
  process.kill(a, 9); process.kill(b, 9)
})

test('runner node chay/api/agent.mjs bo còn sống, không có phiên → từ chối mở phien (và --duong không bị tính)', () => {
  const d = dung('phien'); const pid = d.mocoi('api')
  dog(d)
  assert.doesNotMatch(d.log('tmux.log'), /new-session/)
  assert.match(logDog(d), /KẸT: còn tiến trình của agent bo/)
  process.kill(pid, 9)
  writeFileSync(join(d.r, 'ps.txt'), `${String(process.pid).padStart(6)} node ${d.repo}/chay/api/agent.mjs --duong bo\n`)   // chỉ lệnh --duong → không tính
  dog(d)
  assert.match(d.log('tmux.log'), /new-session/)
})

test('api.lock pid chết → xoá và mở; api.lock pid sống → KẸT, không mở', () => {
  const d = dung('phien'); writeFileSync(join(d.bots, 'api.lock'), '2999999\n')
  dog(d)
  assert.ok(!existsSync(join(d.bots, 'api.lock')))
  assert.match(d.log('tmux.log'), /new-session/)
  const d2 = dung('phien'); const lk = spawn('/bin/sleep', ['120'], { detached: true, stdio: 'ignore' }); lk.unref()
  writeFileSync(join(d2.bots, 'api.lock'), `${lk.pid}\n`)
  dog(d2)
  assert.doesNotMatch(d2.log('tmux.log'), /new-session/)
  process.kill(lk.pid, 9)
})

test('kickstart giữa lúc chờ (kill rồi chết): nhịp sau có orphan → không mở; orphan hết → mở', () => {
  const d = dung('phien'); d.duong('api'); const pid = d.phien('')
  d.set('tmux.log', ''); dog(d)
  assert.doesNotMatch(d.log('tmux.log'), /new-session/)
  process.kill(pid, 9); spawnSync('ps', ['-p', String(pid)])
  dog(d)
  assert.match(d.log('tmux.log'), /new-session .*chay-api\.sh bo/)
})

// ---- Dâu: agent api không có cấu hình phiên không có đường lùi ----
const khongPhien = (d) => { const a = AGENT('api'); delete a.mcp; delete a.cho_phep; writeFileSync(join(d.mkt, 'agents/bo/agent.json'), JSON.stringify(a)) }

test('start-agent: agent api không có mcp/cho_phep, đường phien → log "chưa có cấu hình phiên", exit 1, không vòng 60s, không claude', () => {
  const d = dung('api'); khongPhien(d); cay(d); d.duong('phien|2999-12-31')
  const x = d.chay('chay/phien/start-agent.sh', 'bo')
  assert.equal(x.status, 1, x.stdout + x.stderr)
  assert.match(readFileSync(join(d.repo, 'logs/agent-bo.log'), 'utf8'), /agent bo chưa có cấu hình phiên — không lùi được/)
  assert.ok(!existsSync(join(d.r, 'claude.args')) && d.log('sleep.log') === '')
})

test('chay-api: runner ghi phien|mai nhưng agent không có cấu hình phiên → xoá file duong, lùi nhịp, chạy lại api', () => {
  const d = dung('api'); khongPhien(d); d.set('dung-khi', '1\n')
  d.set('ma', '0\n0\n'); writeFileSync(join(d.bots, 'duong'), 'phien|2999-12-31\n')
  d.chay('chay/api/chay-api.sh', 'bo')
  assert.ok(!existsSync(join(d.bots, 'duong')))
  assert.equal(d.log('sleep.log').trim(), '30')
})

test('watchdog: agent api không có cấu hình phiên, đường phien → giữ api, không đổi đường', () => {
  const d = dung('api'); khongPhien(d); d.duong('phien|2999-12-31'); const pid = d.phien('api')
  dog(d)
  assert.doesNotMatch(d.log('tmux.log'), /kill-session|new-session/)
  process.kill(pid, 9)
})

// ---- fix round 2 ----
test('conTienTrinh THẬT (ps thật, không stub): bắt đúng pid có DISCORD_STATE_DIR=…/bo, không bắt channels/bot, không bắt chính nó', { skip: process.platform !== 'darwin' && 'chỉ macOS: conTienTrinh dùng ps -Eww (Linux không có -E; chưa hỗ trợ /proc)' }, () => {
  const d = dung('phien')
  // Dùng node (không phải /bin/sleep): ps -E không hiện env của binary hệ thống có SIP; claude/bun thật là binary thường nên hiện.
  const sinh = (cmd, args, env) => { const p = spawn(cmd, args, { detached: true, stdio: 'ignore', env: { PATH: '/usr/bin:/bin', ...env } }); p.unref(); return p.pid }
  const bo = sinh(process.execPath, ['-e', 'setTimeout(()=>{},60000)'], { DISCORD_STATE_DIR: `${d.home}/.claude/channels/bo` })
  const bot = sinh(process.execPath, ['-e', 'setTimeout(()=>{},60000)'], { DISCORD_STATE_DIR: `${d.home}/.claude/channels/bot` })
  const nho = sinh(process.execPath, ['-e', 'setTimeout(()=>{},60000)'], { DISCORD_STATE_DIR: `${d.home}/.claude/channels/nho` })
  const rn = sinh(process.execPath, ['-e', 'setTimeout(()=>{},60000)', '/x/chay/api/agent.mjs', 'bo'], {})
  const duongCli = sinh(process.execPath, ['-e', 'setTimeout(()=>{},60000)', '/x/chay/api/agent.mjs', '--duong', 'bo'], {})
  try {
    const x = spawnSync('zsh', ['-c', 'source "$F"; conTienTrinh'], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: d.home, TEN: 'bo', STATE: 'bo', LOCK: join(d.bots, 'api.lock'), F: join(GOC, 'chay/phien/tien-trinh.zsh') } })
    const ra = x.stdout.split('\n').filter(Boolean).map(Number)
    assert.deepEqual(ra.sort((a, b) => a - b), [bo, rn].sort((a, b) => a - b), x.stdout + x.stderr)
    assert.ok(![bot, nho, duongCli, x.pid].includes(...ra))
  } finally { for (const p of [bo, bot, nho, rn, duongCli]) try { process.kill(p, 9) } catch {} }
})

test('cau-hinh-phien: Dâu (api, không mcp/cho_phep, nha mkt) → 3 kể cả khi docAgent ném lỗi khác; có cấu hình → 0; nhà không đọc được → 1', () => {
  const d = dung('api')
  const chayCh = () => spawnSync(process.execPath, [join(d.repo, 'chay/phien/agent.mjs'), 'cau-hinh-phien', 'bo'], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: d.home, MKT_REPO: d.mkt } })
  assert.equal(chayCh().status, 0)
  const dau = AGENT('api'); delete dau.mcp; delete dau.cho_phep
  writeFileSync(join(d.mkt, 'agents/bo/agent.json'), JSON.stringify(dau))
  assert.equal(chayCh().status, 3)
  delete dau.discord                                   // docAgent sẽ ném "thiếu discord" — vẫn phải là 3, không phải fail-open
  writeFileSync(join(d.mkt, 'agents/bo/agent.json'), JSON.stringify(dau))
  assert.equal(chayCh().status, 3)
  const x = spawnSync(process.execPath, [join(d.repo, 'chay/phien/agent.mjs'), 'cau-hinh-phien', 'bo'], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: d.home, MKT_REPO: join(d.r, 'khong-co') } })
  assert.equal(x.status, 1)
})

test('chay-api: cau-hinh-phien lỗi thật (exit 1, nhà không đọc được) cũng KHÔNG lùi: xoá phien|…, chạy lại API (fail closed)', () => {
  const d = dung('api'); d.set('dung-khi', '1\n'); d.set('ma', '0\n0\n')
  writeFileSync(join(d.bots, 'duong'), 'phien|2999-12-31\n')
  // MKT_REPO sai: --duong vẫn tính được từ file? không — dùng stub node cho riêng cau-hinh-phien
  writeFileSync(join(d.r, 'bin/node'), readFileSync(join(d.r, 'bin/node'), 'utf8').replace('if [[ $1 ==', 'if [[ $2 == cau-hinh-phien ]]; then exit 1; fi\nif [[ $1 =='))
  d.chay('chay/api/chay-api.sh', 'bo')
  assert.ok(!existsSync(join(d.bots, 'duong')))
  assert.equal(d.log('sleep.log').trim(), '30')
})

test('watchdog KẸT → exit 2 (launchd thấy), vẫn ghi log', () => {
  const d = dung('phien'); d.duong('api'); const pid = d.phien('')
  const x = dog(d)
  assert.equal(x.status, 2)
  assert.match(logDog(d), /KẸT/)
  process.kill(pid, 9)
})

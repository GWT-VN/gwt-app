// node --test tests/chay-phien.test.mjs : kiểm tĩnh bộ chạy phiên agent (start-agent.sh, watchdog-agent.sh, nhãn launchd)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const doc = (f) => readFileSync(join(GOC, f), 'utf8')
const BO_JSON = { ten: 'bo', ten_hien_thi: 'Bơ Marketing', duong_chay: 'phien', model: 'claude-opus-5-5',
  discord: { state: 'bo', bot_id: '157281944567860839' }, cong_cu_goc: ['WebSearch'],
  mcp: { doc: { o: 'agent-team', file: 'tro-ly/mcp.mjs', env: {} }, anh: { o: 'mkt', file: 'tools/x.mjs' } }, cho_phep: ['mcp__doc__tim_tri_thuc'] }
const START = doc('chay/phien/start-agent.sh')
const DOG = doc('chay/phien/watchdog-agent.sh')

test('start-agent: unset token/access, state riêng, BAP_REPO từ vị trí script', () => {
  assert.match(START, /unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE/)
  assert.match(START, /export DISCORD_STATE_DIR="\$HOME\/\.claude\/channels\/\$STATE" BAP_REPO="\$REPO"/)
  assert.match(START, /REPO="\$\{0:A:h:h:h\}"/)
})

test('start-agent: chỉ chạy khi đường HIỆU LỰC (agent.mjs --duong) là phien, còn lại bị từ chối', () => {
  assert.match(START, /--duong "\$TEN"/)
  assert.match(START, /!= phien[\s\S]{0,200}exit [1-9]/)
})

test('start-agent: --permission-mode dontAsk, không --strict-mcp-config, va-plugin trước claude', () => {
  assert.match(START, /--permission-mode dontAsk/)
  assert.doesNotMatch(START, /--strict-mcp-config/)
  assert.ok(START.indexOf('mac/va-plugin.mjs') > 0 && START.indexOf('mac/va-plugin.mjs') < START.indexOf('claude --channels'))
  assert.match(START, /--settings "\$DISCORD_STATE_DIR\/settings\.json"/)
  assert.match(START, /--mcp-config "\$DISCORD_STATE_DIR\/mcp\.json"/)
})

test('start-agent: chưa trust → ghi CHƯA TRUST, sleep 300, không gọi claude', () => {
  const m = START.match(/da-trust[\s\S]*?continue/)
  assert.ok(m, 'thiếu nhánh chưa trust')
  assert.match(m[0], /CHƯA TRUST/)
  assert.match(m[0], /logs\/agent-\$TEN\.log/)
  assert.match(m[0], /sleep 300/)
  assert.doesNotMatch(m[0], /claude --channels/)
})

test('start-agent: giãn chờ như start-kenh', () => {
  assert.match(START, /SECONDS - bd >= 600 \)\); then cho=15; else \(\( cho = cho \* 2 > 3600 \? 3600 : cho \* 2 \)\)/)
})

test('start-agent: mỗi vòng chép vai-tro.md (từ nhà) → CLAUDE.md và doi.md → doi.md vào $WD; export MKT_REPO', () => {
  assert.match(START, /export MKT_REPO=/)
  assert.match(START, /"\$AG" vai-tro "\$TEN"/)
  assert.match(START, /"\$AG" luat "\$TEN"/)
  assert.match(START, /cp "\$REPO\/agents\/doi\.md" "\$WD\/doi\.md"/)
  assert.match(START, /WD="\$HOME\/Bots\/agent-\$TEN"/)
  assert.match(START, /mkdir -p [^\n]*"\$WD"/)
})

test('start-agent: ghi settings/mcp sinh ra, chmod 600', () => {
  assert.match(START, /"\$AG" settings "\$TEN" > "\$DISCORD_STATE_DIR\/settings\.json"/)
  assert.match(START, /"\$AG" mcp "\$TEN" > "\$DISCORD_STATE_DIR\/mcp\.json"/)
  assert.match(START, /chmod 600 "\$DISCORD_STATE_DIR\/settings\.json" "\$DISCORD_STATE_DIR\/mcp\.json"/)
})

test('start-agent: từ chối chạy agent duong_chay api khi đường hiệu lực là api (thuapi), exit 1', () => {
  const d = dung()
  const x = d.chay('start-agent.sh', 'thuapi')
  assert.equal(x.status, 1, x.stderr)
})

test('watchdog-agent: has-session "=agent-$TEN", tên không bắt đầu bằng bap, -F chỉ dùng |~|', () => {
  assert.match(DOG, /has-session -t "=agent-\$TEN"/)
  assert.doesNotMatch(DOG, /new-session[^\n]*-s "?bap/)
  assert.match(DOG, /new-session -d -s "agent-\$TEN"/)
  assert.match(DOG, /logs\/watchdog-agent\.log/)
  for (const f of DOG.match(/-F '[^']*'/g) ?? []) assert.doesNotMatch(f, /\t/)
  const f = DOG.match(/-F '([^']*)'/g) ?? []
  for (const x of f) if ((x.match(/#\{/g) ?? []).length > 1) assert.match(x, /\|~\|/)
  assert.doesNotMatch(DOG, /\t/)
})

test('cai-launchd: com.gwt.agent.bo/nho/dau có trong cả hai vòng for n và --chi', () => {
  const cai = doc('mac/cai-launchd.sh')
  const vong = cai.match(/^for n in .*; do$/gm)
  assert.equal(vong.length, 2)
  for (const v of vong) for (const t of ['bo', 'nho', 'dau']) assert.ok(v.includes(`com.gwt.agent.${t}`), `${t} thiếu trong ${v.slice(0, 40)}`)
  assert.match(cai, /viet com\.gwt\.agent\.bo\s+600 true /)
  assert.match(cai, /viet com\.gwt\.agent\.nho\s+600 true /)
  assert.match(cai, /viet com\.gwt\.agent\.dau\s+600 true /)
  assert.match(cai, /com\.gwt\.agent\.\(bo\|nho\|dau\)/) // regex --chi
})

test('cai-launchd --in --chi com.gwt.agent.bo: plist gọi watchdog-agent.sh bo, đúng một nhãn', () => {
  const out = execFileSync('zsh', [join(GOC, 'mac/cai-launchd.sh'), '--in', '--chi', 'com.gwt.agent.bo'], { encoding: 'utf8' })
  assert.match(out, /<string>com\.gwt\.agent\.bo<\/string>/)
  assert.match(out, /chay\/phien\/watchdog-agent\.sh<\/string>\s*<string>bo<\/string>/)
  assert.match(out, /<key>StartInterval<\/key><integer>600<\/integer>/)
  assert.match(out, /<key>RunAtLoad<\/key><true\/>/)
  assert.equal((out.match(/<key>Label<\/key>/g) ?? []).length, 1)
})

test('cai-launchd --in --chi com.gwt.agent.dau: đúng một plist gọi watchdog-agent.sh dau', () => {
  const out = execFileSync('zsh', [join(GOC, 'mac/cai-launchd.sh'), '--in', '--chi', 'com.gwt.agent.dau'], { encoding: 'utf8' })
  assert.equal((out.match(/<plist /g) ?? []).length, 1)
  assert.match(out, /<key>Label<\/key><string>com\.gwt\.agent\.dau<\/string>/)
  assert.match(out, /chay\/phien\/watchdog-agent\.sh<\/string>\s*<string>dau<\/string>/)
  assert.match(out, /<key>StartInterval<\/key><integer>600<\/integer>/)
})

test('ban-do.json: com.gwt.agent.dau có dot null như bo/nho', () => {
  const j = JSON.parse(doc('chay/phien/chuyen-nha/ban-do.json')).jobs.find((x) => x.nhan === 'com.gwt.agent.dau')
  assert.ok(j); assert.equal(j.dot, null); assert.deepEqual(j.phien_tmux, ['agent-dau'])
})

// ---- chạy thật bằng zsh trong repo giả (env.sh giả đặt PATH về thư mục stub; HOME tạm) ----
import { realpathSync, mkdtempSync, mkdirSync, writeFileSync, cpSync, symlinkSync, chmodSync, existsSync, statSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

function dung() {
  const r = realpathSync(mkdtempSync(join(tmpdir(), 'cp-'))), home = join(r, 'home'), bin = join(r, 'bin'), repo = join(r, 'repo')
  for (const d of [home, bin, join(repo, 'chay/phien'), join(repo, 'mac')]) mkdirSync(d, { recursive: true })
  for (const f of ['start-agent.sh', 'watchdog-agent.sh', 'agent.mjs']) cpSync(join(GOC, 'chay/phien', f), join(repo, 'chay/phien', f))
  for (const d of ['chay/api', 'thu-vien', 'hooks']) cpSync(join(GOC, d), join(repo, d), { recursive: true, filter: (f) => !/node_modules/.test(f) })
  cpSync(join(GOC, 'agents'), join(repo, 'agents'), { recursive: true })
  const mkt = join(r, 'mkt')
  const w = (f, t) => { mkdirSync(dirname(join(mkt, f)), { recursive: true }); writeFileSync(join(mkt, f), t) }
  w('agents/bo/agent.json', JSON.stringify(BO_JSON))
  w('agents/bo/vai-tro.md', '# Bơ\n@rules/giong-van/README.md\n@doi.md\n')
  w('agents/thuapi/agent.json', JSON.stringify({ ten: 'thuapi', ten_hien_thi: 'T', duong_chay: 'api', model: '', discord: { state: 'thuapi', bot_id: '1' } }))
  w('agents/thuapi/vai-tro.md', '# T\n@doi.md\n')
  mkdirSync(join(repo, 'agents/thuapi'), { recursive: true })
  writeFileSync(join(repo, 'agents/thuapi/agent.json'), JSON.stringify({ ten: 'thuapi', nha: 'mkt' }))
  w('rules/giong-van/README.md', 'giọng văn\n')
  cpSync(join(GOC, 'bot-settings.json'), join(repo, 'bot-settings.json'))
  writeFileSync(join(repo, 'mac/va-plugin.mjs'), '')
  writeFileSync(join(repo, 'mac/env.sh'), `export PATH="${bin}:/usr/bin:/bin"\n`)
  symlinkSync(process.execPath, join(bin, 'node'))
  const stub = (n, body) => { writeFileSync(join(bin, n), `#!/bin/zsh\n${body}\n`); chmodSync(join(bin, n), 0o755) }
  // claude: ghi đối số + env; sleep: ghi lại rồi giết shell cha (dừng vòng lặp sau một lượt)
  stub('claude', `print -r -- "$*" > "${r}/claude.args"; print -r -- "BAP_REPO=$BAP_REPO STATE=$DISCORD_STATE_DIR TOKEN=\${DISCORD_BOT_TOKEN-unset}" > "${r}/claude.env"`)
  stub('sleep', `print -r -- "$1" >> "${r}/sleep.log"; kill -TERM $PPID`)
  stub('tmux', `print -r -- "$*" >> "${r}/tmux.log"; [[ $1 == has-session ]] && exit 1; exit 0`)
  const chay = (script, ...a) => chayEnv({}, script, ...a)
  const chayEnv = (env, script, ...a) => spawnSync('zsh', [join(repo, 'chay/phien', script), ...a], { encoding: 'utf8', env: { PATH: '/usr/bin:/bin', HOME: home, MKT_REPO: join(r, 'mkt'), DISCORD_BOT_TOKEN: 'phai-bi-unset', ...env } })
  return { r, home, repo, mkt, chay, chayEnv }
}

test('chạy thật: tên "thuapi" → exit 1 và log từ chối (không phải exit 2)', () => {
  const d = dung()
  const x = d.chay('start-agent.sh', 'thuapi')
  assert.equal(x.status, 1, x.stderr)
  assert.match(readFileSync(join(d.repo, 'logs/agent-thuapi.log'), 'utf8'), /từ chối/)
  assert.ok(!existsSync(join(d.r, 'claude.args')))
})

test('chạy thật: tên "../x", có "/", viết hoa → exit 2 cả hai script', () => {
  const d = dung()
  for (const s of ['start-agent.sh', 'watchdog-agent.sh']) for (const t of ['../x', 'a/b', 'Bo', ''])
    assert.equal(d.chay(s, t).status, 2, `${s} ${t}`)
})

test('chạy thật: bo chưa trust → ghi CHƯA TRUST, sleep 300, không gọi claude', () => {
  const d = dung()
  d.chay('start-agent.sh', 'bo')
  assert.match(readFileSync(join(d.repo, 'logs/agent-bo.log'), 'utf8'), /CHƯA TRUST/)
  assert.equal(readFileSync(join(d.r, 'sleep.log'), 'utf8').trim(), '300')
  assert.ok(!existsSync(join(d.r, 'claude.args')))
})

test('chạy thật: bo đã trust → một lượt gọi claude đúng cờ, export BAP_REPO/DISCORD_STATE_DIR, settings+mcp chmod 600', () => {
  const d = dung()
  const wd = join(d.home, 'Bots/agent-bo')
  writeFileSync(join(d.home, '.claude.json'), JSON.stringify({ projects: { [wd]: { hasTrustDialogAccepted: true } } }))
  d.chay('start-agent.sh', 'bo')
  const args = readFileSync(join(d.r, 'claude.args'), 'utf8')
  assert.match(args, /--permission-mode dontAsk/)
  assert.match(args, /--model claude-opus-5-5/)
  const env = readFileSync(join(d.r, 'claude.env'), 'utf8')
  const st = join(d.home, '.claude/channels/bo')
  assert.ok(env.includes(`BAP_REPO=${d.repo}`), env)
  assert.ok(env.includes(`STATE=${st}`), env)
  assert.match(env, /TOKEN=unset/)
  for (const f of ['settings.json', 'mcp.json']) {
    assert.equal(statSync(join(st, f)).mode & 0o777, 0o600, f)
    JSON.parse(readFileSync(join(st, f), 'utf8'))
  }
  assert.ok(existsSync(join(wd, 'CLAUDE.md')) && existsSync(join(wd, 'doi.md')))
  assert.equal(readFileSync(join(wd, 'CLAUDE.md'), 'utf8'), readFileSync(join(d.mkt, 'agents/bo/vai-tro.md'), 'utf8'))
  assert.equal(readFileSync(join(wd, 'rules/giong-van/README.md'), 'utf8'), 'giọng văn\n')
  assert.equal(readFileSync(join(wd, 'doi.md'), 'utf8'), readFileSync(join(GOC, 'agents/doi.md'), 'utf8'))
  assert.equal(readFileSync(join(d.r, 'sleep.log'), 'utf8').trim(), '30') // cho 15 → 30 sau lần chạy nhanh
})

test('chạy thật: kỹ năng .claude/skills/x/SKILL.md được chép vào $WD cùng đường dẫn; kỹ năng bỏ khỏi vai-tro thì $WD không còn sót', () => {
  const d = dung()
  const wd = join(d.home, 'Bots/agent-bo')
  writeFileSync(join(d.home, '.claude.json'), JSON.stringify({ projects: { [wd]: { hasTrustDialogAccepted: true } } }))
  mkdirSync(join(d.mkt, '.claude/skills/x'), { recursive: true }); writeFileSync(join(d.mkt, '.claude/skills/x/SKILL.md'), 'KỸ NĂNG X\n')
  const vt = join(d.mkt, 'agents/bo/vai-tro.md'), goc = readFileSync(vt, 'utf8')
  writeFileSync(vt, goc + '@.claude/skills/x/SKILL.md\n')
  d.chay('start-agent.sh', 'bo')
  assert.equal(readFileSync(join(wd, '.claude/skills/x/SKILL.md'), 'utf8'), 'KỸ NĂNG X\n')
  writeFileSync(vt, goc)
  d.chay('start-agent.sh', 'bo')
  assert.ok(!existsSync(join(wd, '.claude/skills')))
})

test('chạy thật: watchdog-agent nhận tên bo, mở tmux agent-bo', () => {
  const d = dung()
  const x = d.chay('watchdog-agent.sh', 'bo')
  assert.equal(x.status, 0, x.stderr)
  assert.match(readFileSync(join(d.r, 'tmux.log'), 'utf8'), /new-session -d -s agent-bo /)
})

test('chạy thật: MKT_REPO thiếu → log lỗi, không gọi claude, xoá CLAUDE.md cũ, backoff', () => {
  const d = dung()
  const wd = join(d.home, 'Bots/agent-bo')
  mkdirSync(wd, { recursive: true }); writeFileSync(join(wd, 'CLAUDE.md'), 'cũ')
  writeFileSync(join(d.home, '.claude.json'), JSON.stringify({ projects: { [wd]: { hasTrustDialogAccepted: true } } }))
  d.chayEnv({ MKT_REPO: join(d.r, 'khong-co') }, 'start-agent.sh', 'bo')
  assert.match(readFileSync(join(d.repo, 'logs/agent-bo.log'), 'utf8'), /LỖI.*bo/)
  assert.ok(!existsSync(join(d.r, 'claude.args')))
  assert.ok(!existsSync(join(wd, 'CLAUDE.md')))
  assert.equal(readFileSync(join(d.r, 'sleep.log'), 'utf8').trim(), '15')
})

test('chạy thật: thiếu một file luật → log lỗi, không gọi claude, không để CLAUDE.md dở', () => {
  const d = dung()
  const wd = join(d.home, 'Bots/agent-bo')
  writeFileSync(join(d.home, '.claude.json'), JSON.stringify({ projects: { [wd]: { hasTrustDialogAccepted: true } } }))
  rmSync(join(d.mkt, 'rules/giong-van/README.md'))
  d.chay('start-agent.sh', 'bo')
  assert.match(readFileSync(join(d.repo, 'logs/agent-bo.log'), 'utf8'), /LỖI/)
  assert.ok(!existsSync(join(d.r, 'claude.args')) && !existsSync(join(wd, 'CLAUDE.md')))
})

// ---- fix round 1 ----
const tinCay = (d, t = 'bo') => { const wd = join(d.home, 'Bots/agent-' + t); writeFileSync(join(d.home, '.claude.json'), JSON.stringify({ projects: { [wd]: { hasTrustDialogAccepted: true } } })); return wd }

test('chạy thật: nhà vắng vòng 1 rồi có (api) vòng 2 → exit 1 vòng 2, claude không bao giờ chạy', () => {
  const d = dung()
  tinCay(d, 'thuapi')
  const nha = join(d.r, 'nha-tre')
  // sleep lần 1: "clone" nhà xong; sleep lần 2 (nếu tới) giết vòng lặp
  writeFileSync(join(d.r, 'bin/sleep'), `#!/bin/zsh
print -r -- "$1" >> "${d.r}/sleep.log"
if [[ ! -d "${nha}" ]]; then cp -R "${d.mkt}" "${nha}"; else kill -TERM $PPID; fi
`); chmodSync(join(d.r, 'bin/sleep'), 0o755)
  const x = d.chayEnv({ MKT_REPO: nha }, 'start-agent.sh', 'thuapi')
  assert.equal(x.status, 1, x.stdout + x.stderr)
  assert.match(readFileSync(join(d.repo, 'logs/agent-thuapi.log'), 'utf8'), /LỖI[\s\S]*từ chối/)
  assert.ok(!existsSync(join(d.r, 'claude.args')))
})

test('chạy thật: rules/doi.md cũ bị xoá mỗi vòng, cả khi nạp lỗi; không để file tạm lỗi', () => {
  const d = dung()
  const wd = tinCay(d)
  mkdirSync(join(wd, 'rules'), { recursive: true }); writeFileSync(join(wd, 'rules/cu.md'), 'cũ')
  d.chay('start-agent.sh', 'bo')
  assert.ok(!existsSync(join(wd, 'rules/cu.md')) && existsSync(join(wd, 'rules/giong-van/README.md')))
  assert.ok(!existsSync(join(d.repo, 'logs/.loi-bo')))
  rmSync(join(d.mkt, 'rules/giong-van/README.md'))
  d.chay('start-agent.sh', 'bo')
  assert.ok(!existsSync(join(wd, 'rules')) && !existsSync(join(wd, 'doi.md')) && !existsSync(join(wd, 'CLAUDE.md')))
  assert.ok(!existsSync(join(d.repo, 'logs/.loi-bo')))
})

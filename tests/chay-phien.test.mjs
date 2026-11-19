// node --test tests/chay-phien.test.mjs : kiểm tĩnh bộ chạy phiên agent (start-agent.sh, watchdog-agent.sh, nhãn launchd)
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const doc = (f) => readFileSync(join(GOC, f), 'utf8')
const START = doc('chay/phien/start-agent.sh')
const DOG = doc('chay/phien/watchdog-agent.sh')

test('start-agent: unset token/access, state riêng, BAP_REPO từ vị trí script', () => {
  assert.match(START, /unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE/)
  assert.match(START, /export DISCORD_STATE_DIR="\$HOME\/\.claude\/channels\/\$STATE" BAP_REPO="\$REPO"/)
  assert.match(START, /REPO="\$\{0:A:h:h:h\}"/)
})

test('start-agent: chỉ chạy agent duong_chay=phien (dau/api bị từ chối)', () => {
  assert.match(START, /duong_chay/)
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

test('start-agent: mỗi vòng chép vai-tro.md → CLAUDE.md và doi.md → doi.md vào $WD', () => {
  assert.match(START, /cp "\$REPO\/agents\/\$TEN\/vai-tro\.md" "\$WD\/CLAUDE\.md"/)
  assert.match(START, /cp "\$REPO\/agents\/doi\.md" "\$WD\/doi\.md"/)
  assert.match(START, /WD="\$HOME\/Bots\/agent-\$TEN"/)
  assert.match(START, /mkdir -p [^\n]*"\$WD"/)
})

test('start-agent: ghi settings/mcp sinh ra, chmod 600', () => {
  assert.match(START, /"\$AG" settings "\$TEN" > "\$DISCORD_STATE_DIR\/settings\.json"/)
  assert.match(START, /"\$AG" mcp "\$TEN" > "\$DISCORD_STATE_DIR\/mcp\.json"/)
  assert.match(START, /chmod 600 "\$DISCORD_STATE_DIR\/settings\.json" "\$DISCORD_STATE_DIR\/mcp\.json"/)
})

test('start-agent: từ chối chạy dau (duong_chay api), exit khác 0', () => {
  let ma = 0
  try { execFileSync('zsh', [join(GOC, 'chay/phien/start-agent.sh'), 'dau'], { stdio: 'pipe' }) } catch (e) { ma = e.status }
  assert.notEqual(ma, 0)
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

test('cai-launchd: com.gwt.agent.bo/nho có trong cả hai vòng for n và --chi', () => {
  const cai = doc('mac/cai-launchd.sh')
  const vong = cai.match(/^for n in .*; do$/gm)
  assert.equal(vong.length, 2)
  for (const v of vong) for (const t of ['bo', 'nho']) assert.ok(v.includes(`com.gwt.agent.${t}`), `${t} thiếu trong ${v.slice(0, 40)}`)
  assert.match(cai, /viet com\.gwt\.agent\.bo\s+600 true /)
  assert.match(cai, /viet com\.gwt\.agent\.nho\s+600 true /)
})

test('cai-launchd --in --chi com.gwt.agent.bo: plist gọi watchdog-agent.sh bo, đúng một nhãn', () => {
  const out = execFileSync('zsh', [join(GOC, 'mac/cai-launchd.sh'), '--in', '--chi', 'com.gwt.agent.bo'], { encoding: 'utf8' })
  assert.match(out, /<string>com\.gwt\.agent\.bo<\/string>/)
  assert.match(out, /chay\/phien\/watchdog-agent\.sh<\/string>\s*<string>bo<\/string>/)
  assert.match(out, /<key>StartInterval<\/key><integer>600<\/integer>/)
  assert.match(out, /<key>RunAtLoad<\/key><true\/>/)
  assert.equal((out.match(/<key>Label<\/key>/g) ?? []).length, 1)
})

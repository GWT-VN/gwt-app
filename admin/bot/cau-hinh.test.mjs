// Cấu hình phiên Claude Admin (khuôn NP, bản đồ code §C.1/§C.3): quyền, hook, lời dặn. Đỏ ở đây = phiên lên Mac mini
// với quyền hở / hook không chạy / lời dặn sót kết quả — không đợi tới Discord mới lộ.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const BOT = dirname(fileURLToPath(import.meta.url)), ADMIN = dirname(BOT)
const doc = (...p) => readFileSync(join(ADMIN, ...p), 'utf8')
const S = JSON.parse(doc('bot', 'bot-settings.json'))
const { allow, deny } = S.permissions

const P = 'mcp__plugin_discord_discord__'
const INBOX = 'Read(//Users/*/.claude/channels/discord-admin/inbox/**)'
const DENY_PHAI_CO = [
  'Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Skill', 'Workflow', 'Artifact',
  'SendUserFile', 'CronCreate', 'RemoteTrigger', `${P}edit_message`, `${P}download_attachment`,
  'Read(**/.env*)', 'Read(**/credentials.json)', 'Read(**/token.json)',
  ...['//Users/*/Bots/.secrets/**', '//Users/*/.claude/channels/discord/**', '//Users/*/.claude/channels/discord-np/**',
    '//Users/*/Bots/NP-Bot-Chi-Phi/**', '//Users/*/.ssh/**'].flatMap((p) => [`Read(${p})`, `Grep(${p})`]),
]

// Khớp mẫu đường dẫn kiểu gitignore của luật Read/Grep: `//` = tuyệt đối, `**` = mọi cấp, `*` = một cấp, `**/` đầu = mọi thư mục.
function khop(mau, duong) {
  let m = mau.startsWith('//') ? mau.slice(1) : mau
  const dau = m.startsWith('**/') ? '(?:.*/)?' : ''
  if (dau) m = m.slice(3)
  const re = m.split(/(\*\*|\*)/).map((t) => (t === '**' ? '.*' : t === '*' ? '[^/]*' : t.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('')
  return new RegExp(`^${mau.startsWith('//') ? '' : '(?:/|^)'}${dau}${re}$`).test(duong)
}
const duongCua = (luat, cong = 'Read') => luat.match(new RegExp(`^${cong}\\((.+)\\)$`))?.[1]

test('bộ khớp mẫu đường dẫn đúng (không thì phép thử bóng-che bên dưới vô nghĩa)', () => {
  assert.ok(khop('//Users/*/.claude/channels/discord/**', '/Users/gwtai/.claude/channels/discord/.env'))
  assert.ok(!khop('//Users/*/.claude/channels/discord/**', '/Users/gwtai/.claude/channels/discord-admin/inbox/a.png'))
  assert.ok(khop('**/.env*', '/Users/gwtai/Bots/gwt-discord-bot/admin/.env.local'))
  assert.ok(khop('**/token.json', '/a/b/token.json'))
  assert.ok(khop('//Users/*/.claude/**', '/Users/gwtai/.claude/channels/discord-admin/inbox/a.png'))
})

test('allow: inbox + 3 lệnh plugin + mcp__admin__* — không có gì khác (không Bash/Write/Edit/Web*)', () => {
  assert.ok(allow.includes(INBOX))
  for (const t of ['reply', 'react', 'fetch_messages']) assert.ok(allow.includes(P + t), t)
  const la = allow.filter((x) => x !== INBOX && !x.startsWith('mcp__admin__') && !['reply', 'react', 'fetch_messages'].map((t) => P + t).includes(x))
  assert.deepEqual(la, [])
  for (const x of allow) assert.doesNotMatch(x, /^(Bash|Write|Edit|NotebookEdit|Web|PowerShell|Agent|Skill)/)
  assert.equal(S.permissions.defaultMode, 'dontAsk')
})

test('deny đủ mục bắt buộc', () => {
  for (const d of DENY_PHAI_CO) assert.ok(deny.includes(d), `thiếu deny ${d}`)
})

test('không deny nào che inbox (deny thắng allow — deny .claude/** nguyên cụm là chặn luôn ảnh inbox)', () => {
  const anh = '/Users/gwtai/.claude/channels/discord-admin/inbox/1700000000000-abc.png'
  assert.ok(khop(duongCua(INBOX), anh))
  for (const d of deny) {
    if (d === 'Read' || d === 'Grep') assert.fail(`deny ${d} nguyên công cụ che inbox`)
    const p = duongCua(d) ?? duongCua(d, 'Grep')
    if (p) assert.ok(!khop(p, anh), `deny ${d} che inbox`)
  }
})

test('hook: tồn tại và được nối như khuôn NP', () => {
  const lenh = (f) => `node "$CLAUDE_PROJECT_DIR/hooks/${f}"`
  for (const f of ['chan-discord.mjs', 'nhat-ky.mjs']) assert.ok(existsSync(join(BOT, 'hooks', f)), f)
  const pre = S.hooks.PreToolUse.find((h) => h.matcher === `${P}.*`)
  assert.ok(pre?.hooks.some((h) => h.type === 'command' && h.command === lenh('chan-discord.mjs')), 'PreToolUse chưa nối chan-discord')
  for (const ev of ['PostToolUse', 'PostToolUseFailure'])
    assert.ok(S.hooks[ev]?.some((g) => g.hooks.some((h) => h.command === lenh('nhat-ky.mjs'))), `${ev} chưa nối nhat-ky`)
})

test('CLAUDE.md nạp cả hai lời dặn', () => {
  const md = doc('bot', 'CLAUDE.md').split('\n')
  for (const f of ['@../so-quy/huong-dan.md', '@../cham-cong/huong-dan.md']) assert.ok(md.includes(f), f)
})

// ket_qua lấy THẲNG từ code (bộ máy + mot-tin) → thêm kết quả mới ở code mà lời dặn chưa dạy là đỏ.
const than = (src, ten) => { const i = src.indexOf(`export function ${ten}(`); return src.slice(i, src.indexOf('\n}\n', i)) }
const tim = (src, re) => [...src.matchAll(re)].map((m) => m[1])
test('huong-dan.md dạy mọi ket_qua module có thể trả', () => {
  const sq = new Set([
    ...tim(than(doc('bo-may', 'xet-duyet-chi-phi', 'scanner.mjs'), 'quyetDinh'), /loai: "(\w+)"/g),
    ...tim(doc('so-quy', 'mot-tin.mjs'), /ket_qua: '(\w+)'/g),
  ])
  const cc = new Set([
    ...tim(than(doc('bo-may', 'cham-cong', 'chamcong.mjs'), 'quyetDinhTin'), /ket_qua: "(\w+)"/g),
    ...tim(doc('cham-cong', 'mot-tin.mjs'), /ket_qua: '(\w+)'/g),
  ])
  assert.deepEqual([...sq].sort(), ['da_xu_ly', 'ghi', 'het_han', 'im', 'nhac', 'reply_chung_tu', 'thieu_anh']) // canh bộ trích
  assert.deepEqual([...cc].sort(), ['da_xu_ly', 'gan_anh', 'ghi', 'im', 'nhac'])
  for (const [ten, ds] of [['so-quy', sq], ['cham-cong', cc]]) {
    const hd = doc(ten, 'huong-dan.md')
    for (const k of ds) assert.match(hd, new RegExp(`\`${k}\``), `${ten}/huong-dan.md chưa dạy ket_qua ${k}`)
  }
})

// Fix round 1: cụm hóa đơn (có dấu hay không) KHÔNG bao giờ là lý do đè quỹ — đè tạm ứng mà HĐ "Không" là trái quy cách
// (có hóa đơn = tạm ứng + HĐ Có), và Claude không được gán hóa đơn. Đè quỹ chỉ cho chính từ khoá quỹ (tạm ứng / tiền mặt).
test('so-quy/huong-dan.md không dạy đè quỹ theo cụm "co hoa don"', () => {
  assert.doesNotMatch(doc('so-quy', 'huong-dan.md'), /co hoa don/i)
})

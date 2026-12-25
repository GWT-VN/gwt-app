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
// Bí mật nằm NGOÀI cwd của phiên (admin/bot): token Discord ở ~/.claude/channels/discord-admin/.env, Google ở admin/bo-may/.
// Luật tương đối (`**/.env*`) chỉ neo ở cwd (docs permissions: "any .env at or under the current directory") → phải `//**/…`.
const BI_MAT = ['//**/.env*', '//**/credentials.json', '//**/token.json', '//Users/*/.claude/channels/discord-admin/.env',
  '//Users/*/Bots/.secrets/**', '//Users/*/.claude/channels/discord/**', '//Users/*/.claude/channels/discord-np/**',
  '//Users/*/Bots/NP-Bot-Chi-Phi/**', '//Users/*/.ssh/**']
const DENY_PHAI_CO = [
  'Bash', 'PowerShell', 'Edit', 'Write', 'NotebookEdit', 'WebFetch', 'WebSearch', 'Agent', 'Skill', 'Workflow', 'Artifact',
  'SendUserFile', 'CronCreate', 'RemoteTrigger', `${P}edit_message`, `${P}download_attachment`,
  ...BI_MAT.flatMap((p) => [`Read(${p})`, `Grep(${p})`]),
]

// Khớp mẫu đường dẫn như luật Read/Grep của Claude Code (docs permissions, gitignore): `//x` = tuyệt đối, `~/x` = HOME,
// `/x` = gốc settings (ở đây = cwd), `x`/`./x` = neo ở cwd. Mẫu không có `/` (tên trần) khớp mọi cấp DƯỚI gốc của nó.
// `**` = mọi cấp, `*` = một cấp, `**/` đầu = không hoặc nhiều thư mục.
const HOME = '/Users/gwtai', CWD = `${HOME}/Bots/bap/apps/bap/admin/bot` // phiên chạy ở admin/bot (start-bot.sh: cd admin/bot)
function khop(mau, duong, cwd = CWD) {
  let goc, m
  if (mau.startsWith('//')) [goc, m] = ['', mau.slice(2)]
  else if (mau.startsWith('~/')) [goc, m] = [HOME, mau.slice(2)]
  else if (mau.startsWith('/')) [goc, m] = [cwd, mau.slice(1)]
  else [goc, m] = [cwd, mau.replace(/^\.\//, '')]
  if (!m.includes('/')) m = `**/${m}`
  const dau = m.startsWith('**/') ? '(?:.*/)?' : ''
  if (dau) m = m.slice(3)
  const re = m.split(/(\*\*|\*)/).map((t) => (t === '**' ? '.*' : t === '*' ? '[^/]*' : t.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('')
  return new RegExp(`^${goc.replace(/[.+?^${}()|[\]\\]/g, '\\$&')}/${dau}${re}$`).test(duong)
}
const duongCua = (luat, cong = 'Read') => luat.match(new RegExp(`^${cong}\\((.+)\\)$`))?.[1]
const ANH = `${HOME}/.claude/channels/discord-admin/inbox/1700000000000-abc.png`
const biChan = (duong, cong = 'Read') => deny.some((d) => d === cong || (duongCua(d, cong) && khop(duongCua(d, cong), duong)))

test('bộ khớp mẫu đường dẫn đúng như docs (không thì phép thử bên dưới vô nghĩa)', () => {
  assert.ok(khop('//Users/*/.claude/channels/discord/**', `${HOME}/.claude/channels/discord/.env`))
  assert.ok(!khop('//Users/*/.claude/channels/discord/**', ANH))
  assert.ok(khop('//Users/*/.claude/**', ANH))
  // Tương đối = neo ở cwd: KHÔNG với tới file ngoài admin/bot — đúng lỗ hổng review I1.
  assert.ok(khop('**/.env*', `${CWD}/hooks/.env.local`)); assert.ok(khop('.env', `${CWD}/a/.env`))
  assert.ok(!khop('**/.env*', `${HOME}/.claude/channels/discord-admin/.env`))
  assert.ok(!khop('**/token.json', `${HOME}/Bots/bap/apps/bap/admin/bo-may/token.json`))
  assert.ok(khop('//**/token.json', `${HOME}/Bots/bap/apps/bap/admin/bo-may/token.json`))
})

test('bí mật ngoài cwd bị chặn cả Read lẫn Grep: token Discord Admin, token/creds Google ở admin/bo-may', () => {
  for (const f of [`${HOME}/.claude/channels/discord-admin/.env`, `${HOME}/Bots/bap/apps/bap/admin/bo-may/token.json`,
    `${HOME}/Bots/bap/apps/bap/admin/bo-may/credentials.json`, `${HOME}/Bots/.secrets/admin.env`])
    for (const cong of ['Read', 'Grep']) assert.ok(biChan(f, cong), `${cong} ${f} chưa bị chặn`)
})

test('allow: inbox + mcp__admin__* — không có gì khác (không plugin Discord, không Bash/Write/Edit/Web*)', () => {
  assert.ok(allow.includes(INBOX))
  assert.deepEqual(allow.filter((x) => x !== INBOX && !x.startsWith('mcp__admin__')), [])
  for (const x of allow) assert.doesNotMatch(x, /^(Bash|Write|Edit|NotebookEdit|Web|PowerShell|Agent|Skill)/)
  assert.equal(S.permissions.defaultMode, 'dontAsk')
})

test('plugin Discord không được ghi/đọc kênh (final I3): không allow mcp__plugin_discord_discord__*, deny tường minh reply/react/fetch_messages', () => {
  assert.deepEqual(allow.filter((x) => x.startsWith(P)), [])
  for (const t of ['reply', 'react', 'fetch_messages']) assert.ok(deny.includes(P + t), `thiếu deny ${t}`)
  // Lời dặn không được bảo Claude gọi công cụ plugin (mọi I/O Discord đi qua lệnh admin)
  const cl = doc('bot', 'CLAUDE.md')
  assert.doesNotMatch(cl, /trừ khi lời dặn bảo/)
  for (const f of [['so-quy', 'huong-dan.md'], ['cham-cong', 'huong-dan.md']]) assert.doesNotMatch(doc(...f), /mcp__plugin_discord|fetch_messages|`(reply|react)`/, f.join('/'))
})

test('deny đủ mục bắt buộc', () => {
  for (const d of DENY_PHAI_CO) assert.ok(deny.includes(d), `thiếu deny ${d}`)
})

test('không deny Read nào che inbox (deny thắng allow — deny .claude/** nguyên cụm là chặn luôn ảnh inbox)', () => {
  assert.ok(khop(duongCua(INBOX), ANH))
  assert.ok(!biChan(ANH, 'Read'), 'deny Read che inbox')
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
  assert.deepEqual([...sq].sort(), ['cho', 'da_xu_ly', 'ghi', 'goi_bot', 'het_han', 'huy_ghi', 'im', 'nhac', 'reply_chung_tu', 'thieu_anh', 'xac_nhan_ghi', 'xac_nhan_khac']) // goi_bot…: 2026-12-25; canh bộ trích; xac_nhan_khac: Dũng 2026-10-14; cho: 2026-10-21
  assert.deepEqual([...cc].sort(), ['da_xu_ly', 'gan_anh', 'ghi', 'im', 'nhac', 'xac_nhan_bu']) // xac_nhan_bu: Dũng 2026-10-13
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

// Fix round 2 (I2 + M3): nới chỉ đúng các dạng đã đo; có phản ví dụ để Claude không suy rộng.
test('so-quy/huong-dan.md: đè loai chỉ `thu-`/`chi.`, đè quy chỉ cụm quỹ rơi/lệch dấu; có phản ví dụ', () => {
  const sq = doc('so-quy', 'huong-dan.md')
  assert.doesNotMatch(sq, /`thú …`|`chí …`|thừa dấu thanh|sai dấu|lệch dấu/)
  for (const c of ['`thu-50k …`', '`chi.50k …`', '`Chí ship hàng 50k`', '`thú y 200k`', '`tạm ưng`', '`trung tâm ứng dụng`'])
    assert.ok(sq.includes(c), `thiếu ${c}`)
})

test('cham-cong/huong-dan.md: dòng cham-ho không diễn giải bình luận code', () => {
  assert.doesNotMatch(doc('cham-cong', 'huong-dan.md'), /chính người gửi/)
})

test('lỗi khoá "bận" (final M4): cả hai lời dặn bảo gọi lại đúng lệnh MỘT lần, vẫn bận thì im lặng', () => {
  for (const f of [['so-quy', 'huong-dan.md'], ['cham-cong', 'huong-dan.md']]) {
    const s = doc(...f)
    assert.match(s, /`bận/, f.join('/')); assert.match(s, /gọi lại[^\n]*một lần/i, f.join('/')); assert.match(s, /vẫn `bận`[^\n]*im lặng/, f.join('/'))
  }
})

// Dũng 2026-10-14: đọc số tiền từ ảnh CHỈ ở ca "không thấy số tiền" (+ chỉ khi thấy RÕ một tổng); 2026-12-25: thêm ca goi_bot (có người
// xác nhận), tin chưa ghi được thì im lặng.
test('so-quy/huong-dan.md: xem_anh_quy + so_tien_anh chỉ cho "không thấy số tiền" và goi_bot; chưa ghi được thì im lặng', () => {
  const sq = doc('so-quy', 'huong-dan.md')
  const dongAnh = sq.split('\n').filter((l) => /xem_anh_quy/.test(l))
  assert.ok(dongAnh.length && dongAnh.every((l) => /không thấy số tiền|tin tag|→ im lặng/.test(l)), dongAnh.join('\n'))
  assert.match(sq, /THẤY RÕ/); assert.match(sq, /không phải cộng/); assert.match(sq, /Không đọc ảnh cho lý do khác/)
  assert.match(sq, /Tin chưa ghi được → IM LẶNG/); assert.match(sq, /`khác`/); assert.match(sq, /Không bao giờ ghi khoản `goi_bot` khi chưa có người xác nhận/)
  assert.match(sq, /`xac_nhan_khac`/)
})

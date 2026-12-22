// node --test kenh/phat-hien.test.mjs : job mở phiên Bắp riêng theo kênh (Discord + tmux giả, thư mục tạm; không gọi mạng).
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, lstatSync, readlinkSync, statSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chay, chup, KENH_BAO, TRAN_KENH } from './phat-hien.mjs'

const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const G = '1484009253831315456', MOI = '1600000000000000001', CU = '1484058295806459914', BQ = '1600000000000000002'
const CP = '1524362785373552660' // sổ-thu-chị-hiền trong admin/bo-may/xet-duyet-chi-phi/channels.json
const NGUOI = JSON.parse(readFileSync(join(REPO, 'kenh', 'nguoi-goi.json'), 'utf8')).ids
const k = (id, name = `kenh-${id.slice(-2)}`, type = 0) => ({ id, name, type })
const doc = (id) => `GET /channels/${id}/messages?limit=1`

function moTruong({ boQua = [BQ], kenh = [], tl = {} } = {}) {
  const t = mkdtempSync(join(tmpdir(), 'bap-kenh-')), goc = join(t, 'goc'), chung = join(t, 'channels', 'discord')
  mkdirSync(chung, { recursive: true }); mkdirSync(goc)
  writeFileSync(join(chung, '.env'), 'DISCORD_BOT_TOKEN=gia\n')
  writeFileSync(join(chung, 'access.json'), JSON.stringify({ groups: { [CU]: { requireMention: true, allowFrom: [] } }, mentionPatterns: ['^\\s*bap'] }))
  if (boQua) writeFileSync(join(goc, 'bo-qua.txt'), boQua.map((id) => `${id}  # cu`).join('\n') + '\n')
  const e = { t, goc, chung, kenh, tl, goi: [], logs: [], phien: new Set(), tmuxGoi: [] }
  const api = async (method, path, body) => {
    e.goi.push({ method, path, body })
    const key = `${method} ${path}`
    if (key in e.tl) { const v = e.tl[key]; if (v instanceof Error) throw v; return v }
    // Như Discord thật (đo trên Mac mini 2026-10-19): archived threads không nhận limit=1.
    if (/\/threads\/archived\/public\?limit=1$/.test(path)) return { status: 400, json: { code: 50035, message: 'Invalid Form Body' } }
    if (key === 'GET /users/@me/guilds') return { status: 200, json: [{ id: G }] }
    if (key === `GET /guilds/${G}/channels`) return { status: 200, json: e.kenh }
    return { status: 200, json: method === 'POST' ? { id: '1' } : [] } // probe mặc định: đọc được
  }
  const tmux = (args) => {
    e.tmuxGoi.push(args)
    const ten = args[0] === 'new-session' ? args[args.indexOf('-s') + 1] : args[args.indexOf('-t') + 1].replace(/^=/, '')
    if (args[0] === 'has-session') return e.phien.has(ten) ? 0 : 1
    if (args[0] === 'new-session') e.phien.add(ten)
    if (args[0] === 'kill-session') e.phien.delete(ten)
    return 0
  }
  e.io = { goc, chung, repo: REPO, api, tmux, log: (o) => e.logs.push(o) }
  return e
}
// 20/11: thông báo không đăng Discord nữa, chỉ ghi log → đọc từ e.logs (giữ dạng { body: { content } } cho các test cũ)
const baoAi = (e, chu) => e.logs.filter((l) => l.viec === 'bao' && l.noi_dung.includes(chu)).map((l) => ({ body: { content: l.noi_dung } }))
const tmuxLenh = (e, lenh) => e.tmuxGoi.filter((a) => a[0] === lenh)

test('chưa có bo-qua.txt → không gọi Discord, không tmux, không tạo gì', async () => {
  const e = moTruong({ boQua: null, kenh: [k(MOI)] })
  await chay(e.io)
  assert.deepEqual(e.logs.map((l) => l.viec), ['chua-chup'])
  assert.equal(e.goi.length, 0); assert.equal(e.tmuxGoi.length, 0)
  assert.deepEqual(readdirSync(e.goc), [])
})

test('kênh mới đọc được → đủ file, access.json chỉ kênh đó, .env là symlink, báo #ai, mở tmux', async () => {
  const e = moTruong({ kenh: [k(MOI, 'việc-mới 🚀')] })
  await chay(e.io)
  const kd = join(e.goc, MOI), md = readFileSync(join(kd, 'CLAUDE.md'), 'utf8')
  assert.match(md, new RegExp(`^# Phiên Bắp riêng: kênh #việc-mới \\(\`${MOI}\`\\)`))
  assert.match(md, new RegExp(`https://discord.com/channels/${G}/${MOI}/<message_id>`))
  for (const f of ['@huong-dan.md', '@nho.md', '@tasklist.md']) assert.match(md, new RegExp(`^${f}$`, 'm'))
  assert.match(readFileSync(join(kd, 'nho.md'), 'utf8'), /chưa có/)
  assert.match(readFileSync(join(kd, 'tasklist.md'), 'utf8'), /đọc lại kênh, lập tasklist/)
  assert.ok(existsSync(join(e.goc, '.git')), 'goc phải là git repo (bẫy git status thư mục nhà)')
  const st = join(e.t, 'channels', `discord-kenh-${MOI}`), ac = JSON.parse(readFileSync(join(st, 'access.json'), 'utf8'))
  assert.deepEqual(Object.keys(ac.groups), [MOI])
  assert.equal(ac.groups[MOI].requireMention, true); assert.deepEqual(ac.groups[MOI].allowFrom, NGUOI)
  assert.equal(ac.dmPolicy, 'allowlist'); assert.deepEqual(ac.allowFrom, []); assert.deepEqual(ac.mentionPatterns, ['^\\s*bap'])
  assert.equal(statSync(st).mode & 0o777, 0o700); assert.equal(statSync(join(st, 'access.json')).mode & 0o777, 0o600)
  assert.ok(lstatSync(join(st, '.env')).isSymbolicLink()); assert.equal(readlinkSync(join(st, '.env')), join(e.chung, '.env'))
  const b = baoAi(e, `<#${MOI}>`)
  assert.equal(b.length, 1); assert.match(b[0].body.content, /🆕/)
  assert.ok(!e.goi.some((g) => g.method === 'POST' && g.path === `/channels/${KENH_BAO}/messages`), 'không đăng #ai-team')
  const moi = tmuxLenh(e, 'new-session')
  assert.equal(moi.length, 1)
  assert.deepEqual(moi[0].slice(0, 6), ['new-session', '-d', '-s', `kenh-bap-${MOI}`, '-c', kd])
  assert.equal(moi[0][6], `/bin/zsh '${join(REPO, 'kenh', 'start-kenh.sh')}' ${MOI}`)
  assert.ok(!moi[0][3].startsWith('bap'), 'tên tmux bắt đầu bằng "bap" làm watchdog khớp tiền tố nhầm')
})

test('kênh trong groups chung / bo-qua / kênh chi phí → không probe, không tạo, không báo', async () => {
  const e = moTruong({ kenh: [k(CU), k(BQ), k(CP)] })
  await chay(e.io)
  for (const id of [CU, BQ, CP]) assert.ok(!e.goi.some((g) => g.path.startsWith(`/channels/${id}`)), `không được probe ${id}`)
  assert.deepEqual(readdirSync(e.goc).filter((f) => /^\d+$/.test(f)), [])
  assert.ok(!e.goi.some((g) => g.method === 'POST'))
})

test('mất quyền (403) → .da-go + tắt tmux + báo MỘT lần; đọc lại được → mở lại', async () => {
  const e = moTruong({ kenh: [k(MOI)] })
  await chay(e.io)
  e.tl[doc(MOI)] = { status: 403, json: {} }
  await chay(e.io); await chay(e.io)
  assert.ok(existsSync(join(e.goc, MOI, '.da-go')))
  assert.ok(!e.phien.has(`kenh-bap-${MOI}`)); assert.ok(tmuxLenh(e, 'kill-session').some((a) => a[2] === `=kenh-bap-${MOI}`))
  assert.equal(baoAi(e, 'không còn đọc được').length, 1)
  assert.ok(existsSync(join(e.goc, MOI, 'CLAUDE.md')), 'giữ dữ liệu')
  delete e.tl[doc(MOI)]
  await chay(e.io)
  assert.ok(!existsSync(join(e.goc, MOI, '.da-go'))); assert.ok(e.phien.has(`kenh-bap-${MOI}`))
  assert.equal(baoAi(e, 'mở lại').length, 1)
})

test('429 / lỗi mạng → không đổi gì kênh đó, vẫn giữ sống tmux', async () => {
  const e = moTruong({ kenh: [k(MOI), k('1600000000000000009')] })
  await chay(e.io)
  e.phien.clear() // máy khởi động lại: tmux chết hết
  e.kenh.push(k('1600000000000000010'))
  e.tl[doc(MOI)] = { status: 429, json: {} }
  e.tl[doc('1600000000000000010')] = new Error('mạng đứt')
  await chay(e.io)
  assert.ok(!existsSync(join(e.goc, MOI, '.da-go'))); assert.ok(!existsSync(join(e.goc, '1600000000000000010')))
  assert.ok(e.logs.some((l) => l.viec === 'chua-ro' && l.kenh === MOI && l.ma === 429), 'log chưa rõ phải có mã HTTP')
  assert.ok(e.logs.some((l) => l.viec === 'chua-ro' && l.kenh === '1600000000000000010' && /lỗi mạng mạng đứt/.test(l.ma)))
  assert.ok(e.phien.has(`kenh-bap-${MOI}`))
  e.phien.clear()
  e.tl['GET /users/@me/guilds'] = new Error('Discord sập')
  await chay(e.io)
  assert.ok(e.logs.some((l) => l.viec === 'loi-api'))
  assert.ok(e.phien.has(`kenh-bap-${MOI}`) && e.phien.has('kenh-bap-1600000000000000009'), 'API lỗi vẫn giữ sống')
})

test('kênh bị xoá khỏi server → dừng phiên, giữ dữ liệu', async () => {
  const e = moTruong({ kenh: [k(MOI)] })
  await chay(e.io)
  const n = e.goi.length
  e.kenh.length = 0
  await chay(e.io)
  assert.ok(existsSync(join(e.goc, MOI, '.da-go'))); assert.ok(!e.phien.has(`kenh-bap-${MOI}`))
  assert.ok(!e.goi.slice(n).some((g) => g.path === doc(MOI)), 'kênh không còn thì không probe')
})

test(`vượt trần ${TRAN_KENH} phiên → thêm vào bo-qua.txt + báo một lần, không tạo`, async () => {
  const ids = Array.from({ length: TRAN_KENH + 1 }, (_, i) => `16000000000000001${i}`)
  const e = moTruong({ kenh: ids.map((id) => k(id)) })
  await chay(e.io); await chay(e.io)
  const du = ids.at(-1)
  assert.equal(readdirSync(e.goc).filter((f) => /^\d+$/.test(f)).length, TRAN_KENH)
  assert.ok(!existsSync(join(e.goc, du)))
  assert.match(readFileSync(join(e.goc, 'bo-qua.txt'), 'utf8'), new RegExp(`^${du}  # vượt trần`, 'm'))
  assert.equal(baoAi(e, `<#${du}>`).length, 1); assert.match(baoAi(e, `<#${du}>`)[0].body.content, /⚠️/)
})

test('--chup ghi đúng kênh đọc được (forum probe bằng threads), từ chối khi file đã có hoặc probe chưa rõ', async () => {
  const A = '1600000000000000021', B = '1600000000000000022', F = '1600000000000000023'
  const e = moTruong({ boQua: null, kenh: [k(A, 'a'), k(B, 'b'), k(F, 'diễn-đàn', 15), k('1600000000000000024', 'thoai', 2)] })
  e.tl[doc(B)] = { status: 403, json: {} }
  assert.equal(await chup(e.io), 2)
  assert.equal(readFileSync(join(e.goc, 'bo-qua.txt'), 'utf8'), `${A}  # a\n${F}  # diễn-đàn\n`)
  assert.ok(e.goi.some((g) => g.path === `/channels/${F}/threads/archived/public?limit=2`), 'forum probe limit=2 (limit=1 → 400)')
  assert.ok(!e.goi.some((g) => g.path.includes('1600000000000000024')), 'kênh thoại không xét')
  await assert.rejects(chup(e.io), /đã có/)
  const e2 = moTruong({ boQua: null, kenh: [k(A), k(B)] })
  e2.tl[doc(B)] = { status: 429, json: {} }
  await assert.rejects(chup(e2.io), /chưa rõ.*\(Discord 429\)/)
  assert.ok(!existsSync(join(e2.goc, 'bo-qua.txt')))
})

test('kênh forum mới → mở phiên (probe archived threads limit=2, không kẹt 400)', async () => {
  const F = '1560122398978613359' // #pancake-test, kênh forum làm lộ lỗi limit=1 khi --chup (2026-10-19)
  const e = moTruong({ kenh: [k(F, 'pancake-test', 15)] })
  await chay(e.io)
  assert.ok(existsSync(join(e.goc, F, 'CLAUDE.md'))); assert.ok(e.phien.has(`kenh-bap-${F}`))
  assert.ok(!e.logs.some((l) => l.viec === 'chua-ro'))
})

test('--dry: in việc sẽ làm, không ghi file, không mở/tắt tmux, không đăng', async () => {
  const e = moTruong({ kenh: [k(MOI)] })
  const truoc = readdirSync(e.t, { recursive: true }).sort()
  await chay(e.io, { dry: true })
  assert.deepEqual(readdirSync(e.t, { recursive: true }).sort(), truoc)
  assert.ok(!e.goi.some((g) => g.method === 'POST'))
  assert.equal(tmuxLenh(e, 'new-session').length + tmuxLenh(e, 'kill-session').length, 0)
  assert.ok(e.logs.some((l) => l.viec === 'mo-kenh' && l.kenh === MOI && l.dry))
})

test('kenh-them.json: kênh hỏi đáp trong bo-qua.txt được mở; kênh chi phí / phiên chung thì không; .mo-lai → khởi động lại phiên', async () => {
  const e = moTruong({ kenh: [k(BQ), k(CU), k(CP)] })
  writeFileSync(join(e.goc, 'kenh-them.json'), JSON.stringify({ hoi: { [BQ]: 'a', [CU]: 'b', [CP]: 'c' } }))
  await chay(e.io)
  assert.deepEqual([...e.phien], [`kenh-bap-${BQ}`])
  writeFileSync(join(e.goc, BQ, '.mo-lai'), ''); e.tmuxGoi.length = 0
  await chay(e.io)
  assert.equal(tmuxLenh(e, 'kill-session').length, 1); assert.equal(tmuxLenh(e, 'new-session').length, 1)
  assert.ok(!existsSync(join(e.goc, BQ, '.mo-lai')))
  writeFileSync(join(e.goc, 'kenh-them.json'), '{}'); await chay(e.io)
  assert.equal(e.phien.size, 0, 'bớt khỏi danh sách → trở lại bỏ qua')
})

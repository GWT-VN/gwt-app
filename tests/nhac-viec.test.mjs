import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chonViec, tinViec, nhac } from '../chay/api/nhac-viec.mjs'

const HOM_NAY = '2026-11-21', NOW = new Date('2026-11-21T01:00:00Z') // 8h VN
const SO = { dem: 5, nho: [], viec: [
  { id: 'v1', ai: 'Sơn', ai_ids: ['111'], viec: 'giao máy CTS20', han: '2026-11-19', tin: '10/5', ngay: '2026-11-18' },
  { id: 'v2', ai: 'Hiền', ai_ids: [], viec: 'gọi lại khách', han: '2026-11-21', tin: '', ngay: '2026-11-20' },
  { id: 'v3', ai: 'Sơn', ai_ids: ['111'], viec: 'báo giá', han: '2026-11-25', ngay: '2026-11-20' },
  { id: 'v4', ai: '', viec: 'có thể là việc', han: '', ngay: '2026-11-20', can_xac_nhan: true },
  { id: 'v5', ai: '', viec: 'xác nhận cũ', han: '', ngay: '2026-11-10', can_xac_nhan: true },
] }

test('chonViec: quá hạn → hôm nay → cần xác nhận mới; bỏ việc còn hạn và xác nhận cũ', () => {
  assert.deepEqual(chonViec(SO, HOM_NAY).map(([l, v]) => `${l}:${v.id}`), ['qua_han:v1', 'hom_nay:v2', 'xac_nhan:v4'])
})

test('tinViec gọn: nhãn theo loại, ping ở content (chỉ khi that), id + hướng dẫn ở chân thẻ', () => {
  assert.equal(tinViec('qua_han', SO.viec[0], { guild: '1', homNay: HOM_NAY }).content, undefined) // chạy thử: không tag
  const a = tinViec('qua_han', SO.viec[0], { guild: '1', homNay: HOM_NAY, that: true, kenh: 'sales-poe' })
  assert.equal(a.content, '<@111>')
  const [e] = a.embeds
  assert.equal(e.title, 'giao máy CTS20 - Sơn')
  assert.equal(e.description, '`quá hạn 2 ngày` · giao 18/11 · #sales-poe')
  assert.equal(e.url, 'https://discord.com/channels/1/10/5')
  assert.match(e.footer.text, /^v1 · Xong → thả ✅ .*GWT nhắc việc$/)
  const b = tinViec('hom_nay', SO.viec[1], { guild: '1', homNay: HOM_NAY })
  assert.equal(b.content, undefined)
  assert.equal(b.embeds[0].title, 'gọi lại khách - Hiền')
  assert.equal(b.embeds[0].description, '`hạn hôm nay` · giao 20/11')
  assert.match(tinViec('xac_nhan', SO.viec[3], { guild: '1', homNay: HOM_NAY }).embeds[0].footer.text, /"bỏ"/)
})

test('laTinNhac nhận ra thẻ nhắc (kể cả content chỉ có tag) → Nho không gửi AI', async () => {
  const { laTinNhac } = await import('../chay/api/quet-kenh.mjs')
  const t = tinViec('qua_han', SO.viec[0], { guild: '1', homNay: HOM_NAY })
  assert.ok(laTinNhac({ ...t, author: { bot: true } }))
  const { tinDau } = await import('../chay/api/nhac-viec.mjs')
  for (const that of [true, false]) assert.ok(laTinNhac({ ...tinDau({ id: '10', ten: 'x' }, 2, { homNay: HOM_NAY, that }), author: { bot: true } }))
  assert.ok(!laTinNhac({ ...t, author: { bot: false } }))
})

function moi() {
  const goc = mkdtempSync(join(tmpdir(), 'nhac-'))
  mkdirSync(join(goc, '10')); writeFileSync(join(goc, '10', 'so.json'), JSON.stringify(SO))
  mkdirSync(join(goc, '20')); writeFileSync(join(goc, '20', 'so.json'), JSON.stringify({ dem: 0, viec: [], nho: [] }))
  const gui = []; let n = 0
  const api = async (m, path, body) => { gui.push({ path, body }); return { status: 200, json: { id: String(900 + n++) } } }
  return { goc, gui, api }
}
const CH = { guild: '1', kenh: [{ id: '10', ten: 'sales-poe' }, { id: '20', ten: 'kho-eton' }, { id: '30', ten: 'chua-co-so' }] }

test('nhac thu: đăng hết vào #bắp-team, không ping ai; nhóm không có việc thì không đăng; ghi nhac.json', async () => {
  const { goc, gui, api } = moi()
  const r = await nhac({ ch: CH, api, goc, now: NOW, cheDo: 'thu', log: () => {} })
  assert.deepEqual(r, { soNhom: 1, soTin: 4, loi: [] })
  assert.ok(gui.every((g) => g.path === '/channels/1556863437219430491/messages'))
  assert.ok(gui.every((g) => g.body.allowed_mentions.parse.length === 0 && g.body.allowed_mentions.users.length === 0))
  assert.ok(gui.every((g) => !/<@\d/.test(JSON.stringify(g.body))), 'chạy thử: không có tag ở đâu cả')
  assert.match(gui[0].body.content, /THỬ \(sẽ đăng ở #sales-poe\)/)
  assert.match(gui[0].body.content, /🚨 \*\*NHẮC VIỆC SÁNG 21\/11\*\* · #sales-poe · 3 việc/)
  const nh = JSON.parse(readFileSync(join(goc, '10', 'nhac.json'), 'utf8'))
  assert.deepEqual(nh.map((x) => x.viec), ['v1', 'v2', 'v4'])
  assert.equal(nh[0].chat, '1556863437219430491')
})

test('nhac that: đăng ở đúng nhóm, chỉ ping người được giao; mỗi ngày một lần', async () => {
  const { goc, gui, api } = moi()
  await nhac({ ch: CH, api, goc, now: NOW, cheDo: 'that', log: () => {} })
  assert.ok(gui.every((g) => g.path === '/channels/10/messages'))
  assert.deepEqual(gui[1].body.allowed_mentions, { parse: [], users: ['111'] })
  assert.deepEqual(gui[0].body.allowed_mentions.users, [])
  assert.doesNotMatch(gui[0].body.content, /THỬ/)
  assert.equal(await nhac({ ch: CH, api, goc, now: NOW, cheDo: 'that', log: () => {} }), null)
})

test('nhac: Discord lỗi ở một nhóm → ghi lỗi, không sập', async () => {
  const { goc } = moi()
  const r = await nhac({ ch: CH, api: async () => ({ status: 403, json: {} }), goc, now: NOW, cheDo: 'that', log: () => {} })
  assert.deepEqual(r.loi, ['#sales-poe (Discord 403)'])
})

test('nhac: lượt chiều bỏ; đăng hỏng hết thì không đánh dấu đã nhắc (lượt sau thử lại)', async () => {
  const { goc, api } = moi()
  assert.equal(await nhac({ ch: CH, api, goc, now: new Date('2026-11-21T06:00:00Z'), cheDo: 'that', log: () => {} }), null) // 13h VN: không phải sáng hay cuối ngày
  assert.equal((await nhac({ ch: CH, api, goc, now: new Date('2026-11-21T10:00:00Z'), cheDo: 'that', log: () => {} })).soTin, 0) // 17h: không có nhóm cuối ngày → không nhắc sáng
  await nhac({ ch: CH, api: async () => ({ status: 0, json: {} }), goc, now: NOW, cheDo: 'that', log: () => {} })
  const r = await nhac({ ch: CH, api, goc, now: NOW, cheDo: 'that', log: () => {} })
  assert.equal(r.soNhom, 1)
})

test('nhac: việc cần xác nhận chỉ hỏi một lần; quá hạn thì nhắc mỗi ngày', async () => {
  const { goc, api } = moi()
  await nhac({ ch: CH, api, goc, now: NOW, cheDo: 'thu', log: () => {} })
  const ngaySau = new Date(NOW.getTime() + 864e5)
  const gui = []
  await nhac({ ch: CH, api: async (m, p, b) => { gui.push(JSON.stringify(b.embeds)); return { status: 200, json: { id: '1' } } }, goc, now: ngaySau, cheDo: 'thu', log: () => {} })
  assert.ok(gui.some((c) => /giao máy CTS20 - Sơn/.test(c) && /quá hạn 3 ngày/.test(c)))
  assert.ok(!gui.some((c) => /có thể là việc/.test(c)))
})

test('nhóm cuối ngày (kỹ thuật): sáng không nhắc; 17h một thẻ việc còn mở + xong hôm nay, không tag; một lần/ngày', async () => {
  const { goc, gui, api } = moi()
  writeFileSync(join(goc, '10', 'so.json'), JSON.stringify({ ...SO, da_xong: [{ id: 'v9', viec: 'lắp xong máy A', ai: 'Sơn', ai_ids: ['111'], ngay_xong: HOM_NAY },
    { id: 'v8', viec: 'việc tuần trước', ai: 'X', ngay_xong: '2026-11-19' }] }))
  const r1 = await nhac({ ch: CH, api, goc, now: NOW, cheDo: 'that', cuoiNgay: ['10'], log: () => {} })
  assert.equal(r1.soTin, 0) // 8h: #sales-poe là nhóm cuối ngày → không nhắc sáng
  const chieu = new Date('2026-11-21T10:05:00Z')
  const r2 = await nhac({ ch: CH, api, goc, now: chieu, cheDo: 'that', cuoiNgay: ['10'], log: () => {} })
  assert.deepEqual(r2, { soNhom: 1, soTin: 1, loi: [] })
  const { path, body } = gui.at(-1)
  assert.equal(path, '/channels/10/messages')
  assert.deepEqual(body.allowed_mentions, { parse: [] })
  assert.ok(!/<@\d/.test(JSON.stringify(body)))
  const [e] = body.embeds
  assert.equal(e.title, '📝 Việc cuối ngày 21/11 — #sales-poe')
  assert.match(e.description, /^🔻 \[giao máy CTS20\]\(https:\/\/discord\.com\/channels\/1\/10\/5\) - Sơn `18 → 19\/11 · trễ 2 ngày`/)
  assert.match(e.description, /✓ ~~lắp xong máy A~~ - Sơn `xong`/)
  assert.doesNotMatch(e.description, /việc tuần trước/)
  assert.match(e.footer.text, /^5 việc còn mở · 1 xong hôm nay · GWT nhắc việc$/)
  assert.equal(await nhac({ ch: CH, api, goc, now: chieu, cheDo: 'that', cuoiNgay: ['10'], log: () => {} }), null)
})

test('nhắc sáng: việc trùng ở hai nhóm chỉ nhắc ở nhóm đầu', async () => {
  const { goc, gui, api } = moi()
  writeFileSync(join(goc, '20', 'so.json'), JSON.stringify({ dem: 1, nho: [], viec: [{ id: 'v1', ai: 'Sơn', ai_ids: ['111'], viec: 'giao máy CTS20', han: '2026-11-19', tin: '20/9', ngay: '2026-11-18' }] }))
  await nhac({ ch: CH, api, goc, now: NOW, cheDo: 'that', log: () => {} })
  assert.equal(gui.filter((g) => JSON.stringify(g.body).includes('giao máy CTS20')).length, 1)
  assert.ok(!gui.some((g) => g.path === '/channels/20/messages'))
})

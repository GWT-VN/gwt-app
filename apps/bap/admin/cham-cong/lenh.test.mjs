// node --test admin/cham-cong/lenh.test.mjs : 4 lệnh MCP chấm công qua client MCP thật, mot-tin giả (không Discord/Google thật).
import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServer } from '../mcp.mjs'

const K = '1500000000000000777', M = '1600000000000000001'
const ENV = { DISCORD_BOT_TOKEN: 'MTIzNDU2Nzg5.token-that-bi-mat', GOOGLE_OAUTH_CREDENTIALS_JSON: '{"installed":{"client_secret":"GOCSPX-bi-mat-client"}}',
  GOOGLE_OAUTH_TOKEN_JSON: Buffer.from('{"refresh_token":"1//b64-refresh-bi-mat","access_token":"ya29.b64-access-bi-mat","client_id":"so-hieu-client-cong-khai"}').toString('base64') }

async function moi({ che_do = 'that', may = {}, dm = async () => true } = {}) {
  const goi = [], dms = []
  const gia = { xem: async (...a) => { goi.push(['xem', ...a]); return { ket_qua: 'gan_anh', ten: 'An', ngay: '12/10/2026', so_anh: 1 } },
    ghi: async (...a) => { goi.push(['ghi', ...a]); return 'đã ghi: An' }, nhac: async (...a) => { goi.push(['nhac', ...a]); return 'đã nhắc tin x' },
    chuaXuLy: async () => ({ ds: [{ chat_id: K, message_id: M }], loi: [] }),
    anh: async (...a) => { goi.push(['anh', ...a]); return { chu: '12/10 check bình 9h', anh: [{ data: 'QUJD', mimeType: 'image/jpeg' }], bo_qua: [] } }, ...may }
  const s = taoServer({ che_do, env: ENV, guildId: '1484009253831315456', dm: async (t) => { dms.push(t); return dm(t) }, may: { 'cham-cong': async () => gia } })
  const [a, b] = InMemoryTransport.createLinkedPair(); await s.connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const goiLenh = async (name, args) => { const r = await c.callTool({ name, arguments: args }); return { loi: !!r.isError, text: r.content[0].text } }
  return { goi, dms, goiLenh, c }
}

test('xem / ghi / nhac: snake_case → tham số mot-tin; ghi_tin_cham_cong chỉ thêm doc / tin_thuong (không quy/loai)', async () => {
  const t = await moi()
  assert.deepEqual(JSON.parse((await t.goiLenh('xem_tin_cham_cong', { chat_id: K, message_id: M })).text).ket_qua, 'gan_anh')
  await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M })
  await t.goiLenh('nhac_sua_cham_cong', { chat_id: K, message_id: M, loi_nhan: 'thiếu ngày' })
  assert.deepEqual(t.goi, [['xem', K, M], ['ghi', K, M], ['nhac', K, M, 'thiếu ngày']])
  const ghi = (await t.c.listTools()).tools.find((x) => x.name === 'ghi_tin_cham_cong')
  assert.deepEqual(Object.keys(ghi.inputSchema.properties).sort(), ['chat_id', 'doc', 'message_id', 'tin_thuong'])
})

test('zod chặn id sai / lời nhắn quá 1500 ký tự trước khi gọi mot-tin', async () => {
  const t = await moi()
  assert.equal((await t.goiLenh('ghi_tin_cham_cong', { chat_id: 'abc', message_id: M })).loi, true)
  assert.equal((await t.goiLenh('nhac_sua_cham_cong', { chat_id: K, message_id: M, loi_nhan: 'x'.repeat(1501) })).loi, true)
  assert.deepEqual(t.goi, [])
})

test('chế độ nháp: bản nháp → DM anh Dũng dạng dễ đọc; link ẩn [Mở tin] theo guildId channels.json (cùng server sổ quỹ); Claude được báo đã gửi', async () => {
  const tin = { kenh: 'chấm-công-in-out', tac_gia: 'Ngọc Bình', luc: '2026-10-12T01:40:00Z', so_anh: 1, chu: '12/10 check bình 9h', ten: {} }
  const t = await moi({ che_do: 'nhap', may: { ghi: async () => ({ nhap: { viec: 'gan_anh', ten: 'An', so_anh: 1, ngay: '12/10/2026', tin } }),
    nhac: async () => ({ nhap: { viec: 'nhac', loi_nhac: 'An ơi, …', tin } }) } })
  const r = await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M })
  assert.match(r.text, /chế độ nháp: đã gửi anh Dũng xem, không ghi gì/)
  assert.equal(t.dms[0], '📝 **NHÁP · #chấm-công-in-out**\n**Ngọc Bình** · 08:40 12/10 · 1 ảnh\n> 12/10 check bình 9h\n**Sẽ gắn ảnh** vào ngày 12/10/2026\n• An · 1 ảnh\n' +
    `[Mở tin](<https://discord.com/channels/1484009253831315456/${K}/${M}>)\n──────────────`)
  await t.goiLenh('nhac_sua_cham_cong', { chat_id: K, message_id: M, loi_nhan: 'x' }); assert.match(t.dms[1], /\*\*Sẽ nhắc\*\* \(⚠️ \+ trả lời dưới tin\):\n> An ơi, …\n\[Mở tin\]\(</)
  for (const dm of t.dms) assert.doesNotMatch(dm.replace(/\[Mở tin\]\(<[^>]*>\)/, ''), /\d{15,}|discord\.com/) // id chỉ nằm trong link ẩn
})

test('lỗi mot-tin → isError, che token Discord + client_secret Google', async () => {
  const t = await moi({ may: { ghi: async () => { throw new Error(`hỏng ${ENV.DISCORD_BOT_TOKEN} GOCSPX-bi-mat-client`) } } })
  const r = await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M })
  assert.equal(r.loi, true); assert.doesNotMatch(r.text, /token-that-bi-mat|GOCSPX/)
})

test('token Google dạng base64: che refresh_token / access_token bên trong; chuỗi không bí mật giữ nguyên', async () => {
  const t = await moi({ may: { ghi: async () => { throw new Error('hỏng 1//b64-refresh-bi-mat ya29.b64-access-bi-mat so-hieu-client-cong-khai') } } })
  const r = await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M })
  assert.equal(r.loi, true); assert.doesNotMatch(r.text, /b64-refresh|b64-access/); assert.match(r.text, /so-hieu-client-cong-khai/)
})

test('tin_chua_xu_ly_cham_cong: trả { ds, loi }', async () => {
  const t = await moi({ may: { chuaXuLy: async () => ({ ds: [], loi: ['chấm-công-in-out'] }) } })
  assert.deepEqual(JSON.parse((await t.goiLenh('tin_chua_xu_ly_cham_cong', {})).text), { ds: [], loi: ['chấm-công-in-out'] })
})

test('ghi_tin_cham_cong: doc (một hoặc danh sách) / tin_thuong → tham số thứ 3 của mot-tin; doc sai dạng bị zod chặn', async () => {
  const t = await moi()
  await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M, doc: { loai: 'in', ngay: '12/10', gio: '9:00' } })
  await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M, doc: [{ nguoi: 'Anh Bình', loai: 'in', ngay: '12/10', gio: '8:00' }] })
  await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M, tin_thuong: true })
  assert.deepEqual(t.goi, [['ghi', K, M, { doc: { loai: 'in', ngay: '12/10', gio: '9:00' } }],
    ['ghi', K, M, { doc: [{ nguoi: 'Anh Bình', loai: 'in', ngay: '12/10', gio: '8:00' }] }], ['ghi', K, M, { tin_thuong: true }]])
  for (const doc of [{ loai: 'vao', ngay: '12/10', gio: '9:00' }, { loai: 'in', ngay: '12/10', gio: '9h' }, []])
    assert.equal((await t.goiLenh('ghi_tin_cham_cong', { chat_id: K, message_id: M, doc })).loi, true, JSON.stringify(doc))
  assert.equal(t.goi.length, 3)
})

test('xem_anh_cham_cong: khối chữ + khối image (base64, mimeType); id sai bị chặn trước mot-tin; lỗi → isError, không có ảnh', async () => {
  const t = await moi()
  const r = await t.c.callTool({ name: 'xem_anh_cham_cong', arguments: { chat_id: K, message_id: M } })
  assert.deepEqual(r.content.map((x) => x.type), ['text', 'image'])
  assert.deepEqual(JSON.parse(r.content[0].text), { chu: '12/10 check bình 9h', so_anh: 1 })
  assert.deepEqual(r.content[1], { type: 'image', data: 'QUJD', mimeType: 'image/jpeg' })
  assert.deepEqual(t.goi, [['anh', K, M]])
  assert.equal((await t.goiLenh('xem_anh_cham_cong', { chat_id: 'abc', message_id: M })).loi, true); assert.equal(t.goi.length, 1)
  const t2 = await moi({ may: { anh: async () => { throw new Error('kênh x không phải kênh chấm công') } } })
  const r2 = await t2.c.callTool({ name: 'xem_anh_cham_cong', arguments: { chat_id: K, message_id: M } })
  assert.equal(r2.isError, true); assert.deepEqual(r2.content.map((x) => x.type), ['text'])
})

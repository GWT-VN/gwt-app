// node --test shopee/thread.test.mjs : lệnh mo_thread của Bắp (Discord giả, không gọi mạng).
import test from 'node:test'
import assert from 'node:assert/strict'
import { moThread } from './thread.mjs'

const KENH = '1484058295806459914', THREAD = '1600000000000000001', TIN = '1600000000000000100'
const kenhBap = () => new Set([KENH])
function discordGia(tl = {}) {
  const goi = []
  const api = async (method, path, body) => {
    goi.push({ method, path, body })
    const k = `${method} ${path}`
    if (k in tl) return typeof tl[k] === 'function' ? tl[k](body) : tl[k]
    return { status: 404, json: { message: 'Unknown' } }
  }
  return { api, goi }
}

test('mở thread trên tin được tag: tên "Bắp: …", tự đóng sau 24h, trả về id thread', async () => {
  const d = discordGia({ [`POST /channels/${KENH}/messages/${TIN}/threads`]: { status: 201, json: { id: THREAD } } })
  const r = await moThread({ chat_id: KENH, message_id: TIN, ten: 'giá CTD50NG tháng 10' }, { api: d.api, kenhBap })
  assert.ok(!r.isError, r.content[0].text); assert.match(r.content[0].text, new RegExp(THREAD))
  assert.deepEqual(d.goi[0].body, { name: 'Bắp: giá CTD50NG tháng 10', auto_archive_duration: 1440 })
})

test('tên thread: bỏ mention/xuống dòng, cắt ≤ 100 ký tự (giới hạn Discord)', async () => {
  const d = discordGia({ [`POST /channels/${KENH}/messages/${TIN}/threads`]: { status: 201, json: { id: THREAD } } })
  await moThread({ chat_id: KENH, message_id: TIN, ten: `<@123> @everyone hỏi\ngiá ${'x'.repeat(200)}` }, { api: d.api, kenhBap })
  const ten = d.goi[0].body.name
  assert.ok(ten.length <= 100, ten.length); assert.doesNotMatch(ten, /<@|@everyone|\n/); assert.match(ten, /^Bắp: hỏi giá x/)
})

test('đang ở trong thread (không phải kênh của Bắp) → trả lời tại chỗ, KHÔNG mở thread lồng', async () => {
  const d = discordGia({ [`GET /channels/${THREAD}`]: { status: 200, json: { id: THREAD, parent_id: KENH, type: 11 } } })
  const r = await moThread({ chat_id: THREAD, message_id: TIN, ten: 'x' }, { api: d.api, kenhBap })
  assert.ok(!r.isError); assert.match(r.content[0].text, /tại chỗ/); assert.match(r.content[0].text, new RegExp(THREAD))
  assert.ok(!d.goi.some((g) => g.method === 'POST'), 'không được tạo thread')
})

test('kênh Bắp không có mặt → từ chối, không tạo gì', async () => {
  const d = discordGia({ [`GET /channels/999999999`]: { status: 200, json: { id: '999999999', parent_id: null, type: 0 } } })
  const r = await moThread({ chat_id: '999999999', message_id: TIN, ten: 'x' }, { api: d.api, kenhBap })
  assert.equal(r.isError, true); assert.ok(!d.goi.some((g) => g.method === 'POST'))
})

test('tin đã có thread (Discord 160004) → dùng lại thread đó', async () => {
  const d = discordGia({
    [`POST /channels/${KENH}/messages/${TIN}/threads`]: { status: 400, json: { code: 160004, message: 'A thread has already been created for this message' } },
    [`GET /channels/${KENH}/messages/${TIN}`]: { status: 200, json: { id: TIN, thread: { id: THREAD } } },
  })
  const r = await moThread({ chat_id: KENH, message_id: TIN, ten: 'x' }, { api: d.api, kenhBap })
  assert.ok(!r.isError, r.content[0].text); assert.match(r.content[0].text, new RegExp(THREAD))
})

test('thiếu quyền (403) → báo trả lời ngay trong kênh, isError', async () => {
  const d = discordGia({ [`POST /channels/${KENH}/messages/${TIN}/threads`]: { status: 403, json: { code: 50013, message: 'Missing Permissions' } } })
  const r = await moThread({ chat_id: KENH, message_id: TIN, ten: 'x' }, { api: d.api, kenhBap })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /quyền/); assert.match(r.content[0].text, /trong kênh/)
})

test('id sai dạng → từ chối, không gọi Discord', async () => {
  const d = discordGia()
  const r = await moThread({ chat_id: '../x', message_id: TIN, ten: 'x' }, { api: d.api, kenhBap })
  assert.equal(r.isError, true); assert.equal(d.goi.length, 0)
})

// #bắp-team (Dũng 2026-10-06): kênh riêng hỏi Bắp → trả lời thẳng trong kênh, KHÔNG mở thread.
test('#bắp-team: không mở thread, bảo trả lời tại chỗ, không gọi Discord', async () => {
  const BAP_MKT = '1556863437219430491'
  const d = discordGia({})
  const r = await moThread({ chat_id: BAP_MKT, message_id: TIN, ten: 'báo cáo' }, { api: d.api, kenhBap: () => new Set([KENH, BAP_MKT]) })
  assert.ok(!r.isError); assert.match(r.content[0].text, /trả lời (thẳng|tại chỗ)/); assert.equal(d.goi.length, 0)
})

// #e-com (Dũng 2026-12-14): được tag thì trả lời thẳng trong kênh, không tạo thread.
test('#e-com: không mở thread, bảo trả lời tại chỗ, không gọi Discord', async () => {
  const ECOM = '1484059123959205948'
  const d = discordGia({})
  const r = await moThread({ chat_id: ECOM, message_id: TIN, ten: 'doanh số' }, { api: d.api, kenhBap: () => new Set([KENH, ECOM]) })
  assert.ok(!r.isError); assert.match(r.content[0].text, /trả lời (thẳng|tại chỗ)/); assert.equal(d.goi.length, 0)
})

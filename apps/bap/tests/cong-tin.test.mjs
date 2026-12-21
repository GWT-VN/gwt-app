// tests/cong-tin.test.mjs — cổng tin + gửi tin của bộ chạy API (hàm thuần).
import test from 'node:test'
import assert from 'node:assert/strict'
import { xetTin, anhDuocDung, taoTinGui } from '../chay/api/cong-tin.mjs'

const BO = '157281944567860839', NHO = '157256623600343464'
const KENH = '1556863437219430491'
// access.json thật của bot (dạng ~/.claude/channels/<bot>/access.json)
const accBo = { dmPolicy: 'allowlist', allowFrom: [], pending: {}, groups: { [KENH]: { requireMention: true, allowFrom: [] } }, mentionPatterns: ['^\\s*(bơ|bo)([\\s,:!?]|$)'] }
const accNho = { ...accBo, mentionPatterns: ['^\\s*nho([\\s,:!?]|$)'] }
const tin = (o = {}) => ({ id: '1', guild_id: 'g', channel_id: KENH, content: 'xin chào', author: { id: '7', bot: false }, mentions: [], ...o })

test('tin tag Bơ không tag Nho → Bơ nhận, Nho bỏ', () => {
  const t = tin({ content: `<@${BO}> làm giúp`, mentions: [{ id: BO }] })
  assert.equal(xetTin(t, accBo, BO), true)
  assert.equal(xetTin(t, accNho, NHO), false)
})

test('mentionPatterns cờ i: "Bơ ơi" khớp, "nhờ Bơ" không khớp', () => {
  assert.equal(xetTin(tin({ content: 'Bơ ơi tính giúp' }), accBo, BO), true)
  assert.equal(xetTin(tin({ content: 'BO, ở đâu' }), accBo, BO), true)
  assert.equal(xetTin(tin({ content: 'nhờ Bơ tính giúp' }), accBo, BO), false)
  assert.equal(xetTin(tin({ content: 'Nho ơi' }), accNho, NHO), true)
})

test('trả lời tin của chính bot → tính là tag', () => {
  const t = tin({ content: 'ok', message_reference: { message_id: '9' }, referenced_message: { id: '9', author: { id: BO } } })
  assert.equal(xetTin(t, accBo, BO), true)
  assert.equal(xetTin({ ...t, referenced_message: { id: '9', author: { id: NHO } } }, accBo, BO), false)
})

test('bot khác → bỏ; chính mình → bỏ (dù có tag)', () => {
  assert.equal(xetTin(tin({ content: 'Bơ ơi', author: { id: NHO, bot: true } }), accBo, BO), false)
  assert.equal(xetTin(tin({ content: 'Bơ ơi', author: { id: BO, bot: true } }), accBo, BO), false)
  assert.equal(xetTin(tin({ content: 'Bơ ơi', author: { id: BO } }), accBo, BO), false)
})

test('kênh không có trong groups → bỏ; thread → xét theo kênh cha', () => {
  assert.equal(xetTin(tin({ channel_id: '5', content: 'Bơ ơi' }), accBo, BO), false)
  assert.equal(xetTin(tin({ channel_id: '5', thread_parent_id: KENH, content: 'Bơ ơi' }), accBo, BO), true)
})

test('allowFrom của nhóm: rỗng = ai cũng được; có danh sách thì chỉ người trong đó', () => {
  const acc = { ...accBo, groups: { [KENH]: { requireMention: true, allowFrom: ['8'] } } }
  assert.equal(xetTin(tin({ content: 'Bơ ơi' }), acc, BO), false)
  assert.equal(xetTin(tin({ content: 'Bơ ơi', author: { id: '8' } }), acc, BO), true)
})

test('requireMention=false → nhận mọi tin người; mặc định (thiếu) là true', () => {
  const khong = { ...accBo, groups: { [KENH]: { requireMention: false } } }
  assert.equal(xetTin(tin(), khong, BO), true)
  assert.equal(xetTin(tin(), { ...accBo, groups: { [KENH]: {} } }, BO), false)
})

test('DM: allowlist rỗng → bỏ; người trong allowFrom → nhận; disabled → bỏ; pattern hỏng không nổ', () => {
  const dm = tin({ guild_id: undefined, channel_id: 'dm' })
  assert.equal(xetTin(dm, accBo, BO), false)
  assert.equal(xetTin(dm, { ...accBo, allowFrom: ['7'] }, BO), true)
  assert.equal(xetTin(dm, { ...accBo, allowFrom: ['7'], dmPolicy: 'disabled' }, BO), false)
  assert.equal(xetTin(tin({ content: 'x' }), { ...accBo, mentionPatterns: ['('] }, BO), false)
})

const MB = 1024 * 1024
const tep = (o) => ({ url: 'https://cdn/x', content_type: 'image/png', size: 1000, ...o })

test('anhDuocDung: chỉ png/jpeg/gif/webp ≤ 5MB, tối đa 4', () => {
  const r = anhDuocDung([
    tep({ url: 'a', content_type: 'application/pdf' }),
    tep({ url: 'b', size: 6 * MB }),
    tep({ url: 'c', content_type: 'image/jpeg; charset=binary' }),
    tep({ url: 'd', content_type: 'image/webp', size: 5 * MB }),
    tep({ url: 'e', content_type: 'image/gif' }), tep({ url: 'f' }), tep({ url: 'g' }), tep({ url: 'h' }),
  ])
  assert.deepEqual(r.map((x) => x.url), ['c', 'd', 'e', 'f'])
  assert.deepEqual(r[0], { url: 'c', media_type: 'image/jpeg' })
  assert.deepEqual(anhDuocDung(undefined), [])
})

test('taoTinGui: chữ 4500 ký tự → 3 phần ≤ 2000, tham chiếu ở đầu, tệp ở cuối', () => {
  const p = taoTinGui({ chu: 'a'.repeat(4500), traLoi: '42', tep: [{ name: 'f.txt' }] })
  assert.equal(p.length, 3)
  assert.ok(p.every((x) => x.content.length <= 2000))
  assert.ok(p.every((x) => x.allowed_mentions.parse.length === 0))
  assert.deepEqual(p[0].message_reference, { message_id: '42', fail_if_not_exists: false })
  assert.equal(p[1].message_reference, undefined)
  assert.equal(p[0].files, undefined)
  assert.deepEqual(p[2].files, [{ name: 'f.txt' }])
})

test('taoTinGui: gỡ <@id>, <@!id>, <@&id>, @everyone, @here', () => {
  const [p] = taoTinGui({ chu: 'a <@123> b <@!456> c <@&789> @everyone @here d' })
  assert.doesNotMatch(p.content, /<@|@everyone|@here/)
  assert.match(p.content, /^a\s+b\s+c\s+d$/)
})

test('taoTinGui: chữ rỗng + có tệp → một phần chỉ tệp; rỗng không tệp → []', () => {
  assert.equal(taoTinGui({ chu: '', tep: [{ name: 'x' }] }).length, 1)
  assert.deepEqual(taoTinGui({ chu: '  ' }), [])
})

test('xetTin: tin hệ thống (type ≠ 0/19) và webhook → bỏ; type 0 và 19 (reply) → nhận', () => {
  const t = tin({ content: 'Bơ ơi' })
  assert.equal(xetTin({ ...t, type: 0 }, accBo, BO), true)
  assert.equal(xetTin({ ...t, type: 19 }, accBo, BO), true)
  for (const type of [6, 7, 8, 21]) assert.equal(xetTin({ ...t, type }, accBo, BO), false)
  assert.equal(xetTin({ ...t, webhook_id: '55' }, accBo, BO), false)
})

test('taoTinGui: không cắt đôi emoji (cặp surrogate) khi chia phần', () => {
  const p = taoTinGui({ chu: 'a' + '😀'.repeat(1500) })   // 3001 đơn vị UTF-16; mốc 2000 rơi giữa một emoji
  assert.ok(p.length >= 2)
  for (const x of p) { assert.ok(x.content.length <= 2000); assert.doesNotMatch(x.content, /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/) }
  assert.equal(p.map((x) => x.content).join(''), 'a' + '😀'.repeat(1500))
})

test('taoTinGui: quá 10 tệp → tệp chia nhiều tin, mỗi tin ≤ 10, tin đầu vẫn có chữ + tham chiếu', () => {
  const tep = Array.from({ length: 23 }, (_, i) => `/a/${i}.png`)
  const p = taoTinGui({ chu: 'ảnh đây', traLoi: '42', tep })
  assert.equal(p.length, 3)
  assert.equal(p[0].content, 'ảnh đây')
  assert.equal(p[0].message_reference.message_id, '42')
  assert.deepEqual(p.map((x) => x.files.length), [10, 10, 3])
  assert.deepEqual(p.flatMap((x) => x.files), tep)
  assert.deepEqual(p.slice(1).map((x) => x.content), ['', ''])
  assert.ok(p.every((x) => x.allowed_mentions.parse.length === 0))
})

test('xetTin: trả lời vào tin bot nhưng tag NGƯỜI khác (không tag bot) → bot im; trả lời không tag ai → bot trả lời', async () => {
  const BOT = '42', base = { author: { id: '1' }, guild_id: 'g', channel_id: 'c', content: 'C ơi check giúp e', referenced_message: { author: { id: BOT } } }
  const access = { groups: { c: { requireMention: true } } }
  assert.equal(xetTin({ ...base, mentions: [{ id: '1479777814046834750' }] }, access, BOT), false)
  assert.equal(xetTin({ ...base, mentions: [] }, access, BOT), true)
  assert.equal(xetTin({ ...base, mentions: [{ id: BOT }, { id: '7' }] }, access, BOT), true) // tag cả bot → bot trả lời
})

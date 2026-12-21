// node --test shopee/chuyen-giao.test.mjs : chuyển yêu cầu cần sửa code cho anh Dũng — tag đúng anh Dũng, ghi sổ, chặn spam.
import test from 'node:test'
import assert from 'node:assert/strict'
import { taoChuyenGiao } from './chuyen-giao.mjs'

const KENH = '1556863437219430491', DUNG = '1199368921485164674', LAN = '1234567890123456789'
const NOW = Date.UTC(2026, 9, 10, 3, 0)
const SF = (ms) => String((BigInt(ms) - 1420070400000n) << 22n)
let n = 0

function moi() {
  const tin = {}, dang = [], so = []
  const discord = { layTin: async (ch, id) => tin[`${ch}/${id}`] ?? null,
    guiTin: async (ch, nd, tl, nhac) => { dang.push({ ch, nd, tl, nhac }); return '777' } }
  const chuyen = taoChuyenGiao({ discord, kenhCha: async () => null, now: () => NOW, so: { doc: () => so, ghi: (e) => so.push(e) } })
  const goi = (author, o = {}) => { const id = o.id ?? SF(NOW - 60e3 + n++), kenh = o.kenh ?? KENH; tin[`${kenh}/${id}`] = { id, content: 'muốn Bắp làm X', author: { id: author, global_name: 'Lan', bot: !!o.bot } }
    return chuyen({ chat_id: kenh, message_id: id, tom_tat: 'Bắp tự trả lời đánh giá Shopee', ly_do: 'chưa có lệnh đọc/ghi đánh giá' }) }
  return { goi, dang, so }
}

test('chuyển yêu cầu: tag ĐÚNG anh Dũng, trả lời vào tin người hỏi, ghi sổ người hỏi đọc từ Discord', async () => {
  const t = moi()
  const r = await t.goi(LAN); assert.ok(!r.isError, r.content[0].text)
  assert.match(t.dang[0].nd, new RegExp(`<@${DUNG}> — yêu cầu #1 từ Lan`)); assert.deepEqual(t.dang[0].nhac, [DUNG])
  assert.equal(t.so[0].nguoi, LAN); assert.equal(t.so[0].tom_tat, 'Bắp tự trả lời đánh giá Shopee')
})

test('tin của bot / tin cũ hơn 10 phút → không chuyển', async () => {
  const t = moi()
  assert.equal((await t.goi(LAN, { bot: true })).isError, true)
  assert.equal((await t.goi(LAN, { id: SF(NOW - 11 * 60e3) })).isError, true)
  assert.equal(t.dang.length, 0)
})

test('[review #3] kênh ngoài #e-com/#ai-team/#bắp-team → không chuyển; cùng một tin chuyển 2 lần → chặn; tổng > 10/giờ → chặn', async () => {
  const t = moi()
  assert.equal((await t.goi(LAN, { kenh: '1506844985436274808' })).isError, true)
  const id = SF(NOW - 30e3)
  assert.ok(!(await t.goi(LAN, { id })).isError); assert.equal((await t.goi(LAN, { id })).isError, true)
  for (let i = 0; i < 9; i++) await t.goi(String(1234567890123450000n + BigInt(i)))
  assert.equal(t.dang.length, 10)
  assert.equal((await t.goi('1234567890123459999')).isError, true); assert.equal(t.dang.length, 10)
})

test('một người chuyển quá 3 yêu cầu trong 1 giờ → chặn (không spam tag anh Dũng)', async () => {
  const t = moi()
  for (let i = 0; i < 3; i++) assert.ok(!(await t.goi(LAN)).isError)
  const r = await t.goi(LAN); assert.equal(r.isError, true); assert.equal(t.dang.length, 3)
})

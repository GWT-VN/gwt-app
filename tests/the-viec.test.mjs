import { test } from 'node:test'
import assert from 'node:assert/strict'
import { theViec, goiThe, theBaoCao, MAU } from '../chay/api/the-viec.mjs'

const gioVN = (ms) => new Date(ms + 7 * 3600e3).toISOString()

test('theViec: tiêu đề [id] việc, link tin gốc, người làm hiện tag (không ping), hạn dd/mm', () => {
  const e = theViec({ id: 'v1', viec: 'giao máy', ai: 'Sơn', ai_ids: ['111'], han: '2026-11-22', tin: '10/5' }, { guild: '1', nhan: '🔴 QUÁ HẠN', mau: MAU.qua_han, chan: 'x' })
  assert.equal(e.title, '🔴 QUÁ HẠN · [v1] giao máy')
  assert.equal(e.url, 'https://discord.com/channels/1/10/5')
  assert.deepEqual(e.fields.map((f) => f.value), ['<@111>', '22/11'])
  assert.equal(e.color, MAU.qua_han)
  assert.equal(theViec({ id: 'v2', viec: 'a'.repeat(400), ai: '' }, { guild: '1' }).title.length, 256)
  assert.equal(theViec({ id: 'v2', viec: 'a', ai: '' }, { guild: '1' }).url, undefined)
})

test('goiThe: ≤ 10 thẻ mỗi tin, content chỉ ở tin đầu', () => {
  const p = goiThe(Array.from({ length: 23 }, (_, i) => ({ title: `t${i}` })), 'đầu')
  assert.deepEqual(p.map((x) => x.embeds.length), [10, 10, 3])
  assert.equal(p[0].content, 'đầu'); assert.equal(p[1].content, undefined)
})

test('theBaoCao: tin tóm tắt + mỗi kênh thẻ kênh, thẻ việc, thẻ ghi nhớ', () => {
  const tin = theBaoCao({ guild: '1', tu: 0, den: 3600e3, soKenh: 17, soTin: 3, chi: 0.004, gioVN, khongMoi: 16, khongDoc: ['#x (Discord 403)'], loiAI: [],
    ketQua: [{ id: '10', ten: 'sales-poe', quaHan: 1, bao: { viec_moi: [{ id: 'v1', ai: 'Sơn', viec: 'giao máy', han: '2026-11-22', tin: '10/5', can_xac_nhan: true }],
      viec_doi: [], viec_xong: [{ id: 'v0', viec: 'gọi khách', ai: 'Hiền', tin: '10/4' }], viec_huy: [], nho_moi: [{ noi_dung: 'giá lắp 300k', han: '', tin: '10/6' }], nho_bo: [],
      bo_qua: { so: 2, mau: ['ok anh'] } } }] })
  assert.match(tin[0].content, /17 kênh · 3 tin mới/)
  assert.match(tin[0].content, /#x \(Discord 403\)/)
  const [kenh, viec, xong, nho] = tin[1].embeds
  assert.equal(kenh.url, 'https://discord.com/channels/1/10')
  assert.match(kenh.description, /🔴 \*\*1\*\* quá hạn/)
  assert.match(kenh.footer.text, /"ok anh"/)
  assert.equal(viec.color, MAU.xac_nhan); assert.match(viec.fields[2].value, /Cần xác nhận/)
  assert.equal(xong.color, MAU.xong)
  assert.match(nho.description, /📌 giá lắp 300k · \[tin gốc\]\(https:\/\/discord\.com\/channels\/1\/10\/6\)/)
})

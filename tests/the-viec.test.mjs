import { test } from 'node:test'
import assert from 'node:assert/strict'
import { theViec, dongViec, goiThe, theBaoCao, MAU } from '../chay/api/the-viec.mjs'

const gioVN = (ms) => new Date(ms + 7 * 3600e3).toISOString()

test('theViec gọn: nhãn ở author, tiêu đề = việc (link tin gốc), một dòng người · hạn', () => {
  const e = theViec({ id: 'v1', viec: 'giao máy', ai: 'Sơn', ai_ids: ['111'], han: '2026-11-22', tin: '10/5' }, { guild: '1', nhan: '🔴 Quá hạn 2 ngày', mau: MAU.qua_han, chan: 'x' })
  assert.equal(e.author.name, '🔴 Quá hạn 2 ngày')
  assert.equal(e.title, 'giao máy')
  assert.equal(e.url, 'https://discord.com/channels/1/10/5')
  assert.equal(e.description, 'Sơn · hạn 22/11') // chỉ tên, không tag
  assert.equal(e.fields, undefined)
  assert.equal(theViec({ id: 'v2', viec: 'a', ai: 'Hiền' }, { guild: '1' }).description, 'Hiền · chưa có hạn')
  assert.equal(theViec({ id: 'v2', viec: 'a'.repeat(400), ai: '' }, { guild: '1' }).title.length, 256)
})

test('dongViec: chấm màu theo trạng thái, quá hạn / hôm nay / cần xác nhận, xong gạch ngang', () => {
  const o = { guild: '1', homNay: '2026-11-20' }
  assert.equal(dongViec({ viec: 'giao máy', ai: 'Sơn', han: '2026-11-19', tin: '10/5' }, o), '🔴 [giao máy](https://discord.com/channels/1/10/5) — Sơn · quá hạn 19/11')
  assert.ok(dongViec({ viec: 'x'.repeat(200), ai: 'S' }, o).length < 90)
  assert.match(dongViec({ viec: 'a', ai: 'X', han: '2026-11-20' }, o), /^🟠 .* · hạn 20\/11$/)
  assert.equal(dongViec({ viec: 'a', ai: 'X', can_xac_nhan: true }, o), '🟡 a — X')
  assert.equal(dongViec({ viec: 'a', ai: 'X' }, o), '🔵 a — X')
  assert.match(dongViec({ viec: 'a', ai: 'X', han: '2026-11-01' }, { ...o, loai: 'xong' }), /^✅ ~~a~~ — X$/)
})

test('goiThe: ≤ 10 thẻ mỗi tin, content chỉ ở tin đầu', () => {
  const p = goiThe(Array.from({ length: 23 }, (_, i) => ({ title: `t${i}` })), 'đầu')
  assert.deepEqual(p.map((x) => x.embeds.length), [10, 10, 3])
  assert.equal(p[0].content, 'đầu'); assert.equal(p[1].content, undefined)
})

test('theBaoCao gọn: một dòng tóm tắt, mỗi kênh một thẻ (việc từng dòng + ghi nhớ), kênh không có gì thì không có thẻ', () => {
  const rong = { viec_moi: [], viec_doi: [], viec_xong: [], viec_huy: [], nho_moi: [], nho_bo: [], bo_qua: { so: 4, mau: [] } }
  const tin = theBaoCao({ guild: '1', tu: 0, den: 3600e3, soKenh: 17, soTin: 3, chi: 0.004, gioVN, homNay: '2026-11-20', khongMoi: 16, khongDoc: ['#x (Discord 403)'], loiAI: [],
    ketQua: [{ id: '10', ten: 'sales-poe', soTin: 3, quaHan: 1, bao: { ...rong, viec_moi: [{ id: 'v1', ai: 'Sơn', viec: 'giao máy', han: '2026-11-19', tin: '10/5' }],
      viec_xong: [{ id: 'v0', viec: 'gọi khách', ai: 'Hiền' }], nho_moi: [{ noi_dung: 'giá lắp 300k', han: '', tin: '10/6' }], bo_qua: { so: 2, mau: ['ok'] } } },
    { id: '20', ten: 'kho', soTin: 4, quaHan: 0, bao: rong }] })
  assert.equal(tin.length, 1)
  assert.match(tin[0].content, /^📋 \*\*Nho đọc 17 kênh\*\* · .* · 3 tin mới · ~\$0\.004\n⚠️ Chưa đọc được: #x \(Discord 403\)$/)
  assert.equal(tin[0].embeds.length, 1)
  const [k] = tin[0].embeds
  assert.equal(k.title, '#sales-poe'); assert.equal(k.url, 'https://discord.com/channels/1/10'); assert.equal(k.color, MAU.qua_han)
  assert.equal(k.description.split('\n')[0], '🔴 [giao máy](https://discord.com/channels/1/10/5) — Sơn · quá hạn 19/11')
  assert.match(k.description, /✅ ~~gọi khách~~ — Hiền\n\n\*\*Ghi nhớ\*\*\n📌 giá lắp 300k · \[tin\]/)
  assert.equal(k.footer.text, '3 tin mới · 1 quá hạn')
})

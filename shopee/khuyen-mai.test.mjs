import test from 'node:test'
import assert from 'node:assert/strict'
import { capNhatKhuyenMai } from './khuyen-mai.mjs'

const now = Date.UTC(2026, 9, 5, 3, 0) // 10:00 05/10 VN
test('cập nhật khuyến mại theo yêu cầu: chạy script, báo giờ cập nhật', async () => {
  let chay = 0
  const r = await capNhatKhuyenMai({ chay: async () => { chay++; return 'OK: …/khuyen-mai.md | tháng [...]' }, now: () => now, lanCuoi: { ms: 0 } })
  assert.equal(chay, 1); assert.match(r.content[0].text, /Đã cập nhật bảng khuyến mại lúc 10:00 05\/10/)
})
test('cập nhật khuyến mại: vừa chạy < 2 phút thì không chạy lại', async () => {
  let chay = 0
  const lanCuoi = { ms: now - 60_000 }
  const r = await capNhatKhuyenMai({ chay: async () => { chay++ }, now: () => now, lanCuoi })
  assert.equal(chay, 0); assert.match(r.content[0].text, /vừa cập nhật/)
})
test('cập nhật khuyến mại lỗi → isError, nói rõ vẫn dùng bản cũ, không lộ token', async () => {
  const r = await capNhatKhuyenMai({ chay: async () => { throw new Error('invalid_grant refresh_token=ABCSECRET') }, now: () => now, lanCuoi: { ms: 0 } })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /bản cũ/); assert.ok(!r.content[0].text.includes('ABCSECRET'))
})


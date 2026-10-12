// admin/so-quy/ngay.test.mjs — ngày ghi sổ quỹ = ngày gửi tin theo giờ VN (trước đây cắt UTC: tin 06:30 VN ghi hôm trước).
import test from 'node:test'
import assert from 'node:assert/strict'
import { ngayTinVN } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'

test('06:30 sáng 12/10 giờ VN (23:30 UTC ngày 11) → 2026-10-12', () => assert.equal(ngayTinVN('2026-10-11T23:30:00.000000+00:00'), '2026-10-12'))
test('16:59 UTC = 23:59 VN cùng ngày; 17:00 UTC = 00:00 VN hôm sau', () => {
  assert.equal(ngayTinVN('2026-10-12T16:59:00+00:00'), '2026-10-12'); assert.equal(ngayTinVN('2026-10-12T17:00:00+00:00'), '2026-10-13')
})

// Mặc định khi ô ngày rỗng/rác = ngày HIỆN TẠI theo giờ VN (trước đây ngày UTC → 00:00–06:59 VN ra hôm trước).
import { toISO, toDMY } from '../bo-may/xet-duyet-chi-phi/books.mjs'
import { mock } from 'node:test'
test('toISO/toDMY mặc định theo giờ VN: 06:30 VN 12/10 (23:30 UTC ngày 11)', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 9, 11, 23, 30) })
  try {
    assert.equal(toISO(''), '2026-10-12'); assert.equal(toISO('rác'), '2026-10-12'); assert.equal(toDMY(undefined), '12/10/2026')
  } finally { mock.timers.reset() }
})

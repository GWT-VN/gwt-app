// admin/so-quy/ngay.test.mjs — ngày ghi sổ quỹ = ngày gửi tin theo giờ VN (trước đây cắt UTC: tin 06:30 VN ghi hôm trước).
import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { ngayTinVN, dungItem } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'
import { toISO, toDMY } from '../bo-may/xet-duyet-chi-phi/books.mjs'

test('06:30 sáng 12/10 giờ VN (23:30 UTC ngày 11) → 2026-10-12', () => assert.equal(ngayTinVN('2026-10-11T23:30:00.000000+00:00'), '2026-10-12'))
test('16:59 UTC = 23:59 VN cùng ngày; 17:00 UTC = 00:00 VN hôm sau', () => {
  assert.equal(ngayTinVN('2026-10-12T16:59:00+00:00'), '2026-10-12'); assert.equal(ngayTinVN('2026-10-12T17:00:00+00:00'), '2026-10-13')
})

// Ghim 2 chỗ `date:` trong dungItem (tin chính + tin được reply): quay lại slice UTC là đỏ.
test('dungItem: date của tin và của tin được reply theo giờ VN', () => {
  const ts = '2026-10-11T23:30:00+00:00'
  const m = { id: '2', content: 'chi 50k', timestamp: ts, message_reference: { message_id: '1' }, referenced_message: { id: '1', content: 'x', timestamp: ts } }
  const it = dungItem(m, '123', { name: 'k', book: 'b' })
  assert.equal(it.date, '2026-10-12'); assert.equal(it.refItem.date, '2026-10-12')
})

// Mặc định khi ô ngày rỗng/rác = ngày HIỆN TẠI theo giờ VN (trước đây ngày UTC → 00:00–06:59 VN ra hôm trước).
test('toISO/toDMY mặc định theo giờ VN: 06:30 VN 12/10 (23:30 UTC ngày 11)', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 9, 11, 23, 30) })
  try {
    assert.equal(toISO(''), '2026-10-12'); assert.equal(toISO('rác'), '2026-10-12'); assert.equal(toDMY(undefined), '12/10/2026')
  } finally { mock.timers.reset() }
})

// bots/xet-duyet-chi-phi/mirror-map.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rowToEntry, toISODate, toNum } from './mirror-map.mjs'

test('toISODate dd/MM/yyyy -> ISO', () => {
  assert.equal(toISODate('17/07/2026'), '2026-07-17')
  assert.equal(toISODate(''), null)
  assert.equal(toISODate('  '), null)
})
test('toNum', () => {
  assert.equal(toNum(300000), 300000)
  assert.equal(toNum('3.840.000'), 3840000)
  assert.equal(toNum(''), null)
  assert.equal(toNum('-300000'), -300000)
})
test('dòng CHI (Chị Hiền, không hoá đơn)', () => {
  const row = [1, '17/07/2026', 'Phí chuyển sơn', 'Chị Hiền', 'Không', '', 300000, -300000, '', '', 'https://drive/x', '', 'P260715']
  assert.deepEqual(rowToEntry(row, { fund: 'hien', book: 'tien_mat', sheetRow: 2 }), {
    fund: 'hien', book: 'tien_mat', seq: 1, entry_date: '2026-07-17', description: 'Phí chuyển sơn',
    person: 'Chị Hiền', has_invoice: 'Không', amount_in: null, amount_out: 300000, balance: -300000,
    refunded: null, refund_date: null, voucher_url: 'https://drive/x', invoice_url: null, note: 'P260715', sheet_row: 2,
  })
})
test('dòng THU', () => {
  const row = [2, '17/07/2026', '4 bình gas', 'Chị Hiền', '', 3840000, '', 3540000, '', '', 'https://d', '', '']
  const e = rowToEntry(row, { fund: 'hien', book: 'tien_mat', sheetRow: 3 })
  assert.equal(e.amount_in, 3840000); assert.equal(e.amount_out, null); assert.equal(e.balance, 3540000)
})
test('dòng rỗng -> null', () => {
  assert.equal(rowToEntry([], { fund: 'trang', book: 'so_quy', sheetRow: 5 }), null)
  assert.equal(rowToEntry(['', '', ''], { fund: 'trang', book: 'so_quy', sheetRow: 6 }), null)
})

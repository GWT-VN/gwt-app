import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { tachCodeTuUrl, linkCapQuyen } from './cap-quyen.mjs'

test('tách code + shop_id từ URL Shopee chuyển về', () => {
  assert.deepEqual(tachCodeTuUrl('https://www.gwt.vn/?code=abc123&shop_id=1254020613'), { code: 'abc123', shop_id: '1254020613' })
  assert.deepEqual(tachCodeTuUrl('  https://www.gwt.vn/path?shop_id=9&code=X  '), { code: 'X', shop_id: '9' })
})

test('URL thiếu code hoặc shop_id → lỗi rõ', () => {
  assert.throws(() => tachCodeTuUrl('https://www.gwt.vn/?shop_id=9'), /code/)
  assert.throws(() => tachCodeTuUrl('không phải url'), /URL/)
})

test('link cấp quyền ký PUBLIC, có redirect', () => {
  const u = new URL(linkCapQuyen({ host: 'https://h', partnerId: '5', partnerKey: 'K', redirect: 'https://www.gwt.vn', ts: 100 }))
  assert.equal(u.pathname, '/api/v2/shop/auth_partner')
  assert.equal(u.searchParams.get('redirect'), 'https://www.gwt.vn')
  assert.equal(u.searchParams.get('sign'), createHmac('sha256', 'K').update('5/api/v2/shop/auth_partner100').digest('hex'))
})

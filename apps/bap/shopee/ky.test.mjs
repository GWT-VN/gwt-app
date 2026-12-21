import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { kyHex, dungUrl } from './ky.mjs'

const hmac = (b, k) => createHmac('sha256', k).update(b).digest('hex')

test('kyHex = HMAC-SHA256 hex thường 64 ký tự', () => {
  const s = kyHex('2031603/api/v2/shop/auth_partner1700000000', 'KEY')
  assert.equal(s, hmac('2031603/api/v2/shop/auth_partner1700000000', 'KEY'))
  assert.match(s, /^[0-9a-f]{64}$/)
})

test('URL public: ký partner_id+path+ts, đủ tham số', () => {
  const u = new URL(dungUrl({ host: 'https://h', path: '/api/v2/auth/token/get', partnerId: '1', partnerKey: 'K', ts: 100, query: {} }))
  assert.equal(u.pathname, '/api/v2/auth/token/get')
  assert.equal(u.searchParams.get('partner_id'), '1')
  assert.equal(u.searchParams.get('timestamp'), '100')
  assert.equal(u.searchParams.get('sign'), hmac('1/api/v2/auth/token/get100', 'K'))
  assert.equal(u.searchParams.get('access_token'), null)
})

test('URL shop: ký thêm access_token+shop_id, encode query', () => {
  const u = new URL(dungUrl({ host: 'https://h', path: '/api/v2/order/get_order_list', partnerId: '1', partnerKey: 'K', ts: 100,
    token: 'AT', shopId: '99', query: { order_sn_list: 'A,B', cursor: 'x y' } }))
  assert.equal(u.searchParams.get('sign'), hmac('1/api/v2/order/get_order_list100AT99', 'K'))
  assert.equal(u.searchParams.get('access_token'), 'AT')
  assert.equal(u.searchParams.get('shop_id'), '99')
  assert.equal(u.searchParams.get('order_sn_list'), 'A,B')
  assert.equal(u.searchParams.get('cursor'), 'x y')
})

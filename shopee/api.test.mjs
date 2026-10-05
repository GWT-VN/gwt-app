import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ghiBiMat, docBiMat } from './token.mjs'
import { taoKhach } from './api.mjs'

const NOW = 1_800_000_000_000
function dung({ accessHetHan = NOW / 1000 + 3600, router }) {
  const d = mkdtempSync(join(tmpdir(), 'shopee-api-'))
  const p = join(d, 'bm.json')
  ghiBiMat(p, { partner_id: '7', partner_key: 'K', shop_id: '9', access_token: 'AT', refresh_token: 'RT', access_het_han: accessHetHan })
  const goi = []
  const fetch = async (url, init = {}) => {
    const u = new URL(url); goi.push({ path: u.pathname, q: Object.fromEntries(u.searchParams), body: init.body ? JSON.parse(init.body) : null, method: init.method || 'GET' })
    const r = router(u.pathname, Object.fromEntries(u.searchParams), init)
    return new Response(JSON.stringify(r.body ?? r), { status: r.status ?? 200 })
  }
  return { khach: taoKhach({ biMatPath: p, lockPath: join(d, 'l'), fetch, now: () => NOW, host: 'https://h' }), goi, p }
}

test('30 ngày → 2 cửa sổ ≤ 15 ngày, đi hết cursor, bỏ trùng', async () => {
  const { khach, goi } = dung({ router: (path, q) => {
    if (q.cursor === 'c2') return { error: '', response: { order_list: [{ order_sn: 'B' }, { order_sn: 'A' }], more: false } }
    return { error: '', response: { order_list: [{ order_sn: 'A' }], more: q.time_from === String(NOW / 1000 - 30 * 86400), next_cursor: 'c2' } }
  } })
  const sns = await khach.listOrderSns(NOW / 1000 - 30 * 86400, NOW / 1000)
  assert.deepEqual(sns.sort(), ['A', 'B'])
  const lan = goi.filter((g) => g.path === '/api/v2/order/get_order_list')
  assert.equal(lan.filter((g) => !g.q.cursor).length, 2)
  for (const g of lan) {
    assert.ok(Number(g.q.time_to) - Number(g.q.time_from) <= 15 * 86400)
    assert.equal(g.q.time_range_field, 'create_time'); assert.equal(g.q.access_token, 'AT'); assert.equal(g.q.shop_id, '9')
  }
})

test('chi tiết 120 mã → 3 lô ≤ 50, xin item_list,package_list,pay_time', async () => {
  const { khach, goi } = dung({ router: (path, q) => ({ error: '', response: { order_list: q.order_sn_list.split(',').map((s) => ({ order_sn: s })) } }) })
  const sns = Array.from({ length: 120 }, (_, i) => `S${i}`)
  const ds = await khach.orderDetails(sns)
  assert.equal(ds.length, 120)
  const lan = goi.filter((g) => g.path === '/api/v2/order/get_order_detail')
  assert.deepEqual(lan.map((g) => g.q.order_sn_list.split(',').length), [50, 50, 20])
  assert.equal(lan[0].q.response_optional_fields, 'item_list,package_list,pay_time')
})

test('Shopee trả error → ném lỗi có mã', async () => {
  const { khach } = dung({ router: () => ({ error: 'error_auth', message: 'Invalid access_token' }) })
  await assert.rejects(khach.goi('/api/v2/shop/get_shop_info'), /error_auth.*Invalid access_token/)
})

test('access hết hạn → tự làm mới bằng access_token/get ký PUBLIC, body số', async () => {
  const { khach, goi, p } = dung({ accessHetHan: 0, router: (path) => path === '/api/v2/auth/access_token/get'
    ? { error: '', access_token: 'AT2', refresh_token: 'RT2', expire_in: 14400 } : { error: '', response: { shop_name: 'GWT' } } })
  await khach.goi('/api/v2/shop/get_shop_info')
  const r = goi.find((g) => g.path === '/api/v2/auth/access_token/get')
  assert.equal(r.method, 'POST'); assert.deepEqual(r.body, { refresh_token: 'RT', shop_id: 9, partner_id: 7 })
  assert.equal(r.q.access_token, undefined)
  assert.equal(goi.at(-1).q.access_token, 'AT2'); assert.equal(docBiMat(p).refresh_token, 'RT2')
})

test('[review #2] mã vận đơn qua logistics/get_tracking_number (GET, cấp shop)', async () => {
  const { khach, goi } = dung({ router: (path, q) => path === '/api/v2/logistics/get_tracking_number'
    ? { error: '', response: { tracking_number: q.package_number ? 'VD-GOI' : 'VD123' } } : { error: '' } })
  assert.equal(await khach.trackingNumber('SN1'), 'VD123')
  assert.equal(await khach.trackingNumber('SN1', 'PKG1'), 'VD-GOI')
  const g = goi.find((x) => x.path === '/api/v2/logistics/get_tracking_number')
  assert.equal(g.method, 'GET'); assert.equal(g.q.order_sn, 'SN1'); assert.equal(g.q.access_token, 'AT')
})

test('[review #5] goiVoi: gọi public bằng bí mật trong bộ nhớ, không đọc file', async () => {
  const { khach } = dung({ router: () => ({ error: '', access_token: 'X', refresh_token: 'Y' }) })
  const r = await khach.goiVoi({ partner_id: '55', partner_key: 'K2', shop_id: '9' }, '/api/v2/auth/token/get', { body: { code: 'c' } })
  assert.equal(r.access_token, 'X')
})

test('[review #3] mọi lời gọi Shopee có hạn giờ (AbortSignal)', async () => {
  let sig
  const d = mkdtempSync(join(tmpdir(), 'shopee-api-')), p = join(d, 'bm.json')
  ghiBiMat(p, { partner_id: '7', partner_key: 'K', shop_id: '9', access_token: 'AT', refresh_token: 'RT', access_het_han: NOW / 1000 + 3600 })
  const khach = taoKhach({ biMatPath: p, lockPath: join(d, 'l'), now: () => NOW, host: 'https://h',
    fetch: async (u, init) => { sig = init.signal; return new Response('{"error":""}') } })
  await khach.goi('/api/v2/shop/get_shop_info')
  assert.ok(sig instanceof AbortSignal)
})

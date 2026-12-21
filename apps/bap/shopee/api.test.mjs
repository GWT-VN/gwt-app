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

test('chi tiết 120 mã → 3 lô ≤ 50, xin item_list,package_list,pay_time + trường vận chuyển/huỷ', async () => {
  const { khach, goi } = dung({ router: (path, q) => ({ error: '', response: { order_list: q.order_sn_list.split(',').map((s) => ({ order_sn: s })) } }) })
  const sns = Array.from({ length: 120 }, (_, i) => `S${i}`)
  const ds = await khach.orderDetails(sns)
  assert.equal(ds.length, 120)
  const lan = goi.filter((g) => g.path === '/api/v2/order/get_order_detail')
  assert.deepEqual(lan.map((g) => g.q.order_sn_list.split(',').length), [50, 50, 20])
  assert.equal(lan[0].q.response_optional_fields, 'item_list,package_list,pay_time,pickup_done_time,shipping_carrier,cancel_by,cancel_reason,buyer_cancel_reason,edt')
})

test('hành trình đơn: logistics/get_tracking_info (GET), trả tracking_info; trả hàng: returns/get_return_list 15 ngày qua', async () => {
  const { khach, goi } = dung({ router: (path) => path === '/api/v2/logistics/get_tracking_info'
    ? { error: '', response: { tracking_info: [{ update_time: 1, description: 'Đang giao hàng', logistics_status: 'PICKED_UP' }] } }
    : { error: '', response: { return: [{ return_sn: 'R1', order_sn: 'SN1', reason: 'DAMAGED', text_reason: 'Hàng lỗi' }], more: false } } })
  assert.deepEqual((await khach.hanhTrinh('SN1', 'PKG1')).map((x) => x.description), ['Đang giao hàng'])
  const g = goi.find((x) => x.path === '/api/v2/logistics/get_tracking_info')
  assert.equal(g.method, 'GET'); assert.equal(g.q.order_sn, 'SN1'); assert.equal(g.q.package_number, 'PKG1')
  assert.deepEqual((await khach.dsTraHang()).map((x) => x.return_sn), ['R1'])
  const r = goi.find((x) => x.path === '/api/v2/returns/get_return_list')
  assert.equal(Number(r.q.create_time_to) - Number(r.q.create_time_from), 15 * 86400)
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

test('[2026-11-17] GET quá hạn giờ → thử lại đúng 1 lần (mỗi lần signal riêng); POST không thử lại', async () => {
  const d = mkdtempSync(join(tmpdir(), 'shopee-api-')), p = join(d, 'bm.json')
  ghiBiMat(p, { partner_id: '7', partner_key: 'K', shop_id: '9', access_token: 'AT', refresh_token: 'RT', access_het_han: NOW / 1000 + 3600 })
  const quaHan = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError')
  const dung1 = (soLoi) => {
    const goi = []
    const khach = taoKhach({ biMatPath: p, lockPath: join(d, 'l'), now: () => NOW, host: 'https://h',
      fetch: async (u, init) => { goi.push(init); if (goi.length <= soLoi) throw quaHan(); return new Response('{"error":"","ok":1}') } })
    return { khach, goi }
  }
  let x = dung1(1)
  assert.equal((await x.khach.goi('/api/v2/shop/get_shop_info')).ok, 1)
  assert.equal(x.goi.length, 2); assert.notEqual(x.goi[0].signal, x.goi[1].signal)
  x = dung1(1)
  await assert.rejects(x.khach.goi('/api/v2/product/update_price', { body: { a: 1 } }), { name: 'TimeoutError' })
  assert.equal(x.goi.length, 1)
  x = dung1(2)
  await assert.rejects(x.khach.goi('/api/v2/shop/get_shop_info'), { name: 'TimeoutError' })
  assert.equal(x.goi.length, 2)
})

// ── Ghi (2026-10-06): đúng đường dẫn + body; lỗi TỪNG PHẦN (failure_list/error_list) phải ném, không coi là thành công ──
import { khongLoi, chuanSanPham } from './api.mjs'
test('ghiGia / ghiTon: POST đúng API, body theo model_id + kho', async () => {
  const { khach, goi } = dung({ router: () => ({ error: '', response: { success_list: [], failure_list: [] } }) })
  await khach.ghiGia(5, [{ model_id: 0, gia: 5990000 }])
  await khach.ghiTon(5, [{ model_id: 21, ton: 10, location_id: 'VNZ' }])
  assert.deepEqual(goi.map((g) => [g.method, g.path]), [['POST', '/api/v2/product/update_price'], ['POST', '/api/v2/product/update_stock']])
  assert.deepEqual(goi[0].body, { item_id: 5, price_list: [{ model_id: 0, original_price: 5990000 }] })
  assert.deepEqual(goi[1].body, { item_id: 5, stock_list: [{ model_id: 21, seller_stock: [{ location_id: 'VNZ', stock: 10 }] }] })
})
test('khongLoi: failure_list / error_list có mục → ném lỗi kèm lý do', () => {
  assert.throws(() => khongLoi({ response: { failure_list: [{ model_id: 1, failed_reason: 'price too low' }] } }), /price too low/)
  assert.throws(() => khongLoi({ response: { error_list: [{ item_id: 1, fail_message: 'item in other promotion' }] } }), /other promotion/)
  assert.deepEqual(khongLoi({ response: { failure_list: [] } }), { failure_list: [] })
})
test('chuanSanPham: không phân loại → model_id 0; mô tả có ảnh → chiChu false', () => {
  const p = chuanSanPham({ item_id: 1, item_name: 'A', has_model: false, price_info: [{ original_price: 100000, current_price: 90000 }],
    stock_info_v2: { seller_stock: [{ location_id: 'VNZ', stock: 3 }] }, description_info: { extended_description: { field_list: [{ field_type: 'text', text: 'x' }, { field_type: 'image' }] } } })
  assert.deepEqual(p.phan_loai, [{ model_id: 0, ten: '', sku: '', gia: 100000, gia_hien: 90000, ton: 3, kho: 'VNZ' }])
  assert.equal(p.mo_ta.chiChu, false)
})

test('[M1] giảm giá: nhiều phân loại cùng sản phẩm gộp vào MỘT item_id', async () => {
  const { khach, goi } = dung({ router: () => ({ error: '', response: { error_list: [] } }) })
  await khach.ghiThemSpGiamGia(9, [{ item_id: 2, model_id: 21, gia_giam: 4000000 }, { item_id: 2, model_id: 22, gia_giam: 2500000 }, { item_id: 1, model_id: 0, gia_giam: 5990000 }])
  assert.deepEqual(goi[0].body.item_list, [
    { item_id: 2, purchase_limit: 0, model_list: [{ model_id: 21, model_promotion_price: 4000000 }, { model_id: 22, model_promotion_price: 2500000 }] },
    { item_id: 1, purchase_limit: 0, item_promotion_price: 5990000 }])
})
test('[M2] lỗi từng đơn của API phiếu (result_list[].fail_error) → ném', () => {
  assert.throws(() => khongLoi({ response: { result_list: [{ order_sn: 'A', fail_error: 'logistics.order_status_error', fail_message: 'not shipped' }] } }), /not shipped/)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { choPhep, mocNgay, kiemTrang, ketUrl, gioiHan, LoiDangNhap, LoiEton } from './hcm-doc.mjs'

test('choPhep: whitelist fail-closed', () => {
  const ok = [['GET', 'https://ccp.eton.vn/Product/CreateSingle'], ['OPTIONS', 'https://ccp.eton.vn/x'],
    ['POST', 'https://ccp.eton.vn/Report/GetReportInventoryInboundAndOutbound'], ['POST', 'https://ccp.eton.vn/Report/AllWarehouses?a=1'],
    ['POST', 'https://idp.eton.vn/login?signin=abc'], ['POST', 'https://ccp.eton.vn/signin-oidc'], ['POST', 'https://ccp.eton.vn/reportHub/negotiate']]
  for (const [m, u] of ok) assert.equal(choPhep(m, u), true, `${m} ${u}`)
  const no = [['POST', 'https://ccp.eton.vn/SaleOrder/Cancel'], ['POST', 'https://ccp.eton.vn/Report/GetInventoryReport'],
    ['PUT', 'https://ccp.eton.vn/x'], ['DELETE', 'https://ccp.eton.vn/x'], ['POST', 'https://idp.eton.vn/csp/report'], ['POST', 'https://evil.com/Report/AllWarehouses']]
  for (const [m, u] of no) assert.equal(choPhep(m, u), false, `${m} ${u}`)
})

test('mocNgay: 00:00 giờ VN → UTC', () => {
  assert.equal(mocNgay('2026-11-25'), '2026-11-24T17:00:00.000Z')
  assert.equal(mocNgay('2026-01-01'), '2025-12-31T17:00:00.000Z')
})

test('kiemTrang', () => {
  assert.throws(() => kiemTrang('<html>'), LoiDangNhap)
  assert.throws(() => kiemTrang('null'), LoiEton)
  assert.throws(() => kiemTrang('{}'), LoiEton)
  assert.throws(() => kiemTrang('{"HasError":true,"ErrorMessages":["x"],"Items":[]}'), LoiEton)
  assert.deepEqual(kiemTrang('{"Items":[1],"TotalPages":1}').Items, [1])
})

test('ketUrl: trang báo cáo ok, login idp đăng nhập, bước chuyển OIDC chờ tiếp', () => {
  assert.equal(ketUrl('https://ccp.eton.vn/Report/ReportInventoryInboundAndOutbound'), 'ok')
  assert.equal(ketUrl('https://ccp.eton.vn/Report/ReportInventoryInboundAndOutbound?x=1'), 'ok')
  assert.equal(ketUrl('https://idp.eton.vn/login?signin=x'), 'dang_nhap')
  assert.equal(ketUrl('https://idp.eton.vn/connect/authorize/callback?client_id=a'), null)
  assert.equal(ketUrl('https://idp.eton.vn/connect/authorize?client_id=a'), null)
  assert.equal(ketUrl('https://ccp.eton.vn/signin-oidc'), null)
})

test('gioiHan: treo → LoiEton; xong kịp → giá trị', async () => {
  await assert.rejects(gioiHan(new Promise(() => {}), 20, 'treo'), (e) => e instanceof LoiEton && e.message === 'treo')
  assert.equal(await gioiHan(Promise.resolve(7), 1000, 'x'), 7)
})

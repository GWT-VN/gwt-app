import { test } from 'node:test'
import assert from 'node:assert/strict'
import { choPhep, mocNgay, kiemTrang, LoiDangNhap, LoiEton } from './hcm-doc.mjs'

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

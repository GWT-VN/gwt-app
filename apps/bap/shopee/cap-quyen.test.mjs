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

import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ghiBiMat } from './token.mjs'
import { capQuyen } from './cap-quyen.mjs'
const vao = { partner_id: '5', partner_key: 'KEY', partner_key_het_han: '2027-01-01', code: 'C', shop_id: '1254020613' }
const cho = () => { const d = mkdtempSync(join(tmpdir(), 'cq-')); return { biMatPath: join(d, 'bm.json'), lockPath: join(d, 'l') } }

test('[review #6] shop khác shop GWT → dừng, không đổi code, không ghi file', async () => {
  const c = cho(); let goi = 0
  await assert.rejects(capQuyen({ ...vao, shop_id: '999', ...c, khach: { goiVoi: async () => { goi++ } } }), /1254020613/)
  assert.equal(goi, 0)
})

test('[review #5] đổi code lỗi → token ĐANG CHẠY còn nguyên', async () => {
  const c = cho(); ghiBiMat(c.biMatPath, { partner_id: '5', access_token: 'CU', refresh_token: 'RT_CU' })
  await assert.rejects(capQuyen({ ...vao, ...c, khach: { goiVoi: async () => { throw new Error('Shopee lỗi [error_auth] code used') } } }), /code used/)
  assert.equal(JSON.parse(readFileSync(c.biMatPath, 'utf8')).refresh_token, 'RT_CU')
})

test('đổi code OK → ghi đủ trường, ký bằng key vừa nhập (trong bộ nhớ)', async () => {
  const c = cho(); let bmDung
  const r = await capQuyen({ ...vao, ...c, now: () => 1_800_000_000_000, khach: { goiVoi: async (bm, path, { body }) => {
    bmDung = bm; assert.equal(path, '/api/v2/auth/token/get'); assert.deepEqual(body, { code: 'C', shop_id: 1254020613, partner_id: 5 })
    return { access_token: 'A', refresh_token: 'R', expire_in: 14400 } } } })
  assert.equal(bmDung.partner_key, 'KEY')
  const f = JSON.parse(readFileSync(c.biMatPath, 'utf8'))
  assert.equal(f.refresh_token, 'R'); assert.equal(f.partner_key_het_han, '2027-01-01'); assert.equal(f.access_het_han, 1_800_000_000 + 14400)
  assert.equal(r.shop_id, '1254020613')
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, statSync, mkdirSync, utimesSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { docBiMat, ghiBiMat, layAccessToken, voiKhoa } from './token.mjs'

const thuMuc = () => mkdtempSync(join(tmpdir(), 'shopee-tk-'))
const NOW = 1_800_000_000_000
const bm = (accessHetHanS) => ({ partner_id: '1', partner_key: 'K', shop_id: '9', access_token: 'AT_CU', refresh_token: 'RT_CU', access_het_han: accessHetHanS })

test('ghiBiMat: đọc lại đúng, quyền 600', () => {
  const d = thuMuc(), p = join(d, 'bm.json')
  ghiBiMat(p, { a: 1 })
  assert.deepEqual(docBiMat(p), { a: 1 })
  assert.equal(statSync(p).mode & 0o777, 0o600)
})

test('access còn ≥ 10 phút → trả luôn, không làm mới', async () => {
  const d = thuMuc(), p = join(d, 'bm.json')
  ghiBiMat(p, bm(NOW / 1000 + 3600))
  let goi = 0
  const t = await layAccessToken({ path: p, lockPath: join(d, 'l'), now: () => NOW, lamMoi: async () => { goi++ } })
  assert.equal(t.access_token, 'AT_CU'); assert.equal(goi, 0)
})

test('hết hạn → làm mới 1 lần, lưu refresh_token MỚI (Shopee xoay refresh_token)', async () => {
  const d = thuMuc(), p = join(d, 'bm.json')
  ghiBiMat(p, bm(NOW / 1000 + 60))
  let goi = 0
  const t = await layAccessToken({ path: p, lockPath: join(d, 'l'), now: () => NOW,
    lamMoi: async (rt, shop) => { goi++; assert.equal(rt, 'RT_CU'); assert.equal(shop, '9'); return { access_token: 'AT_MOI', refresh_token: 'RT_MOI', expire_in: 14400 } } })
  assert.equal(goi, 1); assert.equal(t.access_token, 'AT_MOI')
  const f = docBiMat(p)
  assert.equal(f.refresh_token, 'RT_MOI'); assert.equal(f.access_het_han, NOW / 1000 + 14400)
  assert.ok(f.refresh_het_han > NOW / 1000 + 29 * 86400)
})

test('HAI lời gọi song song cùng hết hạn → chỉ làm mới 1 lần, bên kia đọc token mới', async () => {
  const d = thuMuc(), p = join(d, 'bm.json')
  ghiBiMat(p, bm(NOW / 1000))
  let goi = 0
  const lamMoi = async () => { goi++; await new Promise((r) => setTimeout(r, 50)); return { access_token: 'AT_MOI', refresh_token: 'RT_MOI', expire_in: 14400 } }
  const o = { path: p, lockPath: join(d, 'l'), now: () => NOW, lamMoi }
  const [a, b] = await Promise.all([layAccessToken(o), layAccessToken(o)])
  assert.equal(goi, 1)
  assert.equal(a.access_token, 'AT_MOI'); assert.equal(b.access_token, 'AT_MOI')
})

test('khoá cũ quá 60 giây (tiến trình chết giữa chừng) → được gỡ', async () => {
  const d = thuMuc(), l = join(d, 'l')
  mkdirSync(l); const cu = new Date(Date.now() - 120_000); utimesSync(l, cu, cu)
  const kq = await voiKhoa(l, async () => 'xong')
  assert.equal(kq, 'xong'); assert.equal(existsSync(l), false)
})

test('làm mới lỗi → khoá vẫn được trả, lỗi nổi lên', async () => {
  const d = thuMuc(), p = join(d, 'bm.json'), l = join(d, 'l')
  ghiBiMat(p, bm(0))
  await assert.rejects(layAccessToken({ path: p, lockPath: l, now: () => NOW, lamMoi: async () => { throw new Error('error_auth') } }), /error_auth/)
  assert.equal(existsSync(l), false)
})

// node --test shopee/duyet.test.mjs : khoá file kho bản chờ dùng chung giữa MCP và bản tin (review 2026-10-10 #1).
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, utimesSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { khoFile } from './duyet.mjs'
import { taoThu, DUNG } from './thu-duyet.mjs'

test('khoá đang giữ (tiến trình khác đang ghi) → chờ rồi báo bận, KHÔNG ghi đè', () => {
  const p = join(mkdtempSync(join(tmpdir(), 'kho-')), 'k.json')
  const k = khoFile(p, { choKhoaMs: 100 })
  k.sua((b) => { b.A = 1 })
  writeFileSync(`${p}.khoa`, '')
  assert.throws(() => k.sua((b) => { b.B = 1 }), /bận/)
  assert.deepEqual(k.doc(), { A: 1 })
})

test('khoá bỏ quên (tiến trình chết giữa chừng, > 15 giây) → lấy lại được; ghi xong nhả khoá, không để file tạm', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kho-')), p = join(dir, 'k.json')
  const k = khoFile(p, { choKhoaMs: 100 })
  writeFileSync(`${p}.khoa`, ''); const cu = (Date.now() - 60e3) / 1000; utimesSync(`${p}.khoa`, cu, cu)
  assert.equal(k.sua((b) => { b.A = 1; return 'ok' }), 'ok')
  assert.deepEqual(k.doc(), { A: 1 }); assert.ok(!existsSync(`${p}.khoa`))
  assert.deepEqual(readdirSync(dir), ['k.json'])
})

test('[an toàn] bản xem trước dài hơn 1 tin Discord → TỪ CHỐI, bảo chia nhỏ; KHÔNG cắt bớt rồi cho xác nhận', async () => {
  const thaoTac = { dai: async (t) => ({ moc: null, mo_ta: 'x'.repeat(t.n), canh_bao: [], docMoc: async () => null, chay: async () => '' }) }
  const t = taoThu({ thaoTac })
  const r = await t.deXuat(DUNG, { loai: 'dai', n: 2500 })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /quá dài/); assert.equal(t.dang.length, 0)
  assert.ok(!(await t.deXuat(DUNG, { loai: 'dai', n: 1500 })).isError); assert.equal(t.dang.length, 1)
})

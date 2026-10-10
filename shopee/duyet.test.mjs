// node --test shopee/duyet.test.mjs : khoá file kho bản chờ dùng chung giữa MCP và bản tin (review 2026-10-10 #1).
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, utimesSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { khoFile } from './duyet.mjs'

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

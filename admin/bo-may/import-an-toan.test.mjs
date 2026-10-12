// admin/bo-may/import-an-toan.test.mjs — import bộ máy như thư viện (MCP) không được thoát process hay đổi cwd.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const DIR = fileURLToPath(new URL('.', import.meta.url))
const chay = (code) => spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: '/tmp', env: { PATH: process.env.PATH }, encoding: 'utf8' })

test('import scanner + report khi THIẾU token: không exit, không gửi gì, không đổi cwd', () => {
  const r = chay(`const a = process.cwd(); await import('${DIR}xet-duyet-chi-phi/scanner.mjs'); await import('${DIR}xet-duyet-chi-phi/report.mjs'); console.log(process.cwd() === a ? 'GIU' : 'DOI')`)
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /GIU/)
})

test('import chamcong khi thiếu env: không exit', () => {
  const r = chay(`await import('${DIR}cham-cong/chamcong.mjs'); console.log('OK')`)
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /OK/)
})

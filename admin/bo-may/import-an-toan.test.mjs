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

test('import lib/discord.mjs (mot-tin chấm công dùng chuanHoaTin): không chạy CLI — không in, không exit; chạy trực tiếp vẫn là CLI', () => {
  const r = chay(`const m = await import('${DIR}lib/discord.mjs'); process.stdout.write(typeof m.chuanHoaTin)`)
  assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout, 'function'); assert.equal(r.stderr, '')
  const cli = spawnSync(process.execPath, [`${DIR}lib/discord.mjs`, 'fetch-new', 'none'], { cwd: '/tmp', env: { PATH: process.env.PATH }, encoding: 'utf8' })
  assert.equal(cli.status, 1); assert.equal(cli.stdout, ''); assert.deepEqual(JSON.parse(cli.stderr), { error: 'Thiếu DISCORD_BOT_TOKEN' })
})

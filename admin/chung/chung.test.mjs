// admin/chung/chung.test.mjs — khoá ghi chung (MCP + launchd), nạp bí mật, DM.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { voiKhoa } from './khoa.mjs'
import { napBiMat } from './bi-mat.mjs'
import { dmDung } from './dm.mjs'

test('voiKhoa: hai việc không xen nhau; nhả khoá kể cả khi lỗi', async () => {
  const k = join(mkdtempSync(join(tmpdir(), 'k-')), 'khoa'), thu = []
  const viec = (ten) => voiKhoa(k, async () => { thu.push(`${ten}1`); await new Promise((r) => setTimeout(r, 30)); thu.push(`${ten}2`) })
  await Promise.all([viec('a'), viec('b')])
  assert.ok(['a1,a2,b1,b2', 'b1,b2,a1,a2'].includes(thu.join(',')), thu.join(','))
  await assert.rejects(voiKhoa(k, async () => { throw new Error('x') })); assert.ok(!existsSync(k))
})
test('voiKhoa: khoá bỏ quên quá hạn → lấy lại; khoá mới → hết giờ chờ thì báo bận', async () => {
  const d = mkdtempSync(join(tmpdir(), 'k-')), k = join(d, 'khoa')
  mkdirSync(k); const cu = (Date.now() - 30 * 60e3) / 1000; utimesSync(k, cu, cu)
  assert.equal(await voiKhoa(k, async () => 'ok', { choMs: 200 }), 'ok')
  mkdirSync(k); await assert.rejects(voiKhoa(k, async () => 1, { choMs: 200 }), /bận/)
})
test('napBiMat: đọc KEY=VALUE, bỏ comment, không đè env có sẵn, token Discord từ file riêng', () => {
  const d = mkdtempSync(join(tmpdir(), 'b-'))
  writeFileSync(join(d, 'admin.env'), '# x\nSUPABASE_URL=https://a\nREPORT_RECIPIENTS=1,2\n')
  writeFileSync(join(d, '.env'), 'DISCORD_BOT_TOKEN=tok\n')
  const env = { REPORT_RECIPIENTS: 'giu' }
  napBiMat({ fileEnv: join(d, 'admin.env'), fileDiscord: join(d, '.env'), env })
  assert.deepEqual(env, { REPORT_RECIPIENTS: 'giu', SUPABASE_URL: 'https://a', DISCORD_BOT_TOKEN: 'tok' })
})

// dmDung — fetch giả, ghi lại từng lượt gọi
const gia = (...phanHoi) => {
  const calls = []
  const fetch = async (url, init) => { calls.push({ url, init }); const p = phanHoi[calls.length - 1] ?? { ok: true, json: {} }; return { ok: p.ok, json: async () => p.json } }
  return { calls, fetch }
}
const ENV = { DISCORD_BOT_TOKEN: 'tok-bi-mat', DUNG_USER_ID: '999' }

test('dmDung: thành công → true, đúng 2 lượt gọi, không @mention, cắt 1990 ký tự', async () => {
  const { calls, fetch } = gia({ ok: true, json: { id: 'kenh1' } }, { ok: true, json: {} })
  assert.equal(await dmDung('x'.repeat(3000), { env: ENV, fetch }), true)
  assert.equal(calls.length, 2)
  assert.ok(calls[1].url.endsWith('/channels/kenh1/messages'))
  const body = JSON.parse(calls[1].init.body)
  assert.deepEqual(body.allowed_mentions.parse, [])
  assert.equal(body.content.length, 1990)
})
test('dmDung: lượt 1 trả 403 → false, chỉ 1 lượt gọi (không đăng vào channels/undefined)', async () => {
  const { calls, fetch } = gia({ ok: false, json: { message: 'Missing Access' } })
  assert.equal(await dmDung('chào', { env: ENV, fetch }), false)
  assert.equal(calls.length, 1)
})
test('dmDung: thiếu env → false, 0 lượt gọi', async () => {
  for (const env of [{}, { DISCORD_BOT_TOKEN: 't' }, { DUNG_USER_ID: '1' }]) {
    const { calls, fetch } = gia()
    assert.equal(await dmDung('chào', { env, fetch }), false)
    assert.equal(calls.length, 0)
  }
})
test('dmDung: thiếu ch.id, lượt 2 lỗi, hoặc fetch ném → false', async () => {
  let g = gia({ ok: true, json: {} })
  assert.equal(await dmDung('c', { env: ENV, fetch: g.fetch }), false); assert.equal(g.calls.length, 1)
  g = gia({ ok: true, json: { id: 'k' } }, { ok: false, json: {} })
  assert.equal(await dmDung('c', { env: ENV, fetch: g.fetch }), false); assert.equal(g.calls.length, 2)
  assert.equal(await dmDung('c', { env: ENV, fetch: async () => { throw new Error('mạng') } }), false)
})

test('discord (final M5): thiếu DISCORD_BOT_TOKEN → mọi lệnh REST báo lỗi rõ TRƯỚC khi fetch', async () => {
  const cu = process.env.DISCORD_BOT_TOKEN, cuFetch = globalThis.fetch, goi = []
  delete process.env.DISCORD_BOT_TOKEN
  globalThis.fetch = async (u) => { goi.push(String(u)); return new Response('{}', { status: 401 }) }
  try {
    const d = await import('./discord.mjs')
    const K = '1524362634768547851', M = '1600000000000000001'
    for (const [ten, chay] of [['layTin', () => d.layTin(K, M)], ['layGanDay', () => d.layGanDay(K)], ['lanCan', () => d.lanCan(K, M)],
      ['react', () => d.react(K, M, '✅')], ['unreact', () => d.unreact(K, M, '✅')], ['reply', () => d.reply(K, M, 'x')], ['xoa', () => d.xoa(K, M)]])
      await assert.rejects(chay(), /thiếu DISCORD_BOT_TOKEN — kiểm ~\/\.claude\/channels\/discord-admin\/\.env/, ten)
    assert.deepEqual(goi, [])
  } finally { globalThis.fetch = cuFetch; if (cu === undefined) delete process.env.DISCORD_BOT_TOKEN; else process.env.DISCORD_BOT_TOKEN = cu }
})

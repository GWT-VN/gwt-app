// admin/chung/kiem-quyen.test.mjs — kiểm quyền đọc 4 kênh mỗi giờ: ✗ CHỈ cho kênh hỏng; chỉ GET, không DM ai (DM do chay-dinh-ky.sh → dm-loi → anh Dũng).
import test from 'node:test'
import assert from 'node:assert/strict'
const { kiemQuyen } = await import('./kiem-quyen.mjs')
const { kenhTheoDoi } = await import('./nghe-sua.mjs')
const KCC = '1500000000000000000'

test('kiemQuyen: GET limit=1 cho cả 4 kênh; ✗ chỉ kênh không 200 (tên kênh + HTTP), lỗi mạng cũng ✗; không id/token', async () => {
  const env = { DISCORD_BOT_TOKEN: 'tok-gia', ATTENDANCE_CHANNEL_ID: KCC }
  const ds = kenhTheoDoi(env), mat = ds.find((k) => k.ten === 'sổ-chi-chị-hiền').id, goi = [], log = []
  const fetch = async (u, o) => {
    goi.push({ u: String(u), m: o?.method ?? 'GET', auth: o?.headers?.Authorization })
    if (String(u).includes(mat)) return new Response('{}', { status: 403 })
    if (String(u).includes(KCC)) throw new Error('fetch failed')
    return new Response('[]', { status: 200 })
  }
  await kiemQuyen({ env, fetch, log: (s) => log.push(s) })
  assert.deepEqual(goi.map((g) => g.u).sort(), ds.map((k) => `https://discord.com/api/v10/channels/${k.id}/messages?limit=1`).sort())
  assert.ok(goi.every((g) => g.m === 'GET' && g.auth === 'Bot tok-gia'))
  assert.deepEqual(log, ['✗ Bắp mất quyền đọc kênh sổ-chi-chị-hiền (HTTP 403)', '✗ lỗi đọc kênh chấm-công-in-out (fetch failed) — có thể tạm thời'])
  assert.ok(log.every((l) => !l.includes('tok-gia') && !/\d{15,}/.test(l)))
})

test('kiemQuyen: mọi kênh 200 → không in gì; không bao giờ gọi DM (users/@me/channels) — kể cả khi có REPORT_RECIPIENTS', async () => {
  const goi = [], log = []
  await kiemQuyen({ env: { DISCORD_BOT_TOKEN: 't', REPORT_RECIPIENTS: '111,222', DUNG_USER_ID: '333' }, fetch: async (u) => { goi.push(String(u)); return new Response('[]') }, log: (s) => log.push(s) })
  assert.deepEqual(log, []); assert.equal(goi.length, 3) // thiếu ATTENDANCE_CHANNEL_ID → chỉ 3 kênh sổ quỹ
  assert.ok(goi.every((u) => !u.includes('@me')))
  const hong = []; await kiemQuyen({ env: { DISCORD_BOT_TOKEN: 't', REPORT_RECIPIENTS: '111,222' }, fetch: async (u) => { hong.push(String(u)); return new Response('{}', { status: 403 }) }, log: () => {} })
  assert.ok(hong.every((u) => !u.includes('@me') && !/111|222/.test(u)))
})

test('kiemQuyen: thiếu token → một dòng ✗ thiếu token, không gọi mạng (không báo oan "mất quyền")', async () => {
  const log = []; let goi = 0
  await kiemQuyen({ env: {}, fetch: async () => { goi++; return new Response('{}', { status: 401 }) }, log: (s) => log.push(s) })
  assert.equal(goi, 0); assert.deepEqual(log, ['✗ thiếu DISCORD_BOT_TOKEN — không kiểm được quyền đọc kênh'])
})

test('kiem-quyen.mjs chạy CLI: thiếu token vẫn thoát 0, chỉ in dòng ✗ (HOME giả, không mạng)', async () => {
  const { spawnSync } = await import('node:child_process')
  const { mkdtempSync } = await import('node:fs'); const { tmpdir } = await import('node:os'); const { join } = await import('node:path'); const { fileURLToPath } = await import('node:url')
  const home = mkdtempSync(join(tmpdir(), 'h-'))
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('./kiem-quyen.mjs', import.meta.url))], { env: { PATH: process.env.PATH, HOME: home }, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr); assert.equal(r.stdout, '✗ thiếu DISCORD_BOT_TOKEN — không kiểm được quyền đọc kênh\n')
})

test('kiemQuyen: chỉ 401/403/404 là "mất quyền"; mã khác (500, 429…) → "lỗi đọc kênh … có thể tạm thời"', async () => {
  for (const [ma, dong] of [[401, '✗ Bắp mất quyền đọc kênh sổ-chi-chị-hiền (HTTP 401)'], [404, '✗ Bắp mất quyền đọc kênh sổ-chi-chị-hiền (HTTP 404)'],
    [500, '✗ lỗi đọc kênh sổ-chi-chị-hiền (HTTP 500) — có thể tạm thời'], [429, '✗ lỗi đọc kênh sổ-chi-chị-hiền (HTTP 429) — có thể tạm thời']]) {
    const env = { DISCORD_BOT_TOKEN: 't' }, mat = kenhTheoDoi(env).find((k) => k.ten === 'sổ-chi-chị-hiền').id, log = []
    await kiemQuyen({ env, fetch: async (u) => new Response('[]', { status: String(u).includes(mat) ? ma : 200 }), log: (s) => log.push(s) })
    assert.deepEqual(log, [dong], String(ma))
  }
})

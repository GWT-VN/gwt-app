// node --test shopee/nap-tri-thuc.test.mjs : lệnh nap_tri_thuc (Discord giả, DB giả — rào thật ở role bap_nap, smoke Masterdata).
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServer } from './mcp-kenh.mjs'
import { slugTu } from './nap-tri-thuc.mjs'

const KENH = '1600000000000000009', NGUON = '1479777814046834750', LA = '999999999999999'
const cauHinh = { kenh: new Set([KENH]), guild: '1484009253831315456', nguoi: { [NGUON]: 'Chị Trang' } }

async function moi(tin, kqDb = [{ slug: 'x' }], kenhId = KENH) {
  const sql = []
  const api = async (m, path) => (path === `/channels/${KENH}/messages/123456` ? { status: 200, json: tin } : { status: 404, json: {} })
  const truyVan = async (q, p) => { sql.push({ q, p }); return kqDb }
  const [a, b] = InMemoryTransport.createLinkedPair()
  await taoServer({ kenhId, kenhDir: mkdtempSync(join(tmpdir(), 'nap-')), api, triThuc: {}, nap: { cauHinh, truyVan, now: () => Date.parse('2026-12-21T03:00:00Z') } }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const goi = async (args) => { const r = await c.callTool({ name: 'nap_tri_thuc', arguments: args }); return { loi: !!r.isError, text: r.content[0].text } }
  return { c, sql, goi }
}
const ND = 'Mã máy: CTS10\n- Lõi PP thay 6 tháng một lần theo tài liệu.'

test('slug: bỏ dấu, nap/ + id tin', () => assert.equal(slugTu('Lõi lọc CTS10 — chu kỳ', '123'), 'nap/loi-loc-cts10-chu-ky-123'))

test('chỉ kênh nạp mới có lệnh', async () => {
  const { c } = await moi({}, [], '1600000000000000001')
  assert.ok(!(await c.listTools()).tools.some((t) => t.name === 'nap_tri_thuc'))
})

test('người có quyền: insert source discord_nap, đầu bài ghi người nạp lấy từ tác giả tin', async () => {
  const { sql, goi } = await moi({ id: '123456', author: { id: NGUON } })
  const r = await goi({ tin_id: '123456', tieu_de: 'Lõi lọc CTS10', noi_dung_md: ND })
  assert.equal(r.loi, false, r.text)
  assert.match(sql[0].q, /^insert into chatbot\.knowledge_docs .*'discord_nap'/)
  assert.equal(sql[0].p[0], 'nap/loi-loc-cts10-123456')
  assert.match(sql[0].p[3], /^> Nạp bởi Chị Trang · 2026-12-21 · tin gốc https:\/\/discord\.com\/channels\/1484009253831315456\/1600000000000000009\/123456\n\n/)
})

test('tác giả không có quyền / bot / tin ngoài kênh → không ghi', async () => {
  for (const tin of [{ author: { id: LA } }, { author: { id: NGUON, bot: true } }]) {
    const { sql, goi } = await moi(tin)
    assert.equal((await goi({ tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })).loi, true)
    assert.equal(sql.length, 0)
  }
  const { sql, goi } = await moi({ author: { id: NGUON } })
  assert.equal((await goi({ tin_id: '777777', tieu_de: 'abc', noi_dung_md: ND })).loi, true)
  assert.equal(sql.length, 0)
})

test('slug_cu → update; 0 dòng → báo lỗi', async () => {
  const { sql, goi } = await moi({ author: { id: NGUON } }, [])
  const r = await goi({ tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND, slug_cu: 'nap/abc-1' })
  assert.match(sql[0].q, /^update chatbot\.knowledge_docs/)
  assert.equal(r.loi, true)
})

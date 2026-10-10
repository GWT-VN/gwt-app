// Hợp đồng tính năng của router mcp.mjs (Dũng 2026-10-10: tách theo tính năng, thêm tính năng không viết dồn một chỗ).
// Tính năng mới thiếu test / chưa mở quyền / chưa có hướng dẫn / trùng tên thao tác → đỏ ở đây, không đợi lên Discord mới lộ.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { z } from 'zod'
import { taoServer, TINH_NANG } from './mcp.mjs'

const DIR = dirname(fileURLToPath(import.meta.url)), GOC = dirname(DIR)
const gia = { kenhCha: async () => null, discord: {}, baoCao: {}, triThuc: {} } // không mở Discord/DB thật

test('mỗi tính năng: file riêng có dangKy + file test cùng tên', () => {
  for (const [ten, f] of Object.entries(TINH_NANG)) {
    assert.equal(typeof f.dangKy, 'function', `${ten}.mjs thiếu dangKy`)
    assert.ok(existsSync(join(DIR, `${ten}.test.mjs`)), `thiếu ${ten}.test.mjs`)
  }
})

test('tên thao tác ghi không trùng giữa các tính năng (trùng = Object.assign đè im lặng)', () => {
  const s = { registerTool: () => {} }
  const ds = Object.values(TINH_NANG).flatMap((f) => Object.keys(f.dangKy(s, { khach: {}, tuyChon: gia, ...gia })?.thaoTac ?? {}))
  assert.deepEqual(ds, [...new Set(ds)])
})

test('cùng tên trường thao tác mà khác kiểu giữa các tính năng → đỏ (gộp schema thì cái sau đè im lặng)', () => {
  const s = { registerTool: () => {} }, gap = {}
  for (const [ten, f] of Object.entries(TINH_NANG)) for (const [k, v] of Object.entries(f.dangKy(s, { khach: {}, tuyChon: gia, ...gia })?.truong ?? {})) {
    const kieu = JSON.stringify(z.toJSONSchema(v)); if (gap[k] && gap[k].kieu !== kieu) assert.fail(`trường ${k}: ${gap[k].ten} và ${ten} khai khác kiểu`); gap[k] = { ten, kieu }
  }
})

test('mọi lệnh MCP đều được mở trong bot-settings.json và có hướng dẫn trong CLAUDE.md; không quyền thừa', async () => {
  const [a, b] = InMemoryTransport.createLinkedPair()
  await taoServer({}, gia).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const lenh = (await c.listTools()).tools.map((t) => t.name).sort()
  const mo = JSON.parse(readFileSync(join(GOC, 'bot-settings.json'), 'utf8')).permissions.allow
    .filter((x) => x.startsWith('mcp__bap__')).map((x) => x.slice('mcp__bap__'.length)).sort()
  assert.deepEqual(mo, lenh)
  const huongDan = readFileSync(join(GOC, 'CLAUDE.md'), 'utf8')
  for (const t of lenh) assert.match(huongDan, new RegExp(`\\b${t}\\b`), `CLAUDE.md chưa dạy ${t}`)
})

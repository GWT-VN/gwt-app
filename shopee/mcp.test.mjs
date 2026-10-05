import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { xuLyTraDon, xuLyCanXuLy, taoServer, KENH_DUOC_TRA } from './mcp.mjs'

const ECOM = '1484059123959205948', AI = '1484058295806459914', TRAINING = '1506844985436274808'
const now = Date.UTC(2026, 9, 5, 3, 0) // 10:00 05/10 VN
const s = (ms) => Math.floor(ms / 1000)
const don = (sn, st, o = {}) => ({ order_sn: sn, order_status: st, ship_by_date: s(now + 86400e3), update_time: s(now - 3600e3),
  item_list: [{ item_name: 'Máy lọc CTD50', model_quantity_purchased: 1 }], package_list: [{ tracking_number: 'SPX1' }],
  recipient_address: { name: 'Nguyễn Văn A', phone: '0901234567', full_address: '12 Láng Hạ' }, buyer_username: 'khach123', ...o })
const khachBao = { orderDetails: async () => { throw new Error('KHÔNG được gọi Shopee') }, donGanDay: async () => { throw new Error('KHÔNG được gọi Shopee') } }

test('chỉ #e-com và #ai được tra', () => assert.deepEqual([...KENH_DUOC_TRA].sort(), [AI, ECOM].sort()))

test('kênh khác → từ chối, KHÔNG gọi Shopee', async () => {
  for (const f of [() => xuLyTraDon(khachBao, { order_sn: 'X', chat_id: TRAINING }, now), () => xuLyCanXuLy(khachBao, { chat_id: TRAINING }, now)]) {
    const r = await f()
    assert.match(r.content[0].text, /#e-com/)
  }
})

test('tra đơn có thật: trạng thái, SP, hạn, vận đơn — không lộ khách', async () => {
  const khach = { orderDetails: async (sns) => { assert.deepEqual(sns, ['2410A']); return [don('2410A', 'SHIPPED')] } }
  const t = (await xuLyTraDon(khach, { order_sn: ' 2410A ', chat_id: AI }, now)).content[0].text
  assert.match(t, /2410A/); assert.match(t, /Đang giao/); assert.match(t, /Máy lọc CTD50 ×1/); assert.match(t, /SPX1/)
  for (const lo of ['Nguyễn Văn A', '0901234567', 'Láng Hạ', 'khach123']) assert.ok(!t.includes(lo), lo)
})

test('mã không có → báo không thấy, không bịa', async () => {
  const r = await xuLyTraDon({ orderDetails: async () => [] }, { order_sn: 'ZZZ', chat_id: ECOM }, now)
  assert.match(r.content[0].text, /Không thấy đơn ZZZ/)
})

test('Shopee lỗi → isError, lỗi rõ, không lộ token', async () => {
  const r = await xuLyTraDon({ orderDetails: async () => { throw new Error('Shopee lỗi [error_auth] x?access_token=SEC') } }, { order_sn: 'A', chat_id: ECOM }, now)
  assert.equal(r.isError, true); assert.match(r.content[0].text, /error_auth/); assert.ok(!r.content[0].text.includes('SEC'))
})

test('đơn cần xử lý: chỉ chờ giao/giao lại, xếp theo hạn', async () => {
  const khach = { donGanDay: async () => [
    don('MUON', 'READY_TO_SHIP', { ship_by_date: s(now + 3 * 86400e3) }), don('GAP', 'RETRY_SHIP', { ship_by_date: s(now + 3600e3) }),
    don('XONG', 'COMPLETED'), don('DI', 'SHIPPED')] }
  const t = (await xuLyCanXuLy(khach, { chat_id: ECOM }, now)).content[0].text
  assert.ok(t.indexOf('GAP') < t.indexOf('MUON')); assert.ok(!t.includes('XONG')); assert.ok(!t.includes('`DI`'))
})

test('server MCP liệt kê đúng 2 lệnh chỉ đọc', async () => {
  const [a, b] = InMemoryTransport.createLinkedPair()
  await taoServer(khachBao).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  assert.deepEqual((await c.listTools()).tools.map((t) => t.name).sort(), ['don_can_xu_ly', 'tra_don'])
  const r = await c.callTool({ name: 'tra_don', arguments: { order_sn: 'A', chat_id: TRAINING } })
  assert.match(r.content[0].text, /#e-com/)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServer } from './mcp.mjs'
import { xuLyTraDon, xuLyCanXuLy, xuLyDangGiao } from './don.mjs'
import { KENH_DUOC_TRA } from './kenh.mjs'

const ECOM = '1484059123959205948', AI = '1484058295806459914', TRAINING = '1506844985436274808'
const now = Date.UTC(2026, 9, 5, 3, 0) // 10:00 05/10 VN
const s = (ms) => Math.floor(ms / 1000)
const don = (sn, st, o = {}) => ({ order_sn: sn, order_status: st, ship_by_date: s(now + 86400e3), update_time: s(now - 3600e3),
  item_list: [{ item_name: 'Máy lọc CTD50', model_quantity_purchased: 1 }], package_list: [{ tracking_number: 'SPX1' }],
  recipient_address: { name: 'Nguyễn Văn A', phone: '0900000109', full_address: '12 Láng Hạ' }, buyer_username: 'khach123', ...o })
const khachBao = { orderDetails: async () => { throw new Error('KHÔNG được gọi Shopee') }, donGanDay: async () => { throw new Error('KHÔNG được gọi Shopee') } }

// #bắp-team thêm 2026-10-06 (chủ dự án: kênh riêng hỏi Bắp, đang cần test tra đơn).
const BAP_MKT = '1556863437219430491'
test('chỉ #e-com, #ai-team, #bắp-team được tra', () => assert.deepEqual([...KENH_DUOC_TRA].sort(), [AI, ECOM, BAP_MKT].sort()))

test('kênh khác → từ chối, KHÔNG gọi Shopee', async () => {
  const khongCha = { kenhCha: async () => null } // test không được gọi Discord thật
  for (const f of [() => xuLyTraDon(khachBao, { order_sn: 'X', chat_id: TRAINING }, now, khongCha), () => xuLyCanXuLy(khachBao, { chat_id: TRAINING }, now, khongCha)]) {
    const r = await f()
    assert.match(r.content[0].text, /#e-com/)
  }
})

test('tra đơn có thật: trạng thái, SP, hạn, vận đơn — không lộ khách', async () => {
  const khach = { orderDetails: async (sns) => { assert.deepEqual(sns, ['2410A']); return [don('2410A', 'SHIPPED', { create_time: Math.floor(Date.UTC(2026, 9, 7, 2, 5) / 1000) })] } }
  const t = (await xuLyTraDon(khach, { order_sn: ' 2410A ', chat_id: AI }, now)).content[0].text
  assert.match(t, /2410A/); assert.match(t, /Đang giao/); assert.match(t, /Máy lọc CTD50 ×1/); assert.match(t, /SPX1/)
  assert.match(t, /Khách đặt lúc: 09:05 07\/10\n/) // Dũng 2026-10-08: thêm giờ khách đặt đơn (02:05 UTC = 09:05 VN)
  for (const lo of ['Nguyễn Văn A', '0900000109', 'Láng Hạ', 'khach123']) assert.ok(!t.includes(lo), lo)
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

test('qua server MCP: tra_don ở kênh ngoài → từ chối (danh sách lệnh do tinh-nang.test.mjs kiểm)', async () => {
  const [a, b] = InMemoryTransport.createLinkedPair()
  // triThuc giả: test không được mở kết nối DB thật
  await taoServer(khachBao, { kenhCha: async () => null, sua: {}, discord: {}, baoCao: {}, triThuc: { timTriThuc: async () => ({}), docTaiLieu: async () => ({}), soLieuMay: async () => ({}) } }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const r = await c.callTool({ name: 'tra_don', arguments: { order_sn: 'A', chat_id: TRAINING } })
  assert.match(r.content[0].text, /#e-com/)
})

const THREAD = '1600000000000000001'
test('[review #1] hỏi trong THREAD của #e-com → được tra (xét kênh cha)', async () => {
  let goiShopee = 0
  const khach = { orderDetails: async () => { goiShopee++; return [don('A', 'READY_TO_SHIP')] } }
  const r = await xuLyTraDon(khach, { order_sn: 'A', chat_id: THREAD }, now, { kenhCha: async (id) => (id === THREAD ? ECOM : null) })
  assert.equal(goiShopee, 1); assert.match(r.content[0].text, /Mã đơn: A/)
})

test('[review #1] thread của kênh khác, hoặc không tra được kênh cha → từ chối, không gọi Shopee', async () => {
  for (const kenhCha of [async () => TRAINING, async () => { throw new Error('404') }]) {
    const r = await xuLyTraDon(khachBao, { order_sn: 'A', chat_id: THREAD }, now, { kenhCha })
    assert.match(r.content[0].text, /#e-com/)
  }
})

test('[review #2] đơn đã giao cho vận chuyển, package_list không có mã → hỏi logistics', async () => {
  const khach = { orderDetails: async () => [don('A', 'SHIPPED', { package_list: [{ package_number: 'P1' }] })], trackingNumber: async (sn, pk) => `VD-${sn}-${pk}` }
  assert.match((await xuLyTraDon(khach, { order_sn: 'A', chat_id: ECOM }, now)).content[0].text, /Mã vận đơn: VD-A-P1/)
})

test('[review #2] logistics lỗi → "chưa lấy được" (không khẳng định "chưa có"); chưa giao → "chưa có", không gọi logistics', async () => {
  const loi = { orderDetails: async () => [don('A', 'SHIPPED', { package_list: [] })], trackingNumber: async () => { throw new Error('x') } }
  assert.match((await xuLyTraDon(loi, { order_sn: 'A', chat_id: ECOM }, now)).content[0].text, /Mã vận đơn: chưa lấy được/)
  const chua = { orderDetails: async () => [don('A', 'READY_TO_SHIP', { package_list: [] })], trackingNumber: async () => { throw new Error('KHÔNG được gọi') } }
  assert.match((await xuLyTraDon(chua, { order_sn: 'A', chat_id: ECOM }, now)).content[0].text, /Mã vận đơn: chưa có/)
})

test('tra đơn / đơn cần xử lý: hàm duoc tiêm từ ngoài (trợ lý ERP) thay kiểm kênh Discord', async () => {
  const r = await xuLyTraDon({ orderDetails: async () => [don('2410A', 'SHIPPED')] }, { order_sn: '2410A', chat_id: 'tro-ly' }, now, { duoc: async () => true })
  assert.match(r.content[0].text, /2410A/)
  const r2 = await xuLyCanXuLy({ donGanDay: async () => [] }, { chat_id: 'tro-ly' }, now, { duoc: async () => true })
  assert.match(r2.content[0].text, /Không có đơn/)
  const r3 = await xuLyTraDon(khachBao, { order_sn: '2410A', chat_id: 'tro-ly' }, now, { duoc: async () => false })
  assert.match(r3.content[0].text, /#e-com/)
})

// ── don_dang_giao (2026-12-15, sổ yêu cầu #1) ──
const NGAY = 86400e3
const giao = (sn, o = {}) => don(sn, 'SHIPPED', { shipping_carrier: 'SPX', pickup_done_time: s(now - NGAY), package_list: [{ package_number: `P-${sn}` }], ...o })
const hanhTrinh = async (sn) => [
  { update_time: s(now - 5 * 3600e3), description: 'Đơn hàng đã đến kho Hải Phòng' },
  { update_time: s(now - 5 * 3600e3), description: 'Đơn hàng đã đến kho Hải Phòng' }, // ĐVVC đẩy trùng
  { update_time: s(now - 3600e3), description: 'Shipper Tuấn 0912 345 678 đang giao hàng' },
]

test('don_dang_giao: liệt kê đơn đang giao — ĐVVC, lúc lấy, dự kiến, mốc mới nhất (che SĐT); đếm đơn chờ khách nhận', async () => {
  const khach = { donGanDay: async () => [giao('A'), giao('B', { pickup_done_time: s(now - 5 * NGAY) }), don('C', 'TO_CONFIRM_RECEIVE'), don('D', 'READY_TO_SHIP')], hanhTrinh }
  const t = (await xuLyDangGiao(khach, { chat_id: ECOM }, now)).content[0].text
  assert.match(t, /^2 đơn đang trên đường giao/)
  assert.match(t, /`B`.*SPX · lấy 10:00 30\/09 · dự kiến ~03\/10 · ⚠️ trễ \d+ ngày/)
  assert.match(t, /`A`.*dự kiến ~07\/10 · mới nhất: Shipper Tuấn \*\*\* đang giao hàng \(09:00 05\/10\)/)
  assert.ok(t.indexOf('`B`') < t.indexOf('`A`'))
  assert.match(t, /\+ 1 đơn đã giao tới/); assert.doesNotMatch(t, /0912|`D`|Nguyễn Văn A|Láng Hạ/)
})

test('don_dang_giao có mã: hành trình đầy đủ, mới nhất trước; chưa lấy thì nói chưa có', async () => {
  const khach = { donGanDay: async () => [giao('A')], hanhTrinh, orderDetails: async () => [don('X', 'PROCESSED')] }
  const t = (await xuLyDangGiao(khach, { chat_id: ECOM, order_sn: 'a' }, now)).content[0].text
  assert.match(t, /^Đơn A · Đang giao · SPX · ĐVVC lấy 10:00 04\/10 · dự kiến ~07\/10\nHành trình/)
  assert.ok(t.indexOf('đang giao hàng') < t.indexOf('kho Hải Phòng'))
  assert.equal(t.split('kho Hải Phòng').length - 1, 1) // mốc trùng chỉ in 1 lần
  const t2 = (await xuLyDangGiao({ ...khach, hanhTrinh: async () => [] }, { chat_id: ECOM, order_sn: 'X' }, now)).content[0].text
  assert.match(t2, /Chưa có hành trình/)
})

test('don_dang_giao: kênh khác từ chối, không gọi Shopee; lỗi Shopee báo lỗi, hành trình lỗi 1 đơn vẫn liệt kê', async () => {
  assert.match((await xuLyDangGiao(khachBao, { chat_id: TRAINING }, now, { kenhCha: async () => null })).content[0].text, /#e-com/)
  assert.equal((await xuLyDangGiao({ donGanDay: async () => { throw new Error('busy') } }, { chat_id: ECOM }, now)).isError, true)
  const t = (await xuLyDangGiao({ donGanDay: async () => [giao('A')], hanhTrinh: async () => { throw new Error('x') } }, { chat_id: ECOM }, now)).content[0].text
  assert.match(t, /`A`/)
})

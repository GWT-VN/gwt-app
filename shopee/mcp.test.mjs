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

// #bắp-mkt thêm 2026-10-06 (chủ dự án: kênh riêng hỏi Bắp, đang cần test tra đơn).
const BAP_MKT = '1556863437219430491'
test('chỉ #e-com, #ai, #bắp-mkt được tra', () => assert.deepEqual([...KENH_DUOC_TRA].sort(), [AI, ECOM, BAP_MKT].sort()))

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

test('server MCP liệt kê đúng 7 lệnh (Shopee chỉ đọc, khuyến mại, mở thread, 3 lệnh đọc Masterdata)', async () => {
  const [a, b] = InMemoryTransport.createLinkedPair()
  // triThuc giả: test không được mở kết nối DB thật
  await taoServer(khachBao, { kenhCha: async () => null, sua: {}, discord: {}, baoCao: {}, triThuc: { timTriThuc: async () => ({}), docTaiLieu: async () => ({}), soLieuMay: async () => ({}) } }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  assert.deepEqual((await c.listTools()).tools.map((t) => t.name).sort(), ['bao_cao_ban_hang', 'cap_nhat_khuyen_mai', 'de_xuat_sua_shop', 'doc_tai_lieu', 'don_can_xu_ly', 'mo_thread', 'so_lieu_may', 'thuc_hien_sua_shop', 'tim_san_pham', 'tim_tri_thuc', 'tra_don', 'xem_cach_giao', 'xem_giam_gia', 'xuat_don_hang'].sort())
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

import { capNhatKhuyenMai } from './mcp.mjs'
test('cập nhật khuyến mại theo yêu cầu: chạy script, báo giờ cập nhật', async () => {
  let chay = 0
  const r = await capNhatKhuyenMai({ chay: async () => { chay++; return 'OK: …/khuyen-mai.md | tháng [...]' }, now: () => now, lanCuoi: { ms: 0 } })
  assert.equal(chay, 1); assert.match(r.content[0].text, /Đã cập nhật bảng khuyến mại lúc 10:00 05\/10/)
})
test('cập nhật khuyến mại: vừa chạy < 2 phút thì không chạy lại', async () => {
  let chay = 0
  const lanCuoi = { ms: now - 60_000 }
  const r = await capNhatKhuyenMai({ chay: async () => { chay++ }, now: () => now, lanCuoi })
  assert.equal(chay, 0); assert.match(r.content[0].text, /vừa cập nhật/)
})
test('cập nhật khuyến mại lỗi → isError, nói rõ vẫn dùng bản cũ, không lộ token', async () => {
  const r = await capNhatKhuyenMai({ chay: async () => { throw new Error('invalid_grant refresh_token=ABCSECRET') }, now: () => now, lanCuoi: { ms: 0 } })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /bản cũ/); assert.ok(!r.content[0].text.includes('ABCSECRET'))
})

test('tra đơn / đơn cần xử lý: hàm duoc tiêm từ ngoài (trợ lý ERP) thay kiểm kênh Discord', async () => {
  const r = await xuLyTraDon({ orderDetails: async () => [don('2410A', 'SHIPPED')] }, { order_sn: '2410A', chat_id: 'tro-ly' }, now, { duoc: async () => true })
  assert.match(r.content[0].text, /2410A/)
  const r2 = await xuLyCanXuLy({ donGanDay: async () => [] }, { chat_id: 'tro-ly' }, now, { duoc: async () => true })
  assert.match(r2.content[0].text, /Không có đơn/)
  const r3 = await xuLyTraDon(khachBao, { order_sn: '2410A', chat_id: 'tro-ly' }, now, { duoc: async () => false })
  assert.match(r3.content[0].text, /#e-com/)
})

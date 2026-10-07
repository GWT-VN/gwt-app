// node --test tro-ly/mcp.test.mjs : MCP chỉ đọc của trợ lý ERP — danh sách lệnh, quyền tài chính theo env, file ra đúng thư mục.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServerTroLy } from './mcp.mjs'

const s = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d, 5) / 1000)
const DON = [{ order_sn: 'A1', create_time: s(2026, 7, 3), order_status: 'COMPLETED', total_amount: 6000000,
  item_list: [{ item_id: 1, model_id: 0, item_name: 'Máy lọc', item_sku: 'CTS10NW', model_quantity_purchased: 1, model_discounted_price: 6000000 }] }]
const khach = {
  listOrderSns: async () => ['A1'], chiTietDon: async () => DON, orderDetails: async () => DON, donGanDay: async () => DON,
  escrowLo: async () => [{ order_sn: 'A1', order_income: { order_discounted_price: 6000000, escrow_amount: 5400000 } }],
  danhSachSanPham: async () => [], sanPham: async () => null,
}
const triThuc = { timTriThuc: async () => ({ content: [{ type: 'text', text: 'tri thức' }] }),
  docTaiLieu: async () => ({ content: [{ type: 'text', text: 'tài liệu' }] }), soLieuMay: async () => ({ content: [{ type: 'text', text: 'số liệu' }] }) }
const KHO = () => ({ doc: () => ({}), ghi: () => {} }) // không đụng bộ đệm thật shopee/.bao-cao.json
async function noi(o) {
  const [a, b] = InMemoryTransport.createLinkedPair()
  await taoServerTroLy({ khach, triThuc, docKhuyenMai: () => 'Bảng khuyến mại', kho: KHO(), ...o }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b); return c
}
const goi = async (c, name, args = {}) => (await c.callTool({ name, arguments: args })).content[0].text

test('chỉ lệnh ĐỌC — không có lệnh sửa shop / chuẩn bị đơn / in phiếu / làm mới khuyến mại', async () => {
  const c = await noi({ taiChinh: false, ra: mkdtempSync(join(tmpdir(), 'ra-')) })
  assert.deepEqual((await c.listTools()).tools.map((t) => t.name).sort(), ['bao_cao_ban_hang', 'doc_khuyen_mai', 'doc_tai_lieu', 'don_can_xu_ly',
    'so_lieu_may', 'tim_san_pham', 'tim_tri_thuc', 'tra_don', 'xem_giam_gia', 'xuat_don_hang'])
})
test('báo cáo: không có quyền tài chính → không lộ thực nhận; có quyền → có', async () => {
  const ra = mkdtempSync(join(tmpdir(), 'ra-'))
  assert.ok(!/Thực nhận/.test(await goi(await noi({ taiChinh: false, ra }), 'bao_cao_ban_hang', { tu_thang: '07/2026', den_thang: '07/2026' })))
  assert.match(await goi(await noi({ taiChinh: true, ra }), 'bao_cao_ban_hang', { tu_thang: '07/2026', den_thang: '07/2026' }), /Thực nhận/)
})
test('xuất Excel: file .xlsx nằm trong thư mục RA của lần chạy; không quyền → không cột tiền; không bảo gửi Discord', async () => {
  const ra = mkdtempSync(join(tmpdir(), 'ra-'))
  const t = await goi(await noi({ taiChinh: false, ra }), 'xuat_don_hang', { tu_thang: '07/2026', den_thang: '07/2026' })
  assert.ok(readdirSync(ra).some((f) => /^don-hang-2026-07-2026-07-[0-9a-f]{4}\.xlsx$/.test(f)), readdirSync(ra).join(','))
  assert.match(t, /KHÔNG có cột tiền/); assert.match(t, /Tải về/); assert.ok(!/reply|chat_id|Discord|\/xuat\//i.test(t), t)
})
test('khuyến mại + tri thức đi qua đúng nguồn', async () => {
  const c = await noi({ taiChinh: false, ra: mkdtempSync(join(tmpdir(), 'ra-')) })
  assert.equal(await goi(c, 'doc_khuyen_mai'), 'Bảng khuyến mại')
  assert.equal(await goi(c, 'tim_tri_thuc', { tu_khoa: 'CTD50' }), 'tri thức')
})

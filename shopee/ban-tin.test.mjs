import test from 'node:test'
import assert from 'node:assert/strict'
import { chayBanTin } from './ban-tin.mjs'
import { trangThaiMoi } from './ban-tin-logic.mjs'

const now = Date.UTC(2026, 9, 5, 0, 0) // 07:00 05/10 giờ VN
const s = (ms) => Math.floor(ms / 1000)
const don = { order_sn: 'A1', order_status: 'READY_TO_SHIP', pay_time: s(now - 3600e3), create_time: s(now - 3600e3),
  ship_by_date: s(now + 3 * 86400e3), item_list: [{ item_name: 'CTD50', model_quantity_purchased: 1 }] }

test('có đơn → đăng tin, lưu trạng thái mới', async () => {
  const da = []
  const r = await chayBanTin({ khach: { donGanDay: async () => [don] }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(0), nowMs: now })
  assert.equal(r.ok, true); assert.equal(da.length, 1); assert.match(da[0], /A1/)
  assert.equal(r.trangThai.banTruoc, now); assert.ok(r.trangThai.daBao.moi.A1)
})

test('không có đơn → KHÔNG đăng gì, vẫn lưu mốc bản tin', async () => {
  const da = []
  const r = await chayBanTin({ khach: { donGanDay: async () => [] }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(now - 11 * 3600e3), nowMs: now })
  assert.equal(r.ok, true); assert.equal(da.length, 0); assert.equal(r.trangThai.banTruoc, now)
})

test('Shopee lỗi → đăng ĐÚNG 1 dòng lỗi, không đổi trạng thái, ok=false', async () => {
  const da = [], tt = trangThaiMoi(now - 11 * 3600e3)
  const r = await chayBanTin({ khach: { donGanDay: async () => { throw new Error('Shopee lỗi [error_server] busy') } }, dangTin: async (t) => da.push(t), trangThai: tt, nowMs: now })
  assert.equal(r.ok, false); assert.equal(da.length, 1)
  assert.match(da[0], /⚠️ Bản tin Shopee 7h chưa chạy được: .*error_server/)
  assert.equal(r.trangThai, tt)
})

test('lỗi token → dòng lỗi kèm hướng dẫn cấp quyền lại', async () => {
  const da = []
  await chayBanTin({ khach: { donGanDay: async () => { throw new Error('Shopee lỗi [error_auth] Invalid refresh_token') } }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(0), nowMs: now })
  assert.match(da[0], /cap-quyen\.mjs/)
})

test('lỗi không lộ token trong tin đăng', async () => {
  const da = []
  await chayBanTin({ khach: { donGanDay: async () => { throw new Error('fail https://h/x?access_token=SECRET123&sign=abc') } }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(0), nowMs: now })
  assert.ok(!da[0].includes('SECRET123'))
})

test('[review #2] bản tin: đơn 🐢/🔁 thiếu mã vận đơn → hỏi logistics, lỗi thì bỏ qua', async () => {
  const ket = { order_sn: 'K1', order_status: 'SHIPPED', update_time: s(now - 8 * 86400e3), create_time: s(now - 9 * 86400e3),
    item_list: [{ item_name: 'CTD50', model_quantity_purchased: 1 }], package_list: [{ package_number: 'P9' }] }
  const gl = { order_sn: 'G1', order_status: 'RETRY_SHIP', ship_by_date: s(now + 5 * 86400e3), create_time: s(now - 9 * 86400e3), item_list: [] }
  const da = []
  await chayBanTin({ khach: { donGanDay: async () => [ket, gl], trackingNumber: async (sn, pk) => { if (sn === 'G1') throw new Error('x'); return `VD-${pk}` } },
    dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(now - 11 * 3600e3), nowMs: now })
  assert.match(da[0], /K1.*VĐ VD-P9/); assert.match(da[0], /G1/)
})

test('giờ lẻ (chế độ "moi"): chỉ đăng đơn MỚI — không lặp ⏰ sắp quá hạn, không dòng cảnh báo key; không có đơn mới thì im', async () => {
  const cu = { ...don, order_sn: 'CU1', pay_time: s(now - 30 * 3600e3), create_time: s(now - 30 * 3600e3), ship_by_date: s(now + 3600e3) }
  const da = []
  await chayBanTin({ khach: { donGanDay: async () => [cu] }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(now - 3600e3), nowMs: now, cheDo: 'moi', canhBao: '🔑 key sắp hết hạn' })
  assert.equal(da.length, 0)
  await chayBanTin({ khach: { donGanDay: async () => [cu, don] }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(now - 2 * 3600e3), nowMs: now, cheDo: 'moi', canhBao: '🔑 key sắp hết hạn' })
  assert.equal(da.length, 1); assert.match(da[0], /A1/); assert.doesNotMatch(da[0], /CU1|quá hạn|🔑/)
})

test('khách chờ chat quá ngưỡng → 1 dòng 💬 (chỉ 1 lần, nhớ trong trạng thái); đọc chat lỗi không chặn bản tin', async () => {
  const da = [], chat = async () => [{ id: 'c1', tin: 'm1', phut: 50 }]
  const r = await chayBanTin({ khach: { donGanDay: async () => [] }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(now - 3600e3), nowMs: now, chat, nguongChat: 30 })
  assert.equal(da.length, 1); assert.match(da[0], /💬 1 khách chờ/)
  await chayBanTin({ khach: { donGanDay: async () => [] }, dangTin: async (t) => da.push(t), trangThai: r.trangThai, nowMs: now + 3600e3, chat, nguongChat: 30 })
  assert.equal(da.length, 1)
  const r3 = await chayBanTin({ khach: { donGanDay: async () => [] }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(now - 3600e3), nowMs: now, chat: async () => { throw new Error('x') } })
  assert.equal(r3.ok, true); assert.equal(da.length, 1)
})

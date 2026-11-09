// Báo đơn mới vào Discord (admin/sales/bao-don.mjs): chọn đơn chưa báo, soạn tin, lần đầu chỉ ghi nhớ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { donCanBao, tinBaoDon, tongKet, tinTongKet, baoDon, guiTongKetDiscord } from './bao-don.mjs'

const D = (ma, nguon = 'sheet', x = {}) => ({ order_code: ma, nguon, source_tab: 'DON_POU', order_date: '2026-11-04', channel: 'Ecom', channel_detail: 'Shopee',
  customer_name: 'Chị A', province: 'Hà Nội', so_dong: 2, tong_vat: 7290000, san_pham: 'CTD50NG ×1', nguoi_tao: null, tao_luc: '2026-11-04T09:00:00Z',
  tinh_trang_hang: 'Mới', thanh_toan: 'Chờ cọc', ...x })

test('chọn đơn chưa báo; trùng mã Sheet + app → lấy bản app; đã báo → bỏ', () => {
  const r = donCanBao([D('U1'), D('U2', 'sheet'), D('U2', 'app', { nguoi_tao: 'hien@gwt.vn' }), D('U0')], new Set(['U0']))
  assert.deepEqual(r.map((d) => [d.order_code, d.nguon]), [['U1', 'sheet'], ['U2', 'app']])
})

test('tin báo (mẫu CEO): tiền, khách, tỉnh, kênh lên đầu; SP; mã + nguồn + link dòng cuối; không lộ SĐT', () => {
  const s = tinBaoDon(D('261104-U001'))
  const dong = s.split('\n')
  assert.equal(dong[0], '🆕 **Đơn mới · 7.290.000đ**')
  assert.equal(dong[1], '👤 Khách: **Chị A** · 📍 **Hà Nội**')
  assert.equal(dong[2], '🛍️ Kênh: **Ecom (Shopee)**')
  assert.equal(dong[3], '📦 CTD50NG ×1')
  assert.match(dong[4], /^-# 261104-U001 · POU · ngày 04\/11\/2026 · nhập trên Sheet Sales · \[xem đơn\]\(<.*gid=1711217276>\)$/)
  const a = tinBaoDon(D('261104-U002', 'app', { nguoi_tao: 'hien@gwt.vn', order_date: new Date(2026, 10, 5), channel: 'Trực tiếp', channel_detail: null, province: null }))
  assert.match(a, /📍 \*\*chưa ghi tỉnh\*\*/); assert.match(a, /Kênh: \*\*Trực tiếp\*\*\n/)
  assert.match(a, /ngày 05\/11\/2026 · nhập trên app \(hien@gwt\.vn\)/); assert.match(a, /cs-admin\.gwt\.vn\/sales\/don\/261104-U002/)
  assert.ok(!/0\d{9}/.test(s + a))
})

test('tổng kết: ngày + tháng, Sheet thắng app, bỏ Huỷ/Hoàn hàng, gom theo kênh, ngày Date của pg đúng giờ VN', () => {
  const ds = [
    D('N1', 'sheet', { order_date: '2026-11-05', tong_vat: 10e6, channel: 'Ecom' }),
    D('N2', 'app', { order_date: new Date(2026, 10, 5), tong_vat: 5e6, channel: 'Trực tiếp' }),
    D('N3', 'sheet', { order_date: '2026-11-05', tong_vat: 1e6, channel: 'Ecom', tinh_trang_hang: 'Huỷ' }),
    D('T1', 'sheet', { order_date: '2026-11-01', tong_vat: 2e6, channel: 'Ecom' }),
    D('T1', 'app', { order_date: '2026-11-01', tong_vat: 9e9, channel: 'Ecom' }),
    D('C1', 'sheet', { order_date: '2026-10-31', tong_vat: 7e6 }),
  ]
  const k = tongKet(ds, '2026-11-05')
  assert.deepEqual([k.ngay.so, k.ngay.tien, k.thang.so, k.thang.tien, k.huy_ngay], [2, 15e6, 3, 17e6, 1])
  const s = tinTongKet(k, '2026-11-05')
  assert.match(s, /Tổng kết doanh số ngày 05\/11\/2026/)
  assert.match(s, /\*\*Hôm nay: 15\.000\.000đ\*\* · 2 đơn · 1 đơn huỷ\/hoàn/)
  assert.match(s, /\*\*Tháng 11\/2026 \(đến hôm nay\): 17\.000\.000đ\*\* · 3 đơn/)
  assert.match(s, /• Ecom: 12\.000\.000đ \(2 đơn\)/)
})

test('lượt chạy: mỗi đơn một tin (không gộp); tổng kết chỉ sau 20:00, một lần mỗi ngày', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bd-')), 'bao-don.json')
  const tin = [], tongKetTin = [], ds = [D('A')]
  const chay = (gio, them = []) => baoDon({ token: 'x', ketNoi: async () => [...ds, ...them], gui: async (_, s) => tin.push(s),
    guiTongKet: async (_, s) => tongKetTin.push(s), file, cho: async () => {},
    bayGio: () => new Date(`2026-11-05T${String(gio - 7).padStart(2, '0')}:30:00Z`) })
  assert.equal((await chay(10)).khoi_tao, 1); assert.equal(tin.length, 0)
  const nhieu = Array.from({ length: 12 }, (_, i) => D(`M${i}`))
  assert.equal((await chay(10, nhieu)).moi, 12); assert.equal(tin.length, 12); assert.ok(tin.every((t) => t.startsWith('🆕')))
  assert.equal((await chay(19, nhieu)).tong_ket, undefined)
  assert.equal((await chay(20, nhieu)).tong_ket, '2026-11-05'); assert.equal(tongKetTin.length, 1); assert.match(tongKetTin[0], /^📊/)
  assert.equal((await chay(21, nhieu)).tong_ket, undefined); assert.equal(tin.length, 12); assert.equal(tongKetTin.length, 1)   // tổng kết KHÔNG vào kênh báo đơn
})

test('tổng kết vào kênh riêng; kênh đó chặn bot (403/404) → gửi tạm kênh báo đơn + cảnh báo; lỗi khác → ném', async () => {
  const goi = [], log = []
  const gui = (loi) => async (_, kenh, s) => { goi.push(kenh); if (kenh === 'TK' && loi) throw new Error(`gửi Discord ${loi}: x`) }
  await guiTongKetDiscord('x', '📊', { kenh: 'TK', duPhong: 'BD', gui: gui(null), canhBao: (m) => log.push(m) })
  assert.deepEqual(goi, ['TK']); assert.equal(log.length, 0)
  goi.length = 0
  await guiTongKetDiscord('x', '📊', { kenh: 'TK', duPhong: 'BD', gui: gui(403), canhBao: (m) => log.push(m) })
  assert.deepEqual(goi, ['TK', 'BD']); assert.match(log[0], /chặn bot/)
  goi.length = 0
  await assert.rejects(guiTongKetDiscord('x', '📊', { kenh: 'TK', duPhong: 'BD', gui: gui(500), canhBao: () => {} }), /500/)
  assert.deepEqual(goi, ['TK'])
})

test('cùng mã nhưng KHÁC khách (đơn thử chiếm mã của đơn thật, ca 261105-U001 ngày 05/11) → vẫn báo; cùng khách → không báo lại', () => {
  const daBao = new Set(['U1', 'U2', 'U3'])
  const khach = { U1: 'khach thu bot', U2: 'chi a' }               // U3: mã cũ chưa ghi tên khách → coi như đã báo (như trước)
  const r = donCanBao([D('U1', 'sheet', { customer_name: 'Công ty NVC' }), D('U2', 'sheet', { customer_name: ' Chị  A ' }), D('U3')], daBao, khach)
  assert.deepEqual(r.map((d) => d.order_code), ['U1'])
})

test('lượt chạy: nhớ tên khách theo mã; mã bị đơn khác dùng lại thì báo đơn mới', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bd-')), 'bao-don.json')
  const tin = []
  let ds = [D('Z0')]
  const chay = () => baoDon({ token: 'x', ketNoi: async () => ds, gui: async (_, s) => tin.push(s), file, cho: async () => {}, bayGio: () => new Date('2026-11-05T03:00:00Z') })
  await chay()                                                       // lần đầu: chỉ ghi nhớ
  ds = [D('Z0'), D('X1', 'app', { customer_name: 'Khách Thử Bot' })]; await chay(); assert.equal(tin.length, 1)
  ds = [D('Z0'), D('X1', 'sheet', { customer_name: 'Công ty NVC', tong_vat: 151821600 })]; await chay()
  assert.equal(tin.length, 2); assert.match(tin[1], /Công ty NVC/)
  await chay(); assert.equal(tin.length, 2)                          // đã báo bản mới → không báo lại
})

// Báo đơn mới vào Discord (admin/sales/bao-don.mjs): chọn đơn chưa báo, soạn tin, lần đầu chỉ ghi nhớ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { donCanBao, tinBaoDon, tinGopDon } from './bao-don.mjs'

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

test('nhiều đơn → một tin gộp, mỗi đơn có tiền · khách · tỉnh · kênh', () => {
  const s = tinGopDon([D('A', 'sheet', { tong_vat: 1000 }), D('B', 'sheet', { tong_vat: 2000 })])
  assert.match(s, /2 đơn mới\*\* vừa vào hệ thống · tổng 3\.000đ/)
  assert.match(s, /• \*\*1\.000đ\*\* · Chị A · Hà Nội · Ecom \(Shopee\) \(A\)/)
})

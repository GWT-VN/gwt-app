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

test('tin báo: mã, loại đơn, khách, SP, tiền VN, kênh, nguồn + link đúng nơi; không lộ SĐT', () => {
  const s = tinBaoDon(D('261104-U001'))
  assert.match(s, /Đơn mới 261104-U001\*\* \(POU\) · ngày 04\/11\/2026/)
  assert.match(s, /7\.290\.000đ \(gồm VAT\) · Kênh: Ecom · Shopee/)
  assert.match(s, /Google Sheet Sales — đồng bộ/); assert.match(s, /gid=1711217276/)
  const a = tinBaoDon(D('261104-U002', 'app', { nguoi_tao: 'hien@gwt.vn' }))
  assert.match(a, /App GWT — nhập bởi hien@gwt\.vn/); assert.match(a, /cs-admin\.gwt\.vn\/sales\/don\/261104-U002/)
})

test('nhiều đơn một lúc → một tin gộp', () => {
  const s = tinGopDon([D('A', 'sheet', { tong_vat: 1000 }), D('B', 'sheet', { tong_vat: 2000 })])
  assert.match(s, /2 đơn mới\*\* vừa vào hệ thống · tổng 3\.000đ/)
})

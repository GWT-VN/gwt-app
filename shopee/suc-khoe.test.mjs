// node --test shopee/suc-khoe.test.mjs : sức khoẻ shop — chỉ số chưa đạt nổi lên đầu, điểm phạt, đơn trễ; cảnh báo chỉ khi có cái MỚI.
import test from 'node:test'
import assert from 'node:assert/strict'
import { docSucKhoe, vietSucKhoe, canhBaoMoi } from './suc-khoe.mjs'

const khach = (o = {}) => ({ goi: async (p) => ({ response: {
  '/api/v2/account_health/get_shop_performance': { overall_performance: { rating: 3, fulfillment_failed: 2, listing_failed: 0, custom_service_failed: 0 },
    metric_list: [
      { metric_name: 'non_fulfillment_rate', current_period: 100, unit: 2, target: { value: 10, comparator: '<' } },
      { metric_name: 'response_rate', current_period: 93.75, unit: 2, target: { value: 80, comparator: '>=' } },
      { metric_name: 'late_shipment_rate', current_period: null, unit: 2, target: { value: 10, comparator: '<' } },
      { metric_name: 'pqr_products', current_period: null, unit: 1, target: { value: 0, comparator: '<=' } }] },
  '/api/v2/account_health/get_penalty_point_history': { total_count: o.phat ?? 2, penalty_point_list: [{ issue_time: 1791000000, violation_type: 5, latest_point_num: 1 }] },
  '/api/v2/account_health/get_late_orders': { total_count: o.tre ?? 0, late_order_list: [] },
  '/api/v2/account_health/get_punishment_history': { total_count: 0, punishment_list: [] },
}[p] }) })

test('chỉ số chưa đạt nổi lên đầu (kèm ngưỡng); chưa có số thì ghi rõ; chỉ số không biết tên thì bỏ', async () => {
  const t = vietSucKhoe(await docSucKhoe(khach()))
  assert.match(t, /⚠️ Chưa đạt:\n• Tỉ lệ đơn không thành công: 100% \(cần < 10%\)/)
  assert.match(t, /Tỉ lệ phản hồi chat: 93,75%/)
  assert.match(t, /Tỉ lệ giao trễ: chưa có số/)
  assert.ok(!t.includes('pqr'))
  assert.match(t, /Điểm phạt: 2 lần \(gần nhất \d\d\/\d\d, 1 điểm\)/)
})

test('cảnh báo hằng ngày chỉ khi có điểm phạt MỚI, đơn trễ, hoặc chỉ số mới rớt; không lặp lại cùng tình trạng', async () => {
  const sk = await docSucKhoe(khach())
  const a = canhBaoMoi(sk, {})
  assert.match(a.tin, /Tỉ lệ đơn không thành công/); assert.match(a.tin, /điểm phạt/)
  const b = canhBaoMoi(sk, a.trangThai); assert.equal(b.tin, null)
  const c = canhBaoMoi(await docSucKhoe(khach({ phat: 3, tre: 4 })), a.trangThai)
  assert.match(c.tin, /1 điểm phạt mới/); assert.match(c.tin, /4 đơn đang tính giao trễ/)
})

// Sổ yêu cầu #3 (17/11/2026): huỷ / đơn không thành công tăng, phản hồi chat giảm so với hôm qua → báo kèm luật điểm phạt.
const sk = (o) => ({ phat: { tong: 3, ds: [] }, tre: 0, chiSo: [
  { key: 'cancellation_rate', ten: 'Tỉ lệ huỷ', gia_tri: o.huy, dv: '%', nguong: { comparator: '<', value: 5 }, dat: true },
  { key: 'non_fulfillment_rate', ten: 'Tỉ lệ đơn không thành công', gia_tri: o.nfr ?? 1, dv: '%', nguong: { comparator: '<', value: 10 }, dat: true },
  { key: 'response_rate', ten: 'Tỉ lệ phản hồi chat', gia_tri: o.chat, dv: '%', nguong: { comparator: '>=', value: 80 }, dat: true },
  { key: 'late_shipment_rate', ten: 'Tỉ lệ giao trễ', gia_tri: o.tre ?? 5, dv: '%', nguong: { comparator: '<', value: 10 }, dat: true }] })
test('xu hướng: lần đầu chỉ lưu số; hôm sau xấu đi mới báo (kèm điểm phạt + mốc); tốt lên / đứng yên không báo', () => {
  const a = canhBaoMoi(sk({ huy: 2, chat: 100 }), { phat: 3 }) // đã biết 3 điểm phạt
  assert.equal(a.tin, null); assert.deepEqual(a.trangThai.so, { cancellation_rate: 2, non_fulfillment_rate: 1, response_rate: 100 })
  assert.equal(canhBaoMoi(sk({ huy: 2, chat: 100 }), a.trangThai).tin, null) // đứng yên
  assert.equal(canhBaoMoi(sk({ huy: 1, chat: 100, nfr: 0.5 }), a.trangThai).tin, null) // tốt lên
  assert.equal(canhBaoMoi(sk({ huy: 2, chat: 100, tre: 9 }), a.trangThai).tin, null) // giao trễ không nằm trong danh sách theo dõi
  const b = canhBaoMoi(sk({ huy: 3.5, chat: 95 }), a.trangThai).tin
  assert.match(b, /Xấu đi so với hôm qua/)
  assert.match(b, /Tỉ lệ huỷ: 2% → \*\*3,5%\*\* \(ngưỡng < 5%\)\n {2}Shopee không phạt riêng tỉ lệ huỷ/)
  assert.match(b, /Tỉ lệ phản hồi chat: 100% → \*\*95%\*\* \(ngưỡng >= 80%\)\n {2}Shopee không tính điểm phạt/)
  assert.ok(!/• Tỉ lệ đơn không thành công/.test(b)) // NFR đứng yên → không có dòng riêng
  assert.match(b, /Điểm phạt hiện tại: 3 \(mốc 3 điểm: không được tham gia CTKM/)
  assert.match(canhBaoMoi(sk({ huy: 2, chat: 100, nfr: 12 }), a.trangThai).tin, /1% → \*\*12%\*\*.*\n {2}Sao Quả Tạ: ≥ 10% → 1 điểm/)
})
test('xu hướng: hôm nay Shopee không trả số → không báo, giữ số cũ để mai so', () => {
  const r = canhBaoMoi(sk({ huy: null, chat: 100 }), { phat: 3, so: { cancellation_rate: 2, response_rate: 100 } })
  assert.equal(r.tin, null); assert.equal(r.trangThai.so.cancellation_rate, 2)
})

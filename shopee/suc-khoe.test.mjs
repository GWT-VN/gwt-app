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

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dungPlan } from './xuat-plan.mjs'

// Một dòng máy + một dòng lõi đúng bố cục file của artifact "Bảng giá Shopee – Facebook" (bản v8, 27/10/2026).
const MAY = [{ machine: 'CTS20', fb_price: 33957500, shopee_base: 45942500, gift: 'quà 14,9tr', occasion: 'Ngày thường', shop_pct: 28,
  hannah_pct: 30, hannah_label: 'Daily live', shop_customer: 30430000, hannah_customer: 29510000, shop_revenue: 27399538,
  shop_revenue_aff: 22470105, hannah_revenue: 21856313, status: 'change', note: 'đang 30% → đổi 28%', fb_base: 39950000, fb_pct: 15,
  gift_detail: 'Tổng giá trị 54.850.000đ\n• 02 bình gas' }]
const LOI = [{ machine: 'B04', filter: 'NF', shopee_pct: 9, fb_price: 1575000, shopee_base: 2100000, price_after: 1911000,
  customer_sees: 1643460, shop_revenue: 1530430, status: 'change', note: 'chưa kiểm trên app' }]

test('giữ nguyên các cột bản tin đang đọc', () => {
  const p = dungPlan(MAY, LOI, '2026-10-27')
  assert.equal(p.may[0].khach, 30430000)
  assert.equal(p.may[0].nhan, 27399538)
  assert.equal(p.may[0].nhan_aff, 22470105)
  assert.deepEqual([p.loi[0].khach, p.loi[0].nhan], [1643460, 1530430])
})

test('thêm cột khách thấy cho file khuyến mại của Bắp', () => {
  const m = dungPlan(MAY, LOI, '2026-10-27').may[0]
  assert.deepEqual(
    { goc: m.goc_shopee, giam: m.giam, hg: m.hannah_giam, hct: m.hannah_ct, hk: m.hannah_khach, fg: m.fb_goc, fgi: m.fb_giam,
      fb: m.fb_gia, qua: m.qua, tt: m.trang_thai, gc: m.ghi_chu },
    { goc: 45942500, giam: 28, hg: 30, hct: 'Daily live', hk: 29510000, fg: 39950000, fgi: 15, fb: 33957500,
      qua: 'Tổng giá trị 54.850.000đ\n• 02 bình gas', tt: 'change', gc: 'đang 30% → đổi 28%' })
  const l = dungPlan(MAY, LOI, '2026-10-27').loi[0]
  assert.deepEqual({ goc: l.goc_shopee, giam: l.giam, sau: l.sau_km, fb: l.fb_gia, tt: l.trang_thai, gc: l.ghi_chu },
    { goc: 2100000, giam: 9, sau: 1911000, fb: 1575000, tt: 'change', gc: 'chưa kiểm trên app' })
})

test('không mang số Hannah thực nhận (Bắp không cần, không ai đối chiếu)', () => {
  assert.ok(!JSON.stringify(dungPlan(MAY, LOI, '2026-10-27')).includes('21856313'))
})

test('trạng thái lạ thì báo lỗi, không đoán', () => {
  assert.throws(() => dungPlan([{ ...MAY[0], status: 'xong' }], LOI, '2026-10-27'), /trạng thái/)
})

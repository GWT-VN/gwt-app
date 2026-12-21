// node --test shopee/quang-cao.test.mjs : quảng cáo Shopee — cộng đúng chi phí/doanh thu/ROAS, chiến dịch tốn nhất có tên, gợi ý từ khoá.
import test from 'node:test'
import assert from 'node:assert/strict'
import { docQuangCao, vietQuangCao, vietTuKhoa } from './quang-cao.mjs'

const ngay = (d, chi, gmv, don) => ({ date: d, impression: 1000, clicks: 10, expense: chi, broad_gmv: gmv, broad_order: don })
const khach = { danhSachSanPham: async () => [{ item_id: 9, ten: 'Máy lọc CTD50' }], goi: async (p, { query }) => ({ response: {
  '/api/v2/ads/get_total_balance': { total_balance: 1500000 },
  '/api/v2/ads/get_all_cpc_ads_daily_performance': [ngay('01-10-2026', 100000, 500000, 1), ngay('02-10-2026', 50000, 0, 0)],
  '/api/v2/ads/get_product_level_campaign_id_list': { has_next_page: false, campaign_list: [{ campaign_id: 1 }, { campaign_id: 2 }] },
  '/api/v2/ads/get_product_campaign_daily_performance': { campaign_list: [
    { campaign_id: 1, metrics_list: [{ expense: 120000, broad_gmv: 500000 }, { expense: 10000, broad_gmv: 0 }] },
    { campaign_id: 2, metrics_list: [{ expense: 0, broad_gmv: 0 }] }] },
  '/api/v2/ads/get_product_level_campaign_setting_info': { campaign_list: [{ campaign_id: 1, common_info: { ad_name: 'CTD50 tìm kiếm', campaign_status: 'ongoing' } }] },
  '/api/v2/ads/get_recommended_item_list': [{ item_id: 9 }],
  '/api/v2/ads/get_recommended_keyword_list': { suggested_keyword_list: [{ keyword: 'máy lọc nước', search_volume: 5000, suggested_bid: 1200, quality_score: 8 }] },
}[p] }) }

test('tổng chi phí, doanh thu, đơn, ROAS; số dư; chiến dịch tốn nhất có tên; sản phẩm Shopee gợi ý có tên', async () => {
  const t = vietQuangCao(await docQuangCao(khach, { soNgay: 7, nowMs: Date.UTC(2026, 9, 10) }))
  assert.match(t, /Chi 150\.000đ · doanh thu 500\.000đ · 1 đơn \(Shopee tính cả đơn gián tiếp sau click\) · ROAS 3,3/)
  assert.match(t, /tốn nhất \(130\.000đ \/ 150\.000đ tổng chi; phần còn lại là loại quảng cáo khác\)/)
  assert.match(t, /Số dư quảng cáo: 1\.500\.000đ/)
  assert.match(t, /CTD50 tìm kiếm \(ongoing\): chi 130\.000đ · doanh thu 500\.000đ/)
  assert.ok(!/chiến dịch 2/.test(t)) // chiến dịch không tiêu đồng nào thì không liệt kê
  assert.match(t, /Shopee gợi ý chạy quảng cáo: Máy lọc CTD50/)
})

test('gợi ý từ khoá cho 1 sản phẩm: từ khoá, lượt tìm, giá thầu gợi ý', async () => {
  assert.match(vietTuKhoa((await khach.goi('/api/v2/ads/get_recommended_keyword_list', { query: {} })).response), /máy lọc nước — 5\.000 lượt tìm · thầu gợi ý 1\.200đ/)
})

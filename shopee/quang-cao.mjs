// Quảng cáo Shopee (Dũng chọn 2026-10-10): số dư, chi phí / doanh thu / ROAS theo ngày, chiến dịch tốn nhất, gợi ý — CHỈ ĐỌC.
// Tạo/sửa chiến dịch (tốn tiền thật) chưa làm.
import { z } from 'zod'
import { duocTra } from './kenh.mjs'
import { chu, che } from './duyet.mjs'

const tien = (n) => `${Math.round(Number(n || 0)).toLocaleString('vi-VN')}đ`
const so1 = (n) => Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 1 })
const dmy = (ms) => { const d = new Date(ms + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${d.getUTCFullYear()}` }
const cong = (ds, k) => ds.reduce((a, x) => a + Number(x[k] || 0), 0)

// soNgay ngày gần nhất, tính đến HÔM QUA (số hôm nay chưa chốt).
export async function docQuangCao(khach, { soNgay = 7, nowMs = Date.now() } = {}) {
  const g = async (p, q = {}) => (await khach.goi(p, { query: q })).response
  const tu = dmy(nowMs - soNgay * 86400e3), den = dmy(nowMs - 86400e3)
  const [du, ngay, ids, goiY] = await Promise.all([g('/api/v2/ads/get_total_balance'), g('/api/v2/ads/get_all_cpc_ads_daily_performance', { start_date: tu, end_date: den }),
    g('/api/v2/ads/get_product_level_campaign_id_list', { ad_type: 'all', offset: 0, limit: 100 }), g('/api/v2/ads/get_recommended_item_list')])
  const idList = (ids?.campaign_list || []).map((c) => c.campaign_id)
  let cd = []
  if (idList.length) {
    const hq = await g('/api/v2/ads/get_product_campaign_daily_performance', { campaign_id_list: idList.join(','), start_date: tu, end_date: den })
    cd = (hq?.campaign_list || []).map((c) => ({ id: c.campaign_id, chi: cong(c.metrics_list || [], 'expense'), gmv: cong(c.metrics_list || [], 'broad_gmv') }))
      .filter((c) => c.chi > 0).sort((a, b) => b.chi - a.chi).slice(0, 5)
    if (cd.length) {
      const tt = await g('/api/v2/ads/get_product_level_campaign_setting_info', { campaign_id_list: cd.map((c) => c.id).join(','), info_type_list: '1' })
      for (const c of cd) { const i = (tt?.campaign_list || []).find((x) => x.campaign_id === c.id)?.common_info; c.ten = i?.ad_name || `chiến dịch ${c.id}`; c.trang_thai = i?.campaign_status || '' }
    }
  }
  const tenSp = new Map((await khach.danhSachSanPham().catch(() => [])).map((p) => [Number(p.item_id), p.ten]))
  const ds = Array.isArray(ngay) ? ngay : []
  return { tu, den, soDu: du?.total_balance, chi: cong(ds, 'expense'), gmv: cong(ds, 'broad_gmv'), don: cong(ds, 'broad_order'),
    click: cong(ds, 'clicks'), hien: cong(ds, 'impression'), chienDich: cd,
    goiY: (Array.isArray(goiY) ? goiY : []).map((x) => tenSp.get(Number(x.item_id)) || `item ${x.item_id}`) }
}

export function vietQuangCao(q) {
  return [`**Quảng cáo Shopee ${q.tu.slice(0, 5).replace('-', '/')} → ${q.den.slice(0, 5).replace('-', '/')}**`,
    `Chi ${tien(q.chi)} · doanh thu ${tien(q.gmv)} · ${q.don} đơn (Shopee tính cả đơn gián tiếp sau click) · ROAS ${q.chi ? so1(q.gmv / q.chi) : '—'} · ${q.hien.toLocaleString('vi-VN')} lượt hiện, ${q.click.toLocaleString('vi-VN')} click`,
    `Số dư quảng cáo: ${q.soDu == null ? '—' : tien(q.soDu)}`,
    // Danh sách chiến dịch chỉ có quảng cáo SẢN PHẨM; quảng cáo shop / GMS không nằm trong đó (đo 2026-10-10: 3 chiến dịch
    // sản phẩm = 234k / 934k tổng chi) → ghi rõ phần đó chiếm bao nhiêu để không đọc nhầm là toàn bộ.
    ...(q.chienDich.length ? [`Chiến dịch quảng cáo sản phẩm tốn nhất (${tien(cong(q.chienDich, 'chi'))} / ${tien(q.chi)} tổng chi; phần còn lại là loại quảng cáo khác):`,
      ...q.chienDich.map((c) => `• ${c.ten.length > 60 ? `${c.ten.slice(0, 57)}…` : c.ten}${c.trang_thai ? ` (${c.trang_thai})` : ''}: chi ${tien(c.chi)} · doanh thu ${tien(c.gmv)} · ROAS ${so1(c.gmv / c.chi)}`)] : []),
    ...(q.goiY.length ? [`Shopee gợi ý chạy quảng cáo: ${q.goiY.slice(0, 8).join('; ')}`] : [])].join('\n')
}

export const vietTuKhoa = (r) => {
  const ds = (r?.suggested_keyword_list || []).sort((a, b) => b.search_volume - a.search_volume).slice(0, 15)
  return ds.length ? ds.map((k) => `• ${k.keyword} — ${Number(k.search_volume).toLocaleString('vi-VN')} lượt tìm · thầu gợi ý ${tien(k.suggested_bid)}`).join('\n') : 'Shopee không có gợi ý từ khoá cho sản phẩm này.'
}

// Router mcp.mjs gọi.
export function dangKy(s, { khach, kenhCha, chatId }) {
  s.registerTool('quang_cao', { description: 'Quảng cáo Shopee GWT: số dư, chi phí / doanh thu / đơn / ROAS của N ngày gần nhất (mặc định 7, tối đa 30), chiến dịch tốn nhất, sản phẩm Shopee gợi ý chạy. ' +
    'Có item_id → gợi ý từ khoá cho sản phẩm đó (lượt tìm, giá thầu). CHỈ ĐỌC — không tạo/sửa chiến dịch.',
    inputSchema: { chat_id: chatId, so_ngay: z.number().int().min(1).max(30).optional(), item_id: z.number().int().optional() } }, async ({ chat_id, so_ngay, item_id }) => {
    if (!(await duocTra(chat_id, kenhCha))) return chu('Chỉ xem quảng cáo Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
    try {
      if (item_id) return chu(vietTuKhoa((await khach.goi('/api/v2/ads/get_recommended_keyword_list', { query: { item_id, input_keyword: '' } })).response))
      return chu(vietQuangCao(await docQuangCao(khach, { soNgay: so_ngay ?? 7 })))
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  })
}

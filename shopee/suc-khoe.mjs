// Sức khoẻ shop (Dũng chọn 2026-10-10): chỉ số Shopee chấm shop, điểm phạt, đơn đang tính giao trễ — CHỈ ĐỌC.
// Lệnh suc_khoe_shop hỏi lúc nào cũng được; báo cáo tuần có mục này; việc 8h hằng ngày (dinh-ky.mjs) chỉ cảnh báo cái MỚI.
import { z } from 'zod'
import { duocTra } from './kenh.mjs'
import { chu, che } from './duyet.mjs'

// Chỉ số không có trong bảng này thì bỏ qua (Shopee trả cả chỉ số con, tên kỹ thuật khó hiểu).
const TEN = { non_fulfillment_rate: 'Tỉ lệ đơn không thành công', cancellation_rate: 'Tỉ lệ huỷ', late_shipment_rate: 'Tỉ lệ giao trễ',
  return_refund_rate: 'Tỉ lệ trả hàng/hoàn tiền', preparation_time: 'Thời gian chuẩn bị hàng', response_rate: 'Tỉ lệ phản hồi chat',
  shop_rating: 'Đánh giá shop', pre_order_listing_rate: 'Tỉ lệ sản phẩm đặt trước',
  severe_listing_violations: 'Vi phạm đăng bán nghiêm trọng', other_listing_violations: 'Vi phạm đăng bán khác' }
const DON_VI = { 2: '%', 4: ' ngày' } // unit Shopee: 1 = số đếm, 2 = %, 4 = ngày (đo 2026-10-10)
const so = (v) => Number(v).toLocaleString('vi-VN', { maximumFractionDigits: 2 })
const dat = (v, t) => (v == null ? null : { '<': v < t.value, '<=': v <= t.value, '>': v > t.value, '>=': v >= t.value }[t.comparator] ?? null)
const ngayVN = (s) => { const d = new Date(s * 1000 + 7 * 3600e3); return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}` }

export async function docSucKhoe(khach) {
  const g = async (p, q = {}) => (await khach.goi(p, { query: q })).response || {}
  const [p, phat, tre, xu] = await Promise.all([g('/api/v2/account_health/get_shop_performance'),
    g('/api/v2/account_health/get_penalty_point_history', { page_no: 1, page_size: 20 }),
    g('/api/v2/account_health/get_late_orders', { page_no: 1, page_size: 20 }),
    g('/api/v2/account_health/get_punishment_history', { page_no: 1, page_size: 20, punishment_status: 1 })])
  const chiSo = (p.metric_list || []).filter((m) => TEN[m.metric_name]).map((m) => ({ key: m.metric_name, ten: TEN[m.metric_name],
    gia_tri: m.current_period, dv: DON_VI[m.unit] || '', nguong: m.target, dat: dat(m.current_period, m.target || {}) }))
  return { muc: p.overall_performance?.rating, truot: p.overall_performance || {}, chiSo,
    phat: { tong: phat.total_count || 0, ds: phat.penalty_point_list || [] }, tre: tre.total_count || 0, xuPhat: xu.total_count || 0 }
}

const dong = (c) => `• ${c.ten}: ${c.gia_tri == null ? 'chưa có số' : so(c.gia_tri) + c.dv}${c.dat === false ? ` (cần ${c.nguong.comparator} ${so(c.nguong.value)}${c.dv})` : ''}`
export function vietSucKhoe(sk) {
  const truot = sk.chiSo.filter((c) => c.dat === false), con = sk.chiSo.filter((c) => c.dat !== false)
  const t = sk.truot, gan = sk.phat.ds[0]
  return [`**Sức khoẻ shop Shopee** · Shopee xếp mức ${sk.muc ?? '?'} · nhóm chưa đạt: giao hàng ${t.fulfillment_failed ?? 0}, đăng bán ${t.listing_failed ?? 0}, chăm sóc khách ${t.custom_service_failed ?? 0}`,
    ...(truot.length ? ['⚠️ Chưa đạt:', ...truot.map(dong)] : ['✅ Mọi chỉ số đều đạt ngưỡng.']),
    ...(con.length ? ['Các chỉ số khác:', ...con.map(dong)] : []),
    `Điểm phạt: ${sk.phat.tong} lần${gan ? ` (gần nhất ${ngayVN(gan.issue_time)}, ${gan.latest_point_num} điểm)` : ''} · đơn đang tính giao trễ: ${sk.tre} · đang bị hạn chế: ${sk.xuPhat}`].join('\n')
}

// Xu hướng xấu đi so với hôm qua (sổ yêu cầu #3, 17/11/2026: chỉ báo khi số đổi theo chiều xấu, không báo hằng ngày).
// xau: +1 = tăng là xấu, −1 = giảm là xấu. phat: luật Sao Quả Tạ — tài liệu "Hệ Thống Sao Quả Tạ" của Shopee VN (Trung tâm hỗ
// trợ người bán, không ghi ngày; tải 17/11/2026). Shopee đổi luật → sửa ở đây.
const THEO_DOI = {
  cancellation_rate: { xau: 1, phat: 'Không phạt riêng; huỷ do lỗi shop tính vào tỉ lệ đơn không thành công (≥ 10%: 1 điểm · thêm ≥ 30 đơn: 2 điểm)' },
  non_fulfillment_rate: { xau: 1, phat: 'Sao Quả Tạ: ≥ 10%: 1 điểm · thêm ≥ 30 đơn không thành công (7 ngày): 2 điểm' },
  response_rate: { xau: -1, phat: 'Không tính điểm phạt (chỉ phạt chat/trả lời đánh giá thô tục: 2 điểm)' },
}
const MOC_PHAT = '3 điểm: không được tham gia CTKM Shopee 28 ngày · 6 điểm: thêm mất hỗ trợ phí vận chuyển, ẩn sản phẩm 28 ngày · về 0 thứ Hai đầu quý'
// Thẻ (embed) gọn như bản tin đơn (Dũng 2026-11-17: "không cần nhiều icon"): tên ô = chỉ số, số chính in đậm, ngưỡng trong `…`,
// giải thích chữ nhỏ (-#). Cam Shopee như thẻ đơn.
const MAU = 0xEE4D2D
const SS = { '>=': '≥', '<=': '≤' }
const nguong = (c) => (c.nguong ? `  \`ngưỡng ${SS[c.nguong.comparator] ?? c.nguong.comparator} ${so(c.nguong.value)}${c.dv}\`` : '')
export function xauDi(sk, soCu = {}) {
  return sk.chiSo.filter((c) => THEO_DOI[c.key] && c.gia_tri != null && soCu[c.key] != null && (c.gia_tri - soCu[c.key]) * THEO_DOI[c.key].xau > 0)
    .map((c) => ({ name: c.ten, value: `${so(soCu[c.key])}${c.dv} → **${so(c.gia_tri)}${c.dv}**${nguong(c)}\n-# ${THEO_DOI[c.key].phat}` }))
}
// Thẻ → chữ thường (in --dry, test).
export const chuThe = (t) => (typeof t === 'string' ? t : [t.content, ...(t.embeds || []).flatMap((e) => [e.title, e.description, ...(e.fields || []).flatMap((f) => [f.name, f.value]), e.footer?.text])].filter(Boolean).join('\n'))

// Việc 8h: chỉ báo khi có điểm phạt mới / đơn trễ / chỉ số mới rớt so với lần báo trước (không lặp cùng tình trạng mỗi ngày),
// hoặc chỉ số theo dõi (THEO_DOI) xấu đi so với hôm qua. tin = { embeds: [1 thẻ] } | null.
export function canhBaoMoi(sk, cu = {}) {
  const rot = sk.chiSo.filter((c) => c.dat === false).map((c) => c.key).sort()
  const moiRot = sk.chiSo.filter((c) => c.dat === false && !(cu.rot || []).includes(c.key))
  const phatMoi = sk.phat.tong - (cu.phat ?? 0), xau = xauDi(sk, cu.so)
  const o = [...moiRot.map((c) => ({ name: c.ten, value: `**${c.gia_tri == null ? 'chưa có số' : so(c.gia_tri) + c.dv}**${nguong(c)}\n-# Mới chưa đạt ngưỡng` })),
    ...xau,
    ...(phatMoi > 0 ? [{ name: 'Điểm phạt mới', value: `**+${phatMoi}** · tổng ${sk.phat.tong}\n-# Xem Seller Center › Sức khoẻ shop` }] : []),
    ...(sk.tre > 0 ? [{ name: 'Đơn đang tính giao trễ', value: `**${sk.tre}** đơn\n-# Chuẩn bị/giao ngay` }] : [])]
  const tin = o.length ? { embeds: [{ title: `Sức khoẻ shop Shopee${xau.length ? ' · xấu đi so với hôm qua' : ''}`, color: MAU, fields: o,
    footer: { text: `Điểm phạt hiện tại: ${sk.phat.tong} · ${MOC_PHAT}` } }] } : null
  // Giữ số cũ khi hôm nay Shopee không trả số (null) — hôm sau vẫn so được.
  const soNay = Object.fromEntries(sk.chiSo.filter((c) => THEO_DOI[c.key] && c.gia_tri != null).map((c) => [c.key, c.gia_tri]))
  return { tin, trangThai: { rot, phat: sk.phat.tong, so: { ...cu.so, ...soNay } } }
}

// Router mcp.mjs gọi.
export function dangKy(s, { khach, kenhCha, chatId }) {
  s.registerTool('suc_khoe_shop', { description: 'Sức khoẻ shop Shopee GWT: chỉ số Shopee chấm (giao trễ, huỷ, phản hồi chat…) so với ngưỡng, điểm phạt, đơn đang tính giao trễ. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId } }, async ({ chat_id }) => {
    if (!(await duocTra(chat_id, kenhCha))) return chu('Chỉ xem sức khoẻ shop ở #e-com, #ai-team hoặc #bắp-team.', true)
    try { return chu(vietSucKhoe(await docSucKhoe(khach))) } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  })
}

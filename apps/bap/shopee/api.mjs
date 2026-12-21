// Khách gọi Shopee Open API v2 cho Bắp: ký (ky.mjs), lấy/làm mới token có khoá (token.mjs), kéo đơn.
// Đọc: đơn, vận đơn, sản phẩm, giảm giá. GHI (từ 2026-10-06, spec 2026-10-06-bap-shopee-sua-design.md): các hàm `ghi*`
// bên dưới — CHỈ được gọi từ sua.mjs sau khi qua rào người + xác nhận Reply; không lệnh MCP nào gọi thẳng.
import { homedir } from 'node:os'
import { join } from 'node:path'
import { dungUrl } from './ky.mjs'
import { docBiMat, layAccessToken } from './token.mjs'

export const MAC_DINH = {
  host: 'https://partner.shopeemobile.com',
  biMatPath: join(homedir(), 'Bots', '.secrets', 'shopee-bap.json'),
  lockPath: join(homedir(), 'Bots', '.secrets', 'shopee-bap.lock'),
}
const CUA_SO_S = 15 * 86400 // Shopee: khoảng create_time mỗi lần gọi ≤ 15 ngày
const LO_CHI_TIET = 50      // get_order_detail nhận tối đa 50 mã
// Hạn giờ mỗi lời gọi — PHẢI ngắn hơn 60s (ngưỡng coi khoá token là của tiến trình chết, token.mjs). Không có hạn
// giờ thì một lần làm mới treo > 60s bị bên kia chiếm khoá và làm mới chồng → token chết (review 2026-10-05).
const HAN_GIO_MS = 15_000

export function taoKhach({ biMatPath = MAC_DINH.biMatPath, lockPath = MAC_DINH.lockPath, fetch = globalThis.fetch,
  now = () => Date.now(), host = MAC_DINH.host } = {}) {

  async function goiTho(path, { query = {}, body, bm, token, nhiPhan = false }) {
    const url = dungUrl({ host, path, partnerId: bm.partner_id, partnerKey: bm.partner_key, ts: Math.floor(now() / 1000),
      query, token, shopId: bm.shop_id })
    const init = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { method: 'GET' }
    // GET quá hạn giờ / lỗi mạng → thử lại ĐÚNG 1 lần, mỗi lần hạn giờ riêng (bản tin 23h 16/11 chết vì 1 lời gọi chậm).
    // POST không thử lại: ghi shop có thể đã ăn; làm mới token thử lại có thể đốt refresh_token và giữ khoá quá 60s.
    let res
    for (let lan = 0; ; lan++) {
      try { res = await fetch(url, { ...init, signal: AbortSignal.timeout(HAN_GIO_MS) }); break }
      catch (e) { if (body || lan >= 1 || !['TimeoutError', 'AbortError', 'TypeError'].includes(e?.name)) throw e }
    }
    // Tải phiếu vận đơn: Shopee trả PDF nhị phân khi thành công, JSON khi lỗi.
    if (nhiPhan && /pdf|octet/i.test(res.headers.get('content-type') || '')) {
      if (res.status >= 400) throw new Error(`Shopee HTTP ${res.status} (${path})`)
      return Buffer.from(await res.arrayBuffer())
    }
    const text = await res.text()
    let json
    try { json = text ? JSON.parse(text) : {} } catch { throw new Error(`Shopee trả về không phải JSON (HTTP ${res.status})`) }
    if (json.error) throw new Error(`Shopee lỗi [${json.error}] ${json.message || ''} (${path})`.trim())
    if (res.status >= 400) throw new Error(`Shopee HTTP ${res.status} (${path})`)
    return json
  }

  // Làm mới: ký PUBLIC, body là SỐ (theo Sales Tracking đã chạy thật).
  const lamMoi = (refreshToken, shopId) => {
    const bm = docBiMat(biMatPath)
    return goiTho('/api/v2/auth/access_token/get', { bm,
      body: { refresh_token: refreshToken, shop_id: Number(shopId), partner_id: Number(bm.partner_id) } })
  }

  async function goi(path, { query, body, public: congKhai = false, nhiPhan = false } = {}) {
    if (congKhai) return goiTho(path, { query, body, bm: docBiMat(biMatPath) })
    const bm = await layAccessToken({ path: biMatPath, lockPath, now, lamMoi })
    return goiTho(path, { query, body, bm, token: bm.access_token, nhiPhan })
  }

  // Gọi public bằng bí mật TRONG BỘ NHỚ (cap-quyen: chưa được ghi file trước khi đổi code lấy token thành công).
  const goiVoi = (bm, path, { query, body } = {}) => goiTho(path, { query, body, bm })

  // Mã vận đơn: package_list của get_order_detail thường KHÔNG có (research §9/§11) → hỏi logistics (CHỈ ĐỌC).
  async function trackingNumber(orderSn, packageNumber) {
    const r = await goi('/api/v2/logistics/get_tracking_number', { query: { order_sn: orderSn, package_number: packageNumber } })
    return r.response?.tracking_number || ''
  }

  // Hành trình vận chuyển (CHỈ ĐỌC): [{ update_time, description, logistics_status }], mới nhất trước.
  async function hanhTrinh(orderSn, packageNumber) {
    const r = await goi('/api/v2/logistics/get_tracking_info', { query: { order_sn: orderSn, ...(packageNumber ? { package_number: packageNumber } : {}) } })
    return r.response?.tracking_info || []
  }
  // Yêu cầu trả hàng/hoàn tiền 15 ngày qua (CHỈ ĐỌC) — để lấy lý do cho mục ↩️ bản tin.
  // ponytail: 1 trang 100 yêu cầu; shop ít trả hàng, nhiều hơn thì đi theo `more`.
  async function dsTraHang() {
    const den = Math.floor(now() / 1000)
    const r = await goi('/api/v2/returns/get_return_list', { query: { page_no: 0, page_size: 100, create_time_from: den - 15 * 86400, create_time_to: den } })
    return r.response?.return || []
  }

  async function listOrderSns(fromS, toS) {
    const thay = new Set()
    for (let tu = fromS; tu < toS; tu += CUA_SO_S) {
      const den = Math.min(tu + CUA_SO_S, toS)
      let cursor = ''
      do {
        const r = await goi('/api/v2/order/get_order_list', { query: { time_range_field: 'create_time', time_from: tu, time_to: den, page_size: 100, cursor } })
        const resp = r.response || {}
        for (const o of resp.order_list || []) if (o?.order_sn) thay.add(String(o.order_sn))
        cursor = resp.more ? (resp.next_cursor || '') : ''
      } while (cursor)
    }
    return [...thay]
  }

  // Trường vận chuyển/huỷ cho theo dõi vận chuyển (2026-12-15): lúc ĐVVC lấy, ĐVVC, ai huỷ + lý do, ngày dự kiến (VN hay = 0).
  async function orderDetails(sns, truong = 'item_list,package_list,pay_time,pickup_done_time,shipping_carrier,cancel_by,cancel_reason,buyer_cancel_reason,edt') {
    const out = []
    for (let i = 0; i < sns.length; i += LO_CHI_TIET) {
      const r = await goi('/api/v2/order/get_order_detail', { query: { order_sn_list: sns.slice(i, i + LO_CHI_TIET).join(','),
        response_optional_fields: truong } })
      out.push(...(r.response?.order_list || []))
    }
    return out
  }

  async function donGanDay(ngay = 30) {
    const den = Math.floor(now() / 1000)
    const sns = await listOrderSns(den - ngay * 86400, den)
    return sns.length ? orderDetails(sns) : []
  }

  // ── Báo cáo bán hàng (đọc) ──────────────────────────────────────────────────
  const chiTietDon = (sns) => orderDetails(sns, 'item_list,total_amount,cancel_by,cancel_reason,pay_time')
  // Tài chính theo lô ≤ 50 (POST, order_sn_list là MẢNG — theo Sales-Tracking đã chạy thật). Phản hồi parse phòng thủ.
  async function escrowLo(sns) {
    const out = []
    for (let i = 0; i < sns.length; i += LO_CHI_TIET) {
      const resp = (await goi('/api/v2/payment/get_escrow_detail_batch', { body: { order_sn_list: sns.slice(i, i + LO_CHI_TIET) } })).response
      const ds = Array.isArray(resp) ? resp : (resp?.order_income_list || resp?.escrow_detail_list || resp?.list || [])
      for (const d of ds) if (d) { const det = d.escrow_detail || d; if (!det.order_sn && d.order_sn) det.order_sn = d.order_sn; out.push(det) }
    }
    return out
  }

  // ── Sản phẩm (đọc) ────────────────────────────────────────────────────────
  async function danhSachSanPham() {
    const ids = []
    for (const st of ['NORMAL', 'UNLIST']) {
      let offset = 0, tiep = true
      while (tiep) {
        const r = (await goi('/api/v2/product/get_item_list', { query: { offset, page_size: 100, item_status: st } })).response || {}
        for (const i of r.item || []) ids.push(i.item_id)
        tiep = !!r.has_next_page; offset = r.next_offset ?? offset + 100
      }
    }
    const out = []
    for (let i = 0; i < ids.length; i += LO_CHI_TIET) {
      const r = (await goi('/api/v2/product/get_item_base_info', { query: { item_id_list: ids.slice(i, i + LO_CHI_TIET).join(',') } })).response || {}
      out.push(...(r.item_list || []))
    }
    for (const it of out) if (it.has_model) it.model_list = (await goi('/api/v2/product/get_model_list', { query: { item_id: it.item_id } })).response?.model || []
    return out.map(chuanSanPham)
  }
  async function sanPham(itemId) {
    const it = ((await goi('/api/v2/product/get_item_base_info', { query: { item_id_list: String(itemId) } })).response?.item_list || [])[0]
    if (!it) return null
    if (it.has_model) it.model_list = (await goi('/api/v2/product/get_model_list', { query: { item_id: it.item_id } })).response?.model || []
    return chuanSanPham(it)
  }

  // ── Giảm giá (đọc) ────────────────────────────────────────────────────────
  async function dsGiamGia(trangThai = 'all') {
    const out = []
    for (let page = 1; page < 20; page++) {
      const r = (await goi('/api/v2/discount/get_discount_list', { query: { discount_status: trangThai, page_no: page, page_size: 100 } })).response || {}
      out.push(...(r.discount_list || []))
      if (!r.more) break
    }
    return out
  }
  async function giamGia(discountId) {
    let info = null; const items = []
    for (let page = 1; page < 20; page++) {
      const r = (await goi('/api/v2/discount/get_discount', { query: { discount_id: discountId, page_no: page, page_size: 100 } })).response || {}
      if (!r.discount_id && !info) return null // không có chương trình này (review M9: trước đây trả {} như có)
      info = info || r; items.push(...(r.item_list || []))
      if (!r.more) break
    }
    return info ? { ...info, item_list: items } : null
  }

  // ── Vận chuyển (đọc) ──────────────────────────────────────────────────────
  const thongSoGiao = async (orderSn) => (await goi('/api/v2/logistics/get_shipping_parameter', { query: { order_sn: orderSn } })).response || {}

  // ── GHI (chỉ sua.mjs gọi) ─────────────────────────────────────────────────
  const ghiGia = async (itemId, ds) => khongLoi(await goi('/api/v2/product/update_price', { body: { item_id: Number(itemId),
    price_list: ds.map((x) => ({ model_id: Number(x.model_id || 0), original_price: x.gia })) } }))
  const ghiTon = async (itemId, ds) => khongLoi(await goi('/api/v2/product/update_stock', { body: { item_id: Number(itemId),
    stock_list: ds.map((x) => ({ model_id: Number(x.model_id || 0), seller_stock: [{ ...(x.location_id ? { location_id: x.location_id } : {}), stock: x.ton }] })) } }))
  const ghiItem = async (itemId, truong) => khongLoi(await goi('/api/v2/product/update_item', { body: { item_id: Number(itemId), ...truong } }))
  const ghiAnHien = async (itemId, an) => khongLoi(await goi('/api/v2/product/unlist_item', { body: { item_list: [{ item_id: Number(itemId), unlist: !!an }] } }))
  const ghiTaoGiamGia = async ({ ten, tu, den }) => (await goi('/api/v2/discount/add_discount', { body: { discount_name: ten, start_time: tu, end_time: den } })).response?.discount_id
  // Nhiều phân loại của CÙNG sản phẩm → một mục item_id với nhiều model_list (review M1: lặp item_id bị Shopee từ chối/đè).
  const spGiamGia = (ds) => {
    const theoSp = new Map()
    for (const x of ds) {
      const id = Number(x.item_id)
      if (!x.model_id) { theoSp.set(id, { item_id: id, purchase_limit: 0, item_promotion_price: x.gia_giam }); continue }
      const it = theoSp.get(id) || { item_id: id, purchase_limit: 0, model_list: [] }
      it.model_list.push({ model_id: Number(x.model_id), model_promotion_price: x.gia_giam }); theoSp.set(id, it)
    }
    return [...theoSp.values()]
  }
  const ghiThemSpGiamGia = async (id, ds) => khongLoi(await goi('/api/v2/discount/add_discount_item', { body: { discount_id: Number(id), item_list: spGiamGia(ds) } }))
  const ghiSuaSpGiamGia = async (id, ds) => khongLoi(await goi('/api/v2/discount/update_discount_item', { body: { discount_id: Number(id), item_list: spGiamGia(ds) } }))
  const ghiBoSpGiamGia = async (id, itemId, modelId) => khongLoi(await goi('/api/v2/discount/delete_discount_item', { body: { discount_id: Number(id), item_id: Number(itemId), ...(modelId ? { model_id: Number(modelId) } : {}) } }))
  const ghiKetThucGiamGia = async (id) => khongLoi(await goi('/api/v2/discount/end_discount', { body: { discount_id: Number(id) } }))
  const ghiXoaGiamGia = async (id) => khongLoi(await goi('/api/v2/discount/delete_discount', { body: { discount_id: Number(id) } }))
  const ghiChuanBiDon = async (orderSn, cach) => khongLoi(await goi('/api/v2/logistics/ship_order', { body: { order_sn: orderSn, ...cach } }))

  // ── Phiếu vận đơn (PDF) ───────────────────────────────────────────────────
  async function phieuVanDon(orderSn, trackingNumber, { cho = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
    const p = (await goi('/api/v2/logistics/get_shipping_document_parameter', { body: { order_list: [{ order_sn: orderSn }] } })).response?.result_list?.[0] || {}
    const loai = p.suggest_shipping_document_type || 'NORMAL_AIR_WAYBILL'
    let san = false
    khongLoi(await goi('/api/v2/logistics/create_shipping_document', { body: { order_list: [{ order_sn: orderSn, tracking_number: trackingNumber, shipping_document_type: loai }] } }))
    for (let i = 0; i < 10; i++) {
      const r = (await goi('/api/v2/logistics/get_shipping_document_result', { body: { order_list: [{ order_sn: orderSn, shipping_document_type: loai }] } })).response?.result_list?.[0] || {}
      if (r.fail_error || r.status === 'FAILED') throw new Error(`Shopee không tạo được phiếu (${r.fail_message || r.fail_error || 'FAILED'})`)
      if (r.status === 'READY') { san = true; break }
      await cho(1500)
    }
    if (!san) throw new Error('Shopee chưa tạo xong phiếu sau ~15 giây — thử lại sau ít phút')
    const pdf = await goi('/api/v2/logistics/download_shipping_document', { body: { shipping_document_type: loai, order_list: [{ order_sn: orderSn }] }, nhiPhan: true })
    if (!Buffer.isBuffer(pdf)) throw new Error('Shopee chưa trả file phiếu (có thể chưa sẵn sàng) — thử lại sau ít phút')
    return pdf
  }

  return { goi, goiVoi, trackingNumber, hanhTrinh, dsTraHang, listOrderSns, orderDetails, donGanDay, chiTietDon, escrowLo, danhSachSanPham, sanPham, dsGiamGia, giamGia, thongSoGiao,
    ghiGia, ghiTon, ghiItem, ghiAnHien, ghiTaoGiamGia, ghiThemSpGiamGia, ghiSuaSpGiamGia, ghiBoSpGiamGia, ghiKetThucGiamGia, ghiXoaGiamGia,
    ghiChuanBiDon, phieuVanDon }
}

// Shopee trả lỗi TỪNG PHẦN trong failure_list / error_list dù `error` rỗng — bỏ qua là tưởng ghi được mà không.
export function khongLoi(r) {
  const resp = r?.response || {}
  // result_list[].fail_error: kiểu báo lỗi từng đơn của các API phiếu vận đơn (review M2).
  const loi = [...(resp.failure_list || []), ...(resp.error_list || []), ...(resp.result_list || []).filter((x) => x?.fail_error)]
  if (loi.length) throw new Error(`Shopee từ chối: ${loi.map((x) => x.failed_reason || x.fail_message || x.fail_error || JSON.stringify(x)).join('; ').slice(0, 300)}`)
  return resp
}

// Gọn dữ liệu sản phẩm cho sua.mjs: không phân loại → 1 "phân loại" model_id 0 (đúng quy ước API update_price/stock).
export function chuanSanPham(it) {
  const tonCua = (s) => (s?.seller_stock || []).reduce((a, x) => a + Number(x.stock || 0), 0)
  const khoCua = (s) => (s?.seller_stock || [])[0]?.location_id || ''
  const pl = it.has_model
    ? (it.model_list || []).map((m) => ({ model_id: m.model_id, ten: m.model_name || '', sku: m.model_sku || '',
      gia: m.price_info?.[0]?.original_price ?? null, gia_hien: m.price_info?.[0]?.current_price ?? null, ton: tonCua(m.stock_info_v2), kho: khoCua(m.stock_info_v2) }))
    : [{ model_id: 0, ten: '', sku: it.item_sku || '', gia: it.price_info?.[0]?.original_price ?? null, gia_hien: it.price_info?.[0]?.current_price ?? null,
      ton: tonCua(it.stock_info_v2), kho: khoCua(it.stock_info_v2) }]
  const fl = it.description_info?.extended_description?.field_list
  const moTa = fl ? { loai: 'extended', chiChu: fl.every((f) => f.field_type === 'text'), chu: fl.filter((f) => f.field_type === 'text').map((f) => f.text).join('\n') }
    : { loai: 'normal', chiChu: true, chu: it.description || '' }
  return { item_id: it.item_id, ten: it.item_name || '', trang_thai: it.item_status, sku: it.item_sku || '', phan_loai: pl, mo_ta: moTa }
}

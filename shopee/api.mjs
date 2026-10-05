// Khách gọi Shopee Open API v2 cho Bắp: ký (ky.mjs), lấy/làm mới token có khoá (token.mjs), kéo đơn.
// CHỈ ĐỌC: không có hàm nào gọi API ghi (xác nhận đơn, in vận đơn…).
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

export function taoKhach({ biMatPath = MAC_DINH.biMatPath, lockPath = MAC_DINH.lockPath, fetch = globalThis.fetch,
  now = () => Date.now(), host = MAC_DINH.host } = {}) {

  async function goiTho(path, { query = {}, body, bm, token }) {
    const url = dungUrl({ host, path, partnerId: bm.partner_id, partnerKey: bm.partner_key, ts: Math.floor(now() / 1000),
      query, token, shopId: bm.shop_id })
    const init = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { method: 'GET' }
    const res = await fetch(url, init)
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

  async function goi(path, { query, body, public: congKhai = false } = {}) {
    if (congKhai) return goiTho(path, { query, body, bm: docBiMat(biMatPath) })
    const bm = await layAccessToken({ path: biMatPath, lockPath, now, lamMoi })
    return goiTho(path, { query, body, bm, token: bm.access_token })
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

  async function orderDetails(sns) {
    const out = []
    for (let i = 0; i < sns.length; i += LO_CHI_TIET) {
      const r = await goi('/api/v2/order/get_order_detail', { query: { order_sn_list: sns.slice(i, i + LO_CHI_TIET).join(','),
        response_optional_fields: 'item_list,package_list,pay_time' } })
      out.push(...(r.response?.order_list || []))
    }
    return out
  }

  async function donGanDay(ngay = 30) {
    const den = Math.floor(now() / 1000)
    const sns = await listOrderSns(den - ngay * 86400, den)
    return sns.length ? orderDetails(sns) : []
  }

  return { goi, listOrderSns, orderDetails, donGanDay }
}

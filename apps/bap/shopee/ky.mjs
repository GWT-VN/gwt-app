// Ký và dựng URL Shopee Open API v2 (hàm thuần). Đã đối chiếu với GWT-Sales-Tracking (tests/shopee.test.js):
//   public (auth): base = partner_id + path + timestamp
//   cấp shop     : base = partner_id + path + timestamp + access_token + shop_id
//   sign = HMAC-SHA256(partner_key, base) dạng hex CHỮ THƯỜNG; timestamp tính bằng GIÂY.
import { createHmac } from 'node:crypto'

export function kyHex(base, key) {
  return createHmac('sha256', key).update(base).digest('hex')
}

export function dungUrl({ host, path, partnerId, partnerKey, ts, query = {}, token, shopId }) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  q.set('partner_id', String(partnerId))
  q.set('timestamp', String(ts))
  let base = `${partnerId}${path}${ts}`
  if (token) {
    base += `${token}${shopId}`
    q.set('access_token', token)
    q.set('shop_id', String(shopId))
  }
  q.set('sign', kyHex(base, partnerKey))
  return `${host}${path}?${q}`
}

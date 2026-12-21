// Bộ đọc CCP Eton (kho HCM) — CHỈ ĐỌC. Trang CCP có nút tạo/huỷ đơn thật, nên an toàn nằm ở đây:
// mọi request tới eton.vn đi qua `choPhep` (danh sách trắng, fail-closed); file này không thao tác bấm nút nào.
// WebSocket (SignalR sau /reportHub/negotiate) KHÔNG đi qua ctx.route: hub chỉ đẩy xuống (push-only),
// không code trang nào gọi hub method, nên không có đường ghi qua đó.
import { homedir } from 'node:os'
import { join } from 'node:path'

export const HO_SO = join(homedir(), 'Bots', '.eton-ccp')
const CCP = 'https://ccp.eton.vn'
const TRANG_BAO_CAO = `${CCP}/Report/ReportInventoryInboundAndOutbound`

// So theo origin + pathname (bỏ query). 7 POST đọc cuối: trang báo cáo tự gọi khi mở (đo ở spike 25/11).
export const POST_CHO = new Set([
  'https://idp.eton.vn/login', `${CCP}/signin-oidc`,
  `${CCP}/Report/GetReportInventoryInboundAndOutbound`,
  ...['/reportHub/negotiate', '/ActionCenter/GetActionCenterInformation', '/Report/AllWarehouses', '/Report/AllObjectTypes',
    '/Report/AllTradingTypes', '/Report/GetConditionTypes', '/Category/GetCategoryByClient'].map((p) => CCP + p),
])
const CSP_BO_QUA = 'https://idp.eton.vn/csp/report'   // trang tự POST báo CSP: chặn nhưng không báo biChan

export function choPhep(method, url) {
  const m = String(method).toUpperCase()
  if (m === 'GET' || m === 'OPTIONS') return true
  if (m !== 'POST') return false
  try { const u = new URL(url); return POST_CHO.has(u.origin + u.pathname) } catch { return false }
}

export class LoiDangNhap extends Error { constructor(m) { super(m); this.name = 'LoiDangNhap' } }
export class LoiEton extends Error { constructor(m) { super(m); this.name = 'LoiEton' } }

/** URL sau goto: 'ok' = trang báo cáo, 'dang_nhap' = trang login idp, null = đang chuyển (authorize, form_post…) → chờ tiếp. */
export function ketUrl(href) {
  const u = new URL(href)
  if (u.origin + u.pathname === TRANG_BAO_CAO) return 'ok'
  if (u.hostname === 'idp.eton.vn' && /login/i.test(u.pathname)) return 'dang_nhap'
  return null
}

/** Promise p hoặc LoiEton sau ms (treo → lỗi, launchd mới chạy được lượt sau). */
export function gioiHan(p, ms, nhan) {
  let t
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new LoiEton(nhan)), ms) })]).finally(() => clearTimeout(t))
}

/** 'YYYY-MM-DD' 00:00 giờ VN (UTC+7) dạng ISO UTC. */
export const mocNgay = (ngay) => new Date(Date.parse(`${ngay}T00:00:00.000Z`) - 7 * 3600e3).toISOString()

/** Cổng điều khiển của trình duyệt treo (lệnh dang-nhap). CHỈ nghe 127.0.0.1 trên Mac mini. */
export const CDP_TREO = 'http://127.0.0.1:9333'

/** Gắn khoá chỉ đọc lên một context: chỉ GET/OPTIONS + POST trong danh sách trắng tới *.eton.vn. */
async function ganKhoa(ctx, biChan) {
  await ctx.route(/eton\.vn/, (route) => {
    const r = route.request()
    if (choPhep(r.method(), r.url())) return route.continue()
    if (!r.url().startsWith(CSP_BO_QUA)) biChan(r.method(), r.url())
    return route.abort()
  })
}

/**
 * Trình duyệt cho bot. Ưu tiên DÙNG CHUNG trình duyệt đang treo (dang-nhap, CEO muốn treo 26/11): mở 1 tab riêng, đọc xong
 * đóng tab + ngắt kết nối (không tắt trình duyệt — đo trên Mac mini: browser.close() của connectOverCDP chỉ ngắt).
 * Không có trình duyệt treo → tự mở ngầm như cũ.
 * giu: mở CÓ cửa sổ + cổng CDP_TREO để treo lâu (lệnh dang-nhap).
 */
export async function moTrinhDuyet({ coGiaoDien = false, biChan = () => {}, giu = false } = {}) {
  const { chromium } = await import('playwright')   // nạp muộn: test phần thuần không cần trình duyệt
  if (!coGiaoDien && !giu) {
    const b = await chromium.connectOverCDP(CDP_TREO, { timeout: 3000 }).catch(() => null)
    if (b) {
      const ctx = b.contexts()[0]
      await ganKhoa(ctx, biChan)
      const page = await ctx.newPage()
      return { ctx, page, treo: true, dong: async () => { await page.close().catch(() => {}); await b.close().catch(() => {}) } }
    }
  }
  // channel 'chromium' = chế độ ngầm mới, CÙNG binary Chrome với lúc có cửa sổ. Bản headless-shell mặc định không giải mã được
  // cookie do bản có cửa sổ ghi → xoá sạch phiên CCP (đo trên Mac mini 25/11). serviceWorkers: service worker sẽ lách ctx.route.
  const args = giu ? ['--remote-debugging-port=' + new URL(CDP_TREO).port, '--remote-debugging-address=127.0.0.1'] : []
  const ctx = await chromium.launchPersistentContext(HO_SO, { channel: 'chromium', headless: !(coGiaoDien || giu), viewport: null, serviceWorkers: 'block', args })
  await ganKhoa(ctx, biChan)
  const page = ctx.pages()[0] ?? await ctx.newPage()
  return { ctx, page, treo: false, dong: () => ctx.close() }
}

/** Kiểm 1 trang trả về: không phải JSON → LoiDangNhap; HasError / sai dạng → LoiEton. */
export function kiemTrang(text) {
  let j
  try { j = JSON.parse(text) } catch { throw new LoiDangNhap('CCP Eton trả về không phải JSON (hết phiên?)') }
  if (j?.HasError) throw new LoiEton([].concat(j.ErrorMessages ?? 'lỗi không rõ').join('; '))
  if (!j || !Array.isArray(j.Items)) throw new LoiEton('CCP trả JSON sai dạng')
  return j
}

/** Đọc báo cáo nhập-xuất-tồn của CCP từ ngày `tu` tới `den` (giờ VN, gồm cả 2 đầu) → mảng Items. */
export async function docNhapXuat(page, { tu, den }) {
  // Cookie CCP chỉ sống trong phiên → mỗi lần mở đi ccp → idp authorize → form_post tự submit → ccp/signin-oidc; goto có thể xong giữa chừng.
  await page.goto(TRANG_BAO_CAO)
  try { await page.waitForURL((u) => ketUrl(u.href) !== null, { timeout: 30e3 }) } catch {
    throw new LoiEton(`CCP không về trang báo cáo sau 30 s (đang ở ${new URL(page.url()).origin}${new URL(page.url()).pathname})`)
  }
  if (ketUrl(page.url()) === 'dang_nhap') throw new LoiDangNhap('CCP Eton đòi đăng nhập lại')
  const tuIso = mocNgay(tu)
  const denIso = new Date(Date.parse(mocNgay(den)) + 86400e3 - 1000).toISOString()   // 23:59:59 giờ VN
  const items = []
  for (let trang = 1, tong = 1; trang <= tong; trang++) {
    const text = await gioiHan(page.evaluate(async (b) => {
      const r = await fetch('/Report/GetReportInventoryInboundAndOutbound', {
        method: 'POST', credentials: 'include', signal: AbortSignal.timeout(60e3),
        headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest' },
        body: new URLSearchParams(b).toString(),
      })
      return r.text()
    }, { FromDate: tuIso, ToDate: denIso, SearchContent: '', WarehouseId: '-1', TransDesc: '', ObjectType: '', PageIndex: String(trang), RecordsPerPage: '1000' }), 120e3, `CCP treo khi đọc trang ${trang}`)
    const j = kiemTrang(text)
    items.push(...j.Items)
    tong = j.TotalPages ?? 1
  }
  return items
}

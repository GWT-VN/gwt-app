// admin/so-quy/sb-app.mjs — Supabase REST (service_role) cho hàng chờ khoản nhập trên app: bảng cashbook.requests + bucket
// cashbook-uploads (khuôn bo-may/xet-duyet-chi-phi/sb.mjs). Không thêm dependency. Schema cashbook → header Profile.
const SB_URL = process.env.SUPABASE_URL || 'https://qynpywysgltspmgnhhga.supabase.co'
const BUCKET = 'cashbook-uploads'
function headers(them = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY // đọc lúc gọi (chay-dinh-ky.sh nạp admin.env trước khi chạy node)
  if (!key) throw new Error('Thiếu khoá service role Supabase trong admin.env')
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...them }
}
async function goi(duong, init, ten) {
  const res = await fetch(`${SB_URL}${duong}`, init)
  if (!res.ok) throw new Error(`${ten} ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return res
}

// RPC nguyên tử: cho_ghi (+ dang_ghi quá 10 phút) → dang_ghi, claimed_at = now(), attempts + 1. Trả các dòng đã nhận.
export async function claimRequests(limit = 5) {
  const res = await goi('/rest/v1/rpc/claim_requests', { method: 'POST', headers: headers({ 'Content-Profile': 'cashbook' }), body: JSON.stringify({ p_limit: limit }) }, 'claimRequests')
  return res.json()
}
// khop = điều kiện thêm (vd { status: 'dang_ghi', claimed_at }) — lượt chậm không đè được lần nhận mới hơn (PATCH 0 dòng).
// Trả số dòng khớp (0 = điều kiện không còn đúng — lượt khác đã nhận/đổi dòng này).
export async function updateRequest(id, patch, khop = {}) {
  const loc = Object.entries({ id, ...khop }).map(([k, v]) => `${k}=eq.${encodeURIComponent(v)}`).join('&')
  const res = await goi(`/rest/v1/requests?${loc}&select=id`, { method: 'PATCH', headers: headers({ 'Content-Profile': 'cashbook', Prefer: 'return=representation' }), body: JSON.stringify(patch) }, 'updateRequest')
  return (await res.json()).length
}
export async function listByStatus(status) {
  const res = await goi(`/rest/v1/requests?status=eq.${encodeURIComponent(status)}&select=*&order=created_at`, { headers: headers({ 'Accept-Profile': 'cashbook' }) }, 'listByStatus')
  return res.json()
}
// name = phần cuối đường dẫn (giữ đuôi .webp/.jpg/.pdf → archiveTransaction đặt tên tệp + MIME theo đuôi).
export async function downloadFile(path) {
  const res = await goi(`/storage/v1/object/${BUCKET}/${String(path).split('/').map(encodeURIComponent).join('/')}`, { headers: headers() }, 'downloadFile')
  return { buffer: Buffer.from(await res.arrayBuffer()), mime: (res.headers.get('content-type') || '').split(';')[0].trim(), name: String(path).split('/').pop() }
}
export async function removeFiles(paths) {
  if (!paths?.length) return
  await goi(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: headers(), body: JSON.stringify({ prefixes: paths }) }, 'removeFiles')
}

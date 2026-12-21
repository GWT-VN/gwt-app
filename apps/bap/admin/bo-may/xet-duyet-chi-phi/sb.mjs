// bots/xet-duyet-chi-phi/sb.mjs — Supabase REST bằng fetch (service_role). Không thêm dependency.
const SB_URL = process.env.SUPABASE_URL || 'https://qynpywysgltspmgnhhga.supabase.co'
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
function headers() {
  if (!SB_KEY) throw new Error('Thiếu SUPABASE_SERVICE_ROLE_KEY')
  return { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }
}
export async function sbDeleteCashbook(fund, book) {
  const res = await fetch(`${SB_URL}/rest/v1/cashbook_entry?fund=eq.${fund}&book=eq.${book}`, {
    method: 'DELETE', headers: { ...headers(), Prefer: 'return=minimal' },
  })
  if (!res.ok) throw new Error(`sbDeleteCashbook ${res.status}: ${(await res.text()).slice(0, 300)}`)
}
export async function sbInsertCashbook(rows) {
  if (!rows.length) return 0
  const res = await fetch(`${SB_URL}/rest/v1/cashbook_entry`, {
    method: 'POST', headers: { ...headers(), Prefer: 'return=minimal' }, body: JSON.stringify(rows),
  })
  if (!res.ok) throw new Error(`sbInsertCashbook ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return rows.length
}

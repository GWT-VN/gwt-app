// Kênh được dùng lệnh Shopee của Bắp (tra đơn + sửa shop). Tách riêng để mcp.mjs và sua.mjs dùng chung một danh sách.
// #bắp-mkt thêm 2026-10-06 (chủ dự án: kênh riêng hỏi Bắp, cần test tra đơn) — ai được thêm vào kênh là tra được đơn.
export const KENH_DUOC_TRA = new Set(['1484059123959205948', '1484058295806459914', '1556863437219430491']) // #e-com, #ai, #bắp-mkt

// Thread của Discord có chat_id RIÊNG → xét kênh cha (kenhCha do bên gọi truyền, có cache). Không hỏi được → từ chối.
export async function duocTra(chatId, kenhCha) {
  const id = String(chatId || '')
  if (KENH_DUOC_TRA.has(id)) return true
  if (!/^\d{5,25}$/.test(id)) return false
  try { return KENH_DUOC_TRA.has(String(await kenhCha(id))) } catch { return false }
}

import { redirect } from 'next/navigation'
import { mdClient } from '@/lib/nen-tang/db'
import { coTheVaoKeToan } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'

export const KHO_KE_TOAN = 'accounting'

/** Gác khu Kế toán, trả email người đang làm. Hàm DB (`accounting.nv`) kiểm lại vai trò lần nữa. */
export async function chanKeToan(): Promise<string> {
  const u = await requireNhanSu()
  if (!(await coTheVaoKeToan())) redirect('/?loi=khong_du_quyen')
  return u.email!
}

/** Lỗi có câu nói được cho người dùng (hàm DB ném P0001 = câu tiếng Việt; lỗi khác giấu chi tiết, ghi log). */
export class LoiKeToan extends Error {}

export type KyHoaDon = {
  id: number; ky: string; status: string; sent_at: string | null; edits_after_sent: number; cap_nhat: string | null
  so_dong_vao: number; so_dong_ra: number; so_canh_bao: number
}
/** Một dòng của `accounting.dong_list` (bảng `invoice_lines` bỏ `raw`). */
export type DongHoaDon = {
  id: number; direction: 'vao' | 'ra'; row_order: number; so_hd: string | null; ngay_lap: string | null; ten_ban: string | null; ten_mua: string | null
  ten_hang: string | null; thanh_tien: number | null; missing_in_last_upload: boolean; can_xem: boolean; edited_at: string | null
  engine_code: string | null; engine_conf: string | null; engine_reason: string | null; engine_kind: string | null
  code: string | null; code_name: string | null; tk_no: string | null; tk_co: string | null; vat_1331: string | null; note_for_accountant: string | null
  customer_code: string | null; product_group: string | null; channel_l1: string | null; channel_l2: string | null; dealer_name: string | null
}

/** Gọi hàm `accounting.<fn>(p_email, …)` ở Masterdata. */
export async function goi<T>(fn: string, p: Record<string, unknown> = {}): Promise<T> {
  const p_email = await chanKeToan()
  const { data, error } = await mdClient().schema('accounting').rpc(fn, { p_email, ...p })
  if (!error) return data as T
  if (error.code !== 'P0001') console.error('[ke-toan]', fn, error.code, error.message)
  throw new LoiKeToan(error.code === 'P0001' ? error.message : 'Chưa kết nối được dữ liệu Kế toán. Thử lại sau ít phút.')
}

export type KQ<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string }
/** Bọc action: `LoiKeToan` → `{ ok: false, error }`; lỗi khác (kể cả chuyển trang) để nguyên cho Next. */
export async function thu<T extends object>(lam: () => Promise<T>): Promise<KQ<T>> {
  try { return { ok: true, ...(await lam()) } } catch (e) {
    if (e instanceof LoiKeToan) return { ok: false, error: e.message }
    throw e
  }
}

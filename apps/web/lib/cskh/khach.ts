import 'server-only'
import { dataClient, mdClient } from '@/lib/nen-tang/db'
import { cskhNguon } from './nguon'

/**
 * Ghi hồ sơ khách theo nguồn (service_role, sau kiểm quyền). MD: public.customers dùng chung nhiều hệ thống nên không có
 * cột sinh / trigger như ST → ghi qua hàm customer_care.* (tính cột không dấu, cấp mã khách, gộp trong một giao dịch).
 */
type Loi = { code?: string; message: string } | null
const cc = () => mdClient().schema('customer_care')

export async function suaKhachDb(ids: string[], patch: Record<string, unknown>): Promise<{ error: Loi }> {
  if (cskhNguon() === 'md') {
    const { data, error } = await cc().rpc('save_customers', { p_ids: ids, p_patch: patch })
    // 0 dòng = sai khách: báo lỗi, đừng để "đã lưu" / "đã duyệt" mà không áp gì.
    return { error: error ?? (data === 0 && ids.length && Object.keys(patch).length ? { message: 'Không thấy khách để lưu.' } : null) }
  }
  return { error: (await dataClient().from('cs_customers').update(patch).in('id', ids)).error }
}

/** Mã `KHT-…` tới ngày v2 thay app cũ (app cũ còn cấp KH-… ở ST) — cùng cờ với mã ticket THU-…. */
export async function taoKhachDb(dong: Record<string, unknown>): Promise<{ id: string | null; error: Loi }> {
  if (cskhNguon() === 'md') {
    const { data, error } = await cc().rpc('create_customer', { p: { ...dong, prefix: process.env.CSKH_MA_TICKET === 'TK' ? 'KH' : 'KHT' } })
    return { id: (data as string | null) ?? null, error }
  }
  const { data, error } = await dataClient().from('cs_customers').insert(dong).select('id').single()
  return { id: (data as { id: string } | null)?.id ?? null, error }
}

export async function gopKhachDb(giu: string, gop: string, chon: unknown): Promise<{ error: Loi }> {
  const { error } = cskhNguon() === 'md'
    ? await cc().rpc('merge_customers', { p_keep: giu, p_drop: gop, p_choice: chon })
    : await dataClient().rpc('gop_khach', { p_giu: giu, p_gop: gop, p_chon: chon })
  return { error }
}

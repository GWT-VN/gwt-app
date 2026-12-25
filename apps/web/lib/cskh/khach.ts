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
    // Hồ sơ dùng chung với Sales: xoá là khách biến mất khỏi Sales trong khi đơn vẫn còn.
    if (patch.trang_thai === 'da_xoa') {
      const { data: ma, error } = await mdClient().schema('sales').from('customer_codes').select('customer_code').in('customer_id', ids).limit(3)
      if (error || ma.length) return { error: error ?? { message: `Khách còn mã Sales ${ma.map((x) => x.customer_code).join(', ')}, không xoá được. Hồ sơ trùng thì dùng Gộp khách.` } }
    }
    const { data, error } = await cc().rpc('save_customers', { p_ids: ids, p_patch: patch })
    // 0 dòng = sai khách: báo lỗi, đừng để "đã lưu" / "đã duyệt" mà không áp gì.
    return { error: error ?? (data === 0 && ids.length && Object.keys(patch).length ? { message: 'Không thấy khách để lưu.' } : null) }
  }
  return { error: (await dataClient().from('cs_customers').update(patch).in('id', ids)).error }
}

/** Câu báo khi số đang là của khách `id`. Khách chỉ có bên Sales thì CSKH không thấy → chỉ luôn đường gộp. */
export async function cauTrungSdt(id: string): Promise<string> {
  if (cskhNguon() === 'md') {
    const { data } = await mdClient().schema('sales').from('v_customers').select('customer_code').eq('customer_id', id).maybeSingle()
    const { data: cs } = await cc().from('v_customers').select('id').eq('id', id).maybeSingle()
    if (data && !cs) return `SĐT này đang ở khách Sales ${data.customer_code}, chưa có hồ sơ CSKH. Mở khách đó, bấm "Tạo hồ sơ CSKH" rồi gộp hai hồ sơ.`
  }
  return 'SĐT này đã thuộc khách khác — không thể trùng.'
}

/** Mã `KHT-…` tới ngày v2 thay app cũ (app cũ còn cấp KH-… ở ST) — cùng cờ với mã ticket THU-…. Số đã là khách mới có bên Sales → dùng lại đúng hồ sơ đó. */
export async function taoKhachDb(dong: Record<string, unknown>): Promise<{ id: string | null; error: Loi }> {
  if (cskhNguon() === 'md') {
    const { data, error } = await cc().rpc('create_or_adopt_customer', { p: { ...dong, prefix: process.env.CSKH_MA_TICKET === 'TK' ? 'KH' : 'KHT' } })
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

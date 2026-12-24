import 'server-only'
import { dataClient } from '@/lib/nen-tang/db'
import { ANH_MAY, SAN_PHAM } from './data/san-pham'
import { gomMay, type TheMay } from './may'

/** Máy đang bán lấy từ `catalog_item` (chị Trang thêm mã là tự hiện). Catalog lỗi → vẫn trả máy có hồ sơ, kèm `loi`. */
export async function layMay(): Promise<{ may: TheMay[]; loi: boolean }> {
  const { data, error } = await dataClient()
    .from('catalog_item')
    .select('"Mã nội bộ","Tên ngắn gọn (đề xuất)","Danh mục cấp 3"')
    .eq('Danh mục cấp 1', 'Machines')
    .eq('Trạng thái', 'Đang KD')
  if (error) console.error('[wiki] không đọc được catalog_item:', error.message)
  const dong = ((data ?? []) as Record<string, string | null>[]).flatMap((r) => {
    const ma = r['Mã nội bộ']?.trim()
    return ma ? [{ ma, ten: r['Tên ngắn gọn (đề xuất)']?.trim() || ma, cap3: r['Danh mục cấp 3'] }] : []
  })
  return { may: gomMay(dong, SAN_PHAM, ANH_MAY), loi: Boolean(error) }
}

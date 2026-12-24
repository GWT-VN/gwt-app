'use server'

import { revalidatePath } from 'next/cache'
import { bangCskh, cotCskh, dongCskh, tenCotCskh } from '@/lib/cskh/bang'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { requireStaff } from '@/lib/nen-tang/phien'
import { locVeTinh, maKhCuaKhachCS } from '@/lib/khach-lien-he'

/** Một dòng "Thông tin khác" của khách — nhãn + nội dung tự đặt (bảng `customer_thong_tin_khac`, CEO 03/12). */
export type ThongTinKhac = { id: string; nhan: string; noiDung: string }

export async function thongTinKhacCuaKhach(customerId: string): Promise<ThongTinKhac[]> {
  await requireStaff()
  await doQuyen('cs.khach.xem')
  const { data, error } = await bangCskh('customer_thong_tin_khac')
    .select(cotCskh('customer_thong_tin_khac', 'id, nhan, noi_dung'))
    .or(locVeTinh(await maKhCuaKhachCS(customerId), customerId))
    .order(tenCotCskh('customer_thong_tin_khac', 'thu_tu'))
    .order('created_at')
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as { id: string; nhan: string; noi_dung: string }[]).map((x) => ({ id: x.id, nhan: x.nhan, noiDung: x.noi_dung }))
}

/**
 * Ghi CẢ BỘ "Thông tin khác" của khách theo đúng danh sách panel gửi lên (thứ tự = thứ tự hiện): dòng có `id` → sửa, không
 * `id` → thêm, dòng cũ vắng mặt → xoá. Dòng trống cả nhãn lẫn nội dung bị bỏ; có nội dung mà thiếu nhãn → báo lỗi. Ghi thẳng
 * (không qua hàng chờ duyệt) như địa chỉ phụ / SĐT phụ.
 */
export async function luuThongTinKhac(
  customerId: string,
  ds: { id?: string; nhan: string; noiDung: string }[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireStaff()
  await doQuyen('cs.khach.sua')
  const sach = ds
    .map((x) => ({ id: x.id, nhan: x.nhan.trim(), noi_dung: x.noiDung.trim() }))
    .filter((x) => x.nhan || x.noi_dung)
  if (sach.some((x) => !x.nhan)) return { ok: false, error: 'Thông tin khác: dòng nào có nội dung phải có tên thông tin.' }

  const maKh = await maKhCuaKhachCS(customerId)
  if (!maKh) return { ok: false, error: 'Khách chưa có mã KH — chưa lưu được Thông tin khác.' }
  const { data: cu, error: e0 } = await bangCskh('customer_thong_tin_khac').select('id').or(locVeTinh(maKh, customerId))
  if (e0) return { ok: false, error: e0.message }
  const bo = ((cu ?? []) as { id: string }[]).map((x) => x.id).filter((id) => !sach.some((x) => x.id === id))
  if (bo.length) {
    const { error } = await bangCskh('customer_thong_tin_khac').delete().in('id', bo)
    if (error) return { ok: false, error: error.message }
  }
  for (const [thu_tu, x] of sach.entries()) {
    const { error } = x.id
      ? await bangCskh('customer_thong_tin_khac')
          .update(dongCskh('customer_thong_tin_khac', { nhan: x.nhan, noi_dung: x.noi_dung, thu_tu, updated_at: new Date().toISOString() }))
          .eq('id', x.id)
          .or(locVeTinh(maKh, customerId)) // chỉ dòng của CHÍNH khách này — id lạ từ client không sửa được dòng khách khác
      : await bangCskh('customer_thong_tin_khac').insert(dongCskh('customer_thong_tin_khac', { ma_kh: maKh, customer_id: customerId, nhan: x.nhan, noi_dung: x.noi_dung, thu_tu }))
    if (error) return { ok: false, error: error.message }
  }
  await ghiAudit('luu_thong_tin_khac', `khach:${customerId}`, { so_dong: sach.length, da_bo: bo.length })
  revalidatePath(`/khach/${customerId}`)
  return { ok: true }
}

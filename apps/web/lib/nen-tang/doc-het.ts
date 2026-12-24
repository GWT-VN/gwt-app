import type { dataClient } from '@/lib/nen-tang/db'
import { thongBaoLoiDb } from '@/lib/loi/kiemDauVao'

const TRANG = 1000
const TOI_DA_TRANG = 500 // 500k hàng/view; vượt thì báo lỗi chứ không cắt âm thầm

/**
 * Đọc HẾT một bảng/view bằng .range() (PostgREST max-rows mặc định 1000), khoá sắp xếp ổn định.
 * File thường (không 'use server') để không thành server action gọi được từ trình duyệt.
 */
export async function docHetView(
  db: ReturnType<typeof dataClient>, ten: string, khoa: string[], cot = '*',
): Promise<Record<string, unknown>[]> {
  const ra: Record<string, unknown>[] = []
  for (let i = 0; i < TOI_DA_TRANG; i++) {
    let q = db.from(ten).select(cot)
    for (const k of khoa) q = q.order(k)
    const { data, error } = await q.range(i * TRANG, i * TRANG + TRANG - 1)
    if (error) throw new Error(thongBaoLoiDb(error, `docHetView:${ten}`))
    const ds = (data ?? []) as unknown as Record<string, unknown>[]
    ra.push(...ds)
    if (ds.length < TRANG) return ra
  }
  throw new Error('Dữ liệu báo cáo quá lớn, không đọc hết được.')
}

/** Như trên cho một truy vấn ĐÃ dựng sẵn (đã lọc + sắp, có khoá phụ duy nhất) — trước khi lọc tiếp theo giá trị suy ra. */
export async function docHetTruyVan<T>(
  q: { range(tu: number, den: number): PromiseLike<{ data: unknown; error: { message: string } | null }> },
): Promise<T[]> {
  const ra: T[] = []
  for (let i = 0; i < TOI_DA_TRANG; i++) {
    const { data, error } = await q.range(i * TRANG, i * TRANG + TRANG - 1)
    if (error) throw new Error(error.message)
    const ds = (data ?? []) as T[]
    ra.push(...ds)
    if (ds.length < TRANG) return ra
  }
  throw new Error('Danh sách quá lớn, không đọc hết được.')
}

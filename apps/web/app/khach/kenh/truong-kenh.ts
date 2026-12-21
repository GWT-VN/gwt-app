// Tab + trường lọc của "Soát kênh khách" (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File THƯỜNG:
// soatKenhKhach (app/actions.ts) lọc/sắp ở DB bằng `dieuKienKenh` + `SAP_KENH`, tab "Kênh cần soát" của bảng Khách hàng dùng.
import type { DieuKienLoc, KieuTruong } from '@/bang/locTruong'
import { chon } from '@/bang/locDb'

/** Lọc ▸ trường: `kenh` = kênh đang gắn (channel_id, giá trị = id dim_channel), `tinh` = tỉnh/TP (province, danh mục TINH_VN). */
export const TRUONG_KENH: { id: string; ten: string; kieu: KieuTruong; cot: string }[] = [
  { id: 'kenh', ten: 'Kênh', kieu: 'chon', cot: 'channel_id' },
  { id: 'tinh', ten: 'Tỉnh', kieu: 'chon', cot: 'province' },
]

/** Cột sắp được (id cột bảng → cột cs_customers). */
export const SAP_KENH: Record<string, string> = { ten: 'full_name', ma_kh: 'ma_kh', tinh: 'province' }

/** Điều kiện lọc → nhóm `.or()` PostgREST trên cs_customers (nhiều nhóm = VÀ). HÀM THUẦN. */
export function dieuKienKenh(d: DieuKienLoc): string[] {
  const cot = TRUONG_KENH.find((x) => x.id === d.truong)?.cot
  if (!cot) return []
  // channel_id là SỐ: "trống"/"có giá trị" của `chon` so với "" → lỗi kiểu → chỉ xét null.
  if (cot === 'channel_id' && (d.phep === 'trong' || d.phep === 'co')) {
    return [d.phep === 'trong' ? 'channel_id.is.null' : 'channel_id.not.is.null']
  }
  return chon(cot, d)
}

/** Tham số URL thuộc "bộ lọc" của tab: tìm + nhóm kênh + lọc + sắp. */
export const KHOA_LOC_KENH = ['q', 'nhom', ...TRUONG_KENH.map((x) => x.id), 'cot', 'chieu']

// Tab + trường lọc của "Khách cần dọn dữ liệu" (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File
// THƯỜNG: listToFix (app/actions.ts) lọc ở DB bằng `dieuKienKhachDon`, BangKhachDon (client) dựng nút Lọc + tab.
import type { DieuKienLoc, KieuTruong } from '@/bang/locTruong'
import { chon } from '@/bang/locDb'

/** Giá trị của trường `thieu` — hai lý do một khách nằm trong danh sách. */
export const THIEU_KHACH_DON = [
  { giaTri: 'sdt', nhan: 'SĐT (thiếu / sai)' },
  { giaTri: 'dia_chi', nhan: 'Địa chỉ' },
]

/** Lọc ▸ trường: `thieu` (SĐT / địa chỉ), `tinh` = tỉnh/TP (cột `province`, danh mục TINH_VN như ô sửa tỉnh). */
export const TRUONG_KHACH_DON: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'thieu', ten: 'Thiếu', kieu: 'chon' },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'chon' },
]

/** Tham số URL thuộc "bộ lọc" của tab: tìm + lọc + sắp. */
export const KHOA_LOC_KHACH_DON = ['q', ...TRUONG_KHACH_DON.map((x) => x.id), 'cot', 'chieu']

/** `thieu` → nhóm `.or()`. "Là" = thiếu BẤT KỲ mục chọn; "không là" = không thiếu mục nào đã chọn. */
const THIEU: Record<string, { la: string; khong: string }> = {
  sdt: { la: 'needs_phone.is.true', khong: 'needs_phone.not.is.true' },
  dia_chi: { la: 'address.is.null', khong: 'address.not.is.null' },
}

/** Điều kiện lọc → nhóm `.or()` PostgREST trên cs_customers (nhiều nhóm = VÀ). HÀM THUẦN. */
export function dieuKienKhachDon(d: DieuKienLoc): string[] {
  if (d.truong === 'tinh') return chon('province', d)
  if (d.truong !== 'thieu') return []
  const g = d.giaTri.filter((x) => THIEU[x])
  if (d.phep === 'la') return g.length ? [g.map((x) => THIEU[x].la).join(',')] : []
  if (d.phep === 'khong-la') return g.map((x) => THIEU[x].khong)
  // Mọi khách ở đây đều thiếu ít nhất một mục: "trống" = không dòng nào, "có giá trị" = không lọc.
  return d.phep === 'trong' ? ['id.is.null'] : []
}

export const TAB_KHACH_DON =[{ v: 'tat-ca', ten: 'Tất cả', loc: '' }]

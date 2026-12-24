// Trường lọc + tab của hai bảng Danh sách người (khuôn bảng 08/12 — docs/rework/2026-12-08-khuon-bang-panel.md): CS theo
// dõi và Kỹ thuật. Danh sách vài chục người → page lọc trong bộ nhớ bằng `apLoc`.
import type { KieuTruong } from '@/bang/locTruong'

export const KHOA_LOC_CS = ['q']
export const TAB_CS = [{ v: 'tat-ca', ten: 'Tất cả', loc: '' }]

export const TRUONG_KT: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'loai', ten: 'Loại', kieu: 'chon' },
  { id: 'vung', ten: 'Vùng', kieu: 'chon' },
  { id: 'tinh', ten: 'Tỉnh phụ trách', kieu: 'chon' },
  { id: 'dang_nhap', ten: 'Đăng nhập', kieu: 'chon' },
]
export const DANG_NHAP_KT = [
  { giaTri: 'co', nhan: 'Có tài khoản' },
  { giaTri: 'chua', nhan: 'Chưa cấp' },
]
export const LOAI_KT = [
  { giaTri: 'nv', nhan: 'Nhân viên' },
  { giaTri: 'ctv', nhan: 'CTV' },
]
export const KHOA_LOC_KT = ['q', ...TRUONG_KT.map((x) => x.id)]
export const TAB_KT = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'nv', ten: 'Nhân viên', loc: 'loai=nv' },
  { v: 'ctv', ten: 'CTV', loc: 'loai=ctv' },
]

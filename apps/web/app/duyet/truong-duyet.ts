// Tab của màn "Chờ duyệt" /duyet (khuôn bảng 08/12 — docs/rework/2026-12-08-khuon-bang-panel.md). File THƯỜNG (server + client).

import type { KieuTruong } from '@/bang/locTruong'

/**
 * Lọc ▸ trường (khuôn F) — page lọc trong bộ nhớ (hàng chờ tải trọn). Cùng id ở mọi tab có cột đó: `nguoi_gui`, `luc`
 * (ngày gửi). Tab Khách mới chỉ có tên + SĐT (ô tìm đã đủ) → không trường lọc.
 */
export const TRUONG_DUYET_SUA: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'loai', ten: 'Loại', kieu: 'chon' },
  { id: 'doi_tuong', ten: 'Đối tượng', kieu: 'chon' },
  { id: 'nguoi_gui', ten: 'Người gửi', kieu: 'chon' },
  { id: 'luc', ten: 'Gửi lúc', kieu: 'ngay' },
]
export const TRUONG_DUYET_XUAT: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'nguoi_gui', ten: 'Người gửi', kieu: 'chon' },
  { id: 'luc', ten: 'Gửi lúc', kieu: 'ngay' },
]

/** Tham số URL thuộc "bộ lọc" của tab: tìm + hàng chờ đang xem (`hang`) + lọc + sắp. */
export const KHOA_LOC_DUYET = ['q', 'hang', ...TRUONG_DUYET_SUA.map((x) => x.id), 'cot', 'chieu']

/**
 * Tab cố định = BA hàng chờ (trước là ba khối xếp chồng): mỗi tab một bảng khác cột, như tab "chờ serial" của BH chờ kích
 * hoạt. Không có "Tất cả" — ba loại bản ghi khác nhau. URL không `hang` = Sửa / xoá (quyền gác trang `cs.yeu_cau.xem`).
 */
export const TAB_DUYET = [
  { v: 'sua-xoa', ten: 'Sửa / xoá', loc: '' },
  { v: 'khach', ten: 'Khách mới', loc: 'hang=khach' },
  { v: 'xuat', ten: 'Xuất có SĐT / địa chỉ', loc: 'hang=xuat' },
]

// Nhãn + tóm tắt yêu cầu sửa/xoá — file THƯỜNG vì page (server) dùng `tomTat` để tìm, bảng (client) để hiện.
export const NHAN_BANG: Record<string, string> = {
  cs_customers: 'Khách',
  customer_contacts: 'SĐT phụ',
  filter_replacement: 'Lịch thay lõi',
  installed_base: 'Máy đã lắp',
}
const NHAN_COT: Record<string, string> = {
  full_name: 'Tên', primary_phone: 'SĐT', address: 'Địa chỉ', province: 'Tỉnh/TP', notes: 'Ghi chú',
  filter_code: 'Mã lõi', replaced_at: 'Ngày thay', note: 'Ghi chú',
  phone: 'SĐT', contact_name: 'Tên', role: 'Vai trò', zalo_ok: 'Zalo',
  customer_id: 'Khách (id)', install_date: 'Ngày lắp', install_address: 'Địa chỉ lắp', serial_moi: 'Serial mới',
  mst: 'MST', ten_cty: 'Tên công ty', sdt_cty: 'SĐT công ty', email_cty: 'Email công ty', dia_chi_cty: 'Địa chỉ công ty',
}
export const NHAN_LOAI: Record<string, string> = { xoa: 'XOÁ', sua: 'SỬA', doi_serial: 'ĐỔI SERIAL', gop: 'GỘP' }

type YeuCau = { loai: string; payload: Record<string, unknown> | null; ly_do: string | null }

/** Các trường yêu cầu đổi: [nhãn, giá trị mới]. Giá trị rỗng = yêu cầu XOÁ giá trị trường đó → "(để trống)", không "—" (A4). */
export function dongThayDoi(y: YeuCau): [string, string][] {
  return Object.entries(y.payload ?? {})
    .filter(([k]) => k !== 'needs_phone' && k !== 'notes')
    .map(([k, v]) => [NHAN_COT[k] ?? k, v == null || v === '' ? '(để trống)' : String(v)])
}

export function tomTat(y: YeuCau): string {
  if (y.loai === 'xoa') return 'Xoá'
  // Gộp khách: payload chỉ có gop_id (uuid) — hiện UUID thô cho người duyệt là vô nghĩa.
  // ly_do đã là câu tiếng Việt mô tả đúng việc sắp làm (xem moTaGop() ở lib/gopKhach.ts),
  // dùng lại thay vì bịa tóm tắt khác từ payload.
  if (y.loai === 'gop') return y.ly_do || 'Gộp 2 hồ sơ khách trùng thành một.'
  return dongThayDoi(y).map(([k, v]) => `${k}: ${v}`).join(' · ')
}

// Trường lọc + tab của danh sách khách CSKH (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). File THƯỜNG:
// page (server) lọc ở DB bằng cùng định nghĩa, BangKhach (client) dựng nút Lọc + tab.
import type { KieuTruong } from '@/bang/locTruong'

/**
 * Trường lọc (Lọc ▸ trường): `cot` = cột cs_customers lọc ở DB (`khoa` = cột khoá số). Danh sách giá trị lấy từ dữ liệu
 * (tuyChonKhach). `tt` không có `cot`: trạng thái SUY từ máy + đơn (lib/khach/loai-khach) → listKhachHang lọc sau khi đọc.
 */
export const TRUONG_KHACH: { id: string; ten: string; kieu: KieuTruong; cot?: string; khoa?: boolean }[] = [
  { id: 'tt', ten: 'Trạng thái', kieu: 'chon' },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'chon', cot: 'province' },
  { id: 'nguon', ten: 'Nguồn', kieu: 'chon', cot: 'source' },
  { id: 'kenh', ten: 'Kênh', kieu: 'chon', cot: 'channel_id', khoa: true },
]

/** Tham số URL thuộc "bộ lọc" của tab: tìm + cờ soát dữ liệu + lọc trường + sắp. `thieu_sdt` giữ cho tab tự tạo cũ. */
export const KHOA_LOC_KHACH = ['q', 'can_don', 'nghi_trung', 'thieu_sdt', 'kenh_tu_dong', ...TRUONG_KHACH.map((x) => x.id), 'cot', 'chieu']

/**
 * Tab cố định = các việc soát dữ liệu khách, gom về MỘT bảng (CEO 15/12 — đề xuất docs/rework/2026-12-15-de-xuat-menu-cskh-
 * quy-ve-khach.md): Cần dọn (thiếu/sai SĐT hoặc thiếu địa chỉ, thay màn /khach) · Nghi trùng (hồ sơ sẽ gộp, thay /khach/gop) ·
 * Kênh cần soát (kênh máy tự điền, thay /khach/kenh).
 */
export const TAB_KHACH = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'can-don', ten: 'Cần dọn', loc: 'can_don=1' },
  { v: 'nghi-trung', ten: 'Nghi trùng', loc: 'nghi_trung=1' },
  { v: 'kenh', ten: 'Kênh cần soát', loc: 'kenh_tu_dong=1' },
]

/** Đường tới từng tab (chuyển hướng từ màn cũ, đường dẫn quay về). */
export const URL_TAB_KHACH = {
  canDon: '/khach-hang?view=can-don&can_don=1',
  nghiTrung: '/khach-hang?view=nghi-trung&nghi_trung=1',
  kenh: '/khach-hang?view=kenh&kenh_tu_dong=1',
} as const

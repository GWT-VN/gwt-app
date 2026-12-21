// Khoá lọc cũ của danh sách "Gộp khách trùng" (nay là tab "Nghi trùng" của bảng Khách hàng) + đường tới trang so sánh.

/** Tham số URL thuộc "bộ lọc" của tab. `giu`/`gop`/`chon` là của trang so sánh, không thuộc tab. */
export const KHOA_LOC_GOP = ['q', 'do_chac', 'cot', 'chieu']

/** Đường tới trang so sánh của một cặp. */
export const hrefGop = (giu: string, gop: string) =>
  `/khach/gop?giu=${encodeURIComponent(giu)}&gop=${encodeURIComponent(gop)}`

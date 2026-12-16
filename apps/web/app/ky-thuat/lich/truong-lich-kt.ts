// Trường lọc + tab + dạng xem của Lịch kỹ thuật (khuôn 08/12 — docs/rework/2026-12-08-khuon-bang-panel.md). File THƯỜNG:
// page (server) lọc bằng `apLoc` trên cùng định nghĩa, LichKyThuatList (client) dựng nút Lọc + tab.
// Tham số URL giữ tên cũ (`kt`, `tinh`, `loai`) — lịch tuần / lịch tháng vẫn đọc chung, đổi dạng không mất lọc.
import type { LichKyThuatRow, LuotChuaXep } from '@/app/actions'
import type { KieuTruong, TruongDuLieu } from '@/bang/locTruong'

export const TRUONG_LICH_KT: { id: string; ten: string; kieu: KieuTruong }[] = [
  { id: 'tt', ten: 'Trạng thái', kieu: 'chon' },
  { id: 'kt', ten: 'Kỹ thuật', kieu: 'chon' },
  { id: 'ngay', ten: 'Ngày', kieu: 'ngay' },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'chon' },
  { id: 'loai', ten: 'Loại việc', kieu: 'chon' },
]

/** Giá trị thô của từng trường (cho `apLoc`): loại việc = mọi việc của chuyến ("là" = có ít nhất một việc loại đó). */
export const DU_LIEU_LICH_KT: TruongDuLieu<LichKyThuatRow>[] = [
  { id: 'tt', kieu: 'chon', lay: (r) => r.trang_thai },
  { id: 'kt', kieu: 'chon', lay: (r) => r.ky_thuat_id },
  { id: 'ngay', kieu: 'ngay', lay: (r) => r.ngay },
  { id: 'tinh', kieu: 'chon', lay: (r) => r.tinh?.trim() || null },
  { id: 'loai', kieu: 'chon', lay: (r) => r.viec.map((v) => v.loai_viec) },
]

export const KHOA_LOC_LICH_KT = ['q', ...TRUONG_LICH_KT.map((x) => x.id), 'cot', 'chieu']

export const NHAN_TT_LICH: Record<string, string> = { hen: 'Đã hẹn', xong: 'Xong', huy: 'Huỷ' }
/** Màu Badge soft của trạng thái chuyến (bảng Danh sách + màn "Lịch của tôi" của KTV dùng chung). */
export const MAU_TT_LICH: Record<string, 'info' | 'success' | 'secondary'> = { hen: 'info', xong: 'success', huy: 'secondary' }

/** Tab cố định = trạng thái chuyến. */
export const TAB_LICH_KT = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  ...Object.entries(NHAN_TT_LICH).map(([v, ten]) => ({ v, ten, loc: `tt=${v}` })),
]

/**
 * Dạng xem (`dang`): điều phối tuần (mặc định — CEO 16/12, mẫu ngành: lưới theo người) · danh sách · lịch tháng. KHÔNG dùng `view` — tham số đó là
 * tab cố định của `useHangTab`. `view=board|calendar` cũ vẫn đọc được.
 */
export type DangLich = 'danh-sach' | 'dieu-phoi' | 'lich-thang'
export const DANG_LICH: { v: DangLich; ten: string }[] = [
  { v: 'dieu-phoi', ten: 'Điều phối' },
  { v: 'danh-sach', ten: 'Danh sách' },
  { v: 'lich-thang', ten: 'Lịch tháng' },
]
/** Không có `dang`: URL mang tham số riêng của Danh sách (tab `view=…`, tìm, trạng thái, ngày, sắp) → Danh sách (bookmark cũ). */
export function docDang(dang: string | undefined, viewCu: string | undefined, coThamSoDs = false): DangLich {
  if (dang === 'danh-sach') return 'danh-sach'
  if (dang === 'dieu-phoi' || viewCu === 'board') return 'dieu-phoi'
  if (dang === 'lich-thang' || viewCu === 'calendar') return 'lich-thang'
  return viewCu || coThamSoDs ? 'danh-sach' : 'dieu-phoi'
}

/** Link sang Danh sách thu hẹp đúng MỘT ngày (chip ở cột Ngày, bỏ được) — từ ô điều phối / lịch tháng. */
export const linkNgayDanhSach = (ngay: string, loc: Record<string, string> = {}) =>
  `/ky-thuat/lich?${new URLSearchParams({ ...loc, dang: 'danh-sach', ngay: `khoang~${ngay}..${ngay}` })}`

/** Ô "Chưa xếp" → Gán lịch kỹ thuật điền sẵn khách + việc bảo trì đúng lượt + ngày hẹn. */
export const linkGanBaoTri = (l: LuotChuaXep) =>
  `/ky-thuat?${new URLSearchParams({ kh: l.customer_id, loai: 'bao_tri', ref: l.visit_id, mota: `Lượt ${l.lan_thu ?? '?'}`, ngay: l.ngay })}`

/** Nhãn ô "Chưa xếp": lượt + khách. */
export const nhanChuaXep = (l: LuotChuaXep) => `BT lượt ${l.lan_thu ?? '?'} · ${l.ten_khach ?? 'khách'}`

/** Chip "Chưa xếp": viền đứt, chữ nhạt — khác chuyến đã gán (nền màu trạng thái). */
export const CHIP_CHUA_XEP = 'border border-dashed border-border text-muted-foreground hover:bg-muted'

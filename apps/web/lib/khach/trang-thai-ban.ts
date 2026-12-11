import type { MucTrangThai } from '@/components/ui/inline-edit'

/**
 * Trạng thái bán hàng (CEO 02/12): MỘT chip thay các trường na ná (Trạng thái quan tâm · Độ nóng · Chưa gọi được · Hành
 * động đã làm). Không có "Đã mua" — khách mua thì máy đã hiện ở trang. Bộ trạng thái do Claude đề xuất, CEO sửa khi xem.
 */
export const TT_BAN: MucTrangThai[] = [
  { gt: 'moi', nhan: 'Mới', color: 'discovery' },
  { gt: 'quan-tam', nhan: 'Đang quan tâm', color: 'info' },
  { gt: 'nong', nhan: 'Nóng', color: 'danger' },
  { gt: 'chua-goi-duoc', nhan: 'Chưa gọi được', color: 'warning' },
  { gt: 'bao-gia', nhan: 'Đã gửi báo giá', color: 'success' }, // CEO 02/12 ví dụ "Sales: đã gửi báo giá"
  { gt: 'khong-mua', nhan: 'Không mua', color: 'gray' },
]

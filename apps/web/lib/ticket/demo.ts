// Ticket của MỘT khách ảo (CEO 24/12 "clear hết content demo, chỉ để một cái"): dòng đầu bảng Khách hàng ở dev, để xem UI chưa có dữ
// liệu thật (Insight, đơn, ghi chú Pancake). Chỉ trong bộ nhớ, không ghi DB; production không có.
import type { Ticket } from '@/app/actions'
import type { MayKhach } from '@/app/ticket/loi-actions'

const ngay = (truoc: number, gio = 9) => {
  const d = new Date()
  d.setDate(d.getDate() - truoc)
  d.setHours(gio, 0, 0, 0)
  return d.toISOString()
}

export const TICKET_DEMO: Ticket[] = [{
  ticket_code: 'DEMO-1002',
  state: 'Open',
  ticket_type: 'Sửa chữa',
  description: 'Demo: khách báo "Không ra nước nóng" — nội dung minh hoạ, không phải dữ liệu thật.',
  last_note: 'Demo: đã gọi khách, hẹn kỹ thuật qua kiểm tra.',
  khan: true,
  province: 'Hà Nội',
  created_at: ngay(2),
  serial: 'DEMO-SN-2401',
  source_serial: 'DEMO-SN-2401',
  product_name: 'Máy lọc nước GE GN610',
  internal_code: null,
  may_khong_trong_he_thong: false,
  // Mã khách demo (không phải uuid) — ghi DB chặn ở laDemo.
  customer_id: 'DEMO-KH-1',
  customer_name: 'Nhà hàng Demo Sen Vàng',
  primary_phone: '0900000101',
  warranty_activated: true,
  warranty_full_end: null,
  con_han_may: true,
  con_han_loi: null,
  cs_phu_trach: 'CS Demo Mai',
  ky_thuat: null,
  cs_ten: 'CS Demo Mai',
  ky_thuat_ten: null,
  hoat_dong_cuoi: ngay(1, 11),
  moi: false,
  dong_may: [
    { nhan: 'GN610 · Không ra nước nóng', serial: 'DEMO-SN-2401', chuaPhanLoai: false, loi_code: 'DEMO-LOI-1', loi_ten: 'Không ra nước nóng', internal_code: 'GN610' },
  ],
}]

/** Máy của khách ảo. */
export const MAY_KHACH_DEMO: Record<string, MayKhach[]> = Object.fromEntries(
  TICKET_DEMO.map((t) => [t.customer_id!, [{
    serial: t.serial!, product_name: t.product_name!, internal_code: null, customer_id: t.customer_id!, warranty_activated: true, warranty_full_end: null,
  }]]),
)

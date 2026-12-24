// Kiểu dữ liệu HỒ SƠ KHÁCH dùng chung client + server (lib/khach/ho-so.ts đọc, các màn khách / ticket hiện).
import type { Ticket } from '@/app/actions'
import type { TepNhatKy } from '@/lib/loi/tepNhatKy'
import type { ThongTinKhac } from '@/app/khach/[id]/thong-tin-khac-actions'
import type { BaoTriHoSo, DiaChiHoSo, GhiChuKH, KhachHoSo, LienHeHoSo, MayHoSo } from './HoSoKhach'

/** Một ghi chú của ticket (bảng `ticket_note`) — gộp vào nhật ký khách, gắn mã ticket. */
export type GhiChuTicket = {
  id: string
  ticketCode: string
  ai: string
  luc: string
  noiDung: string
  /** Tệp đính kèm — chỉ tab Nhật ký của ticket nạp (`docNhatKy`). */
  tep?: TepNhatKy[]
}

/** Hồ sơ khách = nguồn nội dung cho trang khách VÀ các tab chi tiết ticket (CEO 07/12 "Detail KH nên là khởi nguồn"). */
export type HoSoNguon = {
  demo: boolean
  khach: KhachHoSo
  lienHe: LienHeHoSo[]
  diaChiPhu: DiaChiHoSo[]
  thongTinKhac: ThongTinKhac[]
  may: MayHoSo[]
  baoTri: BaoTriHoSo[]
  ghiChu: GhiChuKH[]
  ghiChuTicket: GhiChuTicket[]
  tickets: Ticket[]
}

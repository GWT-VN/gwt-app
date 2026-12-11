// Các bước quy trình của MỘT ticket cho sơ đồ Flow ở chi tiết ticket (CEO 03/12 chọn "Chi tiết ticket" cho Flow học từ
// Cloudflare Kumo). Suy THẲNG từ dữ liệu đang có — không đặt quy trình mới: tiếp nhận (ngày báo) → giao người (CS / kỹ
// thuật) → xử lý (số lần lỗi) → đóng (nhóm trạng thái Done / Cancel).
import type { NhomTT } from '@/lib/tuy-bien/trang-thai'

export type TrangThaiBuoc = 'xong' | 'dang' | 'cho' | 'tat'
export type BuocTicket = { nhan: string; trangThai: TrangThaiBuoc; moTa?: string }

export function buocTicket({
  nhom,
  nguoi,
  ngayBao,
  soLan,
}: {
  nhom: NhomTT
  /** Tên người đang giữ (CS hoặc kỹ thuật), null = chưa giao. */
  nguoi: string | null
  /** Ngày khách báo lần đầu, đã định dạng hiển thị. */
  ngayBao: string | null
  soLan: number
}): BuocTicket[] {
  const dong = nhom !== 'Open'
  const lan = `${soLan} lần lỗi`
  return [
    { nhan: 'Tiếp nhận', trangThai: 'xong', moTa: ngayBao || undefined },
    // Ticket đã đóng mà chưa từng giao ai (đóng thẳng / huỷ sớm) → bước giao coi như bỏ qua.
    { nhan: 'Giao người', trangThai: nguoi ? 'xong' : dong ? 'tat' : 'dang', moTa: nguoi ?? undefined },
    {
      nhan: 'Xử lý',
      trangThai: nhom === 'Done' ? 'xong' : nhom === 'Cancel' ? 'tat' : nguoi ? 'dang' : 'cho',
      moTa: lan,
    },
    nhom === 'Cancel'
      ? { nhan: 'Đã huỷ', trangThai: 'xong' }
      : { nhan: nhom === 'Done' ? 'Đã xong' : 'Đóng', trangThai: nhom === 'Done' ? 'xong' : 'cho' },
  ]
}

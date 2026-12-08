// PROTOTYPE vứt đi — dữ liệu demo khối Nhật ký trang khách (không PII) + luật thuần: loại, sắp mới → cũ, mốc tương đối.
import { tachIso } from '@/lib/gio'

/** Nguồn sự kiện → icon + nhóm lọc. `tay` ghi chú gõ tay · `pancake` ghi chú qua Pancake · `ai` tóm tắt Trợ lý AI. */
export type Nguon = 'tay' | 'pancake' | 'ai' | 'ticket' | 'lap' | 'bao-tri'
export type Loai = 'ghi-chu' | 'ai' | 'ticket' | 'may'
export type SuKien = {
  id: string
  nguon: Nguon
  /** Người / tác nhân (đậm đầu dòng). */
  ai: string
  /** Việc đã làm, sau tên: "ghi chú", "tạo ticket DEMO-1002 · Sửa chữa"… */
  viec: string
  /** ISO +07:00 (hoặc chỉ ngày YYYY-MM-DD khi ghi lùi không chọn giờ). */
  luc: string
  noiDung?: string
  ghim?: boolean
}

export const LOAI_CUA: Record<Nguon, Loai> = { tay: 'ghi-chu', pancake: 'ghi-chu', ai: 'ai', ticket: 'ticket', lap: 'may', 'bao-tri': 'may' }
export const NHOM_LOC: { gt: Loai | 'tat-ca'; nhan: string }[] = [
  { gt: 'tat-ca', nhan: 'Tất cả' },
  { gt: 'ghi-chu', nhan: 'Ghi chú' },
  { gt: 'ticket', nhan: 'Ticket' },
  { gt: 'may', nhan: 'Máy & bảo trì' },
  { gt: 'ai', nhan: 'Trợ lý AI' },
]
export const laGhiChu = (s: SuKien) => s.nguon === 'tay' || s.nguon === 'pancake' || s.nguon === 'ai'

/** "Hôm nay" cố định của dữ liệu mẫu (giờ VN) — mốc tương đối của phương án C tính theo ngày này. */
export const HOM_NAY = '2026-12-03'

const s = (id: string, nguon: Nguon, ai: string, viec: string, luc: string, noiDung?: string, ghim?: boolean): SuKien => ({
  id,
  nguon,
  ai,
  viec,
  luc: `${luc}:00+07:00`,
  noiDung,
  ghim,
})

export const duLieuDau = (): SuKien[] => [
  s('g1', 'tay', 'Lan', 'ghi chú', '2026-12-03T09:20', 'Khách gọi hỏi lịch bảo trì lõi, hẹn sáng thứ Bảy 06/12. Nhắc KT mang theo bộ lõi 1–3.'),
  s(
    'a1',
    'ai',
    'Trợ lý AI',
    'tóm tắt hội thoại Pancake · 14 tin',
    '2026-12-03T08:05',
    'Khách hỏi giá lõi thay thế bộ CTS10, báo nước nóng hơi yếu vào buổi sáng. Đã gửi bảng giá lõi.\nKhách muốn KT ghé xem vòi nóng cùng lúc bảo trì.\nViệc tiếp: ghép lịch KT ngày 06/12.',
  ),
  s('t1', 'ticket', 'Lan', 'tạo ticket DEMO-1002 · Sửa chữa', '2026-12-01T15:40'),
  s('g2', 'pancake', 'Phong', 'qua Pancake', '2026-11-28T10:15', 'Khách gửi ảnh vòi nóng nhỏ giọt khi đã khoá.'),
  s('b1', 'bao-tri', 'Bảo trì', 'lần 2 · thay lõi 1–3', '2026-11-20T14:00'),
  s(
    'g3',
    'tay',
    'Hùng',
    'ghi chú',
    '2026-11-10T09:00',
    'Nhà trong hẻm nhỏ, xe tải không vào được. Gọi trước 30 phút để khách ra mở cổng; trong sân có chó nhỏ.',
    true,
  ),
  s('a2', 'ai', 'Trợ lý AI', 'tóm tắt hội thoại Pancake · 9 tin', '2026-09-14T16:20', 'Khách hỏi điều kiện gia hạn bảo hành; đã giải thích cần kích hoạt trong 30 ngày kể từ ngày lắp.'),
  s('t2', 'ticket', 'Lan', 'tạo ticket DEMO-0981 · Bảo hành', '2026-06-02T11:30'),
  s('b2', 'bao-tri', 'Bảo trì', 'lần 1 · thay lõi 1–2', '2026-05-18T10:00'),
  s('g4', 'tay', 'Lan', 'ghi chú', '2025-12-12T10:00', 'Khách đổi địa chỉ lắp đặt sang nhà mới, đã cập nhật hồ sơ.\nMáy cũ giữ nguyên, KT tháo lắp lại ngày 15/12.'),
  s('l1', 'lap', 'Lắp máy', 'CTS10 · DEMO-SN-0425', '2025-11-25T14:00'),
  s('t3', 'ticket', 'Lan', 'tạo ticket DEMO-0870 · Lắp đặt', '2025-11-20T09:30'),
]

/** Khoá sắp "YYYY-MM-DDTHH:mm" giờ VN (chỉ ngày → 00:00). */
const khoa = (luc: string) => {
  const t = tachIso(luc)
  return `${t.ngay}T${t.gio ?? '00:00'}`
}
export const moiTruoc = (ds: SuKien[]) => [...ds].sort((a, b) => khoa(b.luc).localeCompare(khoa(a.luc)))
export const ngayVN = (luc: string) => tachIso(luc).ngay

export type MocTuongDoi = 'hom-nay' | 'tuan-nay' | 'thang-nay' | 'cu-hon'
export const MOC_TUONG_DOI: { gt: MocTuongDoi; nhan: string }[] = [
  { gt: 'hom-nay', nhan: 'Hôm nay' },
  { gt: 'tuan-nay', nhan: 'Tuần này' },
  { gt: 'thang-nay', nhan: 'Tháng này' },
  { gt: 'cu-hon', nhan: 'Cũ hơn' },
]
/**
 * Mốc tương đối theo số ngày lùi so với `homNay`: 0 (hoặc sau — ghi chú vừa gõ khi đồng hồ máy qua ngày mẫu) = Hôm nay ·
 * 1–6 = Tuần này · 7–30 = Tháng này · còn lại Cũ hơn. ponytail: cửa sổ trượt 7/30 ngày (lịch tuần/tháng làm "Tháng này"
 * rỗng đầu tháng); đổi sang tuần lịch nếu CEO chọn phương án này.
 */
export function mocTuongDoi(luc: string, homNay = HOM_NAY): MocTuongDoi {
  const lui = Math.round((Date.parse(`${homNay}T00:00:00Z`) - Date.parse(`${ngayVN(luc)}T00:00:00Z`)) / 864e5)
  return lui <= 0 ? 'hom-nay' : lui < 7 ? 'tuan-nay' : lui <= 30 ? 'thang-nay' : 'cu-hon'
}

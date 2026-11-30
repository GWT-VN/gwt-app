// Lưu trường của MỘT ticket (Trạng thái, Phụ trách, Loại…) từ ô bảng / Xem nhanh / kéo thẻ / đầu trang chi tiết — tách
// khỏi sua-ticket.ts để component dùng chung (components/ticket/TrangThaiTicket) không kéo theo loi-actions. Lỗi → NÉM để
// ô InlineEdit trả giá trị cũ + báo. Ticket Demo (bộ nhớ) không lưu.
import { updateTicket, type Ticket } from '@/app/actions'
import { doiTrangThai } from '@/app/ticket/trang-thai-actions'
import { trangThaiKhiTao, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { DEMO_KHONG_LUU, laDemo } from './chung'

export type SuaTruong = { state?: Ticket['state']; cs_phu_trach?: string | null; ky_thuat?: string | null; ticket_type?: string }

export async function luuTicket(ma: string, patch: SuaTruong): Promise<void> {
  if (laDemo(ma)) throw new Error(DEMO_KHONG_LUU)
  const r = await updateTicket(ma, patch)
  if (!r.ok) throw new Error(r.error)
}

/** Trạng thái kiểu Notion (CSKH_NGUON=md): option id → doiTrangThai (RPC MD; đổi nhóm = đóng / mở ticket). */
export async function luuTrangThai(ma: string, optionId: string): Promise<void> {
  if (laDemo(ma)) throw new Error(DEMO_KHONG_LUU)
  const r = await doiTrangThai(ma, optionId)
  if (!r.ok) throw new Error(r.error)
}

/** Kéo thẻ Kanban sang cột option (md, nhóm theo Trạng thái): bản lạc quan (state = nhóm của option) + lưu doiTrangThai.
 *  Cột không phải option → null (bên gọi đi đường cũ). */
export function keoTrangThai(ma: string, cot: string, ds: readonly OptionTT[]) {
  const o = ds.find((x) => x.id === cot)
  return o ? { moi: { state: o.nhom, trang_thai: o } satisfies Partial<Ticket>, luu: () => luuTrangThai(ma, o.id) } : null
}

/**
 * Sau khi tạo ticket (md): option không phải mặc định của nhóm → ghi ticket_extras bằng doiTrangThai (RPC MD
 * `set_ticket_status`); mặc định thì view tự suy ra, không ghi. Trả false khi ghi lỗi (bên gọi báo cảnh báo).
 */
export async function ghiTrangThaiSauTao(ma: string, optionId: string, ds: readonly OptionTT[]): Promise<boolean> {
  const { ghiThem } = trangThaiKhiTao(optionId, ds)
  if (!ghiThem) return true
  return (await doiTrangThai(ma, ghiThem.id).catch(() => ({ ok: false }))).ok
}

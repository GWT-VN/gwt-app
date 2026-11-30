// Lưu trường của MỘT ticket (Trạng thái, Phụ trách, Loại…) từ ô bảng / Xem nhanh / kéo thẻ / đầu trang chi tiết — tách
// khỏi sua-ticket.ts để component dùng chung (components/ticket/TrangThaiTicket) không kéo theo loi-actions. Lỗi → NÉM để
// ô InlineEdit trả giá trị cũ + báo. Ticket Demo (bộ nhớ) không lưu.
import { updateTicket, type Ticket } from '@/app/actions'
import { doiTrangThai, lanKhiDong, type KhiDong, type LanDong } from '@/app/ticket/trang-thai-actions'
import { THOI_GIAN_XONG } from '@/components/ui/toast-styles'
import { trangThaiKhiTao, type NhomTT, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { DEMO_KHONG_LUU, laDemo } from './chung'

export type SuaTruong = { state?: Ticket['state']; cs_phu_trach?: string | null; ky_thuat?: string | null; ticket_type?: string }

export async function luuTicket(ma: string, patch: SuaTruong): Promise<void> {
  if (laDemo(ma)) throw new Error(DEMO_KHONG_LUU)
  const r = await updateTicket(ma, patch)
  if (!r.ok) throw new Error(r.error)
}

/** Hộp đóng ticket (useHopDong, HopDongTicket.tsx) tự ghi xử lý + đóng: trả các lần vừa đóng (trạng thái cũ) = đã đóng,
 *  false = người dùng huỷ. */
export type MoHopDong = (ma: string, o: OptionTT, kd: KhiDong) => Promise<LanDong[] | false>
/** Bên gọi có hộp: `mo` mở hộp; `daDong` nhớ lần lỗi hộp vừa đóng theo ticket TỚI KHI toast Hoàn tác hết hạn → trong lúc
 *  đó bấm Hoàn tác hoặc mở lại (sang nhóm Open) thì trả trạng thái cũ trong cùng RPC (undo_close_ticket). */
export type DongTicket = { mo: MoHopDong; daDong: Map<string, LanDong[]> }

/** Ticket người dùng vừa MỞ LẠI trong phiên này (tới khi tải lại trang) — dải gợi ý đóng không hiện ngay sau khi mở lại. */
export const moLaiTrongPhien = new Set<string>()

/**
 * Trạng thái kiểu Notion (CSKH_NGUON=md): option → doiTrangThai (RPC MD; đổi nhóm = đóng / mở ticket). MỌI đường đổi trạng
 * thái (ô bảng, Xem nhanh, đầu trang chi tiết, kéo thẻ, dải gợi ý đóng) qua đây. ĐÓNG ticket (vào nhóm Done từ nhóm `tu`
 * khác Done) + có `dong` (spec quyết định 8–9, §8): chưa có lần lỗi / còn lần chưa ghi xử lý / còn lần đang mở → mở hộp;
 * huỷ → ném AbortError (ô / thẻ về giá trị cũ, không báo lỗi); không có gì phải hỏi → đóng thẳng. Đổi option trong Done
 * → không hỏi (RPC cũng không kiểm). Không `dong` → RPC tự chặn (P0001) thành câu lỗi.
 * `hoanTac` = cú lưu này là nút Hoàn tác của toast (InlineEdit) → trả trạng thái lần lỗi dù option cũ thuộc nhóm nào; đổi
 * tay sang Cancel thì KHÔNG trả (lần lỗi giữ "đã xử lý").
 * ponytail: dấu hết hạn theo hẹn giờ THOI_GIAN_XONG từ lúc đóng, không theo toast thật (giữ focus trong toast kéo dài toast
 * mà dấu vẫn hết) — nối sự kiện tắt toast nếu gặp.
 */
export async function luuTrangThai(ma: string, o: OptionTT, dong?: DongTicket, tu?: NhomTT, hoanTac?: boolean): Promise<void> {
  if (laDemo(ma)) throw new Error(DEMO_KHONG_LUU)
  if (dong && o.nhom === 'Done' && tu !== 'Done') {
    const kd = await lanKhiDong(ma)
    if (kd.thieu.length || kd.conMo) {
      const kq = await dong.mo(ma, o, kd)
      if (kq === false) throw new DOMException('Đã huỷ đóng ticket', 'AbortError')
      if (kq.length) {
        dong.daDong.set(ma, kq)
        setTimeout(() => dong.daDong.get(ma) === kq && dong.daDong.delete(ma), THOI_GIAN_XONG)
      } else dong.daDong.delete(ma)
      return
    }
  }
  const tra = o.nhom === 'Open' || (hoanTac && o.nhom !== 'Done') ? dong?.daDong.get(ma) : undefined
  const r = await (tra ? doiTrangThai(ma, o.id, { traLan: tra }) : doiTrangThai(ma, o.id))
  if (!r.ok) throw new Error(r.error)
  if (o.nhom !== 'Done') dong?.daDong.delete(ma)
  if (o.nhom === 'Open' && r.doiNhom) moLaiTrongPhien.add(ma)
}

/** Kéo thẻ Kanban sang cột option (md, nhóm theo Trạng thái): bản lạc quan (state = nhóm của option) + lưu doiTrangThai.
 *  Cột không phải option → null (bên gọi đi đường cũ). */
export function keoTrangThai(ma: string, cot: string, ds: readonly OptionTT[], dong?: DongTicket, tu?: NhomTT) {
  const o = ds.find((x) => x.id === cot)
  return o ? { moi: { state: o.nhom, trang_thai: o } satisfies Partial<Ticket>, luu: () => luuTrangThai(ma, o, dong, tu) } : null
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

import type { Ticket } from '@/app/actions'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ChipTrangThai } from '@/components/ui/inline-edit'
import { mauBadge } from '@/lib/tuy-bien/mau'
import { TEN_NHOM, type OptionTT } from '@/lib/tuy-bien/trang-thai'

const STATE: Record<string, { label: string; cls: string }> = {
  Open:   { label: TEN_NHOM.Open,   cls: 'bg-amber-100 text-amber-800' },
  Done:   { label: TEN_NHOM.Done,   cls: 'bg-emerald-100 text-emerald-800' },
  Cancel: { label: TEN_NHOM.Cancel, cls: 'bg-slate-100 text-slate-500' },
}

/** Trạng thái của MỘT ticket. md: truyền `tt` (Ticket.trang_thai — searchTickets / ticketsOf* gắn) → chip option kiểu
 *  Notion (DS Badge, nhãn + màu option); không có (st, hoặc màn đọc ST) → chip 3 trạng thái cũ như trước. */
export function StateBadge({ state, tt }: { state: string; tt?: OptionTT | null }) {
  if (tt) return <ChipTrangThai muc={{ gt: tt.id, nhan: tt.nhan, color: mauBadge(tt.mau) }} value={{ tt: tt.id }} />
  const s = STATE[state] ?? { label: state, cls: 'bg-slate-100 text-slate-600' }
  return <span className={`px-2 py-0.5 rounded-full text-xs whitespace-nowrap ${s.cls}`}>{s.label}</span>
}

/** Ticket ưu tiên cao (khách khó chịu / cần xử lý gấp). */
export function KhanBadge({ khan }: { khan: boolean | null | undefined }) {
  if (!khan) return null
  return (
    <span className="px-2 py-0.5 rounded-full text-xs bg-red-600 text-white whitespace-nowrap font-medium">
      🔴 Khẩn
    </span>
  )
}

/** Ticket có hoạt động (tạo / sửa / ghi chú) trong 24 giờ qua — cờ `moi` do searchTickets tính. */
export function MoiBadge({ moi, luc }: { moi: boolean | undefined; luc?: string | null }) {
  if (!moi) return null
  return (
    <span
      className="px-2 py-0.5 rounded-full text-xs bg-sky-100 text-sky-800 whitespace-nowrap font-medium"
      title={luc ? `Hoạt động lúc ${vnDateTime(luc)}` : 'Có hoạt động trong 24 giờ qua'}
    >
      Mới
    </span>
  )
}

/** Ticket trỏ tới serial không có trong installed_base — lỗi dữ liệu Odoo, cần nêu rõ. */
export function MayThieuBadge({ t }: { t: Ticket }) {
  if (!t.may_khong_trong_he_thong) return null
  return (
    <span
      className="px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700 whitespace-nowrap"
      title={`Serial ${t.source_serial} có ticket nhưng Odoo ghi là tồn kho → máy chưa vào hệ thống. Cần gán khách trong Odoo.`}
    >
      ⚠️ Máy chưa trong hệ thống
    </span>
  )
}

/** Mốc có giờ → "dd/MM/yy HH:mm" giờ VN (`hienNgay` kiểu 'gio', CEO 26/11). */
export const vnDateTime = (s: string | null) => hienNgay(s, 'gio')

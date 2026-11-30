'use client'

// Trạng thái của MỘT ticket (xem / sửa) — dùng chung cho bảng F, Xem nhanh, thẻ ticket khác, hồ sơ khách, đầu trang chi tiết.
// md (ticket có `trang_thai`, có danh sách option `ds`): option kiểu Notion (nhãn + màu option, menu 3 nhóm, lưu doiTrangThai).
// st: 3 trạng thái cũ (MUC_TT_CU, lưu updateTicket state) y như trước.
import type { Ticket } from '@/app/actions'
import { luuTicket, luuTrangThai } from '@/app/ticket/_danh-sach/luu-ticket'
import { useHopDong } from '@/components/ticket/HopDongTicket'
import { ChipTrangThai, OSuaTrangThai, type MucTrangThai } from '@/components/ui/inline-edit'
import { mauBadge } from '@/lib/tuy-bien/mau'
import { MUC_TT_CU, mucTrangThai, trangThaiHieuLuc, type OptionTT } from '@/lib/tuy-bien/trang-thai'

type TTicket = Pick<Ticket, 'ticket_code' | 'state' | 'trang_thai'>

/** Mục hiển thị của trạng thái ticket: option (md) hoặc trạng thái cũ (st). */
export function mucCuaTicket(t: Pick<Ticket, 'state' | 'trang_thai'>, ds?: readonly OptionTT[] | null): MucTrangThai | undefined {
  const o = ds ? trangThaiHieuLuc(t.state, t.trang_thai?.id ?? null, ds) : t.trang_thai
  return o ? { gt: o.id, nhan: o.nhan, color: mauBadge(o.mau) } : MUC_TT_CU.find((m) => m.gt === t.state)
}

/** Chip chỉ đọc (Badge soft + chấm). */
export function ChipTT({ t, ds, className }: { t: Pick<Ticket, 'state' | 'trang_thai'>; ds?: readonly OptionTT[] | null; className?: string }) {
  const muc = mucCuaTicket(t, ds)
  return (
    <span className={className ?? 'contents'}>
      <ChipTrangThai muc={muc} value={{ tt: muc?.gt ?? t.state }} />
    </span>
  )
}

/** Ô sửa trạng thái: md (`ds`) → option chia 3 nhóm, lưu `luuTrangThai` (vào nhóm Done thiếu xử lý → hộp đóng ticket);
 *  st → 3 trạng thái cũ, lưu `luuTicket`. */
export function OTrangThai({ t, ds }: { t: TTicket; ds?: readonly OptionTT[] | null }) {
  const { dong, hop } = useHopDong()
  if (!ds)
    return (
      <OSuaTrangThai
        ma={t.ticket_code}
        value={{ tt: t.state }}
        muc={MUC_TT_CU}
        onLuu={(v) => luuTicket(t.ticket_code, { state: v.tt as Ticket['state'] })}
      />
    )
  const o = trangThaiHieuLuc(t.state, t.trang_thai?.id ?? null, ds)
  // 2 tầng (CEO 30/11): nhóm → loại.
  const luu = (id: string, hoanTac?: boolean) => {
    const chon = ds.find((x) => x.id === id)
    if (!chon) throw new Error('Trạng thái không hợp lệ.')
    return luuTrangThai(t.ticket_code, chon, dong, t.state, hoanTac)
  }
  return (
    <>
      <OSuaTrangThai haiTang ma={t.ticket_code} value={{ tt: o.id }} muc={mucTrangThai(ds)} onLuu={(v, hoanTac) => luu(v.tt, hoanTac)} />
      {hop}
    </>
  )
}

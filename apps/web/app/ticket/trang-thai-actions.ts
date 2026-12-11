'use server'

// Trạng thái ticket kiểu Notion (MD `customization`, migration 20261130030500) — bật khi CSKH_NGUON=md. ST giữ 3 trạng
// thái cũ (TT_CU) và ghi qua updateTicket như hôm nay. Đọc trạng thái của ticket: lib/tuy-bien/trang-thai-db `kemTrangThai`.
import { revalidatePath } from 'next/cache'
import { updateTicket } from '@/app/actions'
import { cskhNguon } from '@/lib/cskh/nguon'
import { mdClient } from '@/lib/nen-tang/db'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { requireStaff } from '@/lib/nen-tang/phien'
import type { KQ } from '@/lib/loi/ganDongMayServer'
import { laUuid, maTicketHopLe, thongBaoLoiDb } from '@/lib/loi/kiemDauVao'
import type { TrangThaiLanMd } from '@/lib/loi/lanLoi'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { docOptionTT } from '@/lib/tuy-bien/trang-thai-db'
import { TT_CU, type OptionTT } from '@/lib/tuy-bien/trang-thai'

const SAI = 'Trạng thái không hợp lệ.'

/** Mọi option trạng thái ticket (kể cả đã ẩn), nhóm Open → Done → Cancel rồi thứ tự. st → 3 trạng thái cũ, không gọi MD. */
export async function dsTrangThai(): Promise<OptionTT[]> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (cskhNguon() !== 'md') return [...TT_CU]
  return docOptionTT()
}

/**
 * Hộp đóng ticket hỏi gì (spec quyết định 8–9; RPC set_ticket_status cùng luật — đây chỉ để hỏi trước):
 * - `thieu`: lần CHƯA XỬ LÝ — handling trống / chỉ khoảng trắng VÀ không có mốc `xu_ly` / Việc tiếp đã xong (bỏ lần "không
 *   lỗi"). Ticket CHƯA có lần lỗi nào → một mục
 *   `id: null` = lần 1 sẽ tạo (khách báo = mô tả ticket, ngày = ngày tạo ticket như lần 1 ảo của thẻ lần lỗi, máy = máy
 *   của ticket).
 * - `conMo`: số lần còn chờ / đang xử lý → đóng ticket gửi kèm `dongLan` (lần chuyển "đã xử lý", Hoàn tác trả lại).
 * st → không hỏi gì (không có lần lỗi MD).
 */
export type LanThieu = { id: string | null; lan: number; khachBao: string | null; ngay?: string | null; serial?: string | null }
export type KhiDong = { thieu: LanThieu[]; conMo: number }
export async function lanKhiDong(ma: string): Promise<KhiDong> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (cskhNguon() !== 'md' || !maTicketHopLe(ma)) return { thieu: [], conMo: 0 }
  const cc = mdClient().schema('customer_care')
  const { data, error } = await cc
    .from('issue_reports')
    .select('id, report_no, customer_said, handling, status')
    .eq('ticket_code', ma)
    .order('report_no')
  if (error) throw new Error(thongBaoLoiDb(error, 'lanKhiDong'))
  const ds = (data ?? []) as { id: string; report_no: number; customer_said: string | null; handling: string | null; status: TrangThaiLanMd }[]
  if (!ds.length) {
    const { data: t, error: e2 } = await cc.from('v_tickets').select('description, created_at, serial').eq('ticket_code', ma).maybeSingle()
    if (e2) throw new Error(thongBaoLoiDb(e2, 'lanKhiDong.ticket'))
    const tk = t as { description: string | null; created_at: string; serial: string | null } | null
    const ngay = tk ? ngayVNHomNay(new Date(tk.created_at)) : null
    return { thieu: [{ id: null, lan: 1, khachBao: tk?.description ?? null, ngay, serial: tk?.serial ?? null }], conMo: 0 }
  }
  // Luật MD 20261130115846: lần có mốc xu_ly / Việc tiếp đã xong (report_entries) cũng là đã xử lý.
  const { data: moc, error: e3 } = await cc.from('report_entries').select('report_id, kind, done_at').eq('ticket_code', ma).in('kind', ['xu_ly', 'viec'])
  if (e3) throw new Error(thongBaoLoiDb(e3, 'lanKhiDong.moc'))
  const coMoc = new Set(
    ((moc ?? []) as { report_id: string; kind: string; done_at: string | null }[]).filter((x) => x.kind === 'xu_ly' || x.done_at).map((x) => x.report_id),
  )
  return {
    thieu: ds
      .filter((r) => r.status !== 'khong_loi' && !r.handling?.trim() && !coMoc.has(r.id))
      .map((r) => ({ id: r.id, lan: r.report_no, khachBao: r.customer_said })),
    conMo: ds.filter((r) => r.status === 'cho_xu_ly' || r.status === 'dang_xu_ly').length,
  }
}

/** Lần lỗi hộp đóng vừa chuyển "đã xử lý" kèm trạng thái CŨ — Hoàn tác trả lại (RPC undo_close_ticket). */
export type LanDong = { id: string; status: 'cho_xu_ly' | 'dang_xu_ly' }
const laLanDong = (x: unknown): x is LanDong =>
  !!x && typeof x === 'object' && laUuid((x as LanDong).id) && ['cho_xu_ly', 'dang_xu_ly'].includes((x as LanDong).status)

/**
 * Đổi trạng thái. MD: RPC set_ticket_status (option + tickets.state + field_audit trong một giao dịch). Đổi nhóm (đóng /
 * mở ticket) → ghiAudit như các thao tác ticket khác; đổi trong nhóm chỉ field_audit (quyết định 7). Cả hai làm mới trang
 * như updateTicket. ST: id = state cũ → updateTicket(ma, { state }) y như hôm nay.
 * Vào nhóm Done: RPC từ chối (P0001) khi chưa có lần lỗi / còn lần chưa ghi xử lý; `dongLan` → lần chờ / đang xử lý thành
 * "đã xử lý" cùng giao dịch (p_close_reports), trả `lanDong` (trạng thái cũ). `traLan` = Hoàn tác lần đóng đó: RPC
 * undo_close_ticket đổi option + trả trạng thái cũ các lần trong MỘT giao dịch. `doiNhom` = đã đổi nhóm (đóng / mở ticket).
 */
export async function doiTrangThai(
  ma: string,
  optionId: string,
  tuyChon?: { dongLan?: boolean; traLan?: LanDong[] },
): Promise<KQ<{ lanDong?: LanDong[]; doiNhom?: boolean }>> {
  const user = await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!maTicketHopLe(ma)) return { ok: false, error: 'Mã ticket không hợp lệ.' }
  if (cskhNguon() !== 'md') {
    if (!TT_CU.some((o) => o.id === optionId)) return { ok: false, error: SAI }
    return updateTicket(ma, { state: optionId })
  }
  if (!laUuid(optionId)) return { ok: false, error: SAI }
  const tra = tuyChon?.traLan
  if (tra && !(Array.isArray(tra) && tra.every(laLanDong))) return { ok: false, error: 'Dữ liệu không hợp lệ.' }
  const cz = mdClient().schema('customization')
  const { data, error } = tra?.length
    ? await cz.rpc('undo_close_ticket', { p_ticket: ma, p_option: optionId, p_by: user.email ?? null, p_reports: tra })
    : await cz.rpc('set_ticket_status', {
        p_ticket: ma,
        p_option: optionId,
        p_by: user.email ?? null,
        ...(tuyChon?.dongLan ? { p_close_reports: true } : {}),
      })
  if (error) return { ok: false, error: error.code === 'P0001' ? error.message : thongBaoLoiDb(error, 'doiTrangThai') }
  const kq = data as { group_changed: boolean; old_state: string; state: string; closed_reports?: LanDong[] }
  if (kq.group_changed) await ghiAudit('doi_trang_thai', `ticket:${ma}`, { tu: kq.old_state, sang: kq.state, option: optionId, nguon: 'md' })
  revalidatePath('/ticket')
  revalidatePath(`/ticket/${ma}`)
  return { ok: true, lanDong: kq.closed_reports ?? [], doiNhom: kq.group_changed }
}

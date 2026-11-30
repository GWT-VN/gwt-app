'use server'

// Trạng thái ticket kiểu Notion (MD `customization`, migration 20261130030500) — bật khi CSKH_NGUON=md. ST giữ 3 trạng
// thái cũ (TT_CU) và ghi qua updateTicket như hôm nay.
import { revalidatePath } from 'next/cache'
import { updateTicket } from '@/app/actions'
import { cskhNguon } from '@/lib/cskh/nguon'
import { mdClient } from '@/lib/nen-tang/db'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { requireStaff } from '@/lib/nen-tang/phien'
import type { KQ } from '@/lib/loi/ganDongMayServer'
import { laUuid, maTicketHopLe, thongBaoLoiDb } from '@/lib/loi/kiemDauVao'
import type { MauOption } from '@/lib/tuy-bien/mau'
import { NHOM_TT, TT_CU, type NhomTT, type OptionTT } from '@/lib/tuy-bien/trang-thai'

const db = () => mdClient().schema('customization')
const SAI = 'Trạng thái không hợp lệ.'

type DongOption = {
  id: string; label: string; color: MauOption; status_group: NhomTT; is_default: boolean
  stale_days: number | null; hidden_at: string | null; sort_order: number
}

/** Mọi option trạng thái ticket (kể cả đã ẩn — ticket đang dùng vẫn hiện tên), nhóm Open → Done → Cancel rồi thứ tự. */
export async function dsTrangThai(): Promise<OptionTT[]> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (cskhNguon() !== 'md') return [...TT_CU]
  const { data, error } = await db()
    .from('field_options')
    .select('id, label, color, status_group, is_default, stale_days, hidden_at, sort_order')
    .eq('table_name', 'tickets')
    .eq('field_key', 'trang_thai')
    .order('sort_order')
  if (error) throw new Error(thongBaoLoiDb(error, 'dsTrangThai'))
  return ((data ?? []) as DongOption[])
    .sort((a, b) => NHOM_TT.indexOf(a.status_group) - NHOM_TT.indexOf(b.status_group) || a.sort_order - b.sort_order)
    .map((r) => ({
      id: r.id, nhan: r.label, mau: r.color, nhom: r.status_group, macDinh: r.is_default, nguongNgay: r.stale_days, an: !!r.hidden_at,
    }))
}

/** Option hiệu lực (view v_ticket_status, Ruling 2) của các ticket đang hiện — một truy vấn. ST → {} (dùng TT_CU). */
export async function trangThaiCuaTicket(ma: string[]): Promise<Record<string, string>> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  const ds = ma.filter(maTicketHopLe)
  if (cskhNguon() !== 'md' || !ds.length) return {}
  const { data, error } = await db().from('v_ticket_status').select('ticket_code, option_id').in('ticket_code', ds)
  if (error) throw new Error(thongBaoLoiDb(error, 'trangThaiCuaTicket'))
  return Object.fromEntries(
    ((data ?? []) as { ticket_code: string; option_id: string | null }[]).flatMap((r) => (r.option_id ? [[r.ticket_code, r.option_id]] : [])),
  )
}

/**
 * Đổi trạng thái. MD: RPC set_ticket_status (option + tickets.state + field_audit trong một giao dịch). Đổi nhóm (đóng /
 * mở ticket) → ghiAudit như các thao tác ticket khác; đổi trong nhóm chỉ field_audit (quyết định 7). Cả hai làm mới trang
 * như updateTicket. ST: id = state cũ → updateTicket(ma, { state }) y như hôm nay.
 */
export async function doiTrangThai(ma: string, optionId: string): Promise<KQ> {
  const user = await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!maTicketHopLe(ma)) return { ok: false, error: 'Mã ticket không hợp lệ.' }
  if (cskhNguon() !== 'md') {
    if (!TT_CU.some((o) => o.id === optionId)) return { ok: false, error: SAI }
    return updateTicket(ma, { state: optionId })
  }
  if (!laUuid(optionId)) return { ok: false, error: SAI }
  const { data, error } = await db().rpc('set_ticket_status', { p_ticket: ma, p_option: optionId, p_by: user.email ?? null })
  if (error) return { ok: false, error: error.code === 'P0001' ? error.message : thongBaoLoiDb(error, 'doiTrangThai') }
  const kq = data as { group_changed: boolean; old_state: string; state: string }
  if (kq.group_changed) await ghiAudit('doi_trang_thai', `ticket:${ma}`, { tu: kq.old_state, sang: kq.state, option: optionId, nguon: 'md' })
  revalidatePath('/ticket')
  revalidatePath(`/ticket/${ma}`)
  return { ok: true }
}

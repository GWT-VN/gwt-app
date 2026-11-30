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
  const { data, error } = await mdClient()
    .schema('customization')
    .rpc('set_ticket_status', { p_ticket: ma, p_option: optionId, p_by: user.email ?? null })
  if (error) return { ok: false, error: error.code === 'P0001' ? error.message : thongBaoLoiDb(error, 'doiTrangThai') }
  const kq = data as { group_changed: boolean; old_state: string; state: string }
  if (kq.group_changed) await ghiAudit('doi_trang_thai', `ticket:${ma}`, { tu: kq.old_state, sang: kq.state, option: optionId, nguon: 'md' })
  revalidatePath('/ticket')
  revalidatePath(`/ticket/${ma}`)
  return { ok: true }
}

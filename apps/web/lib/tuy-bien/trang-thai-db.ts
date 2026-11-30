// Đọc trạng thái kiểu Notion ở MD (`customization`) — CHỈ server, KHÔNG kiểm quyền (bên gọi đã requireStaff + doQuyen).
// Mọi nơi đọc ticket ở md (searchTickets, ticketsOf*, getTicket) gắn `trang_thai` qua `kemTrangThai` → màn nào hiện
// trạng thái của MỘT ticket cũng có nhãn + màu option mà không phải tự tra.
import { cskhNguon } from '@/lib/cskh/nguon'
import { mdClient } from '@/lib/nen-tang/db'
import type { MauOption } from './mau'
import { NHOM_TT, trangThaiHieuLuc, type NhomTT, type OptionTT } from './trang-thai'

const db = () => mdClient().schema('customization')
/** Số mã mỗi lần `in(ticket_code, …)` — giữ URL PostgREST ngắn (như dongMayTheoTickets). */
const LO_MA = 200
/** max-rows mặc định của PostgREST. */
const LO_DONG = 1000

type DongOption = {
  id: string; label: string; color: MauOption; status_group: NhomTT; is_default: boolean
  stale_days: number | null; hidden_at: string | null; sort_order: number
}

/** Mọi option trạng thái ticket (kể cả đã ẩn — ticket đang dùng vẫn hiện tên), nhóm Open → Done → Cancel rồi thứ tự. */
export async function docOptionTT(): Promise<OptionTT[]> {
  const { data, error } = await db()
    .from('field_options')
    .select('id, label, color, status_group, is_default, stale_days, hidden_at, sort_order')
    .eq('table_name', 'tickets')
    .eq('field_key', 'trang_thai')
    .order('sort_order')
  if (error) throw new Error(`docOptionTT: ${error.message}`)
  return ((data ?? []) as DongOption[])
    .sort((a, b) => NHOM_TT.indexOf(a.status_group) - NHOM_TT.indexOf(b.status_group) || a.sort_order - b.sort_order)
    .map((r) => ({
      id: r.id, nhan: r.label, mau: r.color, nhom: r.status_group, macDinh: r.is_default, nguongNgay: r.stale_days, an: !!r.hidden_at,
    }))
}

/**
 * md: gắn `trang_thai` (option hiệu lực, view v_ticket_status) cho các dòng; st / rỗng → trả nguyên. Đọc MD lỗi → log, trả
 * nguyên dòng (màn hiện nhãn nhóm như cũ, không vỡ trang).
 */
export async function kemTrangThai<T extends { ticket_code: string; state: NhomTT }>(
  rows: T[],
  ds?: OptionTT[],
): Promise<(T & { trang_thai?: OptionTT })[]> {
  if (cskhNguon() !== 'md' || !rows.length) return rows
  try {
    const options = ds ?? (await docOptionTT())
    const ma = [...new Set(rows.map((r) => r.ticket_code))]
    const cua = new Map<string, string>()
    for (let i = 0; i < ma.length; i += LO_MA) {
      const { data, error } = await db().from('v_ticket_status').select('ticket_code, option_id').in('ticket_code', ma.slice(i, i + LO_MA))
      if (error) throw new Error(error.message)
      for (const r of (data ?? []) as { ticket_code: string; option_id: string | null }[]) if (r.option_id) cua.set(r.ticket_code, r.option_id)
    }
    return rows.map((r) => ({ ...r, trang_thai: trangThaiHieuLuc(r.state, cua.get(r.ticket_code) ?? null, options) }))
  } catch (e) {
    console.error('[tuy-bien] kemTrangThai lỗi — hiện nhãn nhóm như cũ', e)
    return rows
  }
}

/**
 * Lọc theo option (loc-db `NguCanhTT.maCua`): mã ticket theo từng option KHÔNG phải mặc định đang dùng. Tập này chỉ gồm ticket
 * người đã chọn trạng thái chi tiết (mặc định thì suy từ `state`) nên nhỏ; lấy theo lô 1000 dòng.
 */
export async function docMaTheoOption(ds: readonly OptionTT[]): Promise<Record<string, string[]>> {
  const khac = ds.filter((o) => !o.macDinh || o.an).map((o) => o.id)
  const ra: Record<string, string[]> = {}
  if (!khac.length) return ra
  for (let i = 0; ; i += LO_DONG) {
    const { data, error } = await db()
      .from('v_ticket_status')
      .select('ticket_code, option_id')
      .in('option_id', khac)
      .order('ticket_code')
      .range(i, i + LO_DONG - 1)
    if (error) throw new Error(`docMaTheoOption: ${error.message}`)
    const d = (data ?? []) as { ticket_code: string; option_id: string }[]
    for (const r of d) (ra[r.option_id] ??= []).push(r.ticket_code)
    if (d.length < LO_DONG) break
  }
  return ra
}

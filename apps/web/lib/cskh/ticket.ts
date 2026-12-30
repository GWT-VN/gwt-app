import 'server-only'
import { docOptionTT } from '@/lib/tuy-bien/trang-thai-db'
import { dataClient, mdClient } from '@/lib/nen-tang/db'
import { cskhDb, cskhNguon } from './nguon'

/**
 * Ghi / đọc trường của MỘT ticket theo nguồn. MD: ticket nằm ở tickets + customer_care.ticket_details + issue_reports →
 * ghi qua hàm customer_care.create_ticket / update_ticket / change_ticket_machine (một giao dịch, service_role).
 * Trạng thái KHÔNG đi đường này ở MD: `doiTrangThai` (customization.set_ticket_status).
 */
type Loi = { code?: string; message: string } | null
const cc = () => mdClient().schema('customer_care')

/** Cột ST của tickets nằm ở ticket_details bên MD. */
const TEN_MD: Record<string, string> = { ngay_bao: 'reported_on', cs_theo_doi: 'cs_follow', kt_ho_so: 'technician_profile_id' }

/** `thay` = ticket có tồn tại (ST: update 0 dòng không báo lỗi). */
export async function suaTicketDb(code: string, patch: Record<string, unknown>): Promise<{ error: Loi; thay: boolean }> {
  if (cskhNguon() === 'md') {
    const p = Object.fromEntries(Object.entries(patch).map(([k, v]) => [TEN_MD[k] ?? k, v]))
    const { error } = await cc().rpc('update_ticket', { p_ticket: code, p_patch: p })
    return { error, thay: !error }
  }
  const { data, error } = await dataClient().from('tickets').update(patch).eq('ticket_code', code).select('ticket_code')
  return { error, thay: !!data?.length }
}

/** Ngày báo, CS theo dõi, thợ (hồ sơ), ghi chú tự do của ticket. */
export async function docChiTietTicket(code: string) {
  const q = cskhNguon() === 'md'
    ? cc().from('ticket_details').select('ngay_bao:reported_on, cs_theo_doi:cs_follow, kt_ho_so:technician_profile_id, note')
    : dataClient().from('tickets').select('ngay_bao, cs_theo_doi, kt_ho_so, note')
  const { data, error } = await q.eq('ticket_code', code).maybeSingle()
  return { data: data as { ngay_bao: string | null; cs_theo_doi: string | null; kt_ho_so: string | null; note: string | null } | null, error: error as Loi }
}

/** Ticket ĐANG MỞ kèm người theo dõi / thợ (đếm, chuyển việc khi ngừng một người). */
export async function ticketMoTheoNguoi() {
  type Dong = { ticket_code: string; cs_theo_doi: string | null; kt_ho_so: string | null }
  if (cskhNguon() !== 'md') {
    const { data, error } = await dataClient().from('tickets').select('ticket_code, cs_theo_doi, kt_ho_so').eq('state', 'Open').limit(20000)
    return { data: (data ?? []) as Dong[], error: error as Loi }
  }
  const mo = await mdClient().from('tickets').select('ticket_code').eq('state', 'Open').limit(20000)
  const ma = (mo.data ?? []).map((t) => t.ticket_code as string)
  const data: Dong[] = []
  for (let i = 0; i < ma.length; i += 200) {
    const { data: ct, error } = await cc().from('ticket_details').select('ticket_code, cs_theo_doi:cs_follow, kt_ho_so:technician_profile_id')
      .in('ticket_code', ma.slice(i, i + 200)).or('cs_follow.not.is.null,technician_profile_id.not.is.null')
    if (error) return { data, error: error as Loi }
    data.push(...((ct ?? []) as Dong[]))
  }
  return { data, error: mo.error as Loi }
}

/** Tạo ticket ở MD, trả mã. Mã `THU-…` tới ngày v2 thay app cũ (app cũ còn đánh số TK-… ở ST, trùng mã là lần chép sau đè). */
export async function taoTicketMd(p: Record<string, unknown>, nguoi: string | null): Promise<{ code: string | null; error: Loi }> {
  const prefix = process.env.CSKH_MA_TICKET === 'TK' ? 'TK' : 'THU'
  const { data, error } = await cc().rpc('create_ticket', { p: { ...p, prefix }, p_by: nguoi })
  return { code: (data as string | null) ?? null, error }
}

/** Đổi máy ticket + lần lỗi đầu ở MD. `ve` = mã lỗi không hợp máy mới nên về Chưa phân loại. */
export async function doiMayMd(code: string, serial: string): Promise<{ ve: boolean; error: Loi }> {
  const { data, error } = await cc().rpc('change_ticket_machine', { p_ticket: code, p_serial: serial })
  return { ve: data === true, error }
}

/**
 * Đóng ticket đang mở sang trạng thái Done mặc định (chuyến kỹ thuật xong). Cùng RPC với hộp đóng ticket nên giữ luật "còn lần
 * lỗi chưa ghi xử lý thì không đóng" — lỗi đó trả về cho người bấm. Ticket không còn mở → không đổi gì (count 0).
 */
export async function dongTicketMd(ma: string, nguoi: string | null): Promise<{ error: { message: string } | null; count: number }> {
  const { data: t, error: e1 } = await cskhDb().from('tickets').select('state').eq('ticket_code', ma).maybeSingle()
  if (e1) return { error: e1, count: 0 }
  if ((t as { state: string } | null)?.state !== 'Open') return { error: null, count: 0 }
  const dich = (await docOptionTT()).find((o) => o.nhom === 'Done' && o.macDinh)
  if (!dich) return { error: { message: 'Chưa có trạng thái đóng mặc định' }, count: 0 }
  const { error } = await mdClient().schema('customization')
    .rpc('set_ticket_status', { p_ticket: ma, p_option: dich.id, p_by: nguoi, p_close_reports: true })
  return { error, count: error ? 0 : 1 }
}

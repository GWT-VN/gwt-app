'use server'

// Lần lỗi ở GWT-Masterdata (`customer_care.issue_reports`) — bật khi CSKH_NGUON=md (lib/cskh/nguon.ts). Ở MD mọi lần
// (kể cả lần 1) là một dòng; ST giữ đường cũ (lan-loi-actions.ts: lần 1 ở tickets, lần 2+ ở ticket_lan_loi).
import { mdClient } from '@/lib/nen-tang/db'
import { requireStaff } from '@/lib/nen-tang/phien'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { cskhNguon } from '@/lib/cskh/nguon'
import { listLanLoi } from '@/app/ticket/lan-loi-actions'
import type { KQ } from '@/lib/loi/ganDongMayServer'
import { laUuid, maTicketHopLe, MA_LOI, thongBaoLoiDb } from '@/lib/loi/kiemDauVao'
import { GIOI_HAN_LAN_LOI, type LanLoi as LanLoiSt, type TrangThaiLanMd } from '@/lib/loi/lanLoi'
import { kiemNgay, ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { mocGop, type KieuMoc, type LanMoc, type MocLoi, type VaiMoc } from '@/lib/loi/moc'

export type LanLoi = {
  id: string
  report_no: number
  serial: string | null
  issue_code: string
  issue_name: string
  reported_on: string | null
  customer_said: string | null
  handling: string | null
  status: TrangThaiLanMd
  created_by: string | null
}
type SuaLan = Partial<Pick<LanLoi, 'customer_said' | 'handling' | 'status' | 'issue_code' | 'serial'>>

const TRANG_THAI: readonly TrangThaiLanMd[] = ['cho_xu_ly', 'dang_xu_ly', 'da_xu_ly', 'khong_loi']
const COT = 'id, report_no, serial, issue_code, reported_on, customer_said, handling, status, created_by, issue_codes(name)'
const LOI_MA = 'Mã ticket không hợp lệ.'
const db = () => mdClient().schema('customer_care')

/** Ô chữ: trim, '' → null; quá dài / sai kiểu → lỗi. */
function chu(x: unknown): { ok: true; v: string | null } | { ok: false; error: string } {
  if (x == null) return { ok: true, v: null }
  if (typeof x !== 'string') return { ok: false, error: 'Dữ liệu không hợp lệ.' }
  const v = x.trim()
  if (v.length > GIOI_HAN_LAN_LOI) return { ok: false, error: `Mỗi ô tối đa ${GIOI_HAN_LAN_LOI} ký tự.` }
  return { ok: true, v: v || null }
}

/** Mọi lần lỗi của ticket ở MD, theo report_no. */
export async function listLanLoiMd(code: string): Promise<LanLoi[]> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (!maTicketHopLe(code)) return []
  const { data, error } = await db().from('issue_reports').select(COT).eq('ticket_code', code).order('report_no')
  if (error) throw new Error(thongBaoLoiDb(error, 'listLanLoiMd'))
  return ((data ?? []) as unknown as (Omit<LanLoi, 'issue_name'> & { issue_codes: { name: string } | null })[]).map(
    ({ issue_codes, ...r }) => ({ ...r, issue_name: issue_codes?.name ?? r.issue_code }),
  )
}

/** Thêm lần kế tiếp (max report_no + 1). Máy bỏ trống = máy của lần gần nhất. Trùng số do 2 người bấm cùng lúc → thử lại 1 lần. */
export async function themLanLoiMd(
  code: string,
  input: { customer_said: string; serial?: string | null; reported_on?: string | null },
): Promise<KQ<{ id: string; report_no: number }>> {
  const user = await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!maTicketHopLe(code)) return { ok: false, error: LOI_MA }
  const khach = chu(input?.customer_said)
  if (!khach.ok) return khach
  const may = chu(input?.serial)
  if (!may.ok) return may
  const homNay = ngayVNHomNay()
  const n = kiemNgay(input?.reported_on, homNay)
  if (!n.ok) return n
  for (let thu = 0; thu < 2; thu++) {
    const { data: ds, error: e0 } = await db().from('issue_reports').select('report_no, serial').eq('ticket_code', code)
    if (e0) return { ok: false, error: thongBaoLoiDb(e0, 'themLanLoiMd.doc') }
    const cu = ((ds ?? []) as { report_no: number; serial: string | null }[]).reduce<{ report_no: number; serial: string | null } | null>(
      (m, x) => (!m || x.report_no > m.report_no ? x : m),
      null,
    )
    const report_no = (cu?.report_no ?? 0) + 1
    // Gửi đủ khoá mặc định (issue_code, status) — không trông vào default cột (bẫy PostgREST: thiếu khoá → NULL khi chèn lô).
    const { data, error } = await db()
      .from('issue_reports')
      .insert({
        ticket_code: code,
        report_no,
        serial: input?.serial === undefined ? (cu?.serial ?? null) : may.v,
        issue_code: 'CHUA_PHAN_LOAI',
        status: 'cho_xu_ly',
        reported_on: n.ngay ?? homNay,
        customer_said: khach.v,
        created_by: user.email ?? null,
      })
      .select('id, report_no')
      .single()
    if (!error) {
      await ghiAudit('them_lan_loi', `ticket:${code}`, { lan: report_no, nguon: 'md' })
      const r = data as { id: string; report_no: number }
      return { ok: true, id: r.id, report_no: r.report_no }
    }
    if (error.code !== '23505') return { ok: false, error: thongBaoLoiDb(error, 'themLanLoiMd') }
  }
  return { ok: false, error: 'Có người vừa thêm lần lỗi khác, thử lại sau giây lát.' }
}

/** Sửa một lần: chỉ các trường trong `patch` (undefined = không đổi). */
export async function suaLanLoiMd(id: string, code: string, patch: SuaLan): Promise<KQ> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!laUuid(id)) return { ok: false, error: 'Mã lần lỗi không hợp lệ.' }
  if (!maTicketHopLe(code)) return { ok: false, error: LOI_MA }
  const p = patch ?? {}
  const row: Record<string, string | null> = {}
  for (const k of ['customer_said', 'handling', 'serial'] as const) {
    if (p[k] === undefined) continue
    const c = chu(p[k])
    if (!c.ok) return c
    row[k] = c.v
  }
  if (p.status !== undefined) {
    if (!TRANG_THAI.includes(p.status)) return { ok: false, error: 'Trạng thái không hợp lệ.' }
    row.status = p.status
  }
  if (p.issue_code !== undefined) {
    if (typeof p.issue_code !== 'string' || !MA_LOI.test(p.issue_code)) return { ok: false, error: 'Mã lỗi không hợp lệ.' }
    row.issue_code = p.issue_code
  }
  if (!Object.keys(row).length) return { ok: false, error: 'Không có gì để lưu.' }
  const { data, error } = await db().from('issue_reports').update(row).eq('id', id).eq('ticket_code', code).select('id')
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'suaLanLoiMd') }
  if (!data?.length) return { ok: false, error: 'Không thấy lần lỗi này (có thể đã bị xoá).' }
  return { ok: true }
}

/**
 * Xoá lần tạo nhầm (CEO 30/11 "không có chỗ xoá lần nếu tạo nhầm à"). Chỉ khi: là lần MỚI NHẤT (không để hở số Lần 3 → Lần 5),
 * từ Lần 2 (ticket luôn còn ít nhất 1 lần), chưa có mốc nào và chưa có nội dung cũ (customer_said / handling) — tức đúng
 * lần vừa bấm "Bắt đầu Lần N" mà chưa ghi gì. Lần đã có trao đổi không xoá được (mất lịch sử).
 */
export async function xoaLanLoiMd(id: string, code: string): Promise<KQ> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!laUuid(id)) return { ok: false, error: 'Mã lần lỗi không hợp lệ.' }
  if (!maTicketHopLe(code)) return { ok: false, error: LOI_MA }
  const { data: ds, error: e0 } = await db().from('issue_reports').select('id, report_no, customer_said, handling').eq('ticket_code', code)
  if (e0) return { ok: false, error: thongBaoLoiDb(e0, 'xoaLanLoiMd.doc') }
  const tat = (ds ?? []) as { id: string; report_no: number; customer_said: string | null; handling: string | null }[]
  const lan = tat.find((x) => x.id === id)
  if (!lan) return { ok: false, error: 'Không thấy lần lỗi này (có thể đã bị xoá).' }
  if (lan.report_no === 1 || lan.report_no !== Math.max(...tat.map((x) => x.report_no)))
    return { ok: false, error: 'Chỉ xoá được lần mới nhất (từ Lần 2).' }
  if (lan.customer_said || lan.handling) return { ok: false, error: `Lần ${lan.report_no} đã có nội dung — không xoá.` }
  const { data: moc, error: e1 } = await db().from('report_entries').select('id').eq('report_id', id)
  if (e1) return { ok: false, error: thongBaoLoiDb(e1, 'xoaLanLoiMd.moc') }
  if (moc?.length) return { ok: false, error: `Lần ${lan.report_no} đã có mốc — không xoá.` }
  const { data, error } = await db().from('issue_reports').delete().eq('id', id).eq('ticket_code', code).select('id')
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'xoaLanLoiMd') }
  if (!data?.length) return { ok: false, error: 'Không thấy lần lỗi này (có thể đã bị xoá).' }
  await ghiAudit('xoa_lan_loi', `ticket:${code}`, { lan: lan.report_no, nguon: 'md' })
  return { ok: true }
}

/** Tab Lần lỗi: đọc theo nguồn đang bật — client không đọc được env nên hỏi server. */
export async function docLanLoi(code: string): Promise<{ md: true; ds: LanLoi[] } | { md: false; ds: LanLoiSt[] }> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  return cskhNguon() === 'md' ? { md: true, ds: await listLanLoiMd(code) } : { md: false, ds: await listLanLoi(code) }
}

// ── Dòng thời gian lần lỗi (MD customer_care.report_entries, migration 20261130115746) ─────────────────────────────────────
type MocGhi = Exclude<KieuMoc, 'gop_khach' | 'gop_xu_ly'>
const KIEU_GHI: readonly MocGhi[] = ['khach_bao', 'xu_ly', 'viec']
const VAI: readonly VaiMoc[] = ['khach', 'cskh', 'kt']
type DongMoc = {
  id: string
  report_id: string
  kind: MocGhi
  actor_role: VaiMoc
  actor_staff_email: string | null
  content: string
  happened_at: string
  done_at: string | null
}
const nguoiGhi = (u: { email?: string | null }) => u.email ?? 'khong-ro'
const lucHopLe = (x: unknown): x is string => typeof x === 'string' && !Number.isNaN(Date.parse(x))

/** Các lần + mọi mốc của ticket: mốc thật (report_entries) + mốc gộp từ dữ liệu cũ (customer_said / handling). */
export async function docMoc(ma: string): Promise<KQ<{ lan: LanMoc[]; moc: MocLoi[] }>> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  // CSKH_NGUON ≠ md → không gọi MD (bên gọi chạy song song với docLanLoi, dùng kết quả nào theo nguồn).
  if (cskhNguon() !== 'md') return { ok: false, error: 'Lần lỗi đang ở nguồn cũ.' }
  if (!maTicketHopLe(ma)) return { ok: false, error: LOI_MA }
  const [r, e] = await Promise.all([
    db().from('issue_reports').select('id, report_no, reported_on, created_at, customer_said, handling, status').eq('ticket_code', ma).order('report_no'),
    db()
      .from('report_entries')
      .select('id, report_id, kind, actor_role, actor_staff_email, content, happened_at, done_at')
      .eq('ticket_code', ma)
      .order('happened_at'),
  ])
  if (r.error) return { ok: false, error: thongBaoLoiDb(r.error, 'docMoc.lan') }
  if (e.error) return { ok: false, error: thongBaoLoiDb(e.error, 'docMoc.moc') }
  const lan = (r.data ?? []) as (Parameters<typeof mocGop>[0] & { status: TrangThaiLanMd })[]
  const dong = (e.data ?? []) as DongMoc[]
  // Tên người làm ở public.staff (PostgREST không nhúng chéo schema) — một truy vấn cho mọi email.
  const email = [...new Set(dong.map((x) => x.actor_staff_email).filter((x): x is string => !!x))]
  const ten = new Map<string, string>()
  if (email.length) {
    const { data, error } = await mdClient().from('staff').select('email, full_name').in('email', email)
    if (error) return { ok: false, error: thongBaoLoiDb(error, 'docMoc.staff') }
    for (const s of (data ?? []) as { email: string; full_name: string | null }[]) ten.set(s.email, s.full_name ?? s.email)
  }
  const so = new Map(lan.map((l) => [l.id, l.report_no]))
  const moc: MocLoi[] = [
    ...lan.flatMap(mocGop),
    ...dong
      .filter((x) => so.has(x.report_id))
      .map((x) => ({
        id: x.id,
        lan: so.get(x.report_id)!,
        reportId: x.report_id,
        kieu: x.kind,
        vai: x.actor_role,
        nguoi: x.actor_staff_email ? (ten.get(x.actor_staff_email) ?? x.actor_staff_email) : null,
        noiDung: x.content,
        luc: x.happened_at,
        xongLuc: x.done_at,
      })),
  ]
  return { ok: true, lan: lan.map((l) => ({ id: l.id, so: l.report_no, status: l.status })), moc }
}

/** Người chọn được cho mốc (staff MD đang làm) + `toi` = email người đang đăng nhập nếu có trong danh sách. */
export async function nguoiMoc(): Promise<{ ds: { gt: string; nhan: string; anMa: true }[]; toi: string | null }> {
  const user = await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (cskhNguon() !== 'md') return { ds: [], toi: null }
  const { data, error } = await mdClient().from('staff').select('email, full_name').eq('active', true).order('full_name')
  if (error) throw new Error(thongBaoLoiDb(error, 'nguoiMoc'))
  const ds = ((data ?? []) as { email: string; full_name: string | null }[]).map((s) => ({ gt: s.email, nhan: s.full_name ?? s.email, anMa: true as const }))
  const em = user.email?.toLowerCase() ?? null
  return { ds, toi: ds.some((x) => x.gt === em) ? em : null }
}

/** Email người đang đăng nhập nếu là staff MD đang làm (FK actor_staff_email), không thì null. */
async function toiTrongStaff(email: string | null | undefined): Promise<string | null> {
  const em = email?.trim().toLowerCase()
  if (!em) return null
  const { data } = await mdClient().from('staff').select('email').eq('email', em).eq('active', true).maybeSingle()
  return (data as { email: string } | null)?.email ?? null
}

/** Mốc phải thuộc đúng ticket `ma` (nhật ký ghi theo `ma` client gửi). */
async function mocCuaTicket(id: string, ma: string): Promise<KQ | null> {
  const { data, error } = await db().from('report_entries').select('id').eq('id', id).eq('ticket_code', ma).maybeSingle()
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'mocCuaTicket') }
  return data ? null : { ok: false, error: 'Không thấy mốc này ở ticket (có thể đã bị xoá).' }
}

/**
 * Thêm mốc vào lần `reportId` của ticket `ma`. Khách báo ⇔ vai khách; khách không gắn người. `nguoi` bỏ trống (undefined,
 * vd hộp đóng ticket) = người đang đăng nhập nếu có trong staff MD; null = chưa rõ người.
 */
export async function themMoc(input: {
  ma: string
  reportId: string
  kieu: MocGhi
  vai: VaiMoc
  nguoi?: string | null
  noiDung: string
  luc: string
}): Promise<KQ<{ id: string }>> {
  const user = await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  const i = input ?? ({} as typeof input)
  if (!maTicketHopLe(i.ma)) return { ok: false, error: LOI_MA }
  if (!laUuid(i.reportId)) return { ok: false, error: 'Mã lần lỗi không hợp lệ.' }
  if (!KIEU_GHI.includes(i.kieu) || !VAI.includes(i.vai) || (i.kieu === 'khach_bao') !== (i.vai === 'khach'))
    return { ok: false, error: 'Dữ liệu không hợp lệ.' }
  const nd = chu(i.noiDung)
  if (!nd.ok) return nd
  if (!nd.v) return { ok: false, error: 'Nhập nội dung mốc.' }
  if (!lucHopLe(i.luc)) return { ok: false, error: 'Ngày giờ không hợp lệ.' }
  const nguoi =
    i.vai === 'khach'
      ? null
      : i.nguoi === undefined
        ? await toiTrongStaff(user.email)
        : typeof i.nguoi === 'string' && i.nguoi.trim()
          ? i.nguoi.trim().toLowerCase()
          : null
  // Lần phải thuộc đúng ticket (RPC lấy ticket_code từ lần — client gửi id lần khác thì nhật ký sai ticket).
  const { data: l, error: e0 } = await db().from('issue_reports').select('id').eq('id', i.reportId).eq('ticket_code', i.ma).maybeSingle()
  if (e0) return { ok: false, error: thongBaoLoiDb(e0, 'themMoc.lan') }
  if (!l) return { ok: false, error: 'Không thấy lần lỗi này (có thể đã bị xoá).' }
  const { data, error } = await db().rpc('add_report_entry', {
    p_report: i.reportId,
    p_kind: i.kieu,
    p_role: i.vai,
    p_staff: nguoi,
    p_content: nd.v,
    p_at: new Date(i.luc).toISOString(),
    p_by: nguoiGhi(user),
  })
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'themMoc') }
  await ghiAudit('them_moc_lan_loi', `ticket:${i.ma}`, { kieu: i.kieu, vai: i.vai })
  return { ok: true, id: data as string }
}

/** Tick xong một Việc tiếp (chỉ mốc `viec`; RPC chặn loại khác bằng P0001). */
export async function xongViec(id: string, ma: string): Promise<KQ> {
  const user = await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!laUuid(id)) return { ok: false, error: 'Mã mốc không hợp lệ.' }
  if (!maTicketHopLe(ma)) return { ok: false, error: LOI_MA }
  const sai = await mocCuaTicket(id, ma)
  if (sai) return sai
  const { error } = await db().rpc('complete_report_task', { p_entry: id, p_by: nguoiGhi(user) })
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'xongViec') }
  await ghiAudit('xong_viec_lan_loi', `ticket:${ma}`, { moc: id })
  return { ok: true }
}

/** Sửa nội dung / giờ một mốc (undefined = giữ). */
export async function suaMoc(id: string, ma: string, p: { noiDung?: string; luc?: string }): Promise<KQ> {
  const user = await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!laUuid(id)) return { ok: false, error: 'Mã mốc không hợp lệ.' }
  if (!maTicketHopLe(ma)) return { ok: false, error: LOI_MA }
  let noiDung: string | null = null
  if (p?.noiDung !== undefined) {
    const c = chu(p.noiDung)
    if (!c.ok) return c
    if (!c.v) return { ok: false, error: 'Nhập nội dung mốc.' }
    noiDung = c.v
  }
  if (p?.luc !== undefined && !lucHopLe(p.luc)) return { ok: false, error: 'Ngày giờ không hợp lệ.' }
  if (noiDung === null && p?.luc === undefined) return { ok: false, error: 'Không có gì để lưu.' }
  const sai = await mocCuaTicket(id, ma)
  if (sai) return sai
  const { error } = await db().rpc('update_report_entry', {
    p_entry: id,
    p_content: noiDung,
    p_at: p.luc === undefined ? null : new Date(p.luc).toISOString(),
    p_by: nguoiGhi(user),
  })
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'suaMoc') }
  await ghiAudit('sua_moc_lan_loi', `ticket:${ma}`, { moc: id })
  return { ok: true }
}

/**
 * Chat Bắp trong app: đọc / ghi hội thoại ở schema `assistant` của GWT-Masterdata (chỉ server). Câu trả lời do `tra-loi.ts` gọi Claude
 * API ngay trong app rồi ghi dần vào đây; khung chat hỏi lại để hiện chữ. Cùng bảng với trợ lý ERP nên hội thoại hai bên là một; câu
 * của app vào thẳng `answering` (không `queued`) để tiến trình ERP trên Mac mini, nếu bật lại, không nhận trùng.
 * - Chạy bằng service_role (app và Masterdata khác project Auth, RLS theo JWT không dùng được) → MỌI truy vấn tự lọc
 *   `staff_email` = email đã xác thực của người đăng nhập; quyền tra cứu xét theo `staff.roles` bên Masterdata.
 * - Người hỏi phải có dòng đang hoạt động ở `public.staff` của Masterdata (khoá ngoại của hội thoại).
 */
import { mdClient } from '@/lib/nen-tang/db'

export type TinBap = {
  id: string
  minh: boolean
  chu: string
  tt: 'queued' | 'answering' | 'done' | 'error'
  loi: string | null
  tep: { id: string; ten: string }[]
}
export type HopBap = {
  /** false = email chưa có trong danh sách nhân viên Masterdata. */
  duocDung: boolean
  /** Máy chủ chưa có khoá Claude API → chưa trả lời được. */
  chuaBat: boolean
  ds: { id: string; ten: string }[]
  /** Hội thoại đang mở; null = cuộc mới. */
  id: string | null
  tin: TinBap[]
}

/** Lỗi nói thẳng được với người dùng. */
export class LoiBap extends Error {}

/** Câu `answering` không được ghi thêm quá mức này = máy chủ tắt giữa chừng (một câu tối đa 3 phút, xem tra-loi.ts). */
export const KET_MS = 4 * 60_000
export const TOI_DA_CHU = 8000
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const DANG_MO = ['queued', 'answering']

type Db = ReturnType<typeof mdClient>
const nem = (e: { message: string } | null) => {
  if (e) throw new Error(`[bap] ${e.message}`)
}

/** Dòng nhân viên bên Masterdata (email giữ đúng chữ hoa thường vì là khoá ngoại); null = không có / đã nghỉ. */
export async function nhanVien(db: Db, email: string): Promise<{ email: string; full_name: string | null; roles: string[] | null } | null> {
  const { data, error } = await db.from('staff').select('email, full_name, roles').eq('active', true)
  nem(error)
  return (data as { email: string; full_name: string | null; roles: string[] | null }[]).find((x) => x.email?.toLowerCase() === email.toLowerCase()) ?? null
}
const emailNhanVien = async (db: Db, email: string) => (await nhanVien(db, email))?.email ?? null

async function cuaMinh(db: Db, nv: string, id: string): Promise<boolean> {
  if (!UUID.test(id)) return false
  const { data, error } = await db.schema('assistant').from('conversations').select('id').eq('id', id).eq('staff_email', nv).maybeSingle()
  nem(error)
  return !!data
}

/** `id`: undefined = hội thoại gần nhất · null = cuộc mới · uuid = đúng hội thoại đó (không phải của mình → cuộc mới). */
export async function docHop(email: string, id?: string | null, db: Db = mdClient()): Promise<HopBap> {
  const nv = await emailNhanVien(db, email)
  if (!nv) return { duocDung: false, chuaBat: false, ds: [], id: null, tin: [] }
  const a = db.schema('assistant')
  const ds = await a.from('conversations').select('id, title').eq('staff_email', nv).order('updated_at', { ascending: false }).limit(20)
  nem(ds.error)
  const cuoc = (ds.data as { id: string; title: string }[]).map((x) => ({ id: x.id, ten: x.title }))
  const mo = id === undefined ? (cuoc[0]?.id ?? null) : id && (cuoc.some((c) => c.id === id) || (await cuaMinh(db, nv, id))) ? id : null
  let tin: TinBap[] = []
  if (mo) {
    const r = await a.from('messages').select('id, role, content, status, error, updated_at, files(id, name)').eq('conversation_id', mo).order('created_at')
    nem(r.error)
    tin = (r.data as { id: string; role: string; content: string; status: TinBap['tt']; error: string | null; updated_at: string; files: { id: string; name: string }[] | null }[])
      .map((t) => (DANG_MO.includes(t.status) && Date.now() - Date.parse(t.updated_at) > KET_MS ? { ...t, status: 'error' as const, error: 'Bắp bị ngắt giữa chừng. Hỏi lại giúp em.' } : t))
      .map((t) => ({ id: t.id, minh: t.role === 'user', chu: t.content, tt: t.status, loi: t.error, tep: (t.files ?? []).map((f) => ({ id: f.id, ten: f.name })) }))
  }
  return { duocDung: true, chuaBat: !process.env.ANTHROPIC_API_KEY, ds: cuoc, id: mo, tin }
}

/** Ghi câu hỏi + chỗ trả lời → id của hai thứ cần cho `traLoi`. Cùng luật với RPC `assistant.send_message` (RPC đó đòi JWT của Masterdata). */
export async function guiCau(email: string, id: string | null, noiDung: string, db: Db = mdClient()): Promise<{ cuoc: string; traLoi: string }> {
  const chu = noiDung.trim()
  if (!chu || chu.length > TOI_DA_CHU) throw new LoiBap('Câu hỏi trống hoặc quá dài (tối đa 8.000 ký tự).')
  const nv = await emailNhanVien(db, email)
  if (!nv) throw new LoiBap('Tài khoản chưa dùng được Bắp.')
  const a = db.schema('assistant')
  let cuoc = id
  if (cuoc) {
    if (!(await cuaMinh(db, nv, cuoc))) throw new LoiBap('Không thấy cuộc trò chuyện này. Bấm “Cuộc mới” để hỏi.')
    // ponytail: xem rồi mới ghi, không khoá dòng — hai tab gửi cùng lúc có thể xếp hai câu. Cần chặt thì thêm RPC cho service_role.
    const { data, error } = await a.from('messages').select('id').eq('conversation_id', cuoc).in('status', DANG_MO)
      .gt('updated_at', new Date(Date.now() - KET_MS).toISOString()).limit(1)
    nem(error)
    if (data?.length) throw new LoiBap('Bắp đang trả lời câu trước. Đợi xong rồi hỏi tiếp.')
    nem((await a.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', cuoc)).error)
  } else {
    const { data, error } = await a.from('conversations').insert({ staff_email: nv, title: chu.replace(/\s+/g, ' ').slice(0, 60) }).select('id').single()
    nem(error)
    cuoc = (data as { id: string }).id
  }
  // Câu hỏi + chỗ trả lời ghi trong MỘT lệnh; giờ lệch 1ms để thứ tự hiện không lẫn.
  const cau = crypto.randomUUID()
  const traLoi = crypto.randomUUID()
  const luc = Date.now()
  const dong = { conversation_id: cuoc, content: '', reply_to: null as string | null }
  nem((await a.from('messages').insert([
    { ...dong, id: cau, role: 'user', content: chu, status: 'done', created_at: new Date(luc).toISOString() },
    { ...dong, id: traLoi, role: 'assistant', status: 'answering', reply_to: cau, created_at: new Date(luc + 1).toISOString() },
  ])).error)
  return { cuoc, traLoi }
}

/** Tệp Bắp xuất (Excel). null = không có hoặc không phải của mình. */
export async function docTep(email: string, id: string, db: Db = mdClient()): Promise<{ ten: string; mime: string; data: Uint8Array<ArrayBuffer> } | null> {
  if (!UUID.test(id)) return null
  const nv = await emailNhanVien(db, email)
  if (!nv) return null
  const { data, error } = await db.schema('assistant').from('files')
    .select('name, mime, data, messages!inner(conversations!inner(staff_email))').eq('id', id).eq('messages.conversations.staff_email', nv).maybeSingle()
  nem(error)
  if (!data) return null
  const f = data as unknown as { name: string; mime: string; data: string }
  return { ten: f.name, mime: f.mime, data: new Uint8Array(Buffer.from(f.data.replace(/^\\x/, ''), 'hex')) } // PostgREST trả bytea dạng "\x…"
}

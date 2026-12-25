import 'server-only'
import { cskhNguon } from '@/lib/cskh/nguon'
import { thongBaoLoiDb } from '@/lib/loi/kiemDauVao'
import { dataClient, mdClient } from './db'
import type { ThamChieuStaff } from './nhan-su-luat'
import type { MaQuyen } from './quyen'
import type { VaiTro } from './vai-tro'

/**
 * GHI nhân sự + phân quyền. App cũ và v2 chạy song song (CEO 25/12): nguồn `md` thì ghi CẢ HAI nơi — GWT-SalesTracking trước
 * (app cũ đọc), rồi GWT-Masterdata (v2 đọc) — nên khoá một người là khoá ở cả hai app. Mọi hàm bấm lại được: hỏng giữa chừng
 * thì báo rõ app nào chưa lưu, lần sau chạy tiếp là khớp. Ngày bỏ app cũ: xoá nhánh ST ở file này. Không gác quyền — nơi gọi gác.
 */
export type KqGhi = { ok: true } | { ok: false; error: string }
type NhanSuGhi = { id?: string; email?: string; ten?: string; vai_tro?: VaiTro[]; hoat_dong?: boolean }
type LoiDb = { code?: string; message: string }

const md = () => mdClient().schema('customer_care')
const chuaLuuMd = (e: LoiDb, viec: string) => ({ ok: false as const, error: `Đã lưu ở app cũ, chưa lưu được ở app mới: ${thongBaoLoiDb(e, viec)} Bấm lưu lại.` })

/** Ghi riêng vào Masterdata; khoá không có thì JSON tự bỏ → hàm giữ nguyên trường đó. */
export const luuNhanSuMd = (p: NhanSuGhi) =>
  md().rpc('save_app_user', { p: { id: p.id, email: p.email, name: p.ten, roles: p.vai_tro, active: p.hoat_dong } })

/** Thêm (không có `id`, theo email) hoặc sửa một nhân sự; chỉ đổi trường có mặt. */
export async function ghiNhanSuDb({ id, ...p }: NhanSuGhi): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const bang = dataClient().from('staff')
  const { data, error } = id
    ? await bang.update(p).eq('id', id).select('id').maybeSingle()
    : await bang.upsert(p, { onConflict: 'email' }).select('id').single()
  if (error) return { ok: false, error: error.message }
  const idSt = (data as { id: string } | null)?.id
  if (id && !idSt && cskhNguon() === 'md') {
    // App cũ đã xoá người này (hoặc xoá rồi mời lại, mang id khác) → ghi theo email, không thì khoá ở v2 mà app cũ vẫn mở.
    const { data: u, error: e0 } = await md().from('app_users').select('email, name, roles, active').eq('id', id).maybeSingle()
    if (e0) return { ok: false, error: e0.message }
    if (!u) return { ok: false, error: 'Không tìm thấy nhân viên.' }
    const sua = await dataClient().from('staff').update(p).eq('email', u.email).select('id').maybeSingle()
    const loi = sua.error ?? (sua.data ? null
      : (await dataClient().from('staff').insert({ id, email: u.email, ten: u.name, vai_tro: u.roles, hoat_dong: u.active, ...p })).error)
    if (loi) return { ok: false, error: loi.message }
  }
  if (cskhNguon() !== 'md') return idSt ? { ok: true, id: idSt } : { ok: false, error: 'Không tìm thấy nhân viên.' }
  const { data: moi, error: e } = await luuNhanSuMd({ ...p, id: id ?? idSt })
  return e ? chuaLuuMd(e, 'save_app_user') : { ok: true, id: moi as string }
}

/** Xoá hẳn (nơi gọi đã đếm tham chiếu). */
export async function xoaNhanSuDb(id: string): Promise<KqGhi> {
  const { error } = await dataClient().from('staff').delete().eq('id', id)
  if (error) return { ok: false, error: error.message }
  if (cskhNguon() !== 'md') return { ok: true }
  const { error: e } = await md().rpc('delete_app_user', { p_id: id })
  return e ? { ok: false, error: `Đã xoá ở app cũ, chưa xoá được ở app mới: ${thongBaoLoiDb(e, 'delete_app_user')}` } : { ok: true }
}

/** Bảng MD → tên ST, để cùng một thứ ở hai nơi chỉ đếm một lần. */
const TEN_ST: Record<string, string> = {
  'public.tickets': 'tickets', 'work.tasks': 'work.task', 'work.task_assignees': 'work.task_assignee',
  'work.comments': 'work.comment', 'work.activities': 'work.activity', 'work.auto_rules': 'work.auto_rule', 'work.settings': 'work.setting',
}

/** Chỗ còn trỏ vào một nhân sự, gộp cả hai nơi (cùng bảng + cột thì lấy số lớn hơn). */
export async function thamChieuNhanSuDb(id: string): Promise<{ data: ThamChieuStaff[]; error: LoiDb | null }> {
  const [a, b] = await Promise.all([
    dataClient().rpc('nen_tang_dem_tham_chieu_staff', { p_staff_id: id }),
    cskhNguon() === 'md' ? md().rpc('count_user_references', { p_id: id }) : { data: [], error: null },
  ])
  const gop = new Map<string, ThamChieuStaff>()
  for (const t of [...((a.data ?? []) as ThamChieuStaff[]), ...((b.data ?? []) as ThamChieuStaff[])]) {
    const bang = TEN_ST[t.bang] ?? t.bang, k = `${bang}.${t.cot}`
    gop.set(k, { bang, cot: t.cot, so_dong: Math.max(t.so_dong, gop.get(k)?.so_dong ?? 0) })
  }
  return { data: [...gop.values()], error: a.error ?? b.error }
}

/** Bật / tắt ô quyền của một vai trò. Bật trước, tắt sau: hỏng giữa chừng thì thừa quyền cũ chứ không mất trắng. */
export async function ghiQuyenDb(vaiTro: string, bat: readonly MaQuyen[], tat: readonly MaQuyen[]): Promise<KqGhi> {
  const ghi = async (bang: ReturnType<ReturnType<typeof dataClient>['from']>, vai: string, quyen: string): Promise<LoiDb | null> => {
    if (bat.length) {
      const { error } = await bang.upsert(bat.map((q) => ({ [vai]: vaiTro, [quyen]: q })))
      if (error) return error
    }
    if (!tat.length) return null
    return (await bang.delete().eq(vai, vaiTro).in(quyen, tat)).error
  }
  const e1 = await ghi(dataClient().from('quyen_vai_tro'), 'vai_tro', 'ma_quyen')
  if (e1) return { ok: false, error: e1.message }
  if (cskhNguon() !== 'md') return { ok: true }
  const e2 = await ghi(md().from('role_permissions') as never, 'role', 'permission')
  return e2 ? chuaLuuMd(e2, 'role_permissions') : { ok: true }
}

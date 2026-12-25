/**
 * Khu Việc ở Masterdata (schema work, đợt 5): server action THẬT trên DB LOCAL, không chạm GWT-SalesTracking; khoá trả về so với bản ST.
 * Mặc định bỏ qua; chạy: set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/work-md.local.test.ts
 */
import { afterAll, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
const tt = vi.hoisted(() => ({ email: 'dev.admin@gwt.vn', st: null as null | (() => { rpc: (f: string, p: object) => PromiseLike<{ data: unknown; error: { message: string } | null }> }) }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireNhanSu: async () => ({ email: tt.email }) }))
vi.mock('@/lib/nen-tang/db', async (goc) => {
  const that = await goc<typeof import('@/lib/nen-tang/db')>()
  tt.st = that.dataClient as never
  return { ...that, dataClient: () => { throw new Error('ĐỌC / GHI NHẦM GWT-SalesTracking') } }
})
import * as W from '@/app/work/actions'
import { mdClient } from '@/lib/nen-tang/db'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')
const dl = <T,>(r: W.KQ<T>): T => { if (!r.ok) throw new Error(r.loi); return r.duLieu }
const loi = (r: W.KQ<unknown>) => (r.ok ? 'KHÔNG LỖI' : r.loi)
const khoa = (o: unknown) => Object.keys((Array.isArray(o) ? o[0] : o) ?? {}).sort()
const d = 'W5' + String(Date.now()).slice(-7)
const st = async <T,>(f: string, p: object = {}) => { const { data, error } = await tt.st!().rpc(f, { p_email: 'dev.admin@gwt.vn', ...p }); if (error) throw new Error(error.message); return data as T }
const ds: number[] = [], dsSt: number[] = []

afterAll(async () => {
  if (!LOCAL) return
  if (ds.length) await mdClient().schema('work').from('tasks').delete().in('id', ds)
  if (dsSt.length) { const x = await st<{ dau_van: string }>('work_xem_truoc_xoa', { p_ids: dsSt }); await st('work_xoa_hang_loat', { p_ids: dsSt, p_dau_van: x.dau_van }) }
})

it.runIf(LOCAL)('mọi thao tác chạy ở Masterdata, trả đúng khoá như bản ST', { timeout: 60000 }, async () => {
  const nt = await W.nenTang(); const cskh = nt.teams.find((t) => t.key === 'cskh')!
  expect(khoa(nt)).toEqual(khoa(await st('work_nen_tang'))); expect(nt.me?.email).toBe('dev.admin@gwt.vn')
  expect(nt.nhan_su.length).toBeGreaterThan(5); expect(khoa(nt.nhan_su)).toEqual(['email', 'id', 'ten'])
  const cs = nt.nhan_su.find((n) => n.email === 'dev.cs@gwt.vn')!

  const { data: tk } = await mdClient().from('tickets').select('ticket_code, customer_id').not('customer_id', 'is', null).limit(1).single()
  const a = dl(await W.taoViec({ title: `${d} A`, team_id: cskh.id, due: '2031-01-02T10:00:00.000Z', assignees: [{ staff_id: cs.id, role: 'owner' }] })); ds.push(a.id)
  const b = dl(await W.taoViec({ title: `${d} Bảo dưỡng`, team_id: cskh.id })); ds.push(b.id)
  expect(Number(a.ref.slice(3))).toBeGreaterThanOrEqual(2001)
  const con = dl(await W.taoViecCon(a.id, `${d} con`)); dl(await W.suaViec(a.id, { title: `${d} A2`, priority: 2 }))
  dl(await W.ganErp(a.id, 'ticket', tk!.ticket_code)); dl(await W.themPhuThuoc(a.id, b.id)); dl(await W.themBinhLuan(a.id, 'chào', [cs.id]))
  dl(await W.ganNguoi(a.id, nt.me!.id, 'reviewer')); dl(await W.boNguoi(a.id, nt.me!.id))

  const ct = dl(await W.chiTietViec(a.id))
  expect(ct).toMatchObject({ task: { title: `${d} A2`, priority: 2, team_name: 'CSKH' }, co_the_sua: true, chan_boi: [{ id: b.id }], subtasks: [{ id: con.id }], comments: [{ body: 'chào', nhac_ten: [cs.ten] }] })
  expect(ct.links.map((l) => l.loai).sort()).toEqual(['khach', 'ticket']); expect(ct.links.find((l) => l.loai === 'khach')).toMatchObject({ dich: 'cs', khach_id: tk!.customer_id })
  expect(loi(await W.doiTrangThai(a.id, 'done'))).not.toBe('KHÔNG LỖI')
  expect(dl(await W.timViec('bao duong')).map((x) => x.id)).toContain(b.id)
  dl(await W.keoTha(b.id, 'done', 5)); dl(await W.doiTrangThai(a.id, 'done')); expect((await W.xongTuanNay()).map((x) => x.id)).toContain(a.id)
  dl(await W.boPhuThuoc(a.id, b.id)); dl(await W.boErp(ct.links.find((l) => l.loai === 'ticket')!.id))
  expect(dl(await W.viecGanErp('ticket', tk!.ticket_code)).map((x) => x.id)).not.toContain(a.id)

  const sa = await st<{ id: number }>('work_tao_viec', { p_title: `${d} ST` }); dsSt.push(sa.id)
  const cst = await st<W.ChiTietViec>('work_chi_tiet_viec', { p_task_id: sa.id })
  expect(khoa(ct)).toEqual(khoa(cst)); expect(khoa(ct.task)).toEqual(khoa(cst.task)); expect(khoa(ct.assignees)).toEqual(khoa(cst.assignees))
  dl(await W.doiTrangThai(a.id, 'todo'))
  expect(khoa((await W.bangTeam({ q: d })))).toEqual(khoa(await st('work_bang_team', { p_q: d })))
  tt.email = 'dev.cs@gwt.vn'; const cua = await W.vieCcuaToi(); expect(cua.map((x) => x.id)).toContain(a.id); tt.email = 'dev.admin@gwt.vn'
  expect(khoa((await W.vieCcuaToi()))).toEqual(khoa(await st('work_viec_cua_toi')))
  expect(await W.viecLuotBaoTri([crypto.randomUUID()])).toEqual([])
})

it.runIf(LOCAL)('gắn khách, đơn; hàng loạt; xoá hai nhịp; quyền', { timeout: 60000 }, async () => {
  const don = dl(await W.timErp('don', '2608')); expect(don.length).toBeGreaterThan(0)
  const vd = dl(await W.taoViec({ title: `${d} đơn` })); ds.push(vd.id); dl(await W.ganErp(vd.id, 'don', don[0].ma))
  expect(dl(await W.chiTietViec(vd.id)).links.map((l) => l.loai)).toEqual(['don', 'khach']); expect(dl(await W.viecGanErp('don', don[0].ma)).map((v) => v.id)).toContain(vd.id)
  expect(dl(await W.timErp('khach', 'zzzkhongco'))).toEqual([])
  const x = dl(await W.taoViec({ title: `${d} X` })), y = dl(await W.taoViec({ title: `${d} Y`, visibility: 'private' })); ds.push(x.id, y.id)
  expect(dl(await W.hangLoat([x.id, y.id], { priority: 1 }))).toMatchObject({ da_sua: 2, bo_qua: 0 })
  tt.email = 'dev.sales@gwt.vn'
  expect(loi(await W.suaViec(y.id, { title: 'x' }))).toBe('Không có quyền sửa việc này'); expect(loi(await W.chiTietViec(y.id))).toBe('Không có quyền xem việc này')
  tt.email = 'dev.locked@gwt.vn'; expect(loi(await W.taoViec({ title: 'x' }))).toMatch(/^Không tìm thấy nhân sự đang hoạt động/)
  tt.email = 'dev.admin@gwt.vn'
  const xem = dl(await W.xemTruocXoa([x.id, y.id])); expect(xem.se_xoa).toBe(2)
  expect(loi(await W.xoaHangLoat([x.id, y.id], 'sai'))).toMatch(/^Danh sách việc đã thay đổi/)
  expect(dl(await W.xoaHangLoat([x.id, y.id], xem.dau_van!)).da_xoa).toBe(2)
})

it.runIf(LOCAL)('luật tự sinh: xem, sửa, thử — công tắc vẫn tắt', { timeout: 60000 }, async () => {
  const m = await W.manTuSinh(); expect(m.cong_tac_bat).toBe(false); expect(m.la_quan_ly).toBe(true)
  expect(m.luat.map((l) => l.key).sort()).toEqual(['bao_tri_toi_han', 'bh_cho_kich_hoat', 'thay_loi_toi_han', 'ticket_mo'])
  expect(khoa(m.luat)).toEqual(khoa((await st<W.ManTuSinh>('work_luat_tu_sinh')).luat))
  for (const l of m.luat) expect(Array.isArray(dl(await W.thuLuat(l.key)).se_sinh)).toBe(true)
  const g = m.luat.find((l) => l.key === 'ticket_mo')!
  dl(await W.suaLuat('ticket_mo', { max_moi_lan: 7 })); expect((await W.manTuSinh()).luat.find((l) => l.key === 'ticket_mo')!.max_moi_lan).toBe(7); dl(await W.suaLuat('ticket_mo', { max_moi_lan: g.max_moi_lan }))
  dl(await W.batTatLuat('ticket_mo', false)); dl(await W.batTatLuat('ticket_mo', true)); dl(await W.doiNguoiNhan('ticket_mo', m.nhan_su[0].id)); dl(await W.doiNguoiNhan('ticket_mo', null))
  expect(dl(await W.chayTuSinh())).toEqual([])
  tt.email = 'dev.cs@gwt.vn'; expect(loi(await W.batTatTuSinh(true))).toBe('Chỉ quản lý mới bật/tắt bộ quét tự sinh'); tt.email = 'dev.admin@gwt.vn'
})

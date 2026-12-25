/**
 * Cổng vào cửa, nhân sự, phân quyền ở Masterdata (đợt 5): code THẬT trên DB LOCAL, ghi cả hai nơi. Mặc định bỏ qua; chạy:
 *   set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/nen-tang/nhan-su-md.local.test.ts
 */
import { afterAll, beforeEach, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('next/navigation', () => ({ redirect: (u: string) => { throw new Error(`ĐÁ VỀ ${u}`) } }))
const tt = vi.hoisted(() => ({ toi: 'dev.admin@gwt.vn', hongMd: false, docSt: [] as string[], rpcSt: [] as string[] }))
vi.mock('./db', async (goc) => {
  const that = await goc<typeof import('./db')>()
  return {
    ...that,
    authClient: async () => ({ auth: { getUser: async () => ({ data: { user: { email: tt.toi, user_metadata: {} } }, error: null }) } }),
    dataClient: () => {
      const db = that.dataClient()
      return {
        from: (b: string) => new Proxy(db.from(b) as object, { get: (o, k) => {
          if (k === 'select' && /^(staff|quyen_vai_tro|nhat_ky_lech_quyen)$/.test(b)) tt.docSt.push(b)
          const v = Reflect.get(o, k); return typeof v === 'function' ? v.bind(o) : v
        } }),
        rpc: (f: string, p: object) => { tt.rpcSt.push(f); return db.rpc(f, p) },
        auth: { admin: { createUser: async () => ({ error: null }), deleteUser: async () => ({ error: null }), updateUserById: async () => ({ error: null }) } },
      }
    },
    mdClient: () => {
      const md = that.mdClient()
      return new Proxy(md, { get: (o, k) => {
        if (k === 'schema' && tt.hongMd) return (s: string) => new Proxy(o.schema(s), { get: (oo, kk) => {
          if (kk === 'rpc') return async () => ({ data: null, error: { code: 'XX000', message: 'mất mạng' } })
          const v = Reflect.get(oo, kk); return typeof v === 'function' ? v.bind(oo) : v
        } })
        const v = Reflect.get(o, k); return typeof v === 'function' ? v.bind(o) : v
      } })
    },
  }
})
import * as NS from './nhan-su'
import * as MT from './ma-tran'
import { coQuyen, quyenCuaToi } from './kiem-quyen'
import { kiemTraVaoNenTang, layNhanVien, requireNhanSu, requireStaff, timNhanSu } from './phien'
import { capTaiKhoanKyThuat, thuTaiKhoanKyThuat } from '@/app/actions'
import { dataClient, mdClient } from './db'
import { MAC_DINH } from './quyen'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')
  && /^http:\/\/(127\.|localhost|172\.)[^/]*:54321$/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
const so = 'u5' + String(Date.now()).slice(-7)
const mail = (x: string, mien = 'gwt.test') => `${so}.${x}@${mien}`
const st = async (email: string) => (await dataClient().from('staff').select('id, ten, vai_tro, hoat_dong').eq('email', email).maybeSingle()).data
const md = async (email: string) => (await mdClient().schema('customer_care').from('app_users').select('id, name, roles, active').eq('email', email).maybeSingle()).data
const loi = (r: { ok: boolean; error?: string }) => (r.ok ? 'KHÔNG LỖI' : r.error)

beforeEach(() => { tt.toi = 'dev.admin@gwt.vn'; tt.hongMd = false; tt.docSt = []; tt.rpcSt = [] })
afterAll(async () => {
  if (!LOCAL) return
  await dataClient().from('staff').delete().like('email', `${so}.%`)
  const cc = mdClient().schema('customer_care')
  const { data } = await cc.from('app_users').select('id').like('email', `${so}.%`)
  for (const r of data ?? []) await cc.from('staff_links').delete().eq('source_staff_id', (r as { id: string }).id)
  await cc.from('app_users').delete().like('email', `${so}.%`)
  await mdClient().from('staff').delete().like('email', `${so}.%`)
  await cc.from('technicians').delete().like('name', `${so}%`)
})

it.runIf(LOCAL)('cổng + quyền đọc ở Masterdata, không đọc bảng nhân sự của app cũ', { timeout: 60000 }, async () => {
  const nv = await layNhanVien()
  expect(nv).toMatchObject({ email: 'dev.admin@gwt.vn', vai_tro: ['admin'], hoat_dong: true })
  await expect(requireStaff()).resolves.toBeTruthy()
  for (const [email, vai] of [['dev.admin@gwt.vn', ['admin']], ['dev.csm@gwt.vn', ['cs_manager']], ['dev.multi@gwt.vn', ['cs', 'sales']]] as const) {
    tt.toi = email
    const q = await quyenCuaToi()
    const { data } = await mdClient().schema('customer_care').from('role_permissions').select('permission').in('role', [...vai])
    expect([...q].sort()).toEqual([...new Set((data ?? []).map((r) => (r as { permission: string }).permission))].sort())
    expect(q.size).toBeGreaterThan(5)
  }
  tt.toi = 'dev.sales@gwt.vn'
  await expect(requireNhanSu()).resolves.toBeTruthy()
  await expect(requireStaff()).rejects.toThrow('ĐÁ VỀ /work?loi=ngoai_cs')
  tt.toi = 'dev.locked@gwt.vn'
  await expect(requireStaff()).rejects.toThrow('ĐÁ VỀ /login?loi=')
  await expect(requireNhanSu()).rejects.toThrow('ĐÁ VỀ /login?loi=')
  expect(await layNhanVien()).toBeNull()
  tt.toi = 'dev.admin@gwt.vn'
  await coQuyen('cs.ticket.xem', 'QUANLY')
  expect(await MT.docLech()).toEqual([])
  expect((await NS.listStaff()).length).toBeGreaterThan(5)
  expect((await NS.listAllStaff()).at(-1)!.hoat_dong).toBe(false)
  expect((await NS.currentStaff())?.ten).toBe('Dev Admin')
  expect(tt.docSt).toEqual([]); expect(tt.rpcSt).toEqual([])
})

it.runIf(LOCAL)('mời, sửa, khoá: ghi cả hai app; hỏng một nơi thì nói rõ, bấm lại là xong', { timeout: 60000 }, async () => {
  const e = mail('moi')
  expect(await NS.moiNhanSu(e, ['ctv_lap_dat'])).toMatchObject({ ok: true })
  const a = (await st(e))!, b = (await md(e))!
  expect(b).toMatchObject({ id: a.id, roles: ['ctv_lap_dat'], active: true }); expect(a).toMatchObject({ vai_tro: ['ctv_lap_dat'], hoat_dong: true })
  expect((await mdClient().from('staff').select('roles, loai').eq('email', e).single()).data).toEqual({ roles: [], loai: 'nhan_vien' })
  expect(loi(await NS.moiNhanSu(e, ['cs']))).toBe('Email này đã có trong danh sách nhân viên.')

  expect(await NS.suaNhanVien(a.id, { vai_tro: ['cs'] })).toEqual({ ok: true })
  expect(await NS.doiTenNhanVien(a.id, ' Tên Mới ')).toEqual({ ok: true })
  expect(await st(e)).toMatchObject({ ten: 'Tên Mới', vai_tro: ['cs'] }); expect(await md(e)).toMatchObject({ name: 'Tên Mới', roles: ['cs'] })

  tt.hongMd = true
  expect(loi(await NS.suaNhanVien(a.id, { hoat_dong: false }))).toMatch(/^Đã lưu ở app cũ, chưa lưu được ở app mới: .* Bấm lưu lại\.$/)
  expect((await st(e))!.hoat_dong).toBe(false); expect((await md(e))!.active).toBe(true)
  tt.hongMd = false
  expect(await NS.suaNhanVien(a.id, { hoat_dong: false })).toEqual({ ok: true })
  expect((await md(e))!.active).toBe(false)
  tt.toi = e; expect(await layNhanVien()).toBeNull(); expect((await kiemTraVaoNenTang(e)).duocVao).toBe(false)
  tt.toi = 'dev.admin@gwt.vn'

  // mời mà MD hỏng → bấm mời lại không vướng "đã có"
  const e2 = mail('hong'); tt.hongMd = true
  expect(loi(await NS.moiNhanSu(e2, ['cs']))).toMatch(/^Đã lưu ở app cũ/)
  tt.hongMd = false
  expect(await NS.moiNhanSu(e2, ['cs'])).toMatchObject({ ok: true })
  expect((await md(e2))!.id).toBe((await st(e2))!.id)

  const toi = (await layNhanVien())!
  expect((await NS.suaNhanVien(toi.id, { hoat_dong: false })).ok).toBe(false)
  expect((await NS.suaNhanVien(toi.id, { vai_tro: ['cs'] })).ok).toBe(false)
})

it.runIf(LOCAL)('người app cũ mới mời / người @gwt.vn vào lần đầu', { timeout: 60000 }, async () => {
  const e = mail('cu')
  const { data: cu } = await dataClient().from('staff').insert({ email: e, ten: 'Mời Ở App Cũ', vai_tro: ['cs'], hoat_dong: true }).select('id').single()
  tt.toi = e
  expect(await layNhanVien()).toMatchObject({ id: (cu as { id: string }).id, ten: 'Mời Ở App Cũ', vai_tro: ['cs'], hoat_dong: true })
  expect(await md(e)).toMatchObject({ id: (cu as { id: string }).id, active: true })
  tt.docSt = []; await layNhanVien(); expect(tt.docSt).toEqual([]) // lần sau đọc thẳng Masterdata

  const m = mail('lan-dau', 'gwt.vn'); tt.toi = m
  await expect(requireNhanSu()).rejects.toThrow('ĐÁ VỀ /login?loi=cho_duyet')
  await expect(requireNhanSu()).rejects.toThrow('ĐÁ VỀ /login?loi=')
  const a = (await st(m))!, b = (await md(m))!
  expect(a).toMatchObject({ hoat_dong: false, vai_tro: [] }); expect(b).toMatchObject({ id: a.id, active: false, roles: [] })
  expect((await mdClient().from('staff').select('email').eq('email', m)).data).toEqual([])
  tt.toi = mail('la', 'gmail.test'); await expect(requireNhanSu()).rejects.toThrow('ĐÁ VỀ /login?loi='); expect(await md(tt.toi)).toBeNull()
})

it.runIf(LOCAL)('người chỉ có ở app cũ: mời lại, cấp / thu tài khoản kỹ thuật không đè vai trò cũ', { timeout: 60000 }, async () => {
  const cu = async (x: string, p: object) => { const e = mail(x); await dataClient().from('staff').insert({ email: e, ten: 'Tên Thật', vai_tro: ['cs'], hoat_dong: true, ...p }); return e }
  const DA_CO = 'Email này đã có trong danh sách nhân viên.'
  const e = await cu('st1', {})
  expect(loi(await NS.moiNhanSu(e, ['sales']))).toBe(DA_CO); expect(await st(e)).toMatchObject({ ten: 'Tên Thật', vai_tro: ['cs'], hoat_dong: true })
  const k = await cu('st2', { hoat_dong: false })
  expect(loi(await NS.moiNhanSu(k, ['cs']))).toBe(DA_CO); expect((await st(k))!.hoat_dong).toBe(false)

  const kt = async (email: string) => (await mdClient().schema('customer_care').from('technicians').insert({ name: `${so} thợ`, email }).select('id').single()).data!.id as string
  const c = await cu('st3', {}), t1 = await kt(c)
  expect(await capTaiKhoanKyThuat(t1)).toMatchObject({ ok: true })
  expect((await st(c))!.vai_tro.sort()).toEqual(['cs', 'ky_thuat']); expect(((await md(c))!.roles as string[]).sort()).toEqual(['cs', 'ky_thuat']); expect((await md(c))!.name).toBe('Tên Thật')
  const h = await cu('st4', { vai_tro: ['ky_thuat'] }), t2 = await kt(h)
  expect(await thuTaiKhoanKyThuat(t2)).toEqual({ ok: true })
  expect(await st(h)).toMatchObject({ vai_tro: [], hoat_dong: false }); expect((await md(h))!.active).toBe(false)
})

it.runIf(LOCAL)('app cũ xoá / mời lại người đó: sửa ở v2 vẫn tới app cũ; vào hai tab cùng lúc không lỗi', { timeout: 60000 }, async () => {
  const e = mail('lech'); await NS.moiNhanSu(e, ['cs']); const id = (await md(e))!.id
  await dataClient().from('staff').delete().eq('email', e)
  expect(await NS.suaNhanVien(id, { vai_tro: ['sales'] })).toEqual({ ok: true })
  expect(await st(e)).toMatchObject({ id, vai_tro: ['sales'], hoat_dong: true })
  await dataClient().from('staff').delete().eq('email', e); await dataClient().from('staff').insert({ email: e, ten: 'Mời Lại', vai_tro: ['cs'], hoat_dong: true })
  expect(await NS.suaNhanVien(id, { hoat_dong: false })).toEqual({ ok: true })
  expect(await st(e)).toMatchObject({ ten: 'Mời Lại', vai_tro: ['cs'], hoat_dong: false }); expect((await md(e))!.active).toBe(false)

  const m = mail('haitab'); await dataClient().from('staff').insert({ email: m, ten: 'Hai Tab', vai_tro: ['cs'], hoat_dong: true })
  for (const r of await Promise.all([1, 2, 3, 4].map(() => timNhanSu(m)))) expect(r).toMatchObject({ error: null, nv: { ten: 'Hai Tab' } })
})

it.runIf(LOCAL)('xoá người chưa làm gì; người đứng tên ticket thì không', { timeout: 60000 }, async () => {
  const e = mail('xoa'); await NS.moiNhanSu(e, ['cs']); const id = (await md(e))!.id
  expect(await NS.demThamChieuNhanSu(id)).toMatchObject({ ok: true, chan: [] })
  expect(await NS.xoaNhanSu(id)).toEqual({ ok: true })
  expect(await st(e)).toBeNull(); expect(await md(e)).toBeNull()
  const { data: t } = await mdClient().from('tickets').select('cs_phu_trach').not('cs_phu_trach', 'is', null).limit(50)
  const ds = await NS.listAllStaff(), toi = (await layNhanVien())!.id
  const co = (t ?? []).map((x) => (x as { cs_phu_trach: string }).cs_phu_trach).find((x) => x !== toi && ds.some((s) => s.id === x && !s.vai_tro.includes('admin')))!
  expect(co).toBeTruthy()
  expect(loi(await NS.xoaNhanSu(co))).toMatch(/^Không xoá được: người này đã có .*ticket/)
})

it.runIf(LOCAL)('ma trận quyền ghi cả hai app', { timeout: 60000 }, async () => {
  const q = 'cs.bao_cao.xuat', cc = () => mdClient().schema('customer_care').from('role_permissions')
  const co = async () => [(await dataClient().from('quyen_vai_tro').select('ma_quyen').eq('vai_tro', 'kho').eq('ma_quyen', q)).data!.length, (await cc().select('permission').eq('role', 'kho').eq('permission', q)).data!.length]
  const goc = (await cc().select('permission').eq('role', 'kho')).data!.map((r) => (r as { permission: string }).permission)
  expect(await MT.datQuyen('kho', q, true)).toEqual({ ok: true }); expect(await co()).toEqual([1, 1])
  expect(await MT.datQuyen('kho', q, true)).toEqual({ ok: true })
  expect((await MT.docMaTran()).kho).toContain(q)
  expect(await MT.datQuyen('kho', q, false)).toEqual({ ok: true }); expect(await co()).toEqual([0, 0])
  expect((await MT.datQuyen('admin', q, false)).ok).toBe(false)
  await MT.datQuyen('kho', q, true)
  expect(await MT.datLaiVaiTro('kho')).toEqual({ ok: true })
  expect((await cc().select('permission').eq('role', 'kho')).data!.map((r) => (r as { permission: string }).permission).sort()).toEqual([...MAC_DINH.kho].sort())
  for (const p of new Set([...goc, ...MAC_DINH.kho])) await MT.datQuyen('kho', p, goc.includes(p))
})

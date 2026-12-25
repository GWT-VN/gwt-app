/**
 * Lịch kỹ thuật, danh sách người, view đã lưu, yêu cầu xuất ở Masterdata (đợt 5): server action THẬT trên DB LOCAL.
 * Chạm bất kỳ bảng nào của GWT-SalesTracking là hỏng. Mặc định bỏ qua; chạy:
 *   set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/cskh/lich-md.local.test.ts
 */
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (f: unknown) => f }))
const tt = vi.hoisted(() => ({ email: 't5@gwt.test', thieu: new Set<string>() }))
vi.mock('@/lib/nen-tang/phien', () => ({
  requireStaff: async () => ({ email: tt.email }), layNhanVien: async () => ({ id: '11111111-1111-4111-8111-111111111111', email: tt.email, ten: 'T5' }),
}))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ doQuyen: async () => {}, coQuyen: async (q: string) => !tt.thieu.has(q), coQuyenHienNut: async () => true }))
vi.mock('@/lib/nen-tang/sua-danh-sach-server', () => ({ coSuaDanhSach: async () => true }))
vi.mock('@/lib/nen-tang/db', async (goc) => ({
  ...(await goc<typeof import('@/lib/nen-tang/db')>()),
  dataClient: () => ({ from: (b: string) => { throw new Error(`ĐỌC / GHI NHẦM GWT-SalesTracking: ${b}`) } }),
}))
import * as A from '@/app/actions'
import * as N from '@/app/ticket/nguoi-actions'
import { mdClient } from '@/lib/nen-tang/db'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')
const ok = <T extends { ok: boolean; error?: string }>(r: T, viec: string) => { if (!r.ok) throw new Error(`${viec}: ${r.error}`); return r as Extract<T, { ok: true }> }
const loi = (r: { ok: boolean; error?: string }) => (r.ok ? 'KHÔNG LỖI' : r.error)
const cc = () => mdClient().schema('customer_care')
const d = 'DEMO5' + String(Date.now()).slice(-7)
const ma = `U5-${d}`
let khach = '', tho = '', tho2 = '', goi = ''

beforeEach(() => { tt.email = 't5@gwt.test'; tt.thieu.clear() })
beforeAll(async () => {
  if (!LOCAL) return
  khach = (ok(await A.taoKhachChoDuyet({ full_name: `DEMO Lịch ${d}`, province: 'Hà Nội' } as never), 'tạo khách') as unknown as { id: string }).id
  for (const [ten, email] of [[`${d} Một`, `${d}@gwt.test`.toLowerCase()], [`${d} Hai`, '']]) ok(await A.taoKyThuat({ ten, email, tinh: 'Hà Nội', la_ctv: !email }), 'tạo thợ')
  const ds = await A.dsKyThuat()
  tho = ds.find((k) => k.ten === `${d} Một`)!.id; tho2 = ds.find((k) => k.ten === `${d} Hai`)!.id
  await mdClient().from('tickets').insert({ ticket_code: ma, ticket_type: 'Khác', state: 'Open', description: 'DEMO' })
  await cc().from('issue_reports').insert({ ticket_code: ma, report_no: 1, customer_said: 'DEMO', handling: 'đã xử lý' })
})
afterAll(async () => {
  if (!LOCAL) return
  await cc().from('technician_trips').delete().in('technician_id', [tho, tho2])
  await mdClient().from('tickets').delete().eq('ticket_code', ma)
  await cc().from('technicians').delete().in('id', [tho, tho2])
  await cc().from('ticket_followers').delete().like('name', `${d}%`)
  await cc().from('saved_views').delete().like('name', `${d}%`)
  await cc().from('export_requests').delete().eq('requested_by', 't5@gwt.test')
  if (goi) { await mdClient().from('maintenance_visit').delete().eq('plan_id', goi); await mdClient().from('maintenance_plan').delete().eq('id', goi) }
  ok(await A.xoaHangLoat('cs_customers', [khach]), 'ẩn khách DEMO')
}, 60000)

it.runIf(LOCAL)('hồ sơ thợ, ngày nghỉ, xếp chuyến cho khách tạo ở v2', { timeout: 60000 }, async () => {
  expect(await A.dsKyThuat()).toContainEqual({ id: tho, ten: `${d} Một`, sdt: null, vung: null, tinh: 'Hà Nội', email: `${d}@gwt.test`.toLowerCase(), la_ctv: false, hoat_dong: true })
  ok(await A.suaKyThuat(tho, { ten: `${d} Một`, sdt: '0900000952', email: `${d}@gwt.test`.toLowerCase(), hoat_dong: true }), 'sửa thợ')
  expect((await A.dsKyThuat(true)).find((k) => k.id === tho)).toMatchObject({ sdt: '0900000952', tinh: null })
  expect(await A.trangThaiTaiKhoanKT()).toBeTypeOf('object')
  ok(await A.taoNghiKyThuat(tho, '2031-05-07', 'cưới'), 'nghỉ'); ok(await A.taoNghiKyThuat(tho, '2031-05-07', 'cưới 2'), 'nghỉ lần 2')

  expect(loi(await A.taoLichKyThuat({ kyThuatId: tho, ngay: '2031-05-06', viec: [] } as never))).toBe('Thêm ít nhất 1 việc.')
  const c = ok(await A.taoLichKyThuat({ kyThuatId: tho, ngay: '2031-05-06', customerId: khach, diaChi: ' Số 5 ', tinh: '', viec: [{ loai_viec: 'thu_tien', so_tien: 300000 }, { loai_viec: 'khac', mo_ta: ' xem nhà ' }] } as never), 'xếp chuyến')
  const [r] = await A.dsLichKyThuat('2031-05-06', '2031-05-06')
  expect(r).toMatchObject({ id: c.id, ngay: '2031-05-06', ky_thuat_id: tho, ten_ky_thuat: `${d} Một`, trang_thai: 'hen', customer_id: khach, ten_khach: `DEMO Lịch ${d}`, dia_chi: 'Số 5', tinh: null })
  expect(r.viec).toEqual(expect.arrayContaining([{ loai_viec: 'thu_tien', mo_ta: null, ref: null, so_tien: 300000 }, { loai_viec: 'khac', mo_ta: 'xem nhà', ref: null, so_tien: null }]))
  const tuan = await A.lichTuanKyThuat(tho, '2031-05-06')
  expect(tuan.chuyen).toHaveLength(1); expect(tuan.nghi).toMatchObject([{ ngay: '2031-05-07', ly_do: 'cưới 2' }])
  ok(await A.xoaNghiKyThuat(tuan.nghi[0].id), 'xoá nghỉ')

  tt.email = `${d}@gwt.test`.toLowerCase()
  const toi = await A.lichCuaToi('2031-05-01', '2031-05-31'); expect(toi.kt?.id).toBe(tho); expect(toi.rows).toHaveLength(1)
  tt.thieu.add('cs.ky_thuat.xep_lich')
  expect((await A.datTrangThaiLichKT(c.id, 'huy')).ok).toBe(false)
  ok(await A.datTrangThaiLichKT(c.id, 'xong'), 'thợ tự đánh dấu xong')
  tt.thieu.clear(); tt.email = 't5@gwt.test'
  expect(loi(await A.doiLichKyThuat(c.id, tho2, '2031-05-08'))).toBe('Chuyến đã xong hoặc đã huỷ — không dời được.')
  ok(await A.datTrangThaiLichKT(c.id, 'hen'), 'mở lại'); ok(await A.doiLichKyThuat(c.id, tho2, '2031-05-08'), 'dời')
  expect((await A.dsLichKyThuat('2031-05-08', '2031-05-08', tho2)).map((x) => x.id)).toEqual([c.id])
  ok(await A.xoaLichKyThuat(c.id), 'xoá chuyến')
  expect((await cc().from('technician_trip_items').select('id').eq('trip_id', c.id)).data).toEqual([])
})

it.runIf(LOCAL)('chuyến xong thì lượt bảo trì + ticket đổi theo', { timeout: 60000 }, async () => {
  goi = ((await mdClient().from('maintenance_plan').insert({ customer_id: khach, source_folder: '', loai_goi: 'hop_dong', tong_lan: 1 }).select('id').single()).data as { id: string }).id
  const luot = ((await mdClient().from('maintenance_visit').insert({ plan_id: goi, lan_thu: 1, due_date: '2031-06-04' }).select('id').single()).data as { id: string }).id
  expect((await A.baoTriChuaXep('2031-06-01', '2031-06-30')).map((x) => x.visit_id)).toEqual([luot])
  const c = ok(await A.taoLichKyThuat({ kyThuatId: tho, ngay: '2031-06-04', customerId: khach, viec: [{ loai_viec: 'bao_tri', ref: luot }, { loai_viec: 'ticket', ref: ma }] } as never), 'xếp chuyến')
  expect(await A.baoTriChuaXep('2031-06-01', '2031-06-30')).toEqual([])
  expect(ok(await A.datTrangThaiLichKT(c.id, 'xong'), 'xong').cap_nhat).toBe(2)
  expect((await mdClient().from('maintenance_visit').select('completed_at').eq('id', luot).single()).data!.completed_at).toBeTruthy()
  expect((await mdClient().from('tickets').select('state').eq('ticket_code', ma).single()).data!.state).toBe('Done')
  ok(await A.datTrangThaiLichKT(c.id, 'hen'), 'mở lại'); expect(ok(await A.datTrangThaiLichKT(c.id, 'xong'), 'xong lại').cap_nhat).toBe(0)
  ok(await A.xoaLichKyThuat(c.id), 'xoá')
  await mdClient().from('tickets').update({ state: 'Open' }).eq('ticket_code', ma)
})

it.runIf(LOCAL)('danh sách người trên ticket', { timeout: 60000 }, async () => {
  const a = ok(await N.themNguoi('cs', `${d} Theo Dõi`), 'thêm CS'), b = ok(await N.themNguoi('cs', `${d} Nhận Thay`), 'thêm CS 2')
  ok(await N.ganCsTheoDoi(ma, a.id), 'gán CS'); ok(await N.ganKyThuat(ma, tho), 'gán KT')
  const x = await N.docNguoiTicket(ma)
  expect(x.kt_ho_so).toBe(tho); expect(x.cs.map((p) => p.ten)).toContain(`${d} Theo Dõi`); expect(x.kt.find((k) => k.id === tho2)).toMatchObject({ la_ctv: true, hoat_dong: true })
  const q = ok(await N.dsNguoiQuanTri(), 'quản trị'); expect(q.cs.find((p) => p.id === a.id)!.so_ticket).toBe(1); expect(q.kt.find((p) => p.id === tho)!.so_ticket).toBe(1)
  expect(ok(await N.xoaNguoi('cs', a.id, b.id), 'xoá CS').so_ticket).toBe(1)
  expect(ok(await N.xoaNguoi('kt', tho, tho2), 'xoá KT').so_ticket).toBe(1)
  expect((await N.docNguoiTicket(ma)).kt_ho_so).toBe(tho2)
  expect(ok(await N.themNguoi('cs', `${d} theo doi`), 'thêm lại').id).toBe(a.id)
  ok(await N.themNguoi('kt', `${d} Một`), 'bật lại thợ')
})

it.runIf(LOCAL)('view / tab đã lưu + yêu cầu xuất', { timeout: 60000 }, async () => {
  ok(await A.luuBangView('tickets', `${d} V`, ['ma', 'khach'], false), 'lưu view')
  const v = (await A.listBangView('tickets')).find((x) => x.ten === `${d} V`)!; expect(v).toMatchObject({ chu: 't5@gwt.test', cot: ['ma', 'khach'] })
  tt.email = 'khac@gwt.test'; expect((await A.listBangView('tickets')).some((x) => x.id === v.id)).toBe(false)
  tt.thieu.add('he_thong.view_chung'); expect((await A.xoaBangView(v.id)).ok).toBe(false)
  tt.thieu.clear(); tt.email = 't5@gwt.test'; expect(await A.xoaBangView(v.id)).toEqual({ ok: true })

  const t = await A.luuTabView('ticket_tab', `${d} T`, 'tt=mo', true) as { ok: true; id: string }; expect(t.ok).toBe(true)
  expect(await A.doiTenTabView('ticket_tab', t.id, `${d} T2`)).toEqual({ ok: true }); expect(await A.capNhatTabView('ticket_tab', t.id, 'tt=mo')).toEqual({ ok: true })
  expect((await A.listTabView('ticket_tab')).find((x) => x.id === t.id)).toMatchObject({ ten: `${d} T2`, chung: true, suaDuoc: true })
  expect(await A.xoaTabView('ticket_tab', t.id)).toEqual({ ok: true })

  tt.thieu.add('cs.khach.duyet_xuat')
  expect(await A.xuatKhach(`DEMO Lịch ${d}`, ['full_name', 'primary_phone'])).toEqual({ ok: true, pending: true })
  tt.thieu.clear()
  const y = (await A.listYeuCauExport()).find((x) => x.nguoi_gui === 't5@gwt.test')!; expect(y).toMatchObject({ trang_thai: 'cho_duyet', tieu_chi: { q: `DEMO Lịch ${d}` } })
  expect(await A.duyetExport(y.id)).toEqual({ ok: true })
  expect((await A.exportCuaToi()).map((x) => x.id)).toContain(y.id)
  expect(ok(await A.taiExportDaDuyet(y.id), 'tải').csv).toContain(d); expect((await A.taiExportDaDuyet(y.id)).ok).toBe(false)
})

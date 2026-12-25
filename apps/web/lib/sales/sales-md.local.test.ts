/**
 * Khu Sales ở Masterdata (đợt 6): server action THẬT trên DB LOCAL. Phần đọc so từng con số với bản ST; phần ghi không được chạm ST.
 * Bản sao MD đã che tên / số khách → so mã, tiền, ngày, tình trạng. Mặc định bỏ qua; chạy:
 * set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/sales/sales-md.local.test.ts
 */
import { afterAll, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: (u: string) => { throw new Error(`redirect ${u}`) } }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireNhanSu: async () => ({ email: 'dev.admin@gwt.vn' }), requireStaff: async () => {}, layNhanVien: async () => ({ email: 'dev.admin@gwt.vn' }) }))
vi.mock('@/lib/nen-tang/gac-cong', () => ({ coTheVaoSales: async () => true, coTheVaoCS: async () => true }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ coQuyen: async () => true, doQuyen: async () => {} }))
vi.mock('@/lib/nen-tang/nhat-ky', () => ({ ghiAudit: async () => {} }))
const tt = vi.hoisted(() => ({ st: null as unknown }))
vi.mock('@/lib/nen-tang/db', async (goc) => {
  const that = await goc<typeof import('@/lib/nen-tang/db')>()
  tt.st = that.dataClient
  return { ...that, dataClient: () => { if (process.env.CSKH_NGUON === 'md') throw new Error('ĐỌC / GHI NHẦM GWT-SalesTracking'); return that.dataClient() } }
})
import * as S from '@/app/sales/actions'
import * as D from '@/app/sales/_db'
import * as G from '@/app/sales/gia/actions'
import * as K from '@/app/sales/ctkm/actions'
import * as A from '@/app/actions'
import { bangCskh } from '@/lib/cskh/bang'
import { docHetTruyVan } from '@/lib/nen-tang/doc-het'
import { donHangCuaKhach } from '@/app/khach/[id]/don-hang-doc'
import { chanDungThem } from '@/app/khach/[id]/chan-dung-doc'
import { suaSdtChinh } from '@/app/khach/[id]/sdt-actions'
import { traKhachTheoSdt } from '@/lib/tra-khach'
import { suaKhachDb, taoKhachDb } from '@/lib/cskh/khach'
import { maDaNhanMay } from '@/lib/khach/da-nhan-may'
import { tongDon } from '@/app/sales/_calc'
import { mdClient, type dataClient } from '@/lib/nen-tang/db'
import type { DieuKienLoc } from '@/bang/locTruong'
import type { NewOrderInput } from '@/app/sales/_types'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')
const chay = it.runIf(LOCAL)
const DEMO = ['261210-U001', 'KA00001'] // dữ liệu bấm thử chỉ có ở một bên
// Ô bị che ở bản sao, khoá nội bộ của dòng, và thứ hai bản sao vốn khác nhau (mã KH- của khách ghép theo số, bảng giá niêm yết).
const BO = new Set(['key', 'id', 'name', 'ten', 'phone', 'address', 'customer_name', 'note', 'email', 'company_invoice', 'tax_code', 'sdt', 'boi', 'created_by', 'dia_chi_cty', 'sdt_cty', 'nguoi_dai_dien',
  'mst', 'cong_ty_xuat_hd', 'dia_chi_xuat_hd', 'ten_goi_khach', 'ten_folder', 'ten_khach_theo_doi', 'ghi_chu', 'cs', 'daNoiCS', 'machines', 'maintenance', 'tickets', 'sales_owner', 'don', 'qua', 'khac',
  'ma_kh', 'gia_niem_yet', 'khuyen_mai', 'total_orders', 'total_gift_orders', 'sdt9', 'cap_nhat_luc', 'nguoi_dat', 'vat_loai', 'ngay_sinh'])
const gon = (x: unknown): unknown => {
  if (x instanceof Map) return gon(Object.fromEntries([...x].sort(([a], [b]) => (String(a) < String(b) ? -1 : 1))))
  if (Array.isArray(x)) return x.filter((r) => !DEMO.some((d) => r?.order_code === d || r?.customer_code === d || r?.ma === d)).map(gon)
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).filter(([k]) => !BO.has(k)).map(([k, v]) => [k, gon(v)]))
  return typeof x === 'string' && /^\d+(\.\d+)?$/.test(x) ? Number(x) : x
}
async function hai<T>(f: () => Promise<T>): Promise<[T, T]> {
  process.env.CSKH_NGUON = 'st'
  try { const a = await f(); process.env.CSKH_NGUON = 'md'; return [a, await f()] } finally { process.env.CSKH_NGUON = 'md' }
}
const bang = async <T,>(f: () => Promise<T>, nhin: (x: T) => unknown = (x) => x) => { const [a, b] = await hai(f); expect(gon(nhin(b))).toEqual(gon(nhin(a))); return b }
const loc = (truong: string, phep: string, ...giaTri: string[]) => [{ truong, phep, giaTri }] as unknown as DieuKienLoc[]
const st = () => (tt.st as typeof dataClient)()
const sx = <T,>(ds: T[], k: (x: T) => string) => [...ds].sort((a, b) => (k(a) < k(b) ? -1 : 1))
const demSt = async () => Promise.all(['sales_orders', 'customers', 'sales_ctkm', 'sales_chinh_sach_gia', 'sales_bac_khach'].map(async (b) => (await st().from(b).select('*', { count: 'exact', head: true })).count))
const s = () => mdClient().schema('sales')
const MA = 'S6X' // mã giá bịa

afterAll(async () => {
  if (!LOCAL) return
  await s().from('orders').delete().like('order_code', 'THU-9912%')
  await s().from('promotions').delete().like('ten', 'S6 thử%')
  await s().from('price_policies').delete().eq('internal_code', MA)
})

chay('danh sách đơn: từng bộ lọc, từng cột sắp bằng bản ST', { timeout: 60000 }, async () => {
  const goc = await bang(() => S.danhSachDon(), (x) => ({ tong: x.tong }))
  expect(goc.tong).toBeGreaterThan(600)
  const kenh = await bang(() => S.kenhTrongDon()); const ct = await bang(() => S.kenhChiTietTrongDon()); const sp = await bang(() => S.spTrongDon(), (x) => x.map((r) => r.ma))
  for (const dk of [loc('tt', 'la', 'Đã lắp đặt'), loc('tp', 'khong-la', 'Đã thanh toán'), loc('kenh', 'la', kenh[0]), loc('kenh', 'trong'), loc('kenh2', 'la', ct[0].chiTiet), loc('sp', 'la', sp[0].ma), loc('ngay', 'khoang', '2026-03-01', '2026-03-31'), loc('ngay', 'truoc', '2025-06-01')])
    await bang(() => S.danhSachDon('', '', dk), (x) => ({ tong: x.tong, rows: sx(x.rows, (r) => r.order_code) }))
  for (const tab of ['DON_POE', 'DON_POU', 'DON_OTHERS', 'DON_TANG']) await bang(() => S.danhSachDon('', tab), (x) => x.tong)
  await bang(() => S.danhSachDon('26030', '', []), (x) => x.tong)
  for (const cot of ['ma', 'tong']) await bang(() => S.danhSachDon('', '', [], { cot, chieu: 'tang' }), (x) => x.rows.map((r) => (cot === 'ma' ? r.order_code : r.total_vat)))
})

chay('chi tiết đơn: Sheet, tặng, app', { timeout: 60000 }, async () => {
  const { data: don } = await st().from('sales_order_lines').select('order_code').order('id').limit(400)
  const { data: tang } = await st().from('customer_purchases').select('order_code').eq('source_tab', 'DON_TANG').limit(1)
  const ma = [...new Set((don ?? []).map((r) => r.order_code as string))]
  for (const m of [ma[0], ma[40], ma[120], tang![0].order_code as string, '260918-U001']) {
    const d = await bang(() => S.chiTietDon(m))
    expect(d, m).not.toBeNull()
    expect(await D.getOrderForEdit(m), m).toBeNull() // đơn Sheet và đơn app cũ: chỉ xem
  }
})

chay('khách, kênh, giá, khuyến mãi bằng bản ST', { timeout: 60000 }, async () => {
  const k = await bang(() => S.danhSachKhach('', [], { cot: 'ma', chieu: 'tang' }), (x) => x.rows.map((r) => [r.customer_code, r.last_order_date]).filter(([m]) => m !== 'KA00001'))
  expect(k.tong).toBeGreaterThan(500)
  const kenh = await S.kenhTrongDon(); for (const n of kenh.slice(0, 3)) await bang(() => S.danhSachKhach('', loc('kenh', 'la', n)), (x) => x.tong); await bang(() => S.danhSachKhach('KH0001'), (x) => x.tong)
  // Tỉnh theo CSKH (CEO 25/12) nên không so với ST.
  expect((await S.danhSachKhach('', loc('tinh', 'la', 'Hà Nội'))).tong).toBeGreaterThan(100); await bang(() => S.khachTrungSdt()); await bang(() => S.kenhTheoKhach()); await bang(() => S.kenhChonDuoc(), (x) => x.map((k) => `${k.id} ${k.channel_l1} ${k.channel_l2 ?? ''}`).sort())
  for (const m of ['KH00002', 'KH00248', 'KH00400']) {
    await bang(() => S.chiTietKhach(m), (x) => ({ ...x!.customer, province: null })); await bang(() => donHangCuaKhach(m)); await bang(() => D.getCustomerForEdit(m), (x) => ({ ...x, province: null }))
    expect((await S.chiTietKhach(m))!.customer.total_orders).toBeGreaterThan(0)
  }
  await bang(() => S.boiCanhGia(null, 73, '2026-09-09'), (x) => ({ ...x, niemYet: null, chinhSach: sx(x.chinhSach as { bac: string; internal_code: string }[], (r) => r.bac + r.internal_code) }))
  await bang(() => K.danhSachCtkm(), (x) => sx(x, (r) => r.ma ?? r.ten).map((r) => ({ ...r, kenh_nhan: [...r.kenh_nhan].sort(), kenh_id: null, sp_ma: null }))); const km = await K.danhSachCtkm(); expect(km).toHaveLength(21)
  await bang(() => K.danhSachCtkm('', loc('tt', 'la', 'het_han')), (x) => x.length); await bang(() => K.nguonChoForm(), (x) => x.kenh.map((k) => `${k.id} ${k.l1} ${k.l2}`).sort())
  for (const c of km.slice(0, 3)) await bang(() => K.chiTietCtkm(c.id), (x) => ({ ...x, kenh: [...x!.kenh].sort(), sp: sx(x!.sp, (r) => r.internal_code), so_qua: x!.qua.length }))
  await bang(async () => (await G.lichSuChinhSach()).length)
  const cs = await G.chinhSachGia(); expect(cs.filter((r) => Object.values(r.bac).some(Boolean)).length).toBeGreaterThan(10)
  const dt = await G.danhSachDoiTac(); expect(dt.length).toBeGreaterThan(0); expect((await S.boiCanhGia(dt[0].customer_code, null, '2026-09-09')).bac).toBe(dt[0].bac)
  const cd = await chanDungThem(crypto.randomUUID(), 'KH00002', null); expect(cd.sales!.soDon).toBeGreaterThan(0)
  const [a, b] = await hai(async () => [...(await maDaNhanMay(['KH00002', 'KH00003', 'KH00005', 'KH00248']))].sort()); expect(b).toEqual(a)
})

chay('thuế: 8% là 0,08, không thành 800%', async () => {
  const gia = await G.bangGiaNiemYet(); expect([...new Set(gia.map((g) => g.vat_pct))].sort()).toEqual([0, 0.08])
  const cat = await D.listCatalogForPicker(); const muc = [...new Set(cat.map((c) => `${c.vat_loai} ${c.vat_pct}`))].sort()
  expect(muc).toEqual(['KAD 0', 'KCT 0', 'VAT 0.08', 'null null'])
  expect(tongDon([{ amount_vat: 10_800_000, amount_net: null, vat_pct: gia.find((g) => g.vat_pct)!.vat_pct }] as never)).toMatchObject({ net: 10_000_000, vat: 800_000 })
})

const don = (them: Partial<NewOrderInput> = {}) => ({ customer_code: null, phone: null, customer_name: null, order_date: '2099-12-05', channel_id: null, status: 'Chờ giao', payment_status: null, note: null,
  items: [{ internal_code: MA, product_name: 'Máy thử', category_l1: 'Machines', category_l2: 'POU', quantity: 2, unit_price_vat: 1_080_000, is_gift: false, vat_pct: 0.08, vat_loai: 'VAT' }], ...them }) as unknown as NewOrderInput

chay('ghi đơn + khách ở chế độ thử, ST không có dòng mới', { timeout: 60000 }, async () => {
  const truoc = await demSt(); const so = '09' + String(Date.now()).slice(-8)
  const k = await S.taoKhach({ name: 'S6 Khách Thử', phone: so } as never); if (!k.ok) throw new Error(k.error)
  expect(k.customer_code).toMatch(/^KAT\d{5}$/)
  expect(await S.taoKhach({ name: 'Trùng', phone: so } as never)).toMatchObject({ ok: false, error: `Số điện thoại này đã có khách ${k.customer_code}.` })
  expect(await S.suaKhach(k.customer_code, { name: 'S6 Đổi Tên', phone: so, email: 's6@x.test' } as never)).toMatchObject({ ok: true })
  expect(await S.chiTietKhach(k.customer_code)).toMatchObject({ customer: { name: 'S6 Đổi Tên', email: 's6@x.test', phone: so }, daNoiCS: false })
  expect(await traKhachTheoSdt(so)).toMatchObject({ khop: ['sales'], cs: null, sales: { customer_code: k.customer_code }, nhieuHoSo: false })

  expect(await S.taoDon({ ...don(), items: [] } as never)).toMatchObject({ ok: false })
  expect(await S.taoDon(don({ customer_code: 'KH-LA' }))).toEqual({ ok: false, error: 'Không có khách mã KH-LA.' })
  const d = await S.taoDon(don({ customer_code: k.customer_code, address: 'Số 1 thử' } as never)); if (!d.ok) throw new Error(d.error)
  expect(d.order_code).toMatch(/^THU-991205-U\d{3}$/)
  expect(await S.chiTietDon(d.order_code)).toMatchObject({ is_app: true, customer_code: k.customer_code, total_vat: 2_160_000, total_net: 2_000_000, address: 'Số 1 thử', created_by: 'dev.admin@gwt.vn' })
  expect(await D.getOrderForEdit(d.order_code)).toMatchObject({ customer_code: k.customer_code, items: [{ internal_code: MA, quantity: 2, unit_price_vat: 1_080_000 }] }); expect(D.donSuaDuoc(d.order_code)).toBe(true); expect(D.donSuaDuoc('260918-U001')).toBe(false)
  expect((await S.danhSachDon(d.order_code)).rows).toMatchObject([{ order_code: d.order_code, total_vat: 2_160_000, is_app: true }])
  expect(await S.xoaKhach(k.customer_code)).toMatchObject({ ok: false, error: expect.stringContaining('đang có đơn') })
  // Giao máy → khách tự sang CSKH ngay khi lưu đơn.
  expect(await S.suaDon(d.order_code, don({ customer_code: k.customer_code, status: 'Đã giao chờ lắp' }))).toMatchObject({ ok: true })
  expect(await S.chiTietKhach(k.customer_code)).toMatchObject({ daNoiCS: true }); const tra = await traKhachTheoSdt(so); expect(tra).toMatchObject({ khop: ['cs', 'sales'], nhieuHoSo: false }); const idK = tra.cs!.id
  expect((await S.danhSachKhach(k.customer_code)).rows).toMatchObject([{ cs: { soMay: 0, daNhanMay: true } }])
  expect(await S.suaDon('260918-U001', don({ customer_name: 'x' }))).toEqual({ ok: false, error: 'Đơn này từ app cũ, sửa ở app cũ.' }); expect(await S.xoaDon('260918-U001')).toMatchObject({ ok: false })
  expect(await S.xoaDon(d.order_code)).toMatchObject({ ok: true }); expect(await S.chiTietDon(d.order_code)).toBeNull()

  // Khách chỉ có bên Sales mà CSKH tạo cùng số → dùng lại đúng hồ sơ đó.
  const so2 = '08' + String(Date.now()).slice(-8); const k2 = await S.taoKhach({ name: 'S6 Hai', phone: so2 } as never); if (!k2.ok) throw new Error(k2.error)
  const cs = await taoKhachDb({ full_name: 'S6 Hai CSKH', primary_phone: so2 }); expect(cs.error).toBeNull()
  expect(await S.chiTietKhach(k2.customer_code)).toMatchObject({ daNoiCS: true, customer: { name: 'S6 Hai CSKH' } })
  const k3 = await S.taoKhach({ name: 'S6 Ba', phone: null } as never); if (!k3.ok) throw new Error(k3.error); expect(await S.xoaKhach(k3.customer_code)).toMatchObject({ ok: true })
  await mdClient().schema('customer_care').rpc('save_customers', { p_ids: [cs.id, idK], p_patch: { trang_thai: 'da_xoa', primary_phone: null } })
  expect(await demSt()).toEqual(truoc)
})

chay('ghi khuyến mãi, giá, bậc', { timeout: 60000 }, async () => {
  const truoc = await demSt()
  const km = { ten: 'S6 thử', mo_ta_khach: null, luu_y_noi_bo: null, tu_ngay: '2099-01-31', den_ngay: null, nhom_khach: 'TAT_CA', kieu_giam: 'PCT', muc_chung: 10, giam_toi_da: null, don_toi_thieu: 0, sl_toi_thieu: 1,
    cong_don: false, kenh: [73, 74], sp: [{ internal_code: MA, muc: 5 }], qua: [{ internal_code_qua: MA, so_luong: 1, gia_tri_quy_doi: null, dieu_kien: null }], khachGom: [{ customer_code: 'KH00002', ten: null, phone: null }],
    khachTru: [{ customer_code: 'KH00002', ten: null, phone: null }], nhomTru: [{ loai: 'BAC', gia_tri: 'NPP' }] } as unknown as K.CtkmInput
  const a = await K.luuNhap(km); if (!a.ok) throw new Error(a.error)
  expect(await K.chiTietCtkm(a.id!)).toMatchObject({ ten: 'S6 thử', kenh: [73, 74], sp: [{ internal_code: MA, muc: 5 }], khachGom: [], khachTru: [{ customer_code: 'KH00002' }], nhomTru: [{ loai: 'BAC', gia_tri: 'NPP' }] })
  expect(await K.luuNhap({ ...km, id: a.id, ten: 'S6 thử hỏng', kenh: [99999] })).toMatchObject({ ok: false }); expect((await K.chiTietCtkm(a.id!))!.ten).toBe('S6 thử')
  expect(await K.banHanh(a.id!)).toEqual({ ok: true }); expect(await K.xoaNhap(a.id!)).toMatchObject({ ok: false })
  const b = await K.nhanBan(a.id!, '2099-02'); if (!b.ok) throw new Error(b.error)
  expect(await K.chiTietCtkm(b.id!)).toMatchObject({ ten: 'S6 thử (bản sao)', tu_ngay: '2099-02-28', kenh: [73, 74], khachTru: [{ customer_code: 'KH00002' }] }); expect((await K.danhSachCtkm('S6 thử (bản sao)'))[0].trang_thai).toBe('nhap')
  expect(await K.ketThucSom(a.id!)).toEqual({ ok: true }); expect(await K.xoaNhap(b.id!)).toEqual({ ok: true })

  expect(await G.luuOChinhSach('NPP', MA, 'PCT', 10, 1_000_000)).toEqual({ ok: true }); expect(await G.luuOChinhSach('NPP', MA, 'GIA', 800_000, 1_000_000)).toEqual({ ok: true })
  const { data: g } = await s().from('price_policies').select('giam_pct, gia_ban, trang_thai, nguoi_dat').eq('internal_code', MA).order('cap_nhat_luc'); expect(g).toHaveLength(2)
  expect(g!.filter((r) => r.trang_thai === 'ban_hanh')).toEqual([{ giam_pct: 20, gia_ban: 800000, trang_thai: 'ban_hanh', nguoi_dat: 'dev.admin@gwt.vn' }])
  expect(await G.luuOChinhSach('NPP', MA, 'PCT', null, 0)).toEqual({ ok: true })
  expect(await G.luuHangLoat('NPP', ['MA-LA'], 'PCT', 5)).toEqual({ ok: true, so: 0 })

  const co = (await G.danhSachDoiTac()).length
  expect(await G.ganBac('KH00002', 'NPP', 'S6', '2099-01-01')).toEqual({ ok: true }); expect(await G.ganBac('KH00002', 'DAI_LY', 'S6', '2099-01-02')).toEqual({ ok: true })
  expect((await G.danhSachDoiTac()).filter((x) => x.customer_code === 'KH00002')).toMatchObject([{ bac: 'DAI_LY' }]); expect(await G.goBac('KH00002')).toEqual({ ok: true })
  expect(await G.danhSachDoiTac()).toHaveLength(co); expect((await G.lichSuBac()).filter((x) => x.customer_code === 'KH00002').length).toBeGreaterThanOrEqual(2); expect(await G.ganBac('KH-LA', 'NPP', null)).toMatchObject({ ok: false })
  await s().from('customer_tiers').delete().eq('customer_code', 'KH00002').eq('ghi_chu', 'S6')
  expect(await demSt()).toEqual(truoc)
})

chay('CSKH dùng dữ liệu Sales: kênh, đại lý, số bán, chuyển khách', { timeout: 60000 }, async () => {
  const truoc = await demSt()
  await bang(() => A.kenhChon(), (x) => x.map((k) => `${k.id} ${k.channel_l1} ${k.channel_l2 ?? ''}`).sort()); expect((await A.listKenh()).length).toBe((await A.kenhChon()).length)
  await bang(() => A.doiTacChon(), (x) => sx(x, (r) => r.loai + r.ten)); const dl = await bang(() => A.donDaiLyChon(), (x) => sx(x, (r) => r.order_code).map((r) => ({ ma: r.order_code, dl: r.dai_ly, ngay: r.ngay })))
  await bang(() => docHetTruyVan<Record<string, unknown>>(bangCskh('v_loi_so_ban').select('internal_code, thang, so_ban').order('internal_code').order('thang')), (x) => sx(x, (r) => `${r.internal_code}${r.thang}`))

  const { data: m } = await mdClient().from('installed_base').select('serial, dai_ly_ten, dai_ly_don').is('dai_ly_ten', null).limit(1).single(); const sr = m!.serial as string
  expect(await A.ganDaiLyChoMay(sr, 'S6 Đại lý', 'KHONG-CO')).toEqual({ ok: false, error: 'Không thấy đơn KHONG-CO.' }); expect((await A.daiLyCuaMay(sr)).dai_ly_ten).toBeNull()
  expect(await A.ganDaiLyChoMay(sr, 'S6 Đại lý', dl[0].order_code)).toEqual({ ok: true }); expect(await A.daiLyCuaMay(sr)).toEqual({ dai_ly_ten: 'S6 Đại lý', dai_ly_don: dl[0].order_code })
  expect(await A.ganDaiLyChoMay(sr, null, null)).toEqual({ ok: true }); expect(await A.daiLyCuaMay(sr)).toEqual({ dai_ly_ten: null, dai_ly_don: null })

  const so = '07' + String(Date.now()).slice(-8); const k = await S.taoKhach({ name: 'S6 Bốn', phone: so } as never); if (!k.ok) throw new Error(k.error)
  // Khách chỉ có bên Sales không lọt vào danh sách CSKH, nhưng số của khách đó vẫn được giữ chỗ khi CSKH sửa số khách khác.
  const { data: khac } = await mdClient().schema('customer_care').from('v_customers').select('id, primary_phone').not('primary_phone', 'is', null).limit(1).single()
  const loi = `SĐT này đang ở khách Sales ${k.customer_code}, chưa có hồ sơ CSKH. Mở khách đó, bấm "Tạo hồ sơ CSKH" rồi gộp hai hồ sơ.`
  expect(await A.updateCustomer(khac!.id as string, { primary_phone: so })).toEqual({ ok: false, error: loi }); expect(await suaSdtChinh(khac!.id as string, so)).toEqual({ ok: false, error: loi })
  expect((await A.timKhachTheoSdt(so)).nguon).toBe('sales')
  const c = await A.taoHoSoTuSales(k.customer_code); if (!c.ok) throw new Error(c.error); expect(c.noi).toBe(false); expect((await A.timKhachTheoSdt(so))).toMatchObject({ nguon: 'cs', id: c.id })
  expect(await A.taoHoSoTuSales(k.customer_code)).toEqual({ ok: true, id: c.id, noi: true }); expect(await A.taoHoSoTuSales('KH-LA')).toMatchObject({ ok: false })
  // Đã ở CSKH: Sales không đè tên; CSKH không xoá được khách còn mã Sales (xoá là mất luôn bên Sales); chế độ thử không xoá khách app cũ.
  expect(await S.suaKhach(k.customer_code, { name: 'Đè Tên', phone: so } as never)).toMatchObject({ ok: false, error: expect.stringContaining('đã ở CSKH') })
  expect((await suaKhachDb([c.id], { trang_thai: 'da_xoa' })).error?.message).toBe(`Khách còn mã Sales ${k.customer_code}, không xoá được. Hồ sơ trùng thì dùng Gộp khách.`)
  expect(await S.xoaKhach('KA00001')).toMatchObject({ ok: false, error: 'Khách này từ app cũ, xoá ở app cũ.' })
  expect(await A.bhChoKichHoat('a,b(c)')).toEqual([])
  await mdClient().schema('customer_care').rpc('save_customers', { p_ids: [c.id], p_patch: { trang_thai: 'da_xoa', primary_phone: null } })
  expect(await demSt()).toEqual(truoc)
})

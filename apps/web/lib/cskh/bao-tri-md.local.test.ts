/**
 * Bảo trì, chỉ số nước, lõi lọc ở Masterdata (đợt 4): server action THẬT trên DB LOCAL. GWT-SalesTracking chỉ được chạm bảng
 * chuyến kỹ thuật (đợt 5 mới dời). Mặc định bỏ qua; chạy:
 *   set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/cskh/bao-tri-md.local.test.ts
 */
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock('@/lib/nen-tang/phien', () => ({
  requireStaff: async () => ({ email: 't4@gwt.test' }), layNhanVien: async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 't4@gwt.test', ten: 'T4' }),
}))
const thieu = vi.hoisted(() => new Set<string>())
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ doQuyen: async () => {}, coQuyen: async (q: string) => !thieu.has(q), coQuyenHienNut: async () => true }))
vi.mock('@/lib/nen-tang/db', async (goc) => {
  const that = await goc<typeof import('@/lib/nen-tang/db')>()
  return {
    ...that,
    dataClient: () => ({ from: (b: string) => {
      if (!/^(ky_thuat|ky_thuat_nghi|lich_ky_thuat|lich_ky_thuat_viec)$/.test(b)) throw new Error(`ĐỌC / GHI NHẦM GWT-SalesTracking: ${b}`)
      return that.dataClient().from(b)
    } }),
  }
})
import * as A from '@/app/actions'
import { chanDungThem } from '@/app/khach/[id]/chan-dung-doc'
import { dataClient, mdClient } from '@/lib/nen-tang/db'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')
  && /^http:\/\/(127\.|localhost|172\.)[^/]*:54321$/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
const ok = <T extends { ok: boolean; error?: string }>(r: T, viec: string) => { if (!r.ok) throw new Error(`${viec}: ${r.error}`); return r as Extract<T, { ok: true }> }
const loi = (r: { ok: boolean; error?: string }) => (r.ok ? 'KHÔNG LỖI' : r.error)
const d = 'DEMO4' + String(Date.now()).slice(-7)
let k1 = '', k2 = '', kt = ''
const goi: string[] = []

beforeAll(async () => {
  if (!LOCAL) return
  const khach = async (ten: string, province: string) => (ok(await A.taoKhachChoDuyet({ full_name: ten, province } as never), 'tạo khách') as unknown as { id: string }).id
  k1 = await khach('DEMO Bảo Trì Một', 'Hà Nội'); k2 = await khach('DEMO Bảo Trì Hai', 'TP. Hồ Chí Minh')
  ok(await A.lapBoCombo({ combo: 'WH30AECO', customer_id: k1, install_date: '2026-01-05',
    serials: [1, 2].map(() => ({ internal_code: 'GTEP-00X00', serial: '', chua_serial: true })).concat({ internal_code: 'GTEC-30A01-G', serial: '', chua_serial: true }) }), 'lắp hệ')
  kt = ((await dataClient().from('ky_thuat').insert({ ten: d, email: 't4@gwt.test' }).select('id').single()).data as { id: string }).id
})
afterAll(async () => {
  if (!LOCAL) return
  await dataClient().from('lich_ky_thuat').delete().eq('ky_thuat_id', kt)
  await dataClient().from('ky_thuat').delete().eq('id', kt)
  const md = mdClient()
  for (const g of goi) { await md.from('maintenance_visit').delete().eq('plan_id', g); await md.from('maintenance_plan').delete().eq('id', g) }
  await md.from('installed_base').delete().in('customer_id', [k1, k2]).not('parent_serial', 'is', null)
  await md.from('installed_base').delete().in('customer_id', [k1, k2])
  ok(await A.xoaHangLoat('cs_customers', [k1, k2]), 'ẩn khách DEMO')
}, 60000)

it.runIf(LOCAL)('đọc bảo trì + nước', { timeout: 60000 }, async () => {
  const tat = await A.maintenanceDue('', '')
  const goc = async (b: string) => (await mdClient().from(b).select('*', { count: 'exact', head: true })).count
  expect(tat.tong).toBeGreaterThanOrEqual(475); expect(tat.tong).toBe(await goc('maintenance_visit')) // view không nhân / mất dòng
  const dem = await A.maintenanceCounts()
  expect(dem['tat-ca']).toBe(tat.tong); expect(dem['đã xong']).toBeGreaterThanOrEqual(182); expect(dem['QUÁ HẠN']).toBeGreaterThan(100)
  const xong = await A.maintenanceDue('đã xong', ''); expect(xong.tong).toBe(dem['đã xong'])
  const [chuaMap, daMap] = await Promise.all([A.baoTriChuaMap(), A.baoTriDaMap()])
  expect(chuaMap.length).toBeGreaterThanOrEqual(41); expect(daMap.length).toBeGreaterThanOrEqual(39)
  expect(chuaMap.some((p) => p.goi_y.length)).toBe(true)
  const mot = daMap.find((p) => p.so_visit > 1 && p.so_may > 0)!; expect(mot.ten_khach).toBeTruthy(); expect(mot.ngay_kich_hoat).toBeTruthy()
  const tu = mot.ten_khach!.split(' ').pop()!.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  expect((await A.maintenanceDue('', tu)).rows.map((r) => r.customer_name)).toContain(mot.ten_khach)
  const cua = await A.baoTriCuaKhach(mot.customer_id); expect(cua.length).toBeGreaterThanOrEqual(mot.so_visit)
  const bc = await A.boiCanhKhach(mot.customer_id); expect(bc.plans.length).toBeGreaterThan(0); expect(bc.machines.length).toBeGreaterThan(0); expect(bc.machines.some((m) => m.loi.length)).toBe(true)
  const nuoc = await A.hoSoNuoc('', {}); expect(nuoc.tong).toBeGreaterThanOrEqual(5)
  const coKhach = nuoc.rows.find((r) => r.customer_id)
  if (coKhach) expect((await A.nuocCuaKhach(coKhach.customer_id!)).map((r) => r.visit_id)).toContain(coKhach.visit_id)
  const coDo = nuoc.rows[0]; expect(Object.values(coDo.do_nuoc!).some((v) => v != null)).toBe(true)
  const chon = await A.tuyChonGoiBaoTri(); expect(chon.goi).toEqual(['hop_dong', 'tang_noi_bo']); expect(chon.bo_may.length).toBeGreaterThan(3)
  const han = tat.rows.find((r) => r.due_date)!.due_date!; expect((await A.baoTriTheoThang(han.slice(0, 7))).length).toBeGreaterThan(0)
  expect((await A.baoTriSapHet()).length).toBeGreaterThan(0)
  expect((await A.baoTriChuaXep('2026-01-01', '2026-12-31')).length).toBeGreaterThan(0)
  expect((await A.khachGon(mot.customer_id))!.so_plan).toBeGreaterThan(0); expect((await A.khachDayDu(mot.customer_id))!.so_plan).toBeGreaterThan(0)
  expect(Array.isArray(await A.capKhachNghiTrung())).toBe(true)
})

it.runIf(LOCAL)('ghi bảo trì: tạo, đo, dời, lên lại lịch, chuyến kỹ thuật', { timeout: 90000 }, async () => {
  expect(loi(await A.taoPlanBaoTri(k2, { chuKyThang: 3, tongLan: 2, ngayBatDau: '2026-02-02' }))).toMatch(/^Khách chưa có máy kích hoạt/)
  const g = ok(await A.taoPlanBaoTri(k1, { boMay: 'WH30A ECO', chuKyThang: 3, tongLan: 4, ngayBatDau: '2026-02-02' }), 'tạo gói'); goi.push(g.plan_id)
  expect(g.so_lan).toBe(4)
  const luot = async () => (await A.baoTriCuaKhach(k1)).sort((a, b) => a.lan_thu! - b.lan_thu!)
  const v = await luot(); expect(v.map((x) => [x.lan_thu, x.bo_may, x.completed_at])).toEqual([1, 2, 3, 4].map((n) => [n, 'WH30A ECO', null]))

  const de = ok(await A.ghiKetQuaBaoTri(v[0].visit_id, { ngay: '2026-02-20', tds_truoc: 150, tds_sau: 0, ghi_chu: ' ổn ' }), 'ghi đo').deXuat
  expect(de.map((x) => x.lan_thu)).toEqual([2, 3, 4])
  expect((await luot())[0]).toMatchObject({ tds_truoc: 150, tds_sau: 0, ph_truoc: null, ket_qua_ghi_chu: 'ổn' })
  expect((await A.nuocCuaKhach(k1)).map((x) => x.visit_id)).toEqual([v[0].visit_id])
  expect(ok(await A.apDungDoiLich(v[0].visit_id, '2026-02-20'), 'dời lịch').doi).toBe(3)
  expect((await luot()).slice(1).map((x) => x.due_date)).toEqual(de.map((x) => x.moi))
  expect((await A.deXuatDoiLich(v[0].visit_id, '2026-02-20'))).toEqual([])
  ok(await A.unmarkMaintenanceDone(v[0].visit_id), 'bỏ dấu'); expect((await luot())[0]).toMatchObject({ completed_at: null, tds_truoc: 150 })
  expect(loi(await A.markMaintenanceDone(v[0].visit_id, 'x'))).toBe('Ngày không hợp lệ.')
  ok(await A.markMaintenanceDone(v[0].visit_id, '2026-02-21'), 'đánh dấu'); expect((await luot())[0].completed_at).toMatch(/^2026-02-21/)
  expect(loi(await A.markMaintenanceDone(v[0].visit_id, '2026-02-25'))).toMatch(/đã được đánh dấu xong/); expect((await luot())[0].completed_at).toMatch(/^2026-02-21/) // người bấm sau không đè ngày
  expect(loi(await A.ghiKetQuaBaoTri(crypto.randomUUID(), { ngay: '2026-02-21' }))).toBe('Không thấy lượt bảo trì.')
  expect(loi(await A.markMaintenanceDone(crypto.randomUUID(), '2026-02-21'))).toMatch(/^Lượt này không còn/)

  // Chuyến kỹ thuật: xong → lượt xong + thay lõi; mở lại rồi xong lần nữa không thêm gì
  const pac = (await A.coreForecast('', (await A.machinesOfCustomer(k1)).find((m) => m.internal_code === 'GTEP-00X00')!.serial)).rows[0]
  const chuyen = ok(await A.taoLichKyThuat({ kyThuatId: kt, ngay: '2026-05-20', customerId: k1, viec: [
    { loai_viec: 'bao_tri', ref: v[1].visit_id }, { loai_viec: 'bao_tri', ref: v[3].visit_id }, { loai_viec: 'thay_loi', ref: pac.serial, mo_ta: `Lõi (${pac.filter_code})` }] } as never), 'tạo chuyến').id
  const cuaToi = await A.lichCuaToi('2026-05-20', '2026-05-20'); expect(cuaToi.rows[0].viec.filter((x) => x.loai_viec === 'bao_tri').map((x) => x.mmloai)).toEqual(['POE', 'POE'])

  // Bớt lượt 4 đang nằm trong chuyến → chặn; giữ đủ thì đổi ngày tại chỗ
  expect(loi(await A.lenLichBaoTri(g.plan_id, { chuKyThang: 3, tongLan: 3 }))).toMatch(/^Lượt 4 đang nằm trong chuyến kỹ thuật/)
  expect(ok(await A.lenLichBaoTri(g.plan_id, { chuKyThang: 2, tongLan: 5, ngayBatDau: '2026-02-02' }), 'lên lại lịch').so_lan).toBe(4)
  const sau = await luot(); expect(sau.slice(0, 4).map((x) => x.visit_id)).toEqual(v.map((x) => x.visit_id)); expect(sau.length).toBe(5)
  expect(ok(await A.datSoLanBaoTri(g.plan_id, 7), 'thêm lượt').them).toBe(2); expect((await luot()).map((x) => x.lan_thu)).toEqual([1, 2, 3, 4, 5, 6, 7])

  // Kỹ thuật chỉ ghi được lượt thuộc chuyến của mình
  thieu.add('cs.bao_tri.ghi_ket_qua')
  expect(loi(await A.ghiKetQuaBaoTri(sau[2].visit_id, { ngay: '2026-05-20' }))).not.toBe('KHÔNG LỖI')
  ok(await A.ghiKetQuaBaoTri(v[3].visit_id, { ngay: '2026-05-20', ph_sau: 7 }), 'KT ghi lượt của mình'); thieu.clear()

  expect(ok(await A.datTrangThaiLichKT(chuyen, 'xong'), 'xong').cap_nhat).toBe(2) // lượt 4 đã xong từ trước
  expect((await luot())[1].completed_at).toMatch(/^2026-05-20/)
  expect((await A.replacementsOfSerial(pac.serial)).map((x) => [x.filter_code, x.replaced_at])).toEqual([[pac.filter_code, '2026-05-20']])
  ok(await A.datTrangThaiLichKT(chuyen, 'hen'), 'mở lại'); expect(ok(await A.datTrangThaiLichKT(chuyen, 'xong'), 'xong lại').cap_nhat).toBe(0)

  // Gỡ / gán khách, gộp khách
  ok(await A.goGanKhachBaoTri(g.plan_id), 'gỡ'); expect(await A.baoTriCuaKhach(k1)).toEqual([])
  ok(await A.ganKhachBaoTri(g.plan_id, k2), 'gán'); expect((await A.baoTriCuaKhach(k2)).length).toBe(7)
  ok(await A.ganKhachBaoTri(g.plan_id, k1), 'gán lại')
})

it.runIf(LOCAL)('lõi lọc: hệ ECO một PAC một PP, ghi + sửa + xoá lần thay', { timeout: 60000 }, async () => {
  const upf = (await A.machinesOfCustomer(k1)).filter((m) => m.internal_code === 'GTEP-00X00').map((m) => m.serial).sort()
  const cd = (await chanDungThem(k1, null, null)).loi!
  expect(cd.length).toBe(3); expect(upf.map((s) => cd.filter((x) => x.serial === s).map((x) => x.filter_code))).toEqual([['LX-PAC-001-G'], ['LX-PP-003-G']])
  expect((await A.boiCanhKhach(k1)).machines.filter((m) => upf.includes(m.serial)).sort((a, b) => a.serial.localeCompare(b.serial)).map((m) => m.loi.map((x) => x.code))).toEqual([['LX-PAC-001-G'], ['LX-PP-003-G']]) // xếp chuyến chỉ mời đúng lõi của bộ
  const pp = async () => (await A.coreForecast('', upf[1])).rows
  expect((await pp()).map((r) => r.filter_code)).toEqual(['LX-PP-003-G'])
  expect(loi(await A.logReplacement({ serial: upf[1], filter_code: 'LX-PP-003-G', replaced_at: '2099-01-01' }))).toMatch(/tương lai/)
  const nay = ngayVNHomNay()
  ok(await A.logReplacement({ serial: upf[1], filter_code: 'LX-PP-003-G', replaced_at: nay, note: 'g' }), 'ghi thay lõi')
  expect(loi(await A.logReplacement({ serial: upf[1], filter_code: 'LX-PP-003-G', replaced_at: nay }))).toBe('Lõi này đã ghi thay ngày đó rồi.')
  expect((await pp())[0]).toMatchObject({ lan_thay_gan_nhat: nay, tinh_trang: 'còn hạn' })
  const [lan] = await A.replacementsOfSerial(upf[1])
  ok(await A.suaReplacement(lan.id, { replaced_at: '2026-03-01' }), 'sửa'); expect((await pp())[0].lan_thay_gan_nhat).toBe('2026-03-01')
  ok(await A.deleteReplacement(lan.id, upf[1]), 'xoá'); expect(await A.replacementsOfSerial(upf[1])).toEqual([])
  const chon = await A.tuyChonLichLoi(); expect(chon.sp.length).toBeGreaterThan(3); expect(chon.ma_loi.map((x) => x.giaTri)).toContain('LX-PAC-001-G')
  expect((await A.coreForecast('', '')).tong).toBeGreaterThan(700)
})

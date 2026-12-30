import { expect, test } from 'vitest'
import type { MaQuyen } from '@/lib/nen-tang/quyen'
import { danhDauDangO, khuCuaDuong, lapKhu, menuTrangChu, mucCuaDuong, type DauVaoKhung, type MucBanDo } from './ban-do-menu'

const dv = (q: MaQuyen[] = [], ghiDe: Partial<DauVaoKhung> = {}): DauVaoKhung => ({
  co: (ma) => q.includes(ma),
  chiKyThuat: false,
  vaoCS: true,
  vaoSales: true,
  suaDs: false,
  ...ghiDe,
})
const ids = (v: DauVaoKhung) => lapKhu(v).map((k) => k.id)
const hrefs = (ds: MucBanDo[]): string[] => ds.flatMap((x) => (x.con ? hrefs(x.con) : [x.href!]))

test('khu theo quyền: không vào CS/Sales/Kho thì không có khu đó; Quản trị chỉ khi có ít nhất một trang quản trị', () => {
  expect(ids(dv([], { vaoCS: false, vaoSales: false }))).toEqual(['trang-chu', 'viec', 'wiki', 'nhan-su', 'ke-toan'])
  expect(ids(dv(['kho.ton.xem', 'he_thong.nhat_ky']))).toEqual(['trang-chu', 'viec', 'cskh', 'sales', 'kho', 'wiki', 'nhan-su', 'ke-toan', 'quan-tri'])
  const qt = lapKhu(dv(['he_thong.nhat_ky'])).find((k) => k.id === 'quan-tri')!
  expect(qt.day).toBe(true)
  expect(hrefs(qt.menu)).toEqual(['/audit'])
})

test('Kế toán: đúng vai trò mới mở được khu (một mục Kỳ hoá đơn), còn lại vẫn "sắp có"', () => {
  const kt = (v: DauVaoKhung) => lapKhu(v).find((k) => k.id === 'ke-toan')!
  expect([kt(dv()).sapCo, kt(dv()).menu]).toEqual([true, []])
  const mo = kt(dv([], { vaoKeToan: true }))
  expect([mo.sapCo, hrefs(mo.menu)]).toEqual([undefined, ['/ke-toan']])
  const khu = lapKhu(dv([], { vaoKeToan: true }))
  expect(khuCuaDuong('/ke-toan/hoa-don/2026-09', khu)).toBe('ke-toan')
  expect(mucCuaDuong('/ke-toan/hoa-don/2026-09', mo.menu)?.href).toBe('/ke-toan')
})

test('menu lọc theo quyền như thanh menu cũ; nhóm rỗng sau lọc thì bỏ hẳn', () => {
  const cs = (v: DauVaoKhung) => lapKhu(v).find((k) => k.id === 'cskh')!.menu
  // Lát 4 (CEO 17/12): Tổng quan · Ticket · Khách hàng · Danh mục; nhóm Theo dõi đã dời (Kho serial tab Đã lắp, Việc › Lịch).
  expect(cs(dv()).map((x) => x.id)).toEqual(['/tong-quan', '/ticket', '/khach-hang', 'danh-muc'])
  const tat = hrefs(cs(dv(['cs.ky_thuat.xep_lich', 'cs.ky_thuat.ho_so', 'cs.bao_tri.tao_plan'], { suaDs: true })))
  for (const bo of ['/ky-thuat/lich', '/ky-thuat', '/bao-tri/map', '/bao-tri/len-lich', '/dang-ky-bh', '/danh-sach-nguoi']) expect(tat).not.toContain(bo)
  // Danh sách người về Quản trị (chỉ người sửa danh sách) — Quản trị hiện cả khi không có trang quản trị nào khác.
  const qt = lapKhu(dv([], { suaDs: true })).find((k) => k.id === 'quan-tri')!
  expect(hrefs(qt.menu)).toEqual(['/danh-sach-nguoi'])
  expect(hrefs(cs(dv([], { chiKyThuat: true })))).toEqual(['/ky-thuat/cua-toi'])
  const viec = (v: DauVaoKhung) => hrefs(lapKhu(v).find((k) => k.id === 'viec')!.menu)
  expect(viec(dv())).toEqual(['/work', '/work/team', '/bao-tri', '/loi', '/bh-cho-kich-hoat'])
  // Ngoài CS (Sales, Marketing…) không thấy bảng bảo trì / lõi / BH.
  expect(viec(dv([], { vaoCS: false }))).toEqual(['/work', '/work/team'])
  expect(khuCuaDuong('/bao-tri', lapKhu(dv()))).toBe('viec')
  expect(viec(dv(['work.luat_tu_sinh']))).toContain('/work/tu-sinh')
  // Lịch kỹ thuật ở khu Việc, chỉ khi đủ CẢ hai quyền trang gác.
  expect(viec(dv(['cs.ky_thuat.xep_lich']))).not.toContain('/ky-thuat/lich')
  expect(viec(dv(['cs.ky_thuat.xep_lich', 'cs.ky_thuat.ho_so']))).toEqual(['/work', '/work/team', '/ky-thuat/lich', '/bao-tri', '/loi', '/bh-cho-kich-hoat'])
  expect(khuCuaDuong('/ky-thuat/lich', lapKhu(dv(['cs.ky_thuat.xep_lich', 'cs.ky_thuat.ho_so'])))).toBe('viec')
})

test('mục đang ở: trùng hẳn > tiền tố dài nhất > bảng CHA; "/work/team" không làm sáng "/work"', () => {
  const k = lapKhu(dv(['kho.ton.xem']))
  const menu = (id: string) => k.find((x) => x.id === id)!.menu
  expect(mucCuaDuong('/work/team', menu('viec'))?.href).toBe('/work/team')
  expect(mucCuaDuong('/work', menu('viec'))?.href).toBe('/work')
  // Tồn kho hiện lại cho Kim Giang (CEO 29/12); kho chưa kiểm kê thì màn tự báo (`coTon`). Thẻ kho từng mã thuộc Tồn kho.
  expect(menu('kho').slice(0, 2).map((x) => x.href)).toEqual(['/kho', '/kho/nhat-ky'])
  expect(mucCuaDuong('/kho/ma/ABC', menu('kho'))?.href).toBe('/kho')
  expect(mucCuaDuong('/kho/bao-cao', menu('kho'))?.href).toBe('/kho/bao-cao')
  expect(mucCuaDuong('/khach/gop', menu('cskh'))?.href).toBe('/khach-hang')
  expect(mucCuaDuong('/khach/123', menu('cskh'))?.href).toBe('/khach-hang')
  expect(mucCuaDuong('/may/SN-1', menu('cskh'))?.href).toBe('/serial')
  expect(mucCuaDuong('/ticket/TK-1', menu('cskh'))?.href).toBe('/ticket')
  expect(mucCuaDuong('/tim', menu('cskh'))).toBeUndefined()
  const d = danhDauDangO(menu('cskh'), '/serial')
  const may = d.find((x) => x.id === 'danh-muc')!
  expect(may.con!.filter((x) => (x as { dangO?: boolean }).dangO).map((x) => x.href)).toEqual(['/serial'])
  expect(d.filter((x) => (x as { dangO?: boolean }).dangO)).toEqual([])
})

test('khu của đường dẫn: "/sales/khach/1" là Sales (không lẫn khách CSKH); "/" là Trang chủ; trang lạ về CSKH, không vào CS thì Việc', () => {
  const k = lapKhu(dv(['kho.ton.xem', 'he_thong.nhan_su.xem']))
  expect(khuCuaDuong('/sales/khach/1', k)).toBe('sales')
  expect(khuCuaDuong('/khach', k)).toBe('cskh')
  expect(khuCuaDuong('/', k)).toBe('trang-chu')
  expect(khuCuaDuong('/work/team', k)).toBe('viec')
  expect(khuCuaDuong('/wiki/san-pham/may-loc', k)).toBe('wiki')
  expect(khuCuaDuong('/nhan-vien', k)).toBe('quan-tri')
  expect(khuCuaDuong('/tim', k)).toBe('cskh')
  expect(khuCuaDuong('/tim', lapKhu(dv([], { vaoCS: false })))).toBe('viec')
})

test('Trang chủ (CEO 25/12 "home Agent first"): panel gom mọi khu vào được; kỹ thuật thuần không có (vào "/" là lịch của họ)', () => {
  const k = lapKhu(dv(['kho.ton.xem']))
  const menu = menuTrangChu(k)
  expect(menu.map((x) => x.id)).toEqual(['/', 'viec', 'cskh', 'sales', 'kho', 'wiki'])
  expect(menu.find((x) => x.id === 'cskh')!.con!.map((x) => x.href)).toContain('/serial')
  expect(menu.flatMap((x) => x.con ?? []).some((x) => x.con)).toBe(false)
  expect(ids(dv([], { chiKyThuat: true }))[0]).toBe('viec')
})

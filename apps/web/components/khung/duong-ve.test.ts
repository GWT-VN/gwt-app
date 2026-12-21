import { expect, test } from 'vitest'
import { lapKhu } from '@/lib/khung/ban-do-menu'
import { buocDi, capCua, docDauVet, dsCungDanhSach, noiVe } from './duong-ve'

test('dsCungDanhSach: chỉ bản ghi cùng kiểu, giữ thứ tự, bỏ trùng / không chữ / ?query', () => {
  const ra = dsCungDanhSach('/khach/2', [
    { href: '/khach/1', ten: 'An' },
    { href: '/ticket/T9', ten: 'T9' },
    { href: '/khach/2?tab=ticket', ten: 'Bình' },
    { href: '/khach/2', ten: 'Bình' },
    { href: '/khach/3', ten: '' },
    { href: '/khach', ten: 'Tất cả' },
  ])
  expect(ra).toEqual([{ href: '/khach/1', ten: 'An' }, { href: '/khach/2', ten: 'Bình' }])
  expect(dsCungDanhSach('/', [{ href: '/a', ten: 'a' }])).toEqual([])
})

const KHU = lapKhu({ co: () => true, chiKyThuat: false, vaoCS: true, vaoSales: true, suaDs: false })

test('capCua: danh sách → khu CSKH (trang đầu Ticket) + mục; mục trong nhóm lấy icon theo nhóm', () => {
  expect(capCua('/khach-hang', KHU)).toEqual({
    khu: { id: 'cskh', ten: 'CSKH', href: '/tong-quan', iconId: 'cskh' },
    muc: { ten: 'Khách hàng', href: '/khach-hang', iconId: '/khach-hang' },
  })
  expect(capCua('/serial', KHU)?.muc).toEqual({ ten: 'Kho serial', href: '/serial', iconId: 'danh-muc' })
  expect(capCua('/ticket', KHU)?.muc).toEqual({ ten: 'Ticket', href: '/ticket', iconId: '/ticket' })
  expect(capCua('/sales/khach', KHU)?.khu.ten).toBe('Sales')
  expect(capCua('/khong-co', KHU)).toBeNull()
})

const t = (path: string, q = '') => ({ path, url: path + q })

test('đi từ danh sách (có lọc) sang chi tiết → trước = danh sách kèm lọc', () => {
  const a = buocDi(null, t('/khach-hang', '?q=an'))
  expect(a.truoc).toBeNull()
  const b = buocDi(a, t('/khach/1'))
  expect(b.truoc).toEqual(t('/khach-hang', '?q=an'))
})

test('đổi ?tab / F5 trên cùng trang chi tiết → giữ trang trước', () => {
  const b = buocDi({ truoc: t('/khach-hang', '?q=an'), hien: t('/khach/1') }, t('/khach/1', '?tab=thong-tin'))
  expect(b.truoc).toEqual(t('/khach-hang', '?q=an'))
  expect(b.hien.url).toBe('/khach/1?tab=thong-tin')
})

test('lọc trên danh sách rồi mới mở chi tiết → trước mang lọc MỚI', () => {
  let d = buocDi(null, t('/khach-hang'))
  d = buocDi(d, t('/khach-hang', '?q=binh'))
  d = buocDi(d, t('/khach/9'))
  expect(d.truoc?.url).toBe('/khach-hang?q=binh')
})

test('chuyển giữa hai khách (menu View) → trước vẫn là danh sách gốc', () => {
  let d = buocDi(null, t('/khach-hang', '?q=an'))
  d = buocDi(d, t('/khach/1'))
  d = buocDi(d, t('/khach/2'))
  expect(d.truoc).toEqual(t('/khach-hang', '?q=an'))
})

test('dấu vết hỏng → null', () => {
  expect(docDauVet('{x')).toBeNull()
  expect(docDauVet('{"hien":1}')).toBeNull()
  expect(docDauVet(null)).toBeNull()
})

test('noiVe: về nơi vừa đến nếu là danh sách trong menu (CEO 14/12), không thì danh sách cố định', () => {
  const kh = { nhan: 'Khách hàng', href: '/khach-hang' }
  const t = (path: string, url = path) => ({ path, url })
  // Mở khách từ một tab của bảng khách (Cần dọn…) / Kho serial tab Đã lắp → về đúng đó, giữ ?lọc + tab.
  expect(noiVe(kh, t('/khach-hang', '/khach-hang?view=can-don&can_don=1'), '/khach/a', KHU)).toEqual({ url: '/khach-hang?view=can-don&can_don=1', tenDs: 'Khách hàng' })
  const daLap = '/serial?tt=da_lap&view=da_lap&bh=con_han_may'
  expect(noiVe(kh, t('/serial', daLap), '/khach/a', KHU)).toEqual({ url: daLap, tenDs: 'Kho serial' })
  // Ticket mở từ bảng Ticket → về Ticket (bỏ luật 09/12 cố định Khách hàng).
  expect(noiVe(kh, t('/ticket', '/ticket?view=khan'), '/ticket/TK-1', KHU)).toEqual({ url: '/ticket?view=khan', tenDs: 'Ticket' })
  // Đúng danh sách cố định → về url có lọc của nó.
  expect(noiVe(kh, t('/khach-hang', '/khach-hang?q=an'), '/khach/a', KHU)).toEqual({ url: '/khach-hang?q=an', tenDs: 'Khách hàng' })
  // Không dấu vết / vừa rời một bản ghi (không phải danh sách) → cố định.
  expect(noiVe(kh, null, '/khach/a', KHU)).toEqual({ url: '/khach-hang', tenDs: 'Khách hàng' })
  expect(noiVe(kh, t('/khach/b'), '/may/X1', KHU)).toEqual({ url: '/khach-hang', tenDs: 'Khách hàng' })
  // So sánh hồ sơ (/khach/gop?giu=…) mặc định về tab Nghi trùng; mở từ một tab bảng khách thì về đúng tab đó.
  const gop = { nhan: 'Khách hàng', href: '/khach-hang?view=nghi-trung&nghi_trung=1' }
  expect(noiVe(gop, t('/khach/b'), '/khach/gop', KHU)).toEqual({ url: gop.href, tenDs: 'Khách hàng' })
  expect(noiVe(gop, t('/khach-hang', gop.href), '/khach/gop', KHU)).toEqual({ url: gop.href, tenDs: 'Khách hàng' })
})

test('buocDi: rời một DANH SÁCH cùng cha (/khach/kenh → /khach/<id>) thì danh sách đó thành "trước"', () => {
  // /khach/kenh không còn trong menu (15/12 gom vào bảng khách) — giữ luật cho mọi danh sách cùng cha sau này.
  const laDs = (p: string) => p === '/khach-hang' || p === '/khach/kenh'
  const cu = { truoc: { path: '/khach-hang', url: '/khach-hang' }, hien: { path: '/khach/kenh', url: '/khach/kenh?nhom=nguoi' } }
  expect(buocDi(cu, { path: '/khach/a', url: '/khach/a' }, laDs).truoc).toEqual({ path: '/khach/kenh', url: '/khach/kenh?nhom=nguoi' })
  // Bản ghi → bản ghi cùng loại vẫn giữ danh sách gốc.
  const cu2 = { truoc: { path: '/khach/kenh', url: '/khach/kenh' }, hien: { path: '/khach/a', url: '/khach/a' } }
  expect(buocDi(cu2, { path: '/khach/b', url: '/khach/b' }, laDs).truoc).toEqual({ path: '/khach/kenh', url: '/khach/kenh' })
})

import { expect, test } from 'vitest'
import { lapKhu } from '@/lib/khung/ban-do-menu'
import { buocDi, capCua, docDauVet, dsCungDanhSach } from './duong-ve'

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

test('capCua: danh sách trong nhóm → khu CSKH (trang đầu Tổng quan) + mục, icon lấy theo nhóm', () => {
  expect(capCua('/khach-hang', KHU)).toEqual({
    khu: { id: 'cskh', ten: 'CSKH', href: '/tong-quan', iconId: 'cskh' },
    muc: { ten: 'Khách hàng', href: '/khach-hang', iconId: 'khach' },
  })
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

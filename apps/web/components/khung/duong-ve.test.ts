import { expect, test } from 'vitest'
import { buocDi, docDauVet } from './duong-ve'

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

test('dấu vết hỏng → null', () => {
  expect(docDauVet('{x')).toBeNull()
  expect(docDauVet('{"hien":1}')).toBeNull()
  expect(docDauVet(null)).toBeNull()
})

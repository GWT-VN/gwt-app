import { expect, test } from 'vitest'
import { ttKhach, ttKhachSales } from './loai-khach'

test('trạng thái khách để lọc = nhãn ở cột Trạng thái', () => {
  expect(ttKhach(0, false)).toBe('sales')
  expect(ttKhach(0, true)).toBe('cho-kich-hoat')
  expect(ttKhach(2, false)).toBe('cskh')
  expect(ttKhachSales(undefined)).toBe('chua-co')
  expect(ttKhachSales({ soMay: 1, daNhanMay: true })).toBe('cskh')
})

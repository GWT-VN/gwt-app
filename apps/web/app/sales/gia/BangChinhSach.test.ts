import { expect, test, vi } from 'vitest'

vi.mock('./actions', () => ({ luuOChinhSach: vi.fn(), luuHangLoat: vi.fn() }))
const { docO } = await import('./BangChinhSach')

test('docO: trống = bỏ chính sách, % nhận dấu phẩy/%, giá nhận dấu chấm nghìn, chữ lạ báo lỗi', () => {
  expect(docO('  ', 'pct')).toBeNull()
  expect(docO('15', 'pct')).toBe(15)
  expect(docO('12,5%', 'pct')).toBe(12.5)
  expect(docO('1.250.000', 'gia')).toBe(1250000)
  expect(() => docO('abc', 'pct')).toThrow('Không phải số.')
  expect(() => docO('abc', 'gia')).toThrow('Không phải số.')
})

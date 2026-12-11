// @vitest-environment jsdom
import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { cotDanhSachTu, type TruongMan } from './truong-man'

type R = { a: string; b: string; du: string }

test('ô gộp `noi`: title bỏ trùng, chỉ nối giá trị chữ (không "[object Object]")', () => {
  const so: TruongMan<R>[] = [
    { id: 'a', ten: 'A', hien: (r) => r.a, du: (r) => r.du, ds: { rong: '1fr', gop: ['a', 'b', 'c'], noi: ' · ' } },
    { id: 'b', ten: 'B', hien: (r) => r.b, du: (r) => r.du },
    { id: 'c', ten: 'C', hien: () => <b>JSX</b> },
  ]
  const [cot] = cotDanhSachTu(so)
  const { container } = render(<>{cot.o({ a: 'X', b: 'Y', du: 'X1 · Y1' })}</>)
  const span = container.querySelector('[title]')!
  expect(span.getAttribute('title')).toBe('X1 · Y1')
  expect(span.textContent).toBe('X · Y · JSX')
})

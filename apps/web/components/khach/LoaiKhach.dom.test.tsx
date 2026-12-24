// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { OLoaiKhach } from './LoaiKhach'

afterEach(cleanup)

// CEO 23/12: khách đã nhận máy mà chưa kích hoạt không được hiện "Sales" như khách chưa mua.
test('Trạng thái khách: chưa mua → Sales · nhận máy chưa kích hoạt → Chờ kích hoạt · đã có máy → CSKH', () => {
  const { rerender } = render(<OLoaiKhach khachId="k1" soMay={0} demo={false} />)
  expect(screen.getByText('Sales')).toBeTruthy()
  rerender(<OLoaiKhach khachId="k1" soMay={0} demo={false} daNhanMay />)
  expect(screen.getByText('Chờ kích hoạt')).toBeTruthy()
  expect(screen.queryByText('Sales')).toBeNull()
  rerender(<OLoaiKhach khachId="k1" soMay={1} demo={false} daNhanMay />)
  expect(screen.getByText('CSKH')).toBeTruthy()
})

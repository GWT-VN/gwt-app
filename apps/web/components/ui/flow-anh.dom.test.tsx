// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { FlowAnh, FlowAnhBuoc } from './flow-anh'

test('FlowAnh: danh sách có tên, bước đúng thứ tự; ảnh là trang trí; thiếu ảnh → ghi "Chưa có ảnh"', () => {
  const { container } = render(
    <FlowAnh aria-label="Đường nước">
      <FlowAnhBuoc anh="/a.webp">Tiền lọc</FlowAnhBuoc>
      <FlowAnhBuoc>Làm mềm</FlowAnhBuoc>
    </FlowAnh>,
  )
  expect(screen.getByRole('list', { name: 'Đường nước' })).toBeTruthy()
  expect(screen.getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Tiền lọc', 'Chưa có ảnhLàm mềm'])
  expect(container.querySelector('img')!.getAttribute('alt')).toBe('')
})

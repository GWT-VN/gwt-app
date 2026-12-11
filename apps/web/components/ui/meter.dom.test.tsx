// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Meter } from './meter'

test('Meter: role meter, tên = nhãn, aria min/max/now, mặc định hiện %', () => {
  render(<Meter nhan="Dung lượng" value={30} />)
  const m = screen.getByRole('meter', { name: 'Dung lượng' })
  expect(m.getAttribute('aria-valuemin')).toBe('0')
  expect(m.getAttribute('aria-valuemax')).toBe('100')
  expect(m.getAttribute('aria-valuenow')).toBe('30')
  expect(m.getAttribute('aria-valuetext')).toBe('30%')
  expect(screen.getByText('30%')).toBeTruthy()
})

test('Meter: kẹp value trong [min, max]; % tính theo khoảng', () => {
  const { rerender } = render(<Meter nhan="x" value={20} min={0} max={12} />)
  const m = screen.getByRole('meter')
  expect(m.getAttribute('aria-valuenow')).toBe('12')
  expect(m.getAttribute('aria-valuetext')).toBe('100%')
  rerender(<Meter nhan="x" value={-5} min={0} max={12} />)
  expect(m.getAttribute('aria-valuenow')).toBe('0')
  rerender(<Meter nhan="x" value={3} min={0} max={12} />)
  expect(m.getAttribute('aria-valuetext')).toBe('25%')
  expect((m.firstElementChild as HTMLElement).style.transform).toBe('translateX(-75%)')
})

test('Meter: giaTri thay chữ % (cả aria-valuetext); anGiaTri ẩn chữ nhưng vẫn đọc giá trị', () => {
  const { rerender } = render(<Meter nhan="Bảo hành" value={8} max={12} giaTri="còn 4 tháng" />)
  expect(screen.getByText('còn 4 tháng')).toBeTruthy()
  expect(screen.queryByText('67%')).toBeNull()
  expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('còn 4 tháng')
  rerender(<Meter nhan="Bảo hành" value={8} max={12} giaTri="còn 4 tháng" anGiaTri />)
  expect(screen.queryByText('còn 4 tháng')).toBeNull()
  expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('còn 4 tháng')
})

test('Meter: color đổi màu thanh (đè primary)', () => {
  render(<Meter nhan="x" value={50} color="warning" />)
  const thanh = screen.getByRole('meter').firstElementChild!
  expect(thanh.className).toContain('bg-(--color-background-warning-solid)')
  expect(thanh.className).not.toContain('bg-(--color-background-primary-solid)')
})

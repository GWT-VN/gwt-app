// @vitest-environment jsdom
// PROTOTYPE vứt đi — smoke từng phương án: render đủ mốc khách/nội bộ/gộp, thêm mốc, việc tiếp, luật đóng ticket.
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { DsRoot } from '@/components/ui/ds-root'
import { TrangDongThoiGian } from './trang'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => '/prototype/dong-thoi-gian-loi' }))

const ve = (variant: 'a' | 'b' | 'c') =>
  render(
    <DsRoot theme="light">
      <TrangDongThoiGian variant={variant} />
    </DsRoot>,
  )

test.each(['a', 'b', 'c'] as const)('phương án %s: mốc khách + nội bộ + gộp, thêm mốc, việc tiếp, đóng ticket', (v) => {
  const { container } = ve(v)
  if (v === 'a') fireEvent.click(screen.getByRole('button', { name: /Hiện 1 lần cũ hơn/ }))
  expect(screen.getByText('Máy mới dùng, nước có mùi nhựa.')).toBeTruthy()
  expect(screen.getByText(/Tới nhà đo TDS 25ppm/)).toBeTruthy()
  expect(screen.getAllByText(/Khách báo \(gộp\)/).length).toBeGreaterThan(0)
  expect(screen.getAllByText(/Xử lý \(gộp\)/).length).toBeGreaterThan(0)
  if (v === 'c') expect(container.querySelector('[data-vai=khach]')?.getAttribute('data-align')).toBe('start')

  fireEvent.change(screen.getByLabelText('Nội dung'), { target: { value: 'Khách báo hết mùi.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Thêm mốc' }))
  expect(screen.getByText('Khách báo hết mùi.')).toBeTruthy()

  // Việc tiếp: ghim → tick → rời ghim, vào dòng thời gian.
  fireEvent.click(screen.getByRole('checkbox', { name: 'Gửi khách lưu ý sử dụng dòng CTS10.' }))
  expect(screen.queryByRole('checkbox', { name: 'Gửi khách lưu ý sử dụng dòng CTS10.' })).toBeNull()
  expect(screen.getByText('Gửi khách lưu ý sử dụng dòng CTS10.')).toBeTruthy()

  const dong = screen.getByRole('button', { name: 'Đóng ticket' }) as HTMLButtonElement
  expect(dong.disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu Lần 3' }))
  expect(dong.disabled).toBe(true)
  expect(screen.getByText('Lần 3 chưa có mốc xử lý của CSKH/KT.')).toBeTruthy()
})

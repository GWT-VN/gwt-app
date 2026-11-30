// @vitest-environment jsdom
// PROTOTYPE vứt đi — smoke từng phương án: thẻ Khách cột phải, lần mới → cũ, mốc khách/nội bộ/gộp, ô thêm mốc trong dòng
// thời gian (mở/gửi/Esc), việc tiếp, luật đóng ticket.
import { fireEvent, render, screen, within } from '@testing-library/react'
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

const soLan = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[data-lan]')].map((e) => Number(e.dataset.lan))

test.each(['a', 'b', 'c'] as const)('phương án %s: khách phải, lần mới→cũ, thêm mốc, việc tiếp, đóng ticket', (v) => {
  const { container } = ve(v)
  // Cột phải = thẻ Khách như hồ sơ khách, không phải form.
  const the = container.querySelector<HTMLElement>('[data-module=khach]')!
  expect(within(the).getByText('Khách demo')).toBeTruthy()
  expect(within(the).getByText('0900 *** 482')).toBeTruthy()

  if (v === 'a') {
    expect(soLan(container)).toEqual([5])
    // Nút lần là "Lần 5" trơn (không ngày); không còn nhãn ngày làm khung.
    expect(container.querySelector('[data-slot=timeline-item] b')?.textContent).toBe('Lần 5')
    expect(container.querySelector('[data-slot=timeline-day]')).toBeNull()
    expect(screen.getByText('19/11 10:05')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Hiện 4 lần cũ hơn/ }))
  }
  expect(soLan(container)).toEqual([5, 4, 3, 2, 1])
  expect(screen.getByText('Máy mới dùng, nước có mùi nhựa.')).toBeTruthy()
  expect(screen.getByText(/Tới nhà đo TDS 25ppm/)).toBeTruthy()
  expect(screen.getAllByText(/gộp/).length).toBeGreaterThan(0)
  if (v === 'c') expect(container.querySelector('[data-vai=khach]')?.getAttribute('data-align')).toBe('start')

  // Ô thêm mốc: gập → mở (Ai hiện sẵn "Khách") → gửi → vẫn mở; Esc gập.
  fireEvent.click(screen.getByRole('button', { name: 'Thêm mốc vào Lần 5' }))
  expect(screen.getByRole('combobox', { name: /Ai/ }).textContent).toContain('Khách')
  fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung mốc' }), { target: { value: 'Khách báo hết mùi.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  expect(screen.getByText('Khách báo hết mùi.')).toBeTruthy()
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Nội dung mốc' }), { key: 'Escape' })
  expect(screen.queryByRole('textbox', { name: 'Nội dung mốc' })).toBeNull()
  expect(document.activeElement?.textContent).toContain('Thêm mốc vào Lần 5')

  // Việc tiếp: ghim → tick → rời ghim, vào dòng thời gian.
  fireEvent.click(screen.getByRole('checkbox', { name: 'Gửi khách lưu ý sử dụng dòng CTS10.' }))
  expect(screen.queryByRole('checkbox', { name: 'Gửi khách lưu ý sử dụng dòng CTS10.' })).toBeNull()
  expect(screen.getByText('Gửi khách lưu ý sử dụng dòng CTS10.')).toBeTruthy()

  const dong = screen.getByRole('button', { name: 'Đóng ticket' }) as HTMLButtonElement
  expect(dong.disabled).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu Lần 6' }))
  expect(dong.disabled).toBe(true)
  expect(screen.getByText('Lần 6 chưa có mốc xử lý của CSKH/KT.')).toBeTruthy()
  expect(soLan(container)[0]).toBe(6)
})

// @vitest-environment jsdom
// PROTOTYPE vứt đi — smoke 5 phương án Nhật ký khách: phần chính của từng phương án, lọc B, mở rộng C, đổi tab D, thêm ghi chú
// hiện ở ĐẦU; + luật mốc tương đối.
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { DsRoot } from '@/components/ui/ds-root'
import { mocTuongDoi } from './du-lieu'
import { TrangNhatKy, type BienThe } from './trang'

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => '/prototype/nhat-ky-khach' }))

const ve = (variant: BienThe) =>
  render(
    <DsRoot theme="light">
      <TrangNhatKy variant={variant} />
    </DsRoot>,
  )
const the = () => document.querySelector<HTMLElement>('[data-module=nhat-ky]')!
const GHI_MOI = 'Khách xác nhận lịch 06/12.'

/** Gõ + gửi trong ô viết đang hiện. */
const gui = () => {
  fireEvent.change(screen.getByRole('textbox', { name: 'Viết ghi chú' }), { target: { value: GHI_MOI } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
}

test('mốc tương đối theo "hôm nay" 03/12/2026', () => {
  expect(mocTuongDoi('2026-12-03T09:20:00+07:00')).toBe('hom-nay')
  expect(mocTuongDoi('2027-01-05')).toBe('hom-nay')
  expect(mocTuongDoi('2026-11-28T10:15:00+07:00')).toBe('tuan-nay')
  expect(mocTuongDoi('2026-11-10T09:00:00+07:00')).toBe('thang-nay')
  expect(mocTuongDoi('2026-09-14T16:20:00+07:00')).toBe('cu-hon')
})

test('A hiện tại: cây năm, 3 mốc rồi "Hiện 9 mốc cũ hơn"; thêm ghi chú → đầu dòng thời gian', () => {
  ve('a')
  expect(within(the()).getAllByRole('button', { name: /^2026$/ }).length).toBe(1)
  expect(the().querySelectorAll('[data-slot=timeline-item]').length).toBe(3)
  fireEvent.click(screen.getByRole('button', { name: 'Hiện 9 mốc cũ hơn' }))
  expect(the().querySelectorAll('[data-slot=timeline-item]').length).toBe(12)
  expect(within(the()).getByRole('button', { name: /^2025$/ })).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: 'Thêm nhật ký' }))
  gui()
  expect(the().querySelector('[data-slot=timeline-item]')!.textContent).toContain(GHI_MOI)
  expect(screen.queryByRole('textbox', { name: 'Viết ghi chú' })).toBeNull()
})

test('B: segment lọc "Ghi chú" chỉ còn ghi chú; ghim / bỏ ghim', () => {
  ve('b')
  const loc = screen.getByRole('tablist', { name: 'Lọc theo loại' })
  expect(within(loc).getByRole('tab', { name: /Tất cả/ }).textContent).toContain('12')
  expect(screen.getByText('Đã ghim')).toBeTruthy()
  expect(screen.getByText('Tháng 12/2026')).toBeTruthy()

  const chon = (ten: RegExp) => {
    const t = within(loc).getByRole('tab', { name: ten })
    fireEvent.mouseDown(t)
    fireEvent.click(t)
    expect(t.getAttribute('aria-selected')).toBe('true')
  }
  chon(/Ghi chú/)
  const muc = [...the().querySelectorAll('[data-slot=timeline-item]')]
  expect(muc.length).toBe(4)
  for (const m of muc) expect(m.textContent).toMatch(/ghi chú|qua Pancake/)
  expect(screen.queryByText(/tạo ticket/)).toBeNull()
  expect(screen.queryByText(/tóm tắt hội thoại/)).toBeNull()

  fireEvent.click(screen.getAllByRole('button', { name: 'Ghim lên đầu' })[0])
  expect(screen.getAllByRole('button', { name: 'Bỏ ghim' }).length).toBe(2)
  const dau = the().querySelector('[data-slot=timeline-day]')!
  expect(dau.textContent).toBe('Đã ghim')

  chon(/Ticket/)
  expect(screen.queryByText('Đã ghim')).toBeNull()
  expect(the().querySelectorAll('[data-slot=timeline-item]').length).toBe(3)
})

test('B: không còn khối "Về khách" (đã tách sang tab Insight của hồ sơ khách)', () => {
  ve('b')
  expect(screen.queryByRole('region', { name: 'Về khách' })).toBeNull()
  expect(screen.queryByText('Về khách')).toBeNull()
})

test('C: một dòng mỗi sự kiện, nhóm Hôm nay → Cũ hơn; bấm dòng ghi chú mở đủ', () => {
  ve('c')
  expect([...the().querySelectorAll('[data-nhom]')].map((g) => g.getAttribute('data-nhom'))).toEqual(['hom-nay', 'tuan-nay', 'thang-nay', 'cu-hon'])
  expect(the().querySelectorAll('[data-slot=list-view-row]').length).toBe(12)
  expect(screen.queryByText(/Việc tiếp: ghép lịch KT/)).toBeNull()
  const dong = the().querySelector<HTMLElement>('[data-khoa=a1]')!
  fireEvent.click(dong)
  expect(within(dong).getByText(/Việc tiếp: ghép lịch KT/)).toBeTruthy()
  fireEvent.click(dong)
  expect(screen.queryByText(/Việc tiếp: ghép lịch KT/)).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Thêm nhật ký' }))
  gui()
  expect(the().querySelector('[data-slot=list-view-row]')!.textContent).toContain(GHI_MOI)
})

test('D: tab Ghi chú có ô viết sẵn; đổi sang Hoạt động chỉ còn sự kiện hệ thống; thêm ghi chú lên đầu', () => {
  ve('d')
  expect(screen.queryByRole('button', { name: 'Thêm nhật ký' })).toBeNull()
  expect(screen.getByRole('tab', { name: /Ghi chú/ }).textContent).toContain('6')
  expect(the().querySelectorAll('[data-slot=message]').length).toBe(6)
  gui()
  expect(the().querySelector('[data-slot=message]')!.textContent).toContain(GHI_MOI)
  expect(screen.getByRole('tab', { name: /Ghi chú/ }).textContent).toContain('7')

  const tab = screen.getByRole('tab', { name: /Hoạt động/ })
  fireEvent.mouseDown(tab)
  fireEvent.click(tab)
  expect(tab.getAttribute('aria-selected')).toBe('true')
  const items = [...the().querySelectorAll('[data-slot=timeline-item]')]
  expect(items.length).toBe(6)
  for (const m of items) expect(m.textContent).toMatch(/ticket|CTS10|lần \d/)
})

test('E: bảng 4 cột, mới → cũ; thêm ghi chú → dòng đầu', () => {
  ve('e')
  expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Ngày giờ', 'Loại', 'Người', 'Nội dung'])
  const dong = () => [...the().querySelectorAll<HTMLElement>('[data-slot=list-view-row]')]
  expect(dong().length).toBe(12)
  expect(dong()[0].getAttribute('data-khoa')).toBe('g1')
  expect(dong().at(-1)!.getAttribute('data-khoa')).toBe('t3')
  fireEvent.click(screen.getByRole('button', { name: 'Thêm nhật ký' }))
  gui()
  expect(dong()[0].textContent).toContain(GHI_MOI)
})

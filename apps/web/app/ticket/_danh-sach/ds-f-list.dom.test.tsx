// @vitest-environment jsdom
// ListView ticket (khổ hẹp): dòng tên "MÃ · Tên khách" — ngoại lệ thứ tự của riêng ticket (CEO 26/11, xác nhận 30/11);
// vai chữ giữ luật: ô là cột chính (chữ chính cho tên khách), mã đè chữ phụ 480 13/18 --color-text-cot-phu.
import { render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'

vi.mock('@/app/actions', () => ({}))
vi.mock('@/app/work/actions', () => ({}))
vi.mock('@/app/ticket/loi-actions', () => ({}))
vi.mock('./sua-ticket', () => ({}))
vi.mock('./the-tab', () => ({ HopGanViec: () => null }))
vi.mock('@/components/ui/sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn(), dangChay: vi.fn(), dong: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/ticket',
  useSearchParams: () => new URLSearchParams(),
}))

import { ListView } from '@/components/ui/list-view'
import { COT_DS } from './ds-f'

const T = { ticket_code: 'TK-D001', customer_name: 'Khách demo An', khan: false, state: 'Open' } as unknown as Ticket

test('dòng tên ticket: mã TRƯỚC tên khách; ô là cột chính; mã mang chữ phụ', () => {
  render(<ListView aria-label="Ticket" cot={[COT_DS[0]]} dong={[T]} khoa={(d) => d.ticket_code} onMo={() => {}} />)
  const o = screen.getByRole('cell')
  expect(o.getAttribute('data-vai')).toBe('chinh')
  const nut = within(o).getAllByRole('button')
  expect(nut.map((n) => n.getAttribute('data-slot'))).toEqual(['list-view-ma', 'list-view-ten'])
  expect(nut[1].textContent).toBe('Khách demo An')
  const boc = nut[0].parentElement!
  expect(boc.className).toContain('[&_[data-slot=list-view-ma]>span]:[font:var(--text-cot-phu)]')
  expect(boc.className).toContain('[&_[data-slot=list-view-ma]>span]:text-(--color-text-cot-phu)')
})

test('ticket khẩn: mã vẫn đứng trước, màu đỏ thay màu phụ', () => {
  render(<ListView aria-label="Ticket" cot={[COT_DS[0]]} dong={[{ ...T, khan: true }]} khoa={(d) => d.ticket_code} onMo={() => {}} />)
  const boc = screen.getByRole('button', { name: /Mở TK-D001/ }).parentElement!
  expect(boc.className).toContain('[&_span]:text-(--color-text-danger)')
  expect(boc.className).not.toContain('text-(--color-text-cot-phu)')
})

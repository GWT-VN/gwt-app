// @vitest-environment jsdom
// PROTOTYPE vứt đi (03/12) — test khói cho 4 phương án tab Ticket (TicketPhuongAn).
import { fireEvent, render } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'
import { DsRoot } from '@/components/ui/ds-root'
import type { MayHoSo } from './HoSoKhach'
import { TicketPhuongAn, type PaLan5 } from './TicketPhuongAn'

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => '/khach/DEMO-KH-1',
  useSearchParams: () => new URLSearchParams('tab=ticket'),
}))
vi.mock('@/app/ticket/_danh-sach/luu-ticket', () => ({ luuTicket: vi.fn(), luuTrangThai: vi.fn() }))
vi.mock('@/components/ticket/HopDongTicket', () => ({ useHopDong: () => ({ moHop: vi.fn(), hop: null }) }))

const tk = (ma: string, state: Ticket['state'], ngay: string, serial = 'S1') =>
  ({ ticket_code: ma, state, created_at: ngay, serial, product_name: 'Máy lọc nước GE GN610', internal_code: null, ticket_type: 'Sửa chữa', description: 'Không ra nước nóng', last_note: null, cs_ten: 'CS Mai', ky_thuat_ten: null }) as Ticket
// DEMO-1002 có 3 lần mẫu (demo), DEMO-1031 có 2, ticket khác 1.
const TK = [tk('DEMO-1002', 'Open', '2026-12-01T02:00:00Z'), tk('DEMO-1031', 'Open', '2026-11-28T02:00:00Z'), tk('DEMO-1032', 'Done', '2026-10-20T02:00:00Z')]
const MAY: MayHoSo[] = [{ serial: 'S1', product_name: 'Máy lọc nước GE GN610', internal_code: 'GN610', warranty_activated: true, warranty_full_end: null, install_date: '2026-05-01' }]

const moTicket = vi.fn()
const ve = (pa: PaLan5, tickets = TK) =>
  render(
    <DsRoot>
      <TicketPhuongAn pa={pa} tickets={tickets} dongLoi={[]} may={MAY} baoTri={[]} demo mo={null} moTicket={moTicket} />
    </DsRoot>,
  ).container
const bam = (c: Element, sel: string) => fireEvent.click(c.querySelector(sel)!)

beforeEach(() => {
  replace.mockClear()
  moTicket.mockClear()
})

test.each(['bang', 'mo-tren'] as const)('%s: bấm ticket → mỗi lần lỗi một dòng + URL ?ticket=', (pa) => {
  const c = ve(pa)
  expect(c.querySelectorAll('[data-lan]')).toHaveLength(0)
  bam(c, 'tr[data-ticket="DEMO-1002"]')
  const ct = c.querySelector('[data-chi-tiet-ticket="DEMO-1002"]')!
  expect(ct.querySelectorAll('[data-lan]')).toHaveLength(3)
  expect(c.querySelector('tr[data-ticket="DEMO-1002"] button')!.getAttribute('aria-expanded')).toBe('true')
  expect(moTicket).toHaveBeenLastCalledWith('DEMO-1002')
  // Không nhãn lặp "Khách báo:" trong từng dòng.
  expect(ct.textContent).not.toContain('Khách báo:')
})

test('mo-tren: đã xử lý gập; không ticket mở → câu trống + dòng gập', () => {
  let c = ve('mo-tren')
  expect(c.querySelector('tr[data-ticket="DEMO-1032"]')).toBeNull()
  bam(c, '[data-dong-gap] button')
  expect(c.querySelector('tr[data-ticket="DEMO-1032"]')).not.toBeNull()
  c = ve('mo-tren', [TK[2]])
  expect(c.textContent).toContain('Không có ticket đang mở')
})

test('cay: mở 2 ticket cùng lúc → hàng con cùng bảng; URL giữ cả hai mã', () => {
  const c = ve('cay')
  bam(c, 'tr[data-ticket="DEMO-1002"] button')
  bam(c, 'tr[data-ticket="DEMO-1031"] button')
  expect(c.querySelectorAll('tr[data-cua="DEMO-1002"]')).toHaveLength(3)
  expect(c.querySelectorAll('tr[data-cua="DEMO-1031"]')).toHaveLength(2)
  expect(c.querySelectorAll('table')).toHaveLength(1)
  expect(moTicket).toHaveBeenLastCalledWith('DEMO-1002,DEMO-1031')
})

test('theo-may: bung máy → Lịch sử mới → cũ, tối đa 5 + Xem tất cả', () => {
  const c = ve('theo-may')
  bam(c, 'tr[data-may="S1"]')
  // 3 + 2 + 1 lần lỗi + lắp đặt = 7 sự kiện → 5 hiện.
  expect(c.querySelectorAll('[data-slot="timeline-item"]')).toHaveLength(5)
  fireEvent.click([...c.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Xem tất cả'))!)
  const muc = [...c.querySelectorAll('[data-slot="timeline-item"]')]
  expect(muc).toHaveLength(7)
  expect(muc.at(-1)!.textContent).toContain('Lắp đặt')
})

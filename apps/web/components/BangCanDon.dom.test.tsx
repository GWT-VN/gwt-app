// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { KhungChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { BangBoThieuCon, BangTicketThieu } from './BangCanDon'

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/can-don',
  useSearchParams: () => new URLSearchParams(''),
}))
vi.mock('@/app/actions', () => ({ luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn() }))

const chung = { tabRieng: [], quyenTabChung: false, ghiChu: 'ghi chú khách', sapXep: { cot: 'created_at', tang: false, macDinh: true }, tuyChonLoc: {} }
const bao = (ui: React.ReactNode) =>
  render(<DsRoot><CauHinhBangDs><KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{}}>{ui}</KhungChon></CauHinhBangDs></DsRoot>)

test('Ticket thiếu dữ liệu theo khuôn: hai tab, mã ticket là cột chính → panel, ô khách trống không "—"', async () => {
  localStorage.setItem('gwt:xem-nhanh', '1') // công tắc Xem nhanh bật
  const user = userEvent.setup()
  bao(
    <BangTicketThieu
      rows={[{ ticket_code: 'T-1', created_at: '2026-11-26', customer_id: null, customer_name: null, serial: null, source_serial: 'SN1', thieu: 'khách + máy' }]}
      {...chung}
    />,
  )
  const table = screen.getByRole('table', { name: 'Data cần dọn' })
  expect(table.textContent).not.toContain('—')
  expect(within(table).getByText('thiếu khách + máy')).toBeTruthy()
  expect(screen.getByText('ghi chú khách')).toBeTruthy()
  // Đủ cụm như Ticket (09/12): Lọc + ⇅.
  expect(screen.getByRole('button', { name: 'Lọc' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Sắp xếp' })).toBeTruthy()
  fireEvent.click(within(table).getByRole('link', { name: 'T-1' }))
  expect(replace).toHaveBeenLastCalledWith('/can-don?xem=T-1', { scroll: false })
  const the = screen.getByRole('complementary', { name: 'Xem nhanh Ticket' })
  expect(within(the).getByRole('link', { name: 'Mở toàn trang Ticket' }).getAttribute('href')).toBe('/ticket/T-1')
  await user.click(screen.getByRole('tab', { name: 'Bộ chưa đủ 3 thiết bị' }))
  expect(replace).toHaveBeenLastCalledWith('/can-don?hang=bo&view=bo', { scroll: false })
})

test('Bộ thiếu con: mã bộ link sang máy, nhãn số thiết bị', () => {
  bao(<BangBoThieuCon rows={[{ ma_bo: 'B1', combo: 'WH15A', customer_name: 'Khách A', so_con: 2 }]} {...chung} />)
  expect(screen.getByRole('link', { name: 'B1' }).getAttribute('href')).toBe('/may/B1')
  expect(screen.getByText('2/3 thiết bị')).toBeTruthy()
})

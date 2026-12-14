// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { DongSoatKenh } from '@/app/actions'
import { KhungChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { BangSoatKenh } from './BangSoatKenh'

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/khach/kenh',
  useSearchParams: () => new URLSearchParams('q=an'),
}))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(), ganKenh: vi.fn(),
}))

const dong: DongSoatKenh = {
  id: 'k1', ten: 'Khách mẫu', sdt: '0901', ma_kh: 'KH1', tinh: 'HN', channel_id: 1, kenh: 'Facebook', tu_dong: true, so_may: 1,
}

test('Soát kênh theo khuôn F: ba tab (không số — bộ đếm ở phân trang), tab đầu là "Máy điền", sửa kênh tại dòng', async () => {
  const user = userEvent.setup()
  render(
    <DsRoot><CauHinhBangDs><KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{}}>
      <BangSoatKenh rows={[dong]} tong={113} trang={1} soTrang={3} kenh={[]} tabRieng={[]} quyenTabChung={false}
        sapXep={{ cot: 'ten', tang: true, macDinh: true }} tuyChonLoc={{ tinh: [{ giaTri: 'HN', nhan: 'HN' }] }}
        moTaNhom="Hệ tự suy từ đơn/khách — cần anh duyệt" />
    </KhungChon></CauHinhBangDs></DsRoot>,
  )
  const toolbar = screen.getByRole('heading', { name: 'Soát kênh khách' }).closest('[data-slot="data-view-toolbar"]') as HTMLElement
  expect(within(toolbar).getByRole('textbox', { name: 'Tìm khách để soát kênh' })).toBeTruthy()
  const tabs = within(within(toolbar).getByRole('tablist', { name: 'Tab khách' })).getAllByRole('tab')
  expect(tabs).toHaveLength(3)
  expect(tabs[0].textContent).toContain('Máy điền')
  expect(tabs[0].textContent).not.toMatch(/\d/)
  // Đủ cụm như Khách hàng (09/12): Lọc + ⇅.
  expect(within(toolbar).getByRole('button', { name: 'Lọc' })).toBeTruthy()
  expect(within(toolbar).getByRole('button', { name: 'Sắp xếp' })).toBeTruthy()
  expect(screen.getByText('1–50 trên 113 khách')).toBeTruthy()
  const table = screen.getByRole('table', { name: 'Soát kênh khách' })
  // CEO 14/12: bỏ nhãn "máy điền" ở dòng (tab đã nói), nút sửa nằm ở cột Thao tác cuối dòng.
  expect(within(table).queryByText('máy điền')).toBeNull()
  expect(within(table).getByRole('columnheader', { name: /Thao tác/ })).toBeTruthy()
  expect(within(table).getByRole('button', { name: 'Đúng rồi' })).toBeTruthy()
  expect(within(table).getByRole('button', { name: 'Đổi' })).toBeTruthy()
  expect(screen.getByText('Hệ tự suy từ đơn/khách — cần anh duyệt')).toBeTruthy()
  await user.click(screen.getByRole('tab', { name: /Còn trống/ }))
  expect(replace).toHaveBeenLastCalledWith('/khach/kenh?nhom=trong&view=trong', { scroll: false })
})

// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { LichKyThuatRow } from '@/app/actions'
import { KhungChon, ThanhDaChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { LichKyThuatList, ThaoTacLichKT } from './LichKyThuatList'

const { push, replace, datTrangThaiLichKT, xoaLichKyThuat } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  datTrangThaiLichKT: vi.fn(async () => ({ ok: true as const, cap_nhat: 2 })),
  xoaLichKyThuat: vi.fn(async () => ({ ok: true as const })),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/ky-thuat/lich',
  useSearchParams: () => new URLSearchParams(''),
}))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(), datTrangThaiLichKT, xoaLichKyThuat,
}))

const rows = [
  {
    id: 'c1', ngay: '2026-11-24', ky_thuat_id: null, ten_ky_thuat: null, trang_thai: 'hen', customer_id: 'k1', ten_khach: 'Khách A',
    dia_chi: 'Ba Đình', tinh: 'Hà Nội', ghi_chu: null,
    viec: [{ loai_viec: 'bao_tri', mo_ta: 'Lượt 2', ref: null, so_tien: null }, { loai_viec: 'thu_tien', mo_ta: null, ref: null, so_tien: 500000 }],
  },
] as LichKyThuatRow[]

function mo() {
  render(
    <DsRoot><CauHinhBangDs><KhungChon khoaTrang={['c1']} tong={1} bat thamSo={{}}>
      <LichKyThuatList
        rows={rows} tabRieng={[]} quyenTabChung={false} tuyChonLoc={{}}
        thanhDaChon={<ThanhDaChon nhan="chuyến"><ThaoTacLichKT /></ThanhDaChon>}
      />
    </KhungChon></CauHinhBangDs></DsRoot>,
  )
}

test('danh sách chuyến = bảng khuôn: cột Khách ghim, ô trống không "—", một nhãn trạng thái, việc đầu ở ô', () => {
  mo()
  const table = screen.getByRole('table', { name: 'Lịch kỹ thuật' })
  expect(within(table).getByRole('columnheader', { name: /Khách/ }).hasAttribute('data-ghim')).toBe(true)
  expect(table.textContent).not.toContain('—')
  expect(within(table).getByText('Chưa gán')).toBeTruthy()
  expect(within(table).getByText('Đã hẹn').closest('[data-slot="badge"]')).toBeTruthy()
  expect(within(table).getByText('Bảo trì').closest('td')?.getAttribute('title')).toBe('Bảo trì, Cần thu tiền')
  expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Tất cả')
  expect(screen.getByText('1–1 trên 1 chuyến')).toBeTruthy()
})

test('bấm tên khách → panel Xem nhanh (?xem=), thuộc tính = cột, tab Việc mỗi việc một dòng, ⤢ = hồ sơ khách', () => {
  localStorage.setItem('gwt:xem-nhanh', '1') // công tắc Xem nhanh bật
  mo()
  fireEvent.click(within(screen.getByRole('table', { name: 'Lịch kỹ thuật' })).getByRole('link', { name: 'Khách A' }))
  expect(replace).toHaveBeenLastCalledWith(expect.stringContaining('xem=c1'), { scroll: false })
  const the = screen.getByRole('complementary', { name: 'Xem nhanh Chuyến' })
  expect(within(the).getByText('Kỹ thuật')).toBeTruthy()
  expect(within(the).queryByText('Khách')).toBeNull()
  expect(within(the).getByRole('tab', { name: 'Việc (2)' })).toBeTruthy()
  expect(within(the).getByText('Lượt 2')).toBeTruthy()
  expect(within(the).getByText('500.000đ')).toBeTruthy()
  expect(within(the).getByRole('link', { name: /Mở toàn trang/ }).getAttribute('href')).toBe('/khach/k1')
})

test('ô Trạng thái sửa tại chỗ (thay nút ✓ xong / huỷ / mở lại của thẻ cũ) → gọi server đổi trạng thái chuyến', async () => {
  const user = userEvent.setup()
  datTrangThaiLichKT.mockClear()
  mo()
  await user.click(within(screen.getByRole('table', { name: 'Lịch kỹ thuật' })).getByRole('button', { name: 'Sửa trạng thái Khách A' }))
  await user.click(await screen.findByRole('menuitemradio', { name: 'Huỷ' }))
  // Lưu theo dòng (CEO 09/12): chọn xong chưa gọi server — bấm Lưu ở mép phải dòng mới ghi.
  expect(datTrangThaiLichKT).not.toHaveBeenCalled()
  await user.click(await screen.findByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(datTrangThaiLichKT).toHaveBeenCalledWith('c1', 'huy'))
})

test('tick dòng → thanh hàng loạt: Đánh dấu xong gọi server; Xoá phải qua hộp xác nhận', async () => {
  mo()
  fireEvent.click(screen.getAllByRole('checkbox')[1])
  fireEvent.click(await screen.findByRole('button', { name: 'Đánh dấu xong' }))
  await waitFor(() => expect(datTrangThaiLichKT).toHaveBeenCalledWith('c1', 'xong'))

  fireEvent.click(screen.getAllByRole('checkbox')[1])
  fireEvent.click(await screen.findByRole('button', { name: 'Xoá' }))
  expect(xoaLichKyThuat).not.toHaveBeenCalled()
  const hop = await screen.findByRole('alertdialog')
  fireEvent.click(within(hop).getByRole('button', { name: 'Xoá chuyến' }))
  await waitFor(() => expect(xoaLichKyThuat).toHaveBeenCalledWith('c1'))
})

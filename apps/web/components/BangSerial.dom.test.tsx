// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { SerialRow, TrangThai } from '@/app/actions'
import { KhungChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { BangSerial, MenuKhoSerial } from './BangSerial'

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/serial',
  useSearchParams: () => new URLSearchParams('q=sn&trang=2'),
}))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(), datTrangThaiSerial: vi.fn(),
}))

const tt = (code: string, nhan: string): TrangThai => ({ code, nhan, mau: 'slate', thu_tu: 1, he_thong: false, cho_dat_tay: true, hoat_dong: true })
const row: SerialRow = {
  serial: 'SN1', code: null, model: 'RO-9', internal_code: 'M01', ma_quoc_te: null, ten_noi_bo: 'Máy RO', po: null,
  trang_thai: 'ton_kho', trang_thai_luc: null, trang_thai_ghi_chu: 'Kho Vạn Bảo', may: 'CTS20', khach_id: 'k1', ten_khach: 'Anh Nứa',
}

function mo() {
  render(
    <DsRoot>
      <CauHinhBangDs>
        <KhungChon khoaTrang={['SN1']} tong={1} bat thamSo={{}}>
          <BangSerial
            rows={[row]} tong={1} trang={1} soTrang={1} choChon choDoiTrangThai={false}
            dsTrangThai={[tt('ton_kho', 'Tồn kho'), tt('da_lap', 'Đã lắp (khách)'), tt('loi', 'Lỗi')]} dsMay={[{ giaTri: 'GN610', nhan: 'GN610' }]} tabRieng={[]} quyenTabChung={false}
            nutChinh={<button>Nhập kho</button>}
            congCu={<MenuKhoSerial cauHinh />}
          />
        </KhungChon>
      </CauHinhBangDs>
    </DsRoot>,
  )
}

test('Kho serial dùng khuôn Ticket F: tìm ở đầu, hàng tab trạng thái, cột ghim, link sang máy', () => {
  mo()
  const toolbar = screen.getByRole('heading', { name: 'Kho serial' }).closest('[data-slot="data-view-toolbar"]') as HTMLElement
  expect(within(toolbar).getByRole('textbox', { name: 'Tìm serial và mã máy' })).toBeTruthy()
  expect(within(toolbar).getByRole('tablist', { name: 'Tab serial' })).toBeTruthy()
  expect(within(toolbar).getByRole('button', { name: /Lọc/ })).toBeTruthy()
  const table = screen.getByRole('table', { name: 'Kho serial' })
  expect(table.getAttribute('data-layout')).toBe('fixed')
  expect(within(table).getByRole('columnheader', { name: /Serial/ }).hasAttribute('data-ghim')).toBe(true)
  expect(within(table).getByRole('link', { name: 'SN1' }).getAttribute('href')).toBe('/may/SN1')
  // Ghi chú lần đổi trạng thái gần nhất — trước nằm dòng phụ dưới ô Trạng thái, nay là cột.
  expect(within(table).getByText('Kho Vạn Bảo')).toBeTruthy()
  // CEO 14/12: cột Máy (mã ngắn), bỏ cột Model riêng.
  expect(within(table).getByRole('columnheader', { name: /Máy/ })).toBeTruthy()
  expect(within(table).getByText('CTS20')).toBeTruthy()
  // CEO 15/12: cột Khách — tên khách đang giữ máy, bấm mở hồ sơ.
  expect(within(table).getByRole('link', { name: 'Anh Nứa' }).getAttribute('href')).toBe('/khach/k1')
  expect(within(table).queryByRole('columnheader', { name: /Model/ })).toBeNull()
})

test('khuôn F 27/11: tab không số, bộ đếm duy nhất ở phân trang, chuột phải dòng mở menu', async () => {
  mo()
  expect(screen.getByRole('tab', { name: /Khác/ }).textContent).not.toMatch(/\d/)
  expect(screen.getByText('1–1 trên 1 serial')).toBeTruthy()
  fireEvent.contextMenu(screen.getByRole('link', { name: 'SN1' }).closest('tr')!)
  expect(await screen.findByRole('menu', { name: 'Thao tác serial SN1' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Sao chép serial' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Sao chép đường dẫn' })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Mở chi tiết' }))
  expect(push).toHaveBeenLastCalledWith('/may/SN1')
})

test('4 tab cố định (CEO 14/12): Tất cả · Tồn kho · Đã lắp · Khác — Khác = không là tồn kho/đã lắp', async () => {
  const user = userEvent.setup()
  mo()
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Tất cả', 'Tồn kho', 'Đã lắp (khách)', 'Khác'])
  await user.click(screen.getByRole('tab', { name: /Tồn kho/ }))
  expect(replace).toHaveBeenLastCalledWith('/serial?tt=ton_kho&view=ton_kho', { scroll: false })
  await user.click(screen.getByRole('tab', { name: /Khác/ }))
  expect(new URLSearchParams(replace.mock.lastCall![0].split('?')[1]).get('tt')).toBe('khong-la~ton_kho,da_lap')
})

test('một nút chính; Chờ duyệt · Cấu hình trạng thái ở menu ⋯ của cụm công cụ, không số đếm', async () => {
  const user = userEvent.setup()
  mo()
  const toolbar = screen.getByRole('heading', { name: 'Kho serial' }).closest('[data-slot="data-view-toolbar"]') as HTMLElement
  expect(within(toolbar).queryByRole('link', { name: /Chờ duyệt/ })).toBeNull()
  await user.click(within(toolbar).getByRole('button', { name: 'Thêm thao tác kho serial' }))
  const cho = await screen.findByRole('menuitem', { name: 'Serial chờ duyệt' })
  expect(cho.getAttribute('href')).toBe('/serial?tab=cho')
  expect(cho.textContent).not.toMatch(/\d/)
  expect(screen.getByRole('menuitem', { name: 'Cấu hình trạng thái' }).getAttribute('href')).toBe('/serial?tab=cauhinh')
})

// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import type { DonChiTiet } from '@/app/sales/actions'
import { TabDonHang } from './TabDonHang'
import type { DonKhach, DsDonKhach } from './don-hang'

const { replace, sp } = vi.hoisted(() => ({ replace: vi.fn(), sp: { v: 'tab=don-hang' } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => '/khach/K1',
  useSearchParams: () => new URLSearchParams(sp.v),
}))

const don = (ma: string, ngay: string, them: Partial<DonKhach> = {}): DonKhach => ({
  ma, ngay, nguon: 'DON_POU', qua: false, sp: `Máy ${ma}`, soDong: 1, tong: 1_000_000, trangThai: 'Hoàn thành', ...them,
})
const DS = [don('D3', '2026-11-28', { sp: 'Máy lọc nước GE CTS10 (màu trắng)' }), don('T1', '2025-10-09', { qua: true, tong: null, trangThai: null }), don('D1', '2025-10-04', { soDong: 2 })]
const chiTiet = (ma: string): DonChiTiet => ({
  order_code: ma, order_date: '2026-11-28', source_tab: 'DON_POU', customer_code: 'KH1', customer_name: 'A', province: null, address: null,
  channel: 'Online', channel_detail: 'Zalo', fulfillment_status: 'Chờ lắp', payment_status: 'Đã cọc', payment_method: null,
  partner_order_code: null, shipping_code: null, install_date: null, total_vat: 9_900_000, total_net: 0, total_vat_tien: 0, note: 'Ghi chú đơn',
  created_by: 'Lan', is_app: false, theo_sheet: false, oSheet: null,
  lines: [{ key: 'l1', product_name: 'CTS10', internal_code: 'GPUN-CTS10', category_l1: null, category_l2: null, quantity: 1, unit_price_vat: 9_900_000,
    amount_vat: 9_900_000, unit_price_net: null, amount_net: null, vat_pct: null, vat_loai: null, gia_niem_yet: null, khuyen_mai: null, is_gift: false, note: null }],
})

beforeEach(() => {
  replace.mockClear()
  sp.v = 'tab=don-hang'
})

const dongDon = () => [...document.querySelectorAll('[data-don]')].map((r) => r.getAttribute('data-don'))
const nut = (ma: string) => screen.getByRole('button', { name: ma })

test('danh sách mới → cũ, không tiêu đề/tóm tắt phía trên (CEO 07/12)', () => {
  render(<TabDonHang don={{ kieu: 'co', ds: DS }} chiTiet={null} demo={false} />)
  expect(dongDon()).toEqual(['D3', 'T1', 'D1'])
  expect(document.querySelector('[data-slot=tom-tat-don]')).toBeNull()
  expect(screen.queryByRole('heading', { name: /Đơn hàng/ })).toBeNull()
  expect(screen.getAllByText('1.000.000 ₫')).toHaveLength(2) // đơn tặng: không ghi tiền
  expect(screen.getByText('Quà tặng')).toBeTruthy()
  expect(screen.getByText('+1')).toBeTruthy()
  // Cột Sản phẩm: mã máy ngắn, tên đủ ở title.
  expect(screen.getByText('CTS10').getAttribute('title')).toBe('Máy lọc nước GE CTS10 (màu trắng)')
})

test('bấm thẻ đơn → mở chi tiết trong thẻ + URL ?don=; bấm đơn khác → đơn cũ gập; bấm lại → gập, bỏ ?don=', async () => {
  const u = userEvent.setup()
  const { rerender } = render(<TabDonHang don={{ kieu: 'co', ds: DS }} chiTiet={null} demo={false} />)
  await u.click(nut('D1'))
  expect(replace).toHaveBeenLastCalledWith('/khach/K1?tab=don-hang&don=D1', { scroll: false })
  expect(nut('D1').getAttribute('aria-expanded')).toBe('true')
  // Chờ server dựng chi tiết → khung chờ nằm TRONG thẻ D1.
  const mo = document.querySelector('[data-chi-tiet-don]')!
  expect(mo.getAttribute('data-chi-tiet-don')).toBe('D1')
  expect(mo.closest('[data-don]')?.getAttribute('data-don')).toBe('D1')
  expect(within(mo as HTMLElement).getByLabelText('Đang tải D1')).toBeTruthy()

  await u.click(nut('D3'))
  expect(replace).toHaveBeenLastCalledWith('/khach/K1?tab=don-hang&don=D3', { scroll: false })
  expect(nut('D1').getAttribute('aria-expanded')).toBe('false')
  expect([...document.querySelectorAll('[data-chi-tiet-don]')].map((r) => r.getAttribute('data-chi-tiet-don'))).toEqual(['D3'])

  // Server trả chi tiết D3 → dòng hàng, kênh, người bán, ghi chú, link trang đơn Sales.
  rerender(<TabDonHang don={{ kieu: 'co', ds: DS }} chiTiet={chiTiet('D3')} demo={false} />)
  const ct = document.querySelector('[data-chi-tiet-don="D3"]') as HTMLElement
  expect(within(ct).getByText('CTS10')).toBeTruthy()
  expect(within(ct).getByText('Zalo')).toBeTruthy() // kênh con (CEO 07/12)
  expect(within(ct).getByText('Lan')).toBeTruthy()
  expect(within(ct).getByText('Ghi chú đơn')).toBeTruthy()
  expect(within(ct).getByRole('link', { name: 'Mở trang đơn ở khu Sales' }).getAttribute('href')).toBe('/sales/don/D3?nguon=sales')

  await u.click(nut('D3'))
  expect(replace).toHaveBeenLastCalledWith('/khach/K1?tab=don-hang', { scroll: false })
  expect(document.querySelector('[data-chi-tiet-don]')).toBeNull()
})

test('F5 với ?don= → đơn đó mở sẵn; demo không có link sang khu Sales', () => {
  sp.v = 'tab=don-hang&don=D3'
  render(<TabDonHang don={{ kieu: 'co', ds: DS }} chiTiet={chiTiet('D3')} demo />)
  expect(nut('D3').getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText('Đã cọc')).toBeTruthy()
  // Không lặp thứ đầu thẻ đã có (CEO 07/12): Tình trạng, Ngày.
  expect(screen.queryByText('Chờ lắp')).toBeNull()
  expect(screen.queryByText('Tình trạng')).toBeNull()
  expect(screen.queryByText('Ngày')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Mở trang đơn ở khu Sales' })).toBeNull()
})

test.each<[DsDonKhach, string]>([
  [{ kieu: 'chua-ma' }, 'Chưa nối mã khách Sales'],
  [{ kieu: 'khong-quyen' }, 'Không có quyền xem đơn hàng'],
  [{ kieu: 'loi' }, 'Không tải được đơn hàng'],
  [{ kieu: 'co', ds: [] }, 'Chưa có đơn nào'],
])('trạng thái rỗng %o', (ds, chu) => {
  render(<TabDonHang don={ds} chiTiet={null} demo={false} />)
  expect(screen.getByRole('heading', { name: chu })).toBeTruthy()
  expect(document.querySelector('[data-don]')).toBeNull()
})

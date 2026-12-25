// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Machine, TrangThai } from '@/app/actions'
import { DsRoot } from '@/components/ui/ds-root'
import { TrangMayKho, TrangMayLap } from './TrangMay'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/may/S1',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/app/actions', () => ({
  daiLyCuaMay: vi.fn(async () => ({ dai_ly_ten: 'Đại lý A', dai_ly_don: null })),
  serialsTheoMay: vi.fn(async () => []),
}))
vi.mock('@/app/may/huy-lap-actions', () => ({ docThongTinLap: vi.fn(async () => ({ la_bo: false, bo_cha: null, con: [], install_date: null, huy_duoc: true })) }))
vi.mock('@/app/may/chua-serial-actions', () => ({ boSungSerial: vi.fn() }))
vi.mock('@/components/KhachPicker', () => ({ KhachPicker: () => <input aria-label="Tìm khách" /> }))

const DS = [{ code: 'ton_kho', nhan: 'Tồn kho', mau: 'emerald', cho_dat_tay: true, hoat_dong: true }, { code: 'da_lap', nhan: 'Đã lắp', mau: 'blue', cho_dat_tay: false, hoat_dong: true }] as TrangThai[]
const QUYEN = { kichHoat: true, lichKT: true, lapThuDoi: true, suaKhach: true, khoSerial: true, thayLoi: true }
const KHO = { serial: 'S1', ma_noi_bo: 'CTS20NG', ten_noi_bo: 'Máy CTS20', ma_goc: null, po: 'PO010', trang_thai: null, da_lap: false, customer_id: null }
const thongTin = () => within(document.querySelector<HTMLElement>('[data-module=thong-tin-may]')!)

test('máy trong kho: trạng thái và "Lắp cho khách" là trường ngay dưới tiêu đề, không nằm trong thẻ; bấm → hộp lắp', () => {
  render(<DsRoot><TrangMayKho kho={KHO} trangThai="ton_kho" suKien={[]} ds={DS} quyen={QUYEN} /></DsRoot>)
  const truong = document.querySelector('[data-module=thong-tin-may]')!
  expect(truong.querySelector('dl')).toBeTruthy()
  expect(truong.closest('[data-slot=card]')).toBeNull()
  expect(screen.queryByText('Thông tin')).toBeNull()
  expect(screen.getByRole('heading', { level: 1 }).compareDocumentPosition(truong) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(thongTin().getByText('Tồn kho')).toBeTruthy()
  expect(thongTin().getByText('PO010')).toBeTruthy()
  expect(thongTin().queryByText('Mã quốc tế')).toBeNull() // trống → không hiện dòng
  expect(screen.getByText('Chưa có nhật ký')).toBeTruthy()
  fireEvent.click(thongTin().getByRole('button', { name: 'Lắp cho khách' }))
  expect(screen.getByRole('alertdialog').textContent).toContain('Lắp S1 cho khách')
})

test('máy trong kho, không quyền kho: không có nút lắp', () => {
  render(<DsRoot><TrangMayKho kho={KHO} trangThai="ton_kho" suKien={[]} ds={DS} quyen={{ ...QUYEN, khoSerial: false }} /></DsRoot>)
  expect(thongTin().queryByRole('button')).toBeNull()
})

test('máy đã lắp: khách, bảo hành, đại lý là trường dưới tiêu đề; mã phụ gập lại; việc sửa gom ở nút Chỉnh sửa', async () => {
  const may = {
    serial: 'S1', product_name: 'Máy CTS20', internal_code: 'CTS20NG', category_l2: 'POU', customer_id: 'K1', customer_name: 'Khách A', primary_phone: '0900000001',
    install_date: '2026-01-10', status: 'active', warranty_activated: true, warranty_start: '2026-01-10', warranty_full_end: '2099-01-10', warranty_core_end: '2099-01-10',
    con_han_may: true, co_chinh_sach_bh: true, ngay_lap_do_chac: 'uoc_luong',
  } as Machine
  render(<DsRoot><TrangMayLap may={may} po="PO010" boCha={null} con={[]} tickets={[]} loi={[]} thayLoi={[]} trangThai="da_lap" suKien={[]} ds={DS} quyen={QUYEN} /></DsRoot>)
  expect(thongTin().getByRole('link', { name: 'Khách A' }).getAttribute('href')).toBe('/khach/K1?tab=ticket')
  expect(thongTin().getByText('0900000001')).toBeTruthy()
  expect(thongTin().getByText(/ước lượng/)).toBeTruthy()
  expect(await thongTin().findByText('Đại lý A')).toBeTruthy()
  expect(thongTin().getByText('Còn BH máy')).toBeTruthy()
  expect(thongTin().getByRole('button', { name: '3 thuộc tính nữa' })).toBeTruthy() // mã nội bộ · nhóm · đợt nhập
  fireEvent.keyDown(screen.getByRole('button', { name: 'Chỉnh sửa' }), { key: 'Enter' })
  const muc = (await screen.findAllByRole('menuitem')).map((x) => x.textContent)
  expect(muc).toEqual(['Đổi máy (máy lỗi)', 'Sửa serial gõ nhầm', 'Đổi khách', 'Tạo lịch thay lõi', 'Gỡ khỏi khách', 'Huỷ máy (nhập nhầm)'])
})

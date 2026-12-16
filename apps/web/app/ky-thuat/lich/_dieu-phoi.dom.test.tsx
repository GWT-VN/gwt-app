// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { KyThuat, LichKyThuatRow } from '@/app/actions'
import { DsRoot } from '@/components/ui/ds-root'
import { DieuPhoiKT, mauChuyen } from './_dieu-phoi'

const { taoLichKyThuat, boiCanhKhach } = vi.hoisted(() => ({
  taoLichKyThuat: vi.fn(async () => ({ ok: true as const, id: 'moi' })),
  boiCanhKhach: vi.fn(async () => ({ dia_chi: '12 Lý Thường Kiệt', tinh: 'Hà Nội', plans: [], visits: [], machines: [], tickets: [] })),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }))
vi.mock('@/app/actions', () => ({ taoLichKyThuat, boiCanhKhach, doiLichKyThuat: vi.fn(), datTrangThaiLichKT: vi.fn() }))

const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']
const kts = [{ id: 'k1', ten: 'Anh Tâm', tinh: 'Hà Nội' }] as KyThuat[]
const rows = [
  { id: 'c1', ky_thuat_id: 'k1', ngay: '2026-12-15', ten_khach: 'Khách A', viec: [{ loai_viec: 'bao_tri' }], tinh: 'Bắc Ninh', trang_thai: 'hen' },
  { id: 'c2', ky_thuat_id: null, ngay: '2026-12-16', ten_khach: 'Khách B', viec: [], tinh: null, trang_thai: 'xong' },
] as unknown as LichKyThuatRow[]
const luot = { visit_id: 'v9', ngay: '2026-12-16', lan_thu: 4, customer_id: 'kh1', ten_khach: 'Khách D', bo_may: 'WH15A' }

test('điều phối = lưới KTV × ngày: khối đúng ô (khách · tỉnh · loại việc), hàng "Chưa giao KTV" khi có chuyến chưa giao', () => {
  render(<DsRoot><DieuPhoiKT kts={kts} rows={rows} days={days} homNay="2026-12-16" /></DsRoot>)
  const luoi = screen.getByRole('grid', { name: 'Lịch điều phối' })
  expect(within(luoi).getAllByRole('columnheader')).toHaveLength(8)
  expect(within(luoi).getByRole('columnheader', { name: 'T4 16/12' }).getAttribute('aria-current')).toBe('date')
  const hang = within(luoi).getAllByRole('row')
  expect(within(hang[1]).getByRole('rowheader').textContent).toContain('Anh Tâm')
  const o = within(hang[1]).getAllByRole('gridcell')
  expect(within(o[1]).getByRole('button').textContent).toBe('Khách ABắc Ninh · Bảo trì')
  expect(within(hang[2]).getByRole('rowheader').textContent).toContain('Chưa giao KTV')
  // Không có panel khi không truyền chuaXep (bộ lọc đang loại lượt bảo trì).
  expect(screen.queryByRole('complementary')).toBeNull()
})

test('màu chuyến: hẹn đã qua ngày = cảnh báo; xong / huỷ theo trạng thái', () => {
  expect(mauChuyen({ trang_thai: 'hen', ngay: '2026-12-15' } as LichKyThuatRow, '2026-12-16')).toBe('canhBao')
  expect(mauChuyen({ trang_thai: 'hen', ngay: '2026-12-16' } as LichKyThuatRow, '2026-12-16')).toBe('hen')
  expect(mauChuyen({ trang_thai: 'xong', ngay: '2026-12-01' } as LichKyThuatRow, '2026-12-16')).toBe('xong')
})

test('panel Chưa xếp: bấm Xếp → hộp tạo chuyến điền sẵn ngày hạn + địa chỉ khách; chưa chọn KTV thì báo lỗi, không tạo', async () => {
  const user = userEvent.setup()
  render(<DsRoot><DieuPhoiKT kts={kts} rows={[]} days={days} homNay="2026-12-16" chuaXep={[luot]} /></DsRoot>)
  // Panel mặc định thu gọn thành dải có số → bấm mở.
  await user.click(screen.getByRole('button', { name: 'Chưa xếp: 1' }))
  const panel = screen.getByRole('complementary', { name: 'Chưa xếp' })
  expect(panel.textContent).toContain('Bảo trì lượt 4 · WH15A · hạn 16/12')
  await user.click(within(panel).getByRole('button', { name: 'Xếp bảo trì lượt 4 của Khách D' }))
  const hop = await screen.findByRole('dialog', { name: 'Xếp chuyến bảo trì' })
  await waitFor(() => expect((within(hop).getByLabelText('Địa chỉ') as HTMLInputElement).value).toBe('12 Lý Thường Kiệt'))
  await user.click(within(hop).getByRole('button', { name: 'Tạo chuyến' }))
  expect(await within(hop).findByText('Chọn kỹ thuật.')).toBeTruthy()
  expect(taoLichKyThuat).not.toHaveBeenCalled()
})

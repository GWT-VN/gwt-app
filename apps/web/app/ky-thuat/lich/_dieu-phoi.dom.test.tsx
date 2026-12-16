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
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/ky-thuat/lich',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/app/actions', () => ({ taoLichKyThuat, boiCanhKhach, doiLichKyThuat: vi.fn(), datTrangThaiLichKT: vi.fn() }))

const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']
const kts = [{ id: 'k1', ten: 'Anh Tâm', tinh: 'Hà Nội' }] as KyThuat[]
const rows = [
  { id: 'c1', ky_thuat_id: 'k1', ngay: '2026-12-15', ten_khach: 'Khách A', viec: [{ loai_viec: 'bao_tri' }], tinh: 'Bắc Ninh', trang_thai: 'hen' },
  { id: 'c2', ky_thuat_id: null, ngay: '2026-12-16', ten_khach: 'Khách B', viec: [], tinh: null, trang_thai: 'xong' },
] as unknown as LichKyThuatRow[]
const luot = { visit_id: 'v9', ngay: '2026-12-17', lan_thu: 4, customer_id: 'kh1', ten_khach: 'Khách D', tinh: 'Hà Nội', bo_may: 'WH15A' }
const quaHan = { visit_id: 'v8', ngay: '2026-11-02', lan_thu: 2, customer_id: 'kh2', ten_khach: 'Khách E', tinh: null, bo_may: null }

test('lịch tuần kiểu Asana: mỗi ngày một cột, thẻ đúng ngày (khách · tỉnh · việc · KTV), "+ Thêm" mở panel Xếp chuyến điền sẵn ngày', async () => {
  const user = userEvent.setup()
  render(<DsRoot><DieuPhoiKT kts={kts} rows={rows} days={days} homNay="2026-12-16" /></DsRoot>)
  const luoi = screen.getByRole('grid', { name: 'Lịch điều phối' })
  expect(within(luoi).getAllByRole('columnheader')).toHaveLength(7)
  expect(within(luoi).getByRole('columnheader', { name: 'T4 16/12' }).getAttribute('aria-current')).toBe('date')
  expect(within(luoi).queryByRole('rowheader')).toBeNull()
  const cot = within(luoi).getAllByRole('gridcell')
  expect(cot).toHaveLength(7)
  expect(cot[1].querySelector('[data-slot="lich-khoi"]')?.textContent).toBe('Khách ABắc Ninh · Bảo trìTAnh Tâm')
  expect(cot[2].querySelector('[data-slot="lich-khoi"]')?.textContent).toBe('Khách BChưa giao KTV')
  await user.click(within(cot[3]).getByRole('button', { name: 'Xếp chuyến T5 17/12' }))
  const panel = await screen.findByRole('complementary', { name: 'Xếp chuyến' })
  expect(within(panel).getByText('Chuyến mới')).toBeTruthy()
  expect(panel.querySelector('[id$=-ngay]')?.textContent).toContain('17/12')
  await user.click(screen.getByRole('button', { name: 'Tạo chuyến' }))
  expect(await within(panel).findByText('Chọn kỹ thuật.')).toBeTruthy()
  expect(taoLichKyThuat).not.toHaveBeenCalled()
})

test('màu chuyến: hẹn đã qua ngày = cảnh báo; xong / huỷ theo trạng thái', () => {
  expect(mauChuyen({ trang_thai: 'hen', ngay: '2026-12-15' } as LichKyThuatRow, '2026-12-16')).toBe('canhBao')
  expect(mauChuyen({ trang_thai: 'hen', ngay: '2026-12-16' } as LichKyThuatRow, '2026-12-16')).toBe('hen')
  expect(mauChuyen({ trang_thai: 'xong', ngay: '2026-12-01' } as LichKyThuatRow, '2026-12-16')).toBe('xong')
})

test('lượt bảo trì chưa xếp = thẻ viền đứt trong cột ngày hạn (quá hạn dồn vào hôm nay); bấm → hộp tạo chuyến điền sẵn; chưa chọn KTV thì báo lỗi', async () => {
  const user = userEvent.setup()
  render(<DsRoot><DieuPhoiKT kts={kts} rows={[]} days={days} homNay="2026-12-16" chuaXep={[luot, quaHan]} /></DsRoot>)
  expect(screen.queryByRole('complementary')).toBeNull()
  const cot = within(screen.getByRole('grid', { name: 'Lịch điều phối' })).getAllByRole('gridcell')
  const d = cot[3].querySelector('[data-slot="lich-khoi"]')!
  expect([...d.children].map((x) => x.textContent)).toEqual(['Khách D', 'Bảo trì · lượt 4', 'WH15A · Hà Nội', 'Chưa xếp · hạn 17/12'])
  expect([...cot[2].querySelector('[data-slot="lich-khoi"]')!.children].map((x) => x.textContent)).toEqual(['Khách E', 'Bảo trì · lượt 2', expect.stringMatching(/^Quá hạn /)])
  await user.click(within(cot[3]).getByRole('button', { name: /Khách D/ }))
  const hop = await screen.findByRole('dialog', { name: 'Xếp chuyến bảo trì' })
  await waitFor(() => expect((within(hop).getByLabelText('Địa chỉ') as HTMLInputElement).value).toBe('12 Lý Thường Kiệt'))
  await user.click(within(hop).getByRole('button', { name: 'Tạo chuyến' }))
  expect(await within(hop).findByText('Chọn kỹ thuật.')).toBeTruthy()
  expect(taoLichKyThuat).not.toHaveBeenCalled()
})

// @vitest-environment jsdom
// Ô chọn khách: hai người trùng tên phải phân biệt được bằng SĐT, địa chỉ, máy, ticket mở (CEO 22/12).
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

const { timKhachTheoSdt } = vi.hoisted(() => ({ timKhachTheoSdt: vi.fn(async () => ({ nguon: null })) }))
vi.mock('@/app/actions', () => ({
  timKhachTheoSdt,
  taoKhachChoDuyet: vi.fn(),
  searchCustomers: vi.fn(async (q: string) => q.startsWith('09') ? [] : [
    { id: '1', full_name: 'Khách Trùng', primary_phone: '0900000001', trang_thai: 'da_duyet', address: 'Số 1 phố A, Hà Nội', province: 'Hà Nội',
      may: [{ ten: 'Máy lọc nước GE CTS20', serial: 'SN-AAA' }, { ten: 'Máy lọc nước GE CTD50', serial: 'SN-BBB' }, { ten: 'Hệ thống lọc nước GE WH30A', serial: 'SN-CCC' }], ticket_mo: 2 },
    { id: '2', full_name: 'Khách Trùng', primary_phone: null, trang_thai: 'da_duyet', address: null, province: 'Hưng Yên', may: [], ticket_mo: 0 },
  ]),
}))

import { DongKhach, KhachPicker } from './KhachPicker'

test('mỗi dòng đủ ngữ cảnh; ↓ Enter chọn đúng người; chọn xong vẫn thấy ngữ cảnh', async () => {
  const u = userEvent.setup()
  const onPick = vi.fn()
  render(<KhachPicker onPick={onPick} />)
  await u.type(screen.getByRole('combobox', { name: 'Tìm khách hàng' }), 'khach trung')
  const [a, b] = await screen.findAllByRole('option')
  expect(a.textContent).toContain('2 ticket mở')
  for (const chu of ['0900000001', 'Số 1 phố A, Hà Nội', 'CTS20', 'CTD50', 'WH30A']) expect(within(a).getByText(chu)).toBeTruthy()
  for (const chu of ['Chưa có SĐT', 'Hưng Yên']) expect(within(b).getByText(chu)).toBeTruthy()
  expect(b.textContent).toContain('Chưa có máy')
  await u.keyboard('{Enter}')
  expect(onPick).toHaveBeenCalledWith('1', 'Khách Trùng · 0900000001', expect.objectContaining({ id: '1' }), undefined)
  expect(screen.getByText('Số 1 phố A, Hà Nội')).toBeTruthy()
})

test('gõ serial: máy khớp đứng đầu kèm serial; máy cùng loại gộp ×2', () => {
  const k = { id: '1', full_name: 'A', primary_phone: null, trang_thai: '', may: [{ ten: 'CTS20', serial: 'SN-01' }, { ten: 'CTS20', serial: 'SN-02' }, { ten: 'CTD50', serial: 'SN-03' }] }
  const { container } = render(<DongKhach k={k} tuKhoa="sn-03" />)
  expect(container.textContent).toMatch(/CTD50SN-03CTS20 ×2$/)
})

test('không thấy khách → Tạo khách mới điền sẵn số vừa gõ và tra trùng luôn', async () => {
  const u = userEvent.setup()
  render(<KhachPicker onPick={vi.fn()} />)
  await u.type(screen.getByRole('combobox', { name: 'Tìm khách hàng' }), '0900000009')
  await u.click(await screen.findByRole('button', { name: /Tạo khách mới “0900000009”/ }))
  expect((screen.getByRole('textbox', { name: 'SĐT' }) as HTMLInputElement).value).toBe('0900000009')
  expect(timKhachTheoSdt).toHaveBeenCalledWith('0900000009')
})

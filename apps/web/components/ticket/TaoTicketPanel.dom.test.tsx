// @vitest-environment jsdom
// Panel Tạo ticket (CEO 09/12 "hành vi giống chỉnh sửa thông tin KH"): từ bảng → ô khách trống; từ trang khách → điền sẵn;
// đủ Khách · Loại · Khách báo mới bấm Tạo được; tạo xong → onTao(mã).
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

const may = (ten: string, serial: string, them = {}) => ({ ten: `Máy lọc nước GE ${ten}`, serial, bh: 'con' as const, ticket_mo: 0, ...them })
const khachMot = { id: 'K1', full_name: 'Hà Anh', primary_phone: '0900000001', trang_thai: 'da_duyet', address: 'Số 1 phố A', province: null, may: [may('CTS20', 'SN-0001')], ticket_mo: 0 }
const khachHai = { ...khachMot, id: 'K2', primary_phone: '0900000002', may: [may('CTD50', 'SN-0002', { ticket_mo: 1 }), may('USH10', 'SN-0003', { bh: 'het' })], ticket_mo: 1 }
const { createTicket, khachKemMay } = vi.hoisted(() => ({ createTicket: vi.fn(), khachKemMay: vi.fn() }))
vi.mock('@/app/actions', () => ({
  createTicket,
  ticketTypes: vi.fn(async () => ['Sửa chữa']),
  khachKemMay,
  searchCustomers: vi.fn(async () => [khachMot, khachHai]),
}))
vi.mock('@/app/ticket/loi-actions', () => ({ traSerial: vi.fn(async (serial: string) => ({ serial, loai: 'khong_co' })) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }), usePathname: () => '/ticket' }))

import { useTheTaoTicket, type NguCanhTao } from './TaoTicketPanel'

function Panel({ nguCanh, onTao }: { nguCanh?: NguCanhTao; onTao: (ma: string) => void }) {
  const the = useTheTaoTicket({ mo: true, dong: () => {}, nguCanh, ve: { nhan: 'Ticket', href: '/ticket' }, onTao })
  return (
    <>
      {the?.noiDung}
      {the?.chan}
    </>
  )
}

async function dien(u: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('option', { name: 'Sửa chữa' })
  await u.selectOptions(screen.getByRole('combobox', { name: /Loại ticket/ }), 'Sửa chữa')
  await u.type(screen.getByRole('textbox', { name: /Khách báo/ }), 'Không ra nước')
}
const nutTao = () => screen.getByRole('button', { name: 'Tạo ticket' }) as HTMLButtonElement

test('chọn khách → máy của khách hiện thành thẻ để chọn → createTicket đúng khách, đúng serial', async () => {
  const u = userEvent.setup()
  createTicket.mockResolvedValue({ ok: true, code: 'TK-1' })
  const onTao = vi.fn()
  render(<Panel onTao={onTao} />)
  await u.type(screen.getByRole('combobox', { name: 'Tìm khách hàng' }), 'ha anh')
  await u.click(await screen.findByRole('option', { name: /0900000002/ }))
  expect(screen.getAllByRole('radio')).toHaveLength(3)   // 2 máy + "Máy khác"
  await dien(u)
  expect(nutTao().disabled).toBe(true)
  await u.click(screen.getByRole('radio', { name: /USH10.*SN-0003.*Hết BH/ }))
  await waitFor(() => expect(nutTao().disabled).toBe(false))
  await u.click(nutTao())
  await waitFor(() => expect(onTao).toHaveBeenCalledWith('TK-1'))
  expect(createTicket).toHaveBeenLastCalledWith(expect.objectContaining({ customer_id: 'K2', dong_may: [{ serial: 'SN-0003' }] }))
})

test('mở từ trang khách có 2 máy: phải chọn máy mới tạo được; "chưa rõ máy" thì tạo không serial', async () => {
  const u = userEvent.setup()
  createTicket.mockResolvedValue({ ok: true, code: 'TK-2' })
  khachKemMay.mockResolvedValue(khachHai)
  render(<Panel nguCanh={{ khach: { id: 'K2', ten: 'Hà Anh' } }} onTao={vi.fn()} />)
  const mayMot = await screen.findByRole('radio', { name: /CTD50.*SN-0002/ })
  await dien(u)
  expect(nutTao().disabled).toBe(true)
  await u.click(mayMot)
  await waitFor(() => expect(nutTao().disabled).toBe(false))
  await u.click(screen.getByRole('radio', { name: /Máy khác hoặc chưa rõ máy/ }))
  await u.click(nutTao())
  await waitFor(() => expect(createTicket).toHaveBeenLastCalledWith(expect.objectContaining({ customer_id: 'K2', dong_may: [] })))
})

test('tìm bằng serial → chọn khách là chọn sẵn đúng máy đó', async () => {
  const u = userEvent.setup()
  render(<Panel onTao={vi.fn()} />)
  await u.type(screen.getByRole('combobox', { name: 'Tìm khách hàng' }), 'SN-0003')
  await u.click(await screen.findByRole('option', { name: /0900000002/ }))
  expect((screen.getByRole('radio', { name: /SN-0003/ }) as HTMLButtonElement).getAttribute('aria-checked')).toBe('true')
})

test('mở từ bảng: ô khách trống (ô tìm), nút Tạo tắt', async () => {
  render(<Panel onTao={vi.fn()} />)
  expect(screen.getByRole('combobox', { name: 'Tìm khách hàng' })).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Tạo ticket' }) as HTMLButtonElement).disabled).toBe(true)
})

test('mở từ trang khách có 1 máy: điền sẵn cả khách lẫn máy → onTao(mã)', async () => {
  const u = userEvent.setup()
  createTicket.mockResolvedValue({ ok: true, code: 'TK-9' })
  khachKemMay.mockResolvedValue(khachMot)
  const onTao = vi.fn()
  render(<Panel nguCanh={{ khach: { id: 'K1', ten: 'Hà Anh' } }} onTao={onTao} />)
  expect(screen.getByText('Hà Anh')).toBeTruthy()
  expect(await screen.findByText('SN-0001')).toBeTruthy()
  expect(nutTao().disabled).toBe(true)
  await dien(u)
  await waitFor(() => expect(nutTao().disabled).toBe(false))
  await u.click(nutTao())
  await waitFor(() => expect(onTao).toHaveBeenCalledWith('TK-9'))
  expect(createTicket).toHaveBeenLastCalledWith(expect.objectContaining({ customer_id: 'K1', ticket_type: 'Sửa chữa', description: 'Không ra nước', dong_may: [{ serial: 'SN-0001' }] }))
})

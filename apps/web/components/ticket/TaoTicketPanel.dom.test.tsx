// @vitest-environment jsdom
// Panel Tạo ticket (CEO 09/12 "hành vi giống chỉnh sửa thông tin KH"): từ bảng → ô khách trống; từ trang khách → điền sẵn;
// đủ Khách · Loại · Khách báo mới bấm Tạo được; tạo xong → onTao(mã).
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

const { createTicket } = vi.hoisted(() => ({ createTicket: vi.fn() }))
vi.mock('@/app/actions', () => ({
  createTicket,
  ticketTypes: vi.fn(async () => ['Sửa chữa']),
  machinesOfCustomer: vi.fn(async () => []),
  searchCustomers: vi.fn(async () => []),
}))
vi.mock('@/app/ticket/loi-actions', () => ({ danhMucLoi: vi.fn(async () => []) }))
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

test('mở từ bảng: ô khách trống (ô tìm), nút Tạo tắt', async () => {
  render(<Panel onTao={vi.fn()} />)
  expect(screen.getByPlaceholderText(/Tìm khách/)).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Tạo ticket' }) as HTMLButtonElement).disabled).toBe(true)
})

test('mở từ trang khách: khách điền sẵn; chọn loại + gõ khách báo → createTicket đúng khách → onTao(mã)', async () => {
  const u = userEvent.setup()
  createTicket.mockResolvedValue({ ok: true, code: 'TK-9' })
  const onTao = vi.fn()
  render(<Panel nguCanh={{ khach: { id: 'K1', ten: 'Hà Anh' } }} onTao={onTao} />)
  expect(screen.getByText('Hà Anh')).toBeTruthy()
  const tao = screen.getByRole('button', { name: 'Tạo ticket' }) as HTMLButtonElement
  expect(tao.disabled).toBe(true)
  await screen.findByRole('option', { name: 'Sửa chữa' })
  await u.selectOptions(screen.getByRole('combobox', { name: /Loại ticket/ }), 'Sửa chữa')
  await u.type(screen.getByRole('textbox', { name: /Khách báo/ }), 'Không ra nước')
  await waitFor(() => expect(tao.disabled).toBe(false))
  await u.click(tao)
  await waitFor(() => expect(onTao).toHaveBeenCalledWith('TK-9'))
  expect(createTicket).toHaveBeenCalledWith(expect.objectContaining({ customer_id: 'K1', ticket_type: 'Sửa chữa', description: 'Không ra nước' }))
})

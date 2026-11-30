// @vitest-environment jsdom
// Ô SỬA trạng thái 2 tầng (CEO 30/11 vòng 2): menu tầng 1 = 3 nhóm, tầng 2 (menu con DS) = option của nhóm, chọn một.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'

vi.mock('@/app/actions', () => ({ updateTicket: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/ticket/trang-thai-actions', () => ({ doiTrangThai: vi.fn(async () => ({ ok: true })) }))

import { doiTrangThai } from '@/app/ticket/trang-thai-actions'
import { DsRoot } from '@/components/ui/ds-root'
import type { OptionTT } from '@/lib/tuy-bien/trang-thai'
import { OTrangThai } from './TrangThaiTicket'

const o = (id: string, nhan: string, nhom: OptionTT['nhom'], macDinh = false): OptionTT =>
  ({ id, nhan, mau: 'pink', nhom, macDinh, nguongNgay: null, an: false, khachThay: null, baoKhach: false })
const DS = [
  o('11111111-1111-4111-8111-111111111111', 'Mới tiếp nhận', 'Open', true),
  o('22222222-2222-4222-8222-222222222222', 'Chờ khách', 'Open'),
  o('33333333-3333-4333-8333-333333333333', 'Đã sửa xong', 'Done', true),
  o('44444444-4444-4444-8444-444444444444', 'Đã huỷ', 'Cancel', true),
]

describe('OTrangThai (md) — chọn 2 tầng', () => {
  test('tầng 1 đúng 3 dòng nhóm; tầng 2 = option của nhóm; chọn option gọi doiTrangThai(ma, id)', async () => {
    const user = userEvent.setup()
    render(
      <DsRoot>
        <OTrangThai t={{ ticket_code: 'TK-1', state: 'Open', trang_thai: DS[0] }} ds={DS} />
      </DsRoot>,
    )
    await user.click(screen.getByRole('button', { name: 'Sửa trạng thái TK-1' }))
    const menu = await screen.findByRole('menu')
    const nhom = screen.getAllByRole('menuitem').filter((x) => menu.contains(x))
    expect(nhom.map((x) => x.textContent)).toEqual(['Đang mở', 'Đã xong', 'Đã huỷ'])
    expect(nhom[0].getAttribute('aria-haspopup')).toBe('menu')
    nhom[0].focus()
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(2))
    const con = screen.getAllByRole('menuitemradio').map((x) => x.textContent)
    expect(con).toEqual(['Mới tiếp nhận', 'Chờ khách'])
    await user.click(screen.getByRole('menuitemradio', { name: 'Chờ khách' }))
    await waitFor(() => expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id))
  })

  test('md: option có tên khách thấy → dòng phụ "Khách thấy: …" dưới tên trong menu; option không có → không dòng phụ', async () => {
    const user = userEvent.setup()
    const ds = [DS[0], { ...o('55555555-5555-4555-8555-555555555555', 'Chờ linh kiện / hãng', 'Open'), khachThay: 'Đang chờ linh kiện' }]
    render(
      <DsRoot>
        <OTrangThai t={{ ticket_code: 'TK-1', state: 'Open', trang_thai: ds[0] }} ds={ds} />
      </DsRoot>,
    )
    await user.click(screen.getByRole('button', { name: 'Sửa trạng thái TK-1' }))
    screen.getAllByRole('menuitem')[0].focus()
    await user.keyboard('{ArrowRight}')
    const muc = await screen.findByRole('menuitemradio', { name: /Chờ linh kiện \/ hãng/ })
    const phu = within(muc).getByText('Khách thấy: Đang chờ linh kiện')
    expect(phu.textContent).toBe('Khách thấy: Đang chờ linh kiện')
    expect(within(screen.getByRole('menuitemradio', { name: /Mới tiếp nhận/ })).queryByText(/Khách thấy/)).toBeNull()
  })
  test('st: 3 trạng thái cũ → menu không có dòng "Khách thấy"', async () => {
    const user = userEvent.setup()
    render(
      <DsRoot>
        <OTrangThai t={{ ticket_code: 'TK-2', state: 'Open', trang_thai: null }} />
      </DsRoot>,
    )
    await user.click(screen.getByRole('button', { name: 'Sửa trạng thái TK-2' }))
    await screen.findByRole('menu')
    expect(screen.queryByText(/Khách thấy/)).toBeNull()
  })
})

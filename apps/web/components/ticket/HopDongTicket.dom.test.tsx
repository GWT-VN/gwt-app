// @vitest-environment jsdom
// Đóng ticket (spec quyết định 8–9): vào nhóm Done khi còn lần lỗi chưa ghi "Cách xử lý" → hộp hỏi xử lý từng lần;
// đủ thì đóng thẳng. Ticket không tự đóng: mọi lần đã xử lý → gợi ý đóng.
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('@/app/actions', () => ({ updateTicket: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/ticket/trang-thai-actions', () => ({
  doiTrangThai: vi.fn(async () => ({ ok: true })),
  lanThieuXuLy: vi.fn(async () => []),
}))
vi.mock('@/app/ticket/lan-loi-md-actions', () => ({ suaLanLoiMd: vi.fn(async () => ({ ok: true })) }))

import { doiTrangThai, lanThieuXuLy } from '@/app/ticket/trang-thai-actions'
import { suaLanLoiMd } from '@/app/ticket/lan-loi-md-actions'
import { DsRoot } from '@/components/ui/ds-root'
import { goiYDong, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { HopDongTicket } from './HopDongTicket'
import { OTrangThai } from './TrangThaiTicket'

const o = (id: string, nhan: string, nhom: OptionTT['nhom'], macDinh = false): OptionTT =>
  ({ id, nhan, mau: 'green', nhom, macDinh, nguongNgay: null, an: false })
const DS = [
  o('11111111-1111-4111-8111-111111111111', 'Mới tiếp nhận', 'Open', true),
  o('33333333-3333-4333-8333-333333333333', 'Đã sửa xong', 'Done', true),
  o('44444444-4444-4444-8444-444444444444', 'Đã huỷ', 'Cancel', true),
]
const LAN = [
  { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', lan: 1, khachBao: 'Máy kêu to' },
  { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', lan: 2, khachBao: null },
]

beforeEach(() => {
  vi.mocked(doiTrangThai).mockClear()
  vi.mocked(suaLanLoiMd).mockClear()
  vi.mocked(lanThieuXuLy).mockReset().mockResolvedValue([])
})

describe('HopDongTicket', () => {
  test('2 lần thiếu → "Đóng ticket" khoá tới khi cả 2 ô có chữ; bấm → ghi xử lý từng lần rồi đóng (đóng luôn lần còn mở)', async () => {
    const user = userEvent.setup()
    const onXong = vi.fn()
    const onHuy = vi.fn()
    render(<DsRoot><HopDongTicket ma="TK-1" option={DS[1]} lanThieu={LAN} onXong={onXong} onHuy={onHuy} /></DsRoot>)
    const nut = await screen.findByRole('button', { name: 'Đóng ticket' })
    expect((nut as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/Máy kêu to/)).toBeTruthy()
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Thay lõi')
    expect((nut as HTMLButtonElement).disabled).toBe(true)
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 2/ }), '   ')
    expect((nut as HTMLButtonElement).disabled).toBe(true)
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 2/ }), 'Hướng dẫn khách')
    expect((nut as HTMLButtonElement).disabled).toBe(false)
    expect(screen.getByRole('checkbox', { name: 'Đóng luôn các lần lỗi còn mở' }).getAttribute('aria-checked')).toBe('true')
    await user.click(nut)
    await waitFor(() => expect(onXong).toHaveBeenCalledTimes(1))
    expect(suaLanLoiMd).toHaveBeenCalledWith(LAN[0].id, 'TK-1', { handling: 'Thay lõi' })
    expect(suaLanLoiMd).toHaveBeenCalledWith(LAN[1].id, 'TK-1', { handling: 'Hướng dẫn khách' })
    expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id, { dongLan: true })
    expect(onHuy).not.toHaveBeenCalled()
  })

  test('bỏ tick → đóng không đụng lần lỗi (dongLan false); action lỗi → hộp ở lại, hiện câu lỗi', async () => {
    const user = userEvent.setup()
    const onXong = vi.fn()
    vi.mocked(doiTrangThai).mockResolvedValueOnce({ ok: false, error: 'Còn lần lỗi chưa ghi xử lý: 3' })
    render(<DsRoot><HopDongTicket ma="TK-1" option={DS[1]} lanThieu={LAN.slice(0, 1)} onXong={onXong} onHuy={vi.fn()} /></DsRoot>)
    await user.type(await screen.findByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Thay lõi')
    await user.click(screen.getByRole('checkbox', { name: 'Đóng luôn các lần lỗi còn mở' }))
    await user.click(screen.getByRole('button', { name: 'Đóng ticket' }))
    expect(await screen.findByText('Còn lần lỗi chưa ghi xử lý: 3')).toBeTruthy()
    expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id, { dongLan: false })
    expect(onXong).not.toHaveBeenCalled()
  })

  test('bấm Huỷ → onHuy, không gọi action nào', async () => {
    const user = userEvent.setup()
    const onXong = vi.fn()
    const onHuy = vi.fn()
    render(<DsRoot><HopDongTicket ma="TK-1" option={DS[1]} lanThieu={LAN} onXong={onXong} onHuy={onHuy} /></DsRoot>)
    await user.type(await screen.findByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Thay lõi')
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onHuy).toHaveBeenCalledTimes(1)
    expect(onXong).not.toHaveBeenCalled()
    expect(suaLanLoiMd).not.toHaveBeenCalled()
    expect(doiTrangThai).not.toHaveBeenCalled()
  })
})

describe('OTrangThai — chọn option nhóm Done đi qua kiểm xử lý', () => {
  async function chonDaSuaXong(user: ReturnType<typeof userEvent.setup>) {
    render(<DsRoot><OTrangThai t={{ ticket_code: 'TK-1', state: 'Open', trang_thai: DS[0] }} ds={DS} /></DsRoot>)
    await user.click(screen.getByRole('button', { name: 'Sửa trạng thái TK-1' }))
    const nhom = await screen.findByRole('menuitem', { name: 'Đã xong' })
    nhom.focus()
    await user.keyboard('{ArrowRight}')
    await user.click(await screen.findByRole('menuitemradio', { name: 'Đã sửa xong' }))
  }
  test('còn lần thiếu → mở hộp; Huỷ → ô về trạng thái cũ, không đổi trạng thái', async () => {
    const user = userEvent.setup()
    vi.mocked(lanThieuXuLy).mockResolvedValue(LAN.slice(1))
    await chonDaSuaXong(user)
    expect(await screen.findByRole('alertdialog', { name: /Đóng ticket TK-1/ })).toBeTruthy()
    expect(lanThieuXuLy).toHaveBeenCalledWith('TK-1')
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(doiTrangThai).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Sửa trạng thái TK-1' }).textContent).toContain('Mới tiếp nhận')
  })
  test('đủ xử lý → đóng thẳng, không mở hộp', async () => {
    const user = userEvent.setup()
    await chonDaSuaXong(user)
    await waitFor(() => expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
  test('chọn option nhóm Open → không hỏi lần lỗi', async () => {
    const user = userEvent.setup()
    render(<DsRoot><OTrangThai t={{ ticket_code: 'TK-1', state: 'Done', trang_thai: DS[1] }} ds={DS} /></DsRoot>)
    await user.click(screen.getByRole('button', { name: 'Sửa trạng thái TK-1' }))
    const nhom = await screen.findByRole('menuitem', { name: 'Đang mở' })
    nhom.focus()
    await user.keyboard('{ArrowRight}')
    await user.click(await screen.findByRole('menuitemradio', { name: 'Mới tiếp nhận' }))
    await waitFor(() => expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[0].id))
    expect(lanThieuXuLy).not.toHaveBeenCalled()
  })
})

describe('goiYDong', () => {
  test('Open + mọi lần đã xử lý / không lỗi → true; không lần nào / còn lần mở / ticket đã đóng → false', () => {
    expect(goiYDong([{ status: 'da_xu_ly' }, { status: 'khong_loi' }], 'Open')).toBe(true)
    expect(goiYDong([], 'Open')).toBe(false)
    expect(goiYDong([{ status: 'da_xu_ly' }, { status: 'dang_xu_ly' }], 'Open')).toBe(false)
    expect(goiYDong([{ status: 'da_xu_ly' }], 'Done')).toBe(false)
  })
})

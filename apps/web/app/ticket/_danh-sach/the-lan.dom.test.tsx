// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'

// Tab Lần lỗi (LanLoiThat) = thẻ DsTheLan ở mọi nguồn (CEO 24/12): MD rời ô là lưu; ST chỉ trên màn, không gọi lưu.
const { docLanLoi, suaLanLoiMd, themLanLoiMd } = vi.hoisted(() => ({
  docLanLoi: vi.fn(),
  suaLanLoiMd: vi.fn(async () => ({ ok: true })),
  themLanLoiMd: vi.fn(async () => ({ ok: true, id: '99999999-9999-4999-8999-999999999999', report_no: 2 })),
}))
vi.mock('@/app/ticket/lan-loi-md-actions', () => ({ docLanLoi, suaLanLoiMd, themLanLoiMd }))
vi.mock('@/app/ticket/lan-loi-actions', () => ({ listLanLoi: vi.fn() }))
vi.mock('@/app/actions', () => ({}))
vi.mock('@/app/ticket/trang-thai-actions', () => ({ dsTrangThai: async () => [], doiTrangThai: vi.fn() }))
vi.mock('@/app/work/actions', () => ({}))
vi.mock('./ds-f', () => ({ TT: [] }))
vi.mock('@/components/ui/sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn(), dangChay: vi.fn(), dong: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/ticket',
  useSearchParams: () => new URLSearchParams(),
}))

import { DsRoot } from '@/components/ui/ds-root'
import { LanLoiThat } from './the-tab'

// Menu Radix mở trong khung DS (portal) như app thật.
const mo = () => render(<DsRoot><LanLoiThat t={t} /></DsRoot>)

const MA = 'TK-DEMO-901'
const ID = '22222222-2222-4222-8222-222222222222'
const t = {
  ticket_code: MA, state: 'Open', created_at: '2026-11-20T02:00:00Z', description: 'Rò nước', last_note: null,
  ky_thuat_ten: null, cs_ten: 'CSKH',
} as unknown as Ticket
const lanMd = {
  id: ID, report_no: 1, serial: null, issue_code: 'CHUA_PHAN_LOAI', issue_name: 'Chưa phân loại', reported_on: '2026-11-20',
  customer_said: 'Rò nước', handling: null, status: 'cho_xu_ly', created_by: null,
}

beforeEach(() => {
  docLanLoi.mockReset()
  suaLanLoiMd.mockClear()
  themLanLoiMd.mockClear()
})
const go = (ten: string, v: string) => {
  const o = screen.getByRole('textbox', { name: ten })
  fireEvent.change(o, { target: { value: v } })
  fireEvent.blur(o)
}

test('MD: thẻ "Lần 1 · khách báo 20/11", không chip trạng thái; rời ô Xử lý → suaLanLoiMd đúng ô đó, không đổi → không ghi', async () => {
  docLanLoi.mockResolvedValue({ md: true, ds: [lanMd] })
  mo()
  expect(((await screen.findByRole('textbox', { name: 'Khách báo lần 1' })) as HTMLTextAreaElement).value).toBe('Rò nước')
  expect(screen.getByText(/khách báo 20\/11/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Sửa trạng thái Lần 1' })).toBeNull()
  go('Khách báo lần 1', 'Rò nước')
  go('Xử lý lần 1', 'Thay gioăng')
  await waitFor(() => expect(suaLanLoiMd).toHaveBeenCalledTimes(1))
  expect(suaLanLoiMd).toHaveBeenCalledWith(ID, MA, { handling: 'Thay gioăng' })
  expect(themLanLoiMd).not.toHaveBeenCalled()
})

test('MD trống cho ticket: lần 1 từ mô tả ticket; rời ô không đổi → không tạo; ghi xử lý → tạo lần 1 (ngày giờ VN) rồi lưu', async () => {
  docLanLoi.mockResolvedValue({ md: true, ds: [] })
  themLanLoiMd.mockResolvedValueOnce({ ok: true, id: ID, report_no: 1 })
  render(<DsRoot><LanLoiThat t={{ ...t, created_at: '2026-11-20T20:00:00Z' } as Ticket} /></DsRoot>)
  await screen.findByRole('textbox', { name: 'Khách báo lần 1' })
  go('Khách báo lần 1', 'Rò nước')
  go('Xử lý lần 1', 'Gọi lại')
  await waitFor(() => expect(suaLanLoiMd).toHaveBeenCalledWith(ID, MA, { handling: 'Gọi lại' }))
  expect(themLanLoiMd).toHaveBeenCalledTimes(1)
  expect(themLanLoiMd).toHaveBeenCalledWith(MA, { customer_said: 'Rò nước', reported_on: '2026-11-21' })
})

test('MD: Thêm lần lỗi → chỉ tạo khi có chữ, một lần; thẻ trong một máy gửi serial, Xem nhanh thì không', async () => {
  for (const serial of ['S2', undefined]) {
    themLanLoiMd.mockClear()
    docLanLoi.mockResolvedValue({ md: true, ds: [lanMd] })
    const { unmount } = render(<DsRoot><LanLoiThat t={t} serial={serial} /></DsRoot>)
    fireEvent.click(await screen.findByRole('button', { name: 'Thêm lần lỗi' }))
    fireEvent.blur(screen.getByRole('textbox', { name: 'Khách báo lần 2' }))
    expect(themLanLoiMd).not.toHaveBeenCalled()
    go('Khách báo lần 2', 'Vẫn rò')
    go('Xử lý lần 2', 'Hẹn KT')
    await waitFor(() => expect(suaLanLoiMd).toHaveBeenLastCalledWith('99999999-9999-4999-8999-999999999999', MA, { handling: 'Hẹn KT' }))
    expect(themLanLoiMd).toHaveBeenCalledTimes(1)
    const gui = (themLanLoiMd.mock.calls[0] as unknown[])[1]
    expect(gui).toMatchObject({ customer_said: 'Vẫn rò' })
    if (serial) expect(gui).toMatchObject({ serial })
    else expect(gui).not.toHaveProperty('serial')
    unmount()
  }
})

test('ST (mặc định): thẻ cũ, rời ô chỉ trên màn — không gọi lưu MD; không chip trạng thái từng lần (CEO 07/12)', async () => {
  docLanLoi.mockResolvedValue({ md: false, ds: [] })
  mo()
  const o = await screen.findByRole('textbox', { name: 'Xử lý lần 1' })
  fireEvent.change(o, { target: { value: 'abc' } })
  fireEvent.blur(o)
  expect(screen.queryByRole('button', { name: 'Sửa trạng thái Lần 1' })).toBeNull()
  expect(suaLanLoiMd).not.toHaveBeenCalled()
  expect(themLanLoiMd).not.toHaveBeenCalled()
})

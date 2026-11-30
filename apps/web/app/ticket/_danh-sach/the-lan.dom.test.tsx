// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'

// Tab Lần lỗi (LanLoiThat): nguồn MD → dòng thời gian mốc (DongThoiGianLoi, docMoc / themMoc; Task 12 30/11); nguồn ST giữ
// thẻ cũ DsTheLan (chỉ trên màn, không gọi lưu).
const { docLanLoi, docMoc, nguoiMoc, suaLanLoiMd, themLanLoiMd, themMoc } = vi.hoisted(() => ({
  docLanLoi: vi.fn(),
  docMoc: vi.fn(),
  nguoiMoc: vi.fn(async () => ({ ds: [], toi: null })),
  suaLanLoiMd: vi.fn(async () => ({ ok: true })),
  themLanLoiMd: vi.fn(async () => ({ ok: true, id: '99999999-9999-4999-8999-999999999999', report_no: 2 })),
  themMoc: vi.fn(async () => ({ ok: true, id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' })),
}))
vi.mock('@/app/ticket/lan-loi-md-actions', () => ({ docLanLoi, docMoc, nguoiMoc, suaLanLoiMd, themLanLoiMd, themMoc, xongViec: vi.fn() }))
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
  docMoc.mockReset()
  docMoc.mockResolvedValue({ ok: false, error: 'st' })
  suaLanLoiMd.mockClear()
  themLanLoiMd.mockClear()
  themMoc.mockClear()
})

// Lần 1 có một mốc — "Bắt đầu lần mới" chỉ hiện khi lần mới nhất đã có mốc (lần trống → nút "Xoá Lần N" / không có).
const MOC_1 = [{ id: 'k1', lan: 1, reportId: ID, kieu: 'khach_bao', vai: 'khach', nguoi: null, noiDung: 'Rò nước', luc: '2026-11-20', xongLuc: null }]
const mdCo = (lan = [{ id: ID, so: 1 }], moc: unknown[] = []) => {
  docLanLoi.mockResolvedValue({ md: true, ds: [lanMd] })
  docMoc.mockResolvedValue({ ok: true, lan, moc })
}

test('MD: dòng thời gian "Lần N" (không thẻ, không chip trạng thái từng lần); mốc gộp từ dữ liệu cũ', async () => {
  mdCo([{ id: ID, so: 1 }], [{ id: 'g', lan: 1, reportId: ID, kieu: 'gop_khach', vai: 'khach', nguoi: null, noiDung: 'Rò nước', luc: '2026-11-20', xongLuc: null }])
  mo()
  expect(await screen.findByRole('list', { name: 'Các lần lỗi' })).toBeTruthy()
  expect(screen.getByText('Lần 1')).toBeTruthy()
  expect(screen.getByText('Rò nước')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Sửa trạng thái Lần 1' })).toBeNull()
  expect(screen.queryByRole('textbox', { name: 'Xử lý lần 1' })).toBeNull()
})

test('MD: thêm mốc → themMoc vào lần đang có, không tạo lần mới', async () => {
  mdCo()
  mo()
  fireEvent.click(await screen.findByRole('button', { name: 'Thêm mốc vào Lần 1' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung mốc' }), { target: { value: 'Vẫn rò' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  await waitFor(() => expect(themMoc).toHaveBeenCalledWith(expect.objectContaining({ ma: MA, reportId: ID, kieu: 'khach_bao', noiDung: 'Vẫn rò' })))
  expect(themLanLoiMd).not.toHaveBeenCalled()
})

test('MD trống cho ticket: lần 1 ảo (mô tả ticket = mốc gộp); mốc đầu tạo lần 1 mang mô tả + ngày tạo theo giờ VN, rồi themMoc', async () => {
  docLanLoi.mockResolvedValue({ md: true, ds: [] })
  docMoc.mockResolvedValue({ ok: true, lan: [], moc: [] })
  themLanLoiMd.mockResolvedValueOnce({ ok: true, id: ID, report_no: 1 })
  render(<DsRoot><LanLoiThat t={{ ...t, created_at: '2026-11-20T20:00:00Z' } as Ticket} /></DsRoot>)
  expect(await screen.findByText('Rò nước')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Thêm mốc vào Lần 1' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung mốc' }), { target: { value: 'Gọi lại' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  await waitFor(() => expect(themMoc).toHaveBeenCalledWith(expect.objectContaining({ reportId: ID, noiDung: 'Gọi lại' })))
  expect(themLanLoiMd).toHaveBeenCalledWith(MA, { customer_said: 'Rò nước', reported_on: '2026-11-21' })
})

test('MD + serial (thẻ máy ở hồ sơ khách): Bắt đầu lần mới → themLanLoiMd gửi đúng serial máy đó', async () => {
  mdCo(undefined, MOC_1)
  render(<DsRoot><LanLoiThat t={t} serial="S2" /></DsRoot>)
  fireEvent.click(await screen.findByRole('button', { name: 'Bắt đầu Lần 2' }))
  await waitFor(() => expect(themLanLoiMd).toHaveBeenCalledWith(MA, { customer_said: '', serial: 'S2' }))
})

test('MD không serial (Xem nhanh): Bắt đầu lần mới → themLanLoiMd không gửi serial — server lấy máy của lần gần nhất', async () => {
  mdCo(undefined, MOC_1)
  mo()
  fireEvent.click(await screen.findByRole('button', { name: 'Bắt đầu Lần 2' }))
  await waitFor(() => expect(themLanLoiMd).toHaveBeenCalled())
  expect((themLanLoiMd.mock.calls[0] as unknown[])[1]).not.toHaveProperty('serial')
})

test('ST (mặc định): thẻ cũ, đổi trạng thái / rời ô chỉ trên màn — không gọi lưu MD', async () => {
  docLanLoi.mockResolvedValue({ md: false, ds: [] })
  const user = userEvent.setup()
  mo()
  const o = await screen.findByRole('textbox', { name: 'Xử lý lần 1' })
  fireEvent.change(o, { target: { value: 'abc' } })
  fireEvent.blur(o)
  await user.click(screen.getByRole('button', { name: 'Sửa trạng thái Lần 1' }))
  await user.click(await screen.findByRole('menuitemradio', { name: 'Đang xử lý' }))
  expect(suaLanLoiMd).not.toHaveBeenCalled()
  expect(themLanLoiMd).not.toHaveBeenCalled()
  expect(themMoc).not.toHaveBeenCalled()
})

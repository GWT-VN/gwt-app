// @vitest-environment jsdom
// Đóng ticket (spec quyết định 8–9): vào nhóm Done khi chưa có lần lỗi / còn lần chưa ghi "Cách xử lý" → hộp hỏi xử lý;
// còn lần chờ / đang xử lý → hỏi "Đóng luôn N lần"; không gì phải hỏi → đóng thẳng. Ticket không tự đóng: gợi ý đóng.
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('@/app/actions', () => ({ updateTicket: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/ticket/trang-thai-actions', () => ({
  doiTrangThai: vi.fn(async () => ({ ok: true, lanDong: [] })),
  lanKhiDong: vi.fn(async () => ({ thieu: [], conMo: 0 })),
}))
vi.mock('@/app/ticket/lan-loi-md-actions', () => ({
  suaLanLoiMd: vi.fn(async () => ({ ok: true })),
  themLanLoiMd: vi.fn(async () => ({ ok: true, id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', report_no: 1 })),
  themMoc: vi.fn(async () => ({ ok: true, id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' })),
}))

import { doiTrangThai, lanKhiDong, type KhiDong } from '@/app/ticket/trang-thai-actions'
import { suaLanLoiMd, themLanLoiMd, themMoc } from '@/app/ticket/lan-loi-md-actions'
import { moLaiTrongPhien } from '@/app/ticket/_danh-sach/luu-ticket'
import { DsRoot } from '@/components/ui/ds-root'
import { goiYDong, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { GoiYDongTicket, HopDongTicket } from './HopDongTicket'
import { OTrangThai } from './TrangThaiTicket'

const o = (id: string, nhan: string, nhom: OptionTT['nhom'], macDinh = false): OptionTT =>
  ({ id, nhan, mau: 'green', nhom, macDinh, nguongNgay: null, an: false, khachThay: null, baoKhach: false })
const DS = [
  o('11111111-1111-4111-8111-111111111111', 'Mới tiếp nhận', 'Open', true),
  o('33333333-3333-4333-8333-333333333333', 'Đã sửa xong', 'Done', true),
  o('55555555-5555-4555-8555-555555555555', 'Đã đổi máy', 'Done'),
  o('44444444-4444-4444-8444-444444444444', 'Đã huỷ', 'Cancel', true),
]
const LAN = [
  { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', lan: 1, khachBao: 'Máy kêu to' },
  { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', lan: 2, khachBao: null },
]
const DONG = [{ id: LAN[0].id, status: 'cho_xu_ly' as const }]
const tat = (n: HTMLElement) => (n as HTMLButtonElement).disabled

beforeEach(() => {
  vi.mocked(doiTrangThai).mockReset().mockResolvedValue({ ok: true, lanDong: [] })
  vi.mocked(suaLanLoiMd).mockClear()
  vi.mocked(themLanLoiMd).mockClear()
  vi.mocked(themMoc).mockClear()
  vi.mocked(lanKhiDong).mockReset().mockResolvedValue({ thieu: [], conMo: 0 })
})

function hop(kd: KhiDong) {
  const onXong = vi.fn()
  const onHuy = vi.fn()
  render(<DsRoot><HopDongTicket ma="TK-1" option={DS[1]} kd={kd} onXong={onXong} onHuy={onHuy} /></DsRoot>)
  return { onXong, onHuy }
}

describe('HopDongTicket', () => {
  test('2 lần thiếu + 2 lần mở → "Đóng ticket" khoá tới khi cả 2 ô có chữ; bấm → ghi MỐC xử lý từng lần (không ghi handling) rồi đóng kèm lần mở', async () => {
    const user = userEvent.setup()
    vi.mocked(doiTrangThai).mockResolvedValue({ ok: true, lanDong: DONG })
    const { onXong, onHuy } = hop({ thieu: LAN, conMo: 2 })
    const nut = await screen.findByRole('button', { name: 'Đóng ticket' })
    expect(tat(nut)).toBe(true)
    expect(screen.getByText(/Máy kêu to/)).toBeTruthy()
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Thay lõi')
    expect(tat(nut)).toBe(true)
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 2/ }), '   ')
    expect(tat(nut)).toBe(true)
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 2/ }), 'Hướng dẫn khách')
    expect(tat(nut)).toBe(false)
    // Không còn ô tick "Đóng luôn N lần lỗi còn mở" — UI không hiện trạng thái từng lần.
    expect(screen.queryByRole('checkbox')).toBeNull()
    await user.click(nut)
    await waitFor(() => expect(onXong).toHaveBeenCalledWith(DONG))
    // Mốc xu_ly · cskh · người đang đăng nhập (không gửi `nguoi`) · lúc bấm — hiện ở CUỐI lần, không thành "Dữ liệu cũ".
    expect(themMoc).toHaveBeenCalledWith(expect.objectContaining({ ma: 'TK-1', reportId: LAN[0].id, kieu: 'xu_ly', vai: 'cskh', noiDung: 'Thay lõi' }))
    expect(themMoc).toHaveBeenCalledWith(expect.objectContaining({ reportId: LAN[1].id, noiDung: 'Hướng dẫn khách' }))
    expect(vi.mocked(themMoc).mock.calls[0][0]).not.toHaveProperty('nguoi')
    expect(Math.abs(Date.parse(vi.mocked(themMoc).mock.calls[0][0].luc) - Date.now())).toBeLessThan(60_000)
    expect(suaLanLoiMd).not.toHaveBeenCalled()
    expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id, { dongLan: true })
    expect(onHuy).not.toHaveBeenCalled()
  })

  test('RPC báo thiếu (lần mới chen vào) → đọc lại, ô lần 3, hộp ở lại; ghi tiếp → đóng, mốc lần 1 không ghi lại', async () => {
    const user = userEvent.setup()
    vi.mocked(doiTrangThai).mockResolvedValueOnce({ ok: false, error: 'Còn lần lỗi chưa ghi xử lý: 3' })
    vi.mocked(lanKhiDong).mockResolvedValueOnce({ thieu: [{ id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', lan: 3, khachBao: null }], conMo: 1 })
    const { onXong } = hop({ thieu: LAN.slice(0, 1), conMo: 1 })
    await user.type(await screen.findByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Thay lõi')
    await user.click(screen.getByRole('button', { name: 'Đóng ticket' }))
    expect(await screen.findByText(/Vừa có lần lỗi mới chưa ghi xử lý/)).toBeTruthy()
    expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id, { dongLan: true })
    expect(lanKhiDong).toHaveBeenCalledWith('TK-1')
    expect(screen.queryByRole('textbox', { name: /Cách xử lý lần 1/ })).toBeNull()
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 3/ }), 'Vệ sinh')
    await user.click(screen.getByRole('button', { name: 'Đóng ticket' }))
    await waitFor(() => expect(onXong).toHaveBeenCalledTimes(1))
    expect(themMoc).toHaveBeenLastCalledWith(expect.objectContaining({ reportId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', noiDung: 'Vệ sinh' }))
    expect(themMoc).toHaveBeenCalledTimes(2)
  })

  test('không còn lần mở → vẫn gửi dongLan (RPC chỉ đóng lần chờ / đang xử lý — kể cả lần vừa tạo)', async () => {
    const user = userEvent.setup()
    const { onXong } = hop({ thieu: LAN.slice(0, 1), conMo: 0 })
    await user.type(await screen.findByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Thay lõi')
    await user.click(screen.getByRole('button', { name: 'Đóng ticket' }))
    await waitFor(() => expect(onXong).toHaveBeenCalled())
    expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id, { dongLan: true })
  })

  test('ticket chưa có lần lỗi → ô "Cách xử lý lần 1"; bấm → tạo lần 1 (khách báo, ngày, máy) + mốc xử lý; lỗi rồi bấm lại không tạo trùng lần lẫn mốc', async () => {
    const user = userEvent.setup()
    vi.mocked(doiTrangThai).mockResolvedValueOnce({ ok: false, error: 'mất mạng' })
    const { onXong } = hop({ thieu: [{ id: null, lan: 1, khachBao: 'Máy rò', ngay: '2026-11-20', serial: 'SN-1' }], conMo: 0 })
    expect(await screen.findByText('Ticket chưa có lần lỗi nào — ghi cách xử lý lần 1 trước khi đóng.')).toBeTruthy()
    await user.type(screen.getByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Siết khớp')
    await user.click(screen.getByRole('button', { name: 'Đóng ticket' }))
    expect(await screen.findByText('mất mạng')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Đóng ticket' }))
    await waitFor(() => expect(onXong).toHaveBeenCalled())
    expect(themLanLoiMd).toHaveBeenCalledTimes(1)
    expect(themLanLoiMd).toHaveBeenCalledWith('TK-1', { customer_said: 'Máy rò', reported_on: '2026-11-20', serial: 'SN-1' })
    expect(themMoc).toHaveBeenCalledTimes(1)
    expect(themMoc).toHaveBeenCalledWith(expect.objectContaining({ reportId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', kieu: 'xu_ly', noiDung: 'Siết khớp' }))
    expect(suaLanLoiMd).not.toHaveBeenCalled()
  })

  test('bấm Huỷ → onHuy, không gọi action nào', async () => {
    const user = userEvent.setup()
    const { onXong, onHuy } = hop({ thieu: LAN, conMo: 2 })
    await user.type(await screen.findByRole('textbox', { name: /Cách xử lý lần 1/ }), 'Thay lõi')
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onHuy).toHaveBeenCalledTimes(1)
    expect(onXong).not.toHaveBeenCalled()
    expect(suaLanLoiMd).not.toHaveBeenCalled()
    expect(doiTrangThai).not.toHaveBeenCalled()
  })
})

describe('OTrangThai — chọn option nhóm Done đi qua kiểm đóng', () => {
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
    vi.mocked(lanKhiDong).mockResolvedValue({ thieu: LAN.slice(1), conMo: 1 })
    await chonDaSuaXong(user)
    expect(await screen.findByRole('alertdialog', { name: /Đóng ticket TK-1/ })).toBeTruthy()
    expect(lanKhiDong).toHaveBeenCalledWith('TK-1')
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(doiTrangThai).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Sửa trạng thái TK-1' }).textContent).toContain('Mới tiếp nhận')
  })
  test('đủ xử lý nhưng còn lần mở → không mở hộp, đóng thẳng kèm dongLan', async () => {
    const user = userEvent.setup()
    vi.mocked(lanKhiDong).mockResolvedValue({ thieu: [], conMo: 1 })
    await chonDaSuaXong(user)
    await waitFor(() => expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id, { dongLan: true }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
  test('đủ xử lý, không còn lần mở → đóng thẳng, không mở hộp', async () => {
    const user = userEvent.setup()
    await chonDaSuaXong(user)
    await waitFor(() => expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[1].id))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
  test('đổi option TRONG nhóm Done (Đã sửa xong → Đã đổi máy) → không hỏi, không kiểm (không phải đóng ticket)', async () => {
    const user = userEvent.setup()
    vi.mocked(lanKhiDong).mockResolvedValue({ thieu: LAN, conMo: 2 })
    render(<DsRoot><OTrangThai t={{ ticket_code: 'TK-1', state: 'Done', trang_thai: DS[1] }} ds={DS} /></DsRoot>)
    await user.click(screen.getByRole('button', { name: 'Sửa trạng thái TK-1' }))
    const nhom = await screen.findByRole('menuitem', { name: 'Đã xong' })
    nhom.focus()
    await user.keyboard('{ArrowRight}')
    await user.click(await screen.findByRole('menuitemradio', { name: 'Đã đổi máy' }))
    await waitFor(() => expect(doiTrangThai).toHaveBeenCalledWith('TK-1', DS[2].id))
    expect(lanKhiDong).not.toHaveBeenCalled()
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
    expect(lanKhiDong).not.toHaveBeenCalled()
  })
})

describe('goiYDong + dải gợi ý', () => {
  test('theo luật mốc (lyDoChuaDong): Open + mọi lần đã có mốc xử lý (≥1 lần cần xử lý) → true; còn lý do / toàn không lỗi / đã đóng → false', () => {
    // Trạng thái từng lần (chờ / đang xử lý) KHÔNG còn quyết định — chỉ còn 'khong_loi'.
    expect(goiYDong([{ status: 'cho_xu_ly' }, { status: 'khong_loi' }], null, 'Open')).toBe(true)
    expect(goiYDong([{ status: 'cho_xu_ly' }], 'Lần 1 chưa có mốc xử lý của CSKH/KT.', 'Open')).toBe(false)
    expect(goiYDong([], 'Chưa có lần lỗi nào ghi xử lý.', 'Open')).toBe(false)
    expect(goiYDong([{ status: 'khong_loi' }, { status: 'khong_loi' }], null, 'Open')).toBe(false)
    expect(goiYDong([{ status: 'da_xu_ly' }], null, 'Done')).toBe(false)
  })
  test('dải gợi ý ẩn với ticket người dùng vừa mở lại trong phiên (tới khi tải lại trang)', () => {
    const { unmount } = render(<DsRoot><GoiYDongTicket ma="TK-7" ds={DS} /></DsRoot>)
    expect(screen.getByText('Mọi lần lỗi đã xử lý — đóng ticket?')).toBeTruthy()
    unmount()
    moLaiTrongPhien.add('TK-7')
    render(<DsRoot><GoiYDongTicket ma="TK-7" ds={DS} /></DsRoot>)
    expect(screen.queryByText('Mọi lần lỗi đã xử lý — đóng ticket?')).toBeNull()
    moLaiTrongPhien.delete('TK-7')
  })
})

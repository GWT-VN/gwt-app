// @vitest-environment jsdom
// Dòng thời gian lần lỗi thật (phương án A, CEO 30/11): trục = từng lần (cũ → mới từ trên xuống), lần cũ gập phía trên; nhãn "Lần N" không ngày;
// mốc "người · việc · ngày giờ" cũ → mới; ô thêm mốc ở lần mới nhất (gọi themMoc); Việc tiếp ghim → tick (xongViec);
// "Bắt đầu Lần N+1" (taoLan); KHÔNG còn trạng thái nhỏ từng lần.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { LanMoc, MocLoi } from '@/lib/loi/moc'

const { themMoc, xongViec, xoaLanLoiMd } = vi.hoisted(() => ({
  themMoc: vi.fn(async () => ({ ok: true, id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' })),
  xongViec: vi.fn(async () => ({ ok: true })),
  xoaLanLoiMd: vi.fn(async () => ({ ok: true })),
}))
vi.mock('@/app/ticket/lan-loi-md-actions', () => ({ themMoc, xongViec, xoaLanLoiMd }))
vi.mock('@/components/ui/sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn() } }))

import { DsRoot } from '@/components/ui/ds-root'
import { DongThoiGianLoi } from './DongThoiGianLoi'

const MA = 'TK-DEMO-142'
const rid = (so: number) => `${so}0000000-0000-4000-8000-000000000000`
const LAN: LanMoc[] = [1, 2, 3].map((so) => ({ id: rid(so), so }))
const m = (id: string, lan: number, kieu: MocLoi['kieu'], luc: string, p: Partial<MocLoi> = {}): MocLoi => ({
  id,
  lan,
  reportId: rid(lan),
  kieu,
  vai: kieu === 'khach_bao' || kieu === 'gop_khach' ? 'khach' : 'cskh',
  nguoi: kieu === 'xu_ly' || kieu === 'viec' ? 'Lan' : null,
  noiDung: `nd ${id}`,
  luc,
  xongLuc: null,
  ...p,
})
const MOC = [
  m('g1', 1, 'gop_khach', '2025-03-04'),
  m('g2', 1, 'gop_xu_ly', '2025-03-04'),
  m('a2', 2, 'xu_ly', '2026-02-11T08:00:00Z'),
  m('b3', 3, 'xu_ly', '2026-11-13T02:40:00Z', { vai: 'kt', nguoi: 'Phong' }),
  m('a3', 3, 'khach_bao', '2026-11-13T02:15:00Z'),
  m('v3', 3, 'viec', '2026-11-13T03:00:00Z', { noiDung: 'Gửi khách lưu ý sử dụng' }),
]
const NGUOI = { ds: [{ gt: 'lan@gwt.test', nhan: 'Lan', anMa: true as const }], toi: 'lan@gwt.test' }
const taoLan = vi.fn(async () => ({ ok: true as const, id: rid(4), report_no: 4 }))
const onDoi = vi.fn()

const ve = (lan = LAN, moc = MOC) =>
  render(
    <DsRoot theme="light">
      <DongThoiGianLoi ma={MA} lan={lan} moc={moc} nguoi={NGUOI} taoLan={taoLan} onDoi={onDoi} />
    </DsRoot>,
  )
const soLan = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[data-lan]')].map((e) => Number(e.dataset.lan))

beforeEach(() => {
  themMoc.mockClear()
  xongViec.mockClear()
  taoLan.mockClear()
  onDoi.mockClear()
})

test('lần mới nhất mở, lần cũ gập + "Hiện 2 lần cũ hơn"; nhãn "Lần N" không ngày; mốc cũ → mới; không badge trạng thái lần', () => {
  const { container } = ve()
  expect(soLan(container)).toEqual([3])
  expect(container.querySelector('[data-slot=timeline-item] b')?.textContent).toBe('Lần 3')
  const ds = within(screen.getByRole('list', { name: 'Mốc trao đổi lần 3' })).getAllByRole('listitem')
  expect(ds.map((x) => x.dataset.vai)).toEqual(['khach', 'kt'])
  expect(ds[0].textContent).toContain('Khách')
  expect(ds[0].textContent).toContain('13/11 09:15')
  expect(ds[1].textContent).toContain('Phong')
  expect(ds[1].textContent).toContain('KT')
  // Việc tiếp chưa xong: ghim, không nằm trên dòng.
  expect(ds.some((x) => x.textContent?.includes('Gửi khách lưu ý sử dụng'))).toBe(false)
  expect(screen.getByRole('checkbox', { name: 'Gửi khách lưu ý sử dụng' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: /Hiện 2 lần cũ hơn/ }))
  expect(soLan(container)).toEqual([1, 2, 3])
  // Lần 1 = dữ liệu cũ → nhãn "Dữ liệu cũ", 2 mốc gộp.
  expect(screen.getByText('Dữ liệu cũ')).toBeTruthy()
  expect(screen.getByText('nd g1')).toBeTruthy()
  expect(screen.getByText('nd g2')).toBeTruthy()
  for (const chu of ['Chờ xử lý', 'Đang xử lý', 'Đã xử lý', 'Không lỗi']) expect(container.textContent).not.toContain(chu)
})

test('đọc từ trên xuống (CEO 30/11): ô "Thêm mốc" nằm SAU mốc mới nhất của lần, không ở đầu lần', () => {
  ve()
  const ds = within(screen.getByRole('list', { name: 'Mốc trao đổi lần 3' })).getAllByRole('listitem')
  const nut = screen.getByRole('button', { name: 'Thêm mốc vào Lần 3' })
  expect(ds.at(-1)!.compareDocumentPosition(nut) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

test('thêm mốc: mở ô (Ai = Khách sẵn), gửi → themMoc(lần mới nhất, khach_bao, khach, không người); mốc mới lên dòng, ô vẫn mở; Esc gập', async () => {
  ve()
  fireEvent.click(screen.getByRole('button', { name: 'Thêm mốc vào Lần 3' }))
  expect(screen.getByRole('combobox', { name: /Ai/ }).textContent).toContain('Khách')
  fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung mốc' }), { target: { value: 'Khách báo hết mùi.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  await waitFor(() => expect(themMoc).toHaveBeenCalledTimes(1))
  expect(themMoc).toHaveBeenCalledWith(
    expect.objectContaining({ ma: MA, reportId: rid(3), kieu: 'khach_bao', vai: 'khach', nguoi: null, noiDung: 'Khách báo hết mùi.' }),
  )
  expect(await screen.findByText('Khách báo hết mùi.')).toBeTruthy()
  expect(screen.getByRole('textbox', { name: 'Nội dung mốc' })).toBeTruthy()
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Nội dung mốc' }), { key: 'Escape' })
  expect(screen.queryByRole('textbox', { name: 'Nội dung mốc' })).toBeNull()
  expect(document.activeElement?.textContent).toContain('Thêm mốc vào Lần 3')
})

test('Việc tiếp: tick → xongViec(id, mã), rời ghim, vào dòng thời gian', async () => {
  ve()
  fireEvent.click(screen.getByRole('checkbox', { name: 'Gửi khách lưu ý sử dụng' }))
  await waitFor(() => expect(xongViec).toHaveBeenCalledWith('v3', MA))
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Gửi khách lưu ý sử dụng' })).toBeNull())
  expect(within(screen.getByRole('list', { name: 'Mốc trao đổi lần 3' })).getByText('Gửi khách lưu ý sử dụng')).toBeTruthy()
})

test('Bắt đầu Lần 4 → taoLan(false); Lần 4 xuống cuối, chưa có mốc, ô thêm mốc gắn Lần 4', async () => {
  const { container } = ve()
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu Lần 4' }))
  await waitFor(() => expect(taoLan).toHaveBeenCalledWith(false))
  await waitFor(() => expect(soLan(container).at(-1)).toBe(4))
  // Làm mới phần server (tiêu đề "Các lần lỗi · N") — không F5.
  expect(onDoi).toHaveBeenCalledTimes(1)
  expect(screen.getByText('Chưa có mốc nào.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Thêm mốc vào Lần 4' })).toBeTruthy()
})

test('ticket chưa có lần ở MD (lần 1 ảo): mốc đầu → taoLan(true) rồi themMoc vào lần vừa tạo', async () => {
  taoLan.mockResolvedValueOnce({ ok: true, id: rid(1), report_no: 1 })
  ve([{ id: null, so: 1 }], [m('g1', 1, 'gop_khach', '2026-11-20', { reportId: '' })])
  fireEvent.click(screen.getByRole('button', { name: 'Thêm mốc vào Lần 1' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Nội dung mốc' }), { target: { value: 'Gọi lại' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  await waitFor(() => expect(themMoc).toHaveBeenCalledWith(expect.objectContaining({ reportId: rid(1) })))
  expect(taoLan).toHaveBeenCalledWith(true)
})

test('lần trống: không cho "Bắt đầu lần mới", có "Xoá Lần N" (từ Lần 2) → xoaLanLoiMd, lần trước thành mới nhất, focus về "Thêm mốc"', async () => {
  const { container } = ve()
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu Lần 4' }))
  await screen.findByRole('button', { name: 'Xoá Lần 4' })
  expect(screen.queryByRole('button', { name: 'Bắt đầu Lần 5' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Xoá Lần 4' }))
  await waitFor(() => expect(xoaLanLoiMd).toHaveBeenCalledWith(rid(4), MA))
  await waitFor(() => expect(soLan(container).at(-1)).toBe(3))
  expect(screen.getByRole('button', { name: 'Bắt đầu Lần 4' })).toBeTruthy()
  await waitFor(() => expect(document.activeElement?.textContent).toContain('Thêm mốc vào Lần 3'))
  // Lần 1 trống (ticket chỉ một lần) → không có nút xoá.
  ve([{ id: rid(1), so: 1 }], [])
  expect(screen.queryByRole('button', { name: /Xoá Lần/ })).toBeNull()
})

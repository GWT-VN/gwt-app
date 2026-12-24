// @vitest-environment jsdom
// Thẻ Nhật ký hồ sơ khách (phương án B, không segment lọc — CEO 03/12): ghim / bỏ ghim, nhóm tháng mới → cũ, thêm ghi chú.
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'
import { DsRoot } from '@/components/ui/ds-root'
import type { BaoTriHoSo, GhiChuKH, MayHoSo } from './HoSoKhach'
import { NhatKyKhach } from './NhatKyKhach'
import type { GhiChuTicket } from './ho-so-nguon'

const { addTicketNote, updateTicketNote, tep } = vi.hoisted(() => ({
  addTicketNote: vi.fn(async () => ({ ok: true as const })),
  updateTicketNote: vi.fn(async () => ({ ok: true as const })),
  tep: {
    capLinkTaiLen: vi.fn(async () => ({ ok: true as const, links: [{ duong_dan: 'T1/a.png', url: 'http://kho/ky' }] })),
    themNhatKyKemTep: vi.fn(async () => ({ ok: true as const })),
    xoaNhatKy: vi.fn(async () => ({ ok: true as const })),
    xoaTepNhatKy: vi.fn(async () => ({ ok: true as const })),
  },
}))
vi.mock('@/app/actions', () => ({ addTicketNote, updateTicketNote }))
vi.mock('@/app/ticket/tep-actions', () => tep)

const GHI_CHU: GhiChuKH[] = [
  { id: 'a', nguon: 'pancake', ai: 'Phong', luc: '2025-11-25T02:00:00Z', noiDung: 'Khách để lại SĐT' },
  { id: 'b', nguon: 'ai', ai: 'Trợ lý AI', luc: '2026-11-25T10:00:00Z', tuDau: '14 tin', noiDung: 'Hỏi máy âm tủ' },
  { id: 'c', nguon: 'tay', ai: 'Lan', luc: '2026-12-02T03:00:00Z', noiDung: 'Hẹn lắp' },
]
const TICKET = [{ ticket_code: 'T1', created_at: '2026-10-05T02:00:00Z', cs_ten: 'Lan', ticket_type: 'Sửa chữa' } as Ticket]
const MAY: MayHoSo[] = [{ serial: 'S1', product_name: 'CTS20', internal_code: 'CTS20', warranty_activated: true, warranty_full_end: null, install_date: '2026-11-01' }]
const BAO_TRI: BaoTriHoSo[] = [{ id: 'v1', lan: 2, ngay: '2026-10-20', xong: '2026-10-20', boMay: 'thay lõi 1–3' }]

const ve = () =>
  render(
    <DsRoot theme="light">
      <NhatKyKhach tickets={TICKET} may={MAY} baoTri={BAO_TRI} ghiChu={GHI_CHU} />
    </DsRoot>,
  )
const the = () => document.querySelector<HTMLElement>('[data-module=nhat-ky]')!
/** Thứ tự nhãn nhóm + mục (mục = NỘI DUNG mốc đậm đầu dòng; người làm + giờ để sau — CEO 04/12). */
const thuTu = () =>
  [...the().querySelectorAll('[data-slot=timeline-day], [data-slot=timeline-item] b')].map((x) => x.textContent)
test('không còn segment lọc; nhóm theo tháng mới → cũ', () => {
  ve()
  expect(screen.queryByRole('tablist')).toBeNull()
  expect(thuTu()).toEqual([
    'Tháng 12/2026', 'Ghi chú',
    'Tháng 11/2026', 'Tóm tắt hội thoại Pancake · 14 tin', 'Lắp máy CTS20 · S1',
    'Tháng 10/2026', 'Bảo trì lần 2 · thay lõi 1–3', 'Tạo ticket T1 · Sửa chữa',
    'Tháng 11/2025', 'Nhắn qua Pancake',
  ])
  // Nội dung trước, người làm rồi giờ sau.
  const dau = [...the().querySelectorAll('[data-slot=timeline-item] > div:first-of-type')].map((x) => x.textContent)
  expect(dau).toContain('Tạo ticket T1 · Sửa chữa·Lan·05/10 09:00')
  expect(dau.find((x) => x?.startsWith('Nhắn qua Pancake'))).toMatch(/^Nhắn qua Pancake·Phong·25\/11/)
  // Dòng đầu có NGÀY (nhóm tháng → giờ thôi là thiếu); lắp máy chỉ có ngày.
  expect(the().querySelector('time[datetime="2026-11-01"]')!.textContent).toBe('01/11')
})

test('ghim → lên nhóm "Đã ghim" đầu danh sách; bỏ ghim → về lại tháng', () => {
  ve()
  expect(screen.queryByText('Đã ghim')).toBeNull()
  // Chỉ mục có nội dung (ghi chú / AI) mới ghim được.
  expect(screen.getAllByRole('button', { name: 'Ghim lên đầu' }).length).toBe(3)
  const cuoi = screen.getAllByRole('button', { name: 'Ghim lên đầu' }).at(-1)!
  fireEvent.click(cuoi)
  expect(thuTu().slice(0, 3)).toEqual(['Đã ghim', 'Nhắn qua Pancake', 'Tháng 12/2026'])
  expect(screen.queryByText('Tháng 11/2025')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Bỏ ghim' }))
  expect(screen.queryByText('Đã ghim')).toBeNull()
  expect(thuTu().slice(-2)).toEqual(['Tháng 11/2025', 'Nhắn qua Pancake'])
})

test('Thêm nhật ký: gửi → mục mới đầu tháng của nó, ô viết gập', () => {
  ve()
  fireEvent.click(screen.getByRole('button', { name: 'Thêm nhật ký' }))
  const o = screen.getByRole('textbox', { name: 'Viết ghi chú' })
  expect(document.activeElement).toBe(o)
  // Đang mở → nút đổi thành "Đóng"; bấm Đóng gập ô viết, nút về "Thêm nhật ký".
  fireEvent.click(screen.getByRole('button', { name: 'Đóng' }))
  expect(screen.queryByRole('textbox', { name: 'Viết ghi chú' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Thêm nhật ký' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Viết ghi chú' }), { target: { value: 'Khách hẹn thứ Hai' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  expect(screen.queryByRole('textbox', { name: 'Viết ghi chú' })).toBeNull()
  expect(the().querySelector('[data-slot=timeline-item]')!.textContent).toContain('Khách hẹn thứ Hai')
  expect(the().querySelectorAll('[data-slot=timeline-item]').length).toBe(7)
})

// CEO 07/12: tab Nhật ký của chi tiết ticket = nhật ký khách LỌC theo ticket; ghi chú gõ ở đó lưu ticket_note.
const GHI_CHU_TK: GhiChuTicket[] = [
  { id: 'n1', ticketCode: 'T1', ai: 'Mai', luc: '2026-10-06T02:00:00Z', noiDung: 'Đã gọi khách' },
  { id: 'n2', ticketCode: 'T2', ai: 'Mai', luc: '2026-10-07T02:00:00Z', noiDung: 'Ticket khác' },
]

test('hồ sơ khách: ghi chú ticket gộp vào nhật ký, gắn mã', () => {
  render(
    <DsRoot theme="light">
      <NhatKyKhach tickets={TICKET} may={MAY} baoTri={BAO_TRI} ghiChu={GHI_CHU} ghiChuTicket={GHI_CHU_TK} />
    </DsRoot>,
  )
  expect(screen.getByText('Ghi chú · T1')).toBeTruthy()
  expect(screen.getByText('Ghi chú · T2')).toBeTruthy()
})

test('chế độ ticket: chỉ mốc của ticket đó, không đầu thẻ; gửi ghi chú → addTicketNote', async () => {
  render(
    <DsRoot theme="light">
      <NhatKyKhach tickets={TICKET} may={MAY} baoTri={BAO_TRI} ghiChu={GHI_CHU} ghiChuTicket={GHI_CHU_TK} ticket="T1" demo={false} />
    </DsRoot>,
  )
  const ds = screen.getByRole('list', { name: 'Nhật ký T1' })
  expect(ds.textContent).toContain('Đã gọi khách')
  expect(ds.textContent).toContain('Tạo ticket T1')
  expect(ds.textContent).not.toContain('Ticket khác') // ghi chú T2
  expect(ds.textContent).not.toContain('Hẹn lắp') // ghi chú mức khách
  expect(ds.textContent).not.toContain('Lắp máy')
  expect(document.querySelector('[data-module=nhat-ky]')).toBeNull()
  // Ô viết mở sẵn, không nút bật/tắt (CEO 07/12).
  expect(screen.queryByRole('button', { name: /Thêm nhật ký|Đóng/ })).toBeNull()
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Hẹn KTV thứ 5' } })
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', ctrlKey: true })
  await waitFor(() => expect(addTicketNote).toHaveBeenCalledWith('T1', 'Hẹn KTV thứ 5', expect.any(String)))
})

// 24/12: đính tệp, sửa, xoá ghi chú ticket (nối lại phần app cũ có). Bên gọi đọc lại DB qua onDaGhi.
const veThat = (g: Partial<GhiChuTicket> = {}, p: { choGhi?: boolean } = {}) => {
  const onDaGhi = vi.fn(async () => {})
  render(
    <DsRoot theme="light">
      <NhatKyKhach tickets={TICKET} may={[]} baoTri={[]} ghiChu={[]} ghiChuTicket={[{ ...GHI_CHU_TK[0], ...g }]} ticket="T1" demo={false} onDaGhi={onDaGhi} {...p} />
    </DsRoot>,
  )
  return onDaGhi
}
const moMenu = (muc: string) => {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Thao tác ghi chú' }), { key: 'Enter' })
  fireEvent.click(screen.getByRole('menuitem', { name: muc }))
}

test('gửi kèm tệp: tải lên link ký sẵn rồi mới ghi; tải hỏng → không ghi, giữ chữ + báo lỗi', async () => {
  const f = new File(['x'], 'a.png', { type: 'image/png' })
  const tai = vi.fn(async () => ({ ok: false }) as Response)
  vi.stubGlobal('fetch', tai)
  const onDaGhi = veThat()
  fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [f] } })
  fireEvent.change(screen.getByRole('textbox', { name: 'Viết ghi chú' }), { target: { value: 'Ảnh máy' } })
  fireEvent.click(screen.getByRole('button', { name: 'Gửi' }))
  await screen.findByText(/Tải "a.png" chưa xong/)
  expect(tep.themNhatKyKemTep).not.toHaveBeenCalled()
  expect((screen.getByRole('textbox', { name: 'Viết ghi chú' }) as HTMLTextAreaElement).value).toBe('Ảnh máy')
  tai.mockResolvedValue({ ok: true } as Response)
  fireEvent.click(screen.getByRole('button', { name: 'Gửi lại' }))
  await waitFor(() => expect(onDaGhi).toHaveBeenCalledOnce())
  expect(tai).toHaveBeenLastCalledWith('http://kho/ky', expect.objectContaining({ method: 'PUT', body: f }))
  expect(tep.themNhatKyKemTep).toHaveBeenCalledWith('T1', 'Ảnh máy', expect.any(String), [{ ten: 'a.png', loai: 'image/png', kich_thuoc: 1, duong_dan: 'T1/a.png' }])
  vi.unstubAllGlobals()
})

test('sửa ghi chú: chỉ đổi chữ thì không gửi lại thời điểm', async () => {
  const onDaGhi = veThat()
  moMenu('Sửa')
  fireEvent.change(await screen.findByRole('textbox', { name: 'Sửa ghi chú' }), { target: { value: 'Đã gọi lại' } })
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Sửa ghi chú' }), { key: 'Enter', ctrlKey: true })
  await waitFor(() => expect(updateTicketNote).toHaveBeenCalledWith('n1', 'T1', { noi_dung: 'Đã gọi lại' }))
  await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Sửa ghi chú' })).toBeNull())
  expect(onDaGhi).toHaveBeenCalledOnce()
})

test('xoá ghi chú: hỏi trước, nói số tệp mất theo', async () => {
  const onDaGhi = veThat({ tep: [{ id: 'f1', note_id: 'n1', ten: 'a.pdf', loai: 'application/pdf', kich_thuoc: 10, url: 'http://kho/a' }] })
  moMenu('Xoá')
  expect(tep.xoaNhatKy).not.toHaveBeenCalled()
  await screen.findByText('Xoá ghi chú này và 1 tệp đính kèm?')
  fireEvent.click(screen.getByRole('button', { name: 'Xoá ghi chú' }))
  await waitFor(() => expect(tep.xoaNhatKy).toHaveBeenCalledWith('n1', 'T1'))
  await waitFor(() => expect(onDaGhi).toHaveBeenCalledOnce())
})

test('bấm tệp → khung xem trong app: ← / → vòng qua các tệp có link, tệp mất link không tính', async () => {
  const t = (id: string, ten: string, loai: string, url: string | null) => ({ id, note_id: 'n1', ten, loai, kich_thuoc: 10, url })
  veThat({ tep: [t('1', 'a.jpg', 'image/jpeg', 'http://kho/a'), t('2', 'mat.jpg', 'image/jpeg', null), t('3', 'b.mp4', 'video/mp4', 'http://kho/b'), t('4', 'c.pdf', 'application/pdf', 'http://kho/c')] })
  fireEvent.click(screen.getByRole('button', { name: 'Xem a.jpg' }))
  const hop = await screen.findByRole('dialog', { name: 'a.jpg' })
  expect(hop.textContent).toContain('Tệp 1 / 3')
  fireEvent.keyDown(hop, { key: 'ArrowRight' })
  await screen.findByRole('dialog', { name: 'b.mp4' })
  // Trong video, ← / → là tua của trình duyệt.
  fireEvent.keyDown(hop.querySelector('video')!, { key: 'ArrowRight' })
  expect(screen.getByRole('dialog', { name: 'b.mp4' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Tệp sau (→)' }))
  expect((await screen.findByRole('dialog', { name: 'c.pdf' })).querySelector('iframe')?.getAttribute('src')).toBe('http://kho/c')
  fireEvent.keyDown(hop, { key: 'ArrowRight' })
  fireEvent.error((await screen.findByRole('dialog', { name: 'a.jpg' })).querySelector('img')!)
  expect(screen.getByRole('alert').textContent).toContain('Không hiện được tệp này')
  expect(screen.getByRole('link', { name: 'Mở tab mới' }).getAttribute('href')).toBe('http://kho/a')
})

test('không quyền ghi → xem được, không có menu sửa / xoá', () => {
  veThat({}, { choGhi: false })
  expect(screen.getByText('Đã gọi khách')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Thao tác ghi chú' })).toBeNull()
})

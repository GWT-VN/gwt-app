// @vitest-environment jsdom
// Thuộc tính ở Xem nhanh ticket = các CỘT của bảng, ĐÚNG thứ tự bảng đang xem; cột ẩn xếp sau; Mã không lặp; Kỹ thuật ngay
// sau Phụ trách (CEO 07/12 "thứ tự các trường cũng phải có nguyên tắc khi chuyển về dạng view side").
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'

vi.mock('@/app/actions', () => ({}))
vi.mock('@/app/work/actions', () => ({}))
vi.mock('@/app/ticket/loi-actions', () => ({}))
vi.mock('@/app/ticket/trang-thai-actions', () => ({}))
vi.mock('./sua-ticket', () => ({}))
vi.mock('./the-tab', () => ({}))
vi.mock('@/components/ui/sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn(), dangChay: vi.fn(), dong: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/ticket',
  useSearchParams: () => new URLSearchParams(''),
}))

import { DsRoot } from '@/components/ui/ds-root'
import { ThuocTinh, TuyChinhThuocTinh } from './xem-nhanh-f'

const T = { ticket_code: 'TK-1', customer_name: 'Khách A', state: 'Open', created_at: '2026-12-01T02:00:00Z' } as unknown as Ticket

const nhan = (thuTuCot?: string[], anCot?: string[]) => {
  const { container } = render(
    <DsRoot theme="light">
      <ThuocTinh t={T as never} nhanVien={[]} loai={[]} luu={null} thuTuCot={thuTuCot} anCot={anCot} />
    </DsRoot>,
  )
  const ds = (sel: string) => [...container.querySelectorAll(sel)].map((r) => r.textContent)
  return { tat: ds('[data-slot="props"] dt'), an: ds('[data-slot="props-an"] > dt') }
}

test('mặc định = thứ tự bảng: cột hiện trước, cột ẩn sẵn sau; không dòng Mã / Máy (nằm ở nhãn trên tiêu đề) / Loại lỗi (= tiêu đề); Kỹ thuật sau Phụ trách', () => {
  expect(nhan().tat).toEqual(['Khách', 'Bảo hành', 'Trạng thái', 'Phụ trách', 'Kỹ thuật', 'Loại', 'Tỉnh/TP', 'Ngày tạo'])
})

test('theo bảng đang xem: đổi thứ tự / ẩn cột ở bảng → panel đổi theo', () => {
  expect(nhan(['tt', 'khach', 'ma', 'cs', 'may'], ['khach']).tat).toEqual(['Trạng thái', 'Phụ trách', 'Kỹ thuật', 'Khách'])
})

// CEO 07/12 "ẩn các phần thiếu quan trọng khi mở side view… hiển thị đến đoạn dev thôi": cột ẩn của bảng nằm trong nhóm
// `props-an` — thẻ hẹp ẩn, mở toàn màn (aside[data-rong]) mới hiện.
test('cột ẩn gom vào nhóm props-an (thẻ hẹp ẩn, toàn màn mới hiện)', () => {
  expect(nhan().an).toEqual(['Loại', 'Tỉnh/TP', 'Ngày tạo'])
  expect(nhan(['tt', 'cs'], []).an).toEqual([])
})

// CEO 07/12 "Ko có nút xem thêm ngay ở sidebar à": nút "N thuộc tính nữa" mở nhóm ẩn tại chỗ (aria-expanded).
test('nút "3 thuộc tính nữa" mở / thu nhóm ẩn tại chỗ', () => {
  render(
    <DsRoot theme="light">
      <ThuocTinh t={T as never} nhanVien={[]} loai={[]} luu={null} />
    </DsRoot>,
  )
  const nut = screen.getByRole('button', { name: '3 thuộc tính nữa' })
  expect(nut.getAttribute('aria-expanded')).toBe('false')
  const nhom = document.getElementById(nut.getAttribute('aria-controls')!)!
  expect(nhom.className).toContain('hidden')
  fireEvent.click(nut)
  expect(nut.getAttribute('aria-expanded')).toBe('true')
  expect(nut.textContent).toBe('Ẩn bớt')
  expect(nhom.className).not.toMatch(/(^| )hidden( |$)/)
})

// CEO 07/12 "nút chọn property được quyền ẩn và hiện… kéo thả vị trí ở trong sidebar cũng ảnh hưởng vị trí ở bảng":
// "Tuỳ chỉnh" (đầu thẻ — CEO "cho lên trên") mở CotHienThi (DS) nối thẳng state cột của bảng.
test('Tuỳ chỉnh thuộc tính: bấm mắt → gọi onAn của bảng', () => {
  const onAn = vi.fn()
  render(
    <DsRoot theme="light">
      <TuyChinhThuocTinh quanLyCot={{ onAn, onDoiCho: vi.fn() }} />
    </DsRoot>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chỉnh thuộc tính' }))
  const khung = screen.getByRole('dialog', { name: 'Tuỳ chỉnh thuộc tính' })
  fireEvent.click(within(khung).getByRole('button', { name: 'Ẩn Khách' }))
  expect(onAn).toHaveBeenCalledWith(['loai', 'tinh', 'tao', 'khach'])
})

// 24/12: trang ticket có dòng CS theo dõi (lưu theo id trong danh sách); người đã rời danh sách vẫn hiện tên, không chọn lại được.
test('CS theo dõi: đứng sau Kỹ thuật, chọn người → onLuu(id); người đã nghỉ vẫn hiện tên', async () => {
  const onLuu = vi.fn(async () => {})
  const ds = [
    { id: 'a', ten: 'Mai', hoat_dong: true },
    { id: 'b', ten: 'Lan', hoat_dong: true },
    { id: 'c', ten: 'Cũ', hoat_dong: false },
  ]
  const { container } = render(
    <DsRoot theme="light">
      <ThuocTinh t={T as never} nhanVien={[]} loai={[]} luu={null} csTheoDoi={{ ten: 'Cũ', ds, onLuu }} />
    </DsRoot>,
  )
  const dt = [...container.querySelectorAll('[data-slot="props"] dt')].map((r) => r.textContent)
  expect(dt.slice(dt.indexOf('Kỹ thuật'), dt.indexOf('Kỹ thuật') + 2)).toEqual(['Kỹ thuật', 'CS theo dõi'])
  const o = screen.getByRole('button', { name: /CS theo dõi TK-1/ })
  expect(o.textContent).toContain('Cũ')
  fireEvent.click(o)
  fireEvent.click(await screen.findByRole('option', { name: /Lan/ }))
  expect(onLuu).toHaveBeenCalledWith('b')
})

// 29/12 (gộp main): ghi chú tự do của ticket (tickets.note). Có chữ → dòng hiện sẵn; trống → gập cùng "N thuộc tính nữa".
const ghiChu = (value: string | null, onLuu: ((v: string) => Promise<void>) | null) =>
  render(
    <DsRoot theme="light">
      <ThuocTinh t={T as never} nhanVien={[]} loai={[]} luu={null} ghiChu={{ value, onLuu }} />
    </DsRoot>,
  ).container
const nhanAn = (c: HTMLElement) => [...c.querySelectorAll('[data-slot="props-an"] > dt')].map((r) => r.textContent)

test('ghi chú: có chữ → hiện sẵn, sửa rồi rời ô mới lưu, không đổi thì không lưu', async () => {
  const onLuu = vi.fn(async () => {})
  const c = ghiChu('Dòng 1\nDòng 2', onLuu)
  expect(nhanAn(c)).not.toContain('Ghi chú')
  const o = screen.getByRole('textbox', { name: 'Ghi chú TK-1' }) as HTMLTextAreaElement
  expect(o.value).toBe('Dòng 1\nDòng 2')
  fireEvent.blur(o)
  expect(onLuu).not.toHaveBeenCalled()
  fireEvent.change(o, { target: { value: 'Dòng 1\nDòng 3' } })
  fireEvent.blur(o)
  expect(onLuu).toHaveBeenCalledExactlyOnceWith('Dòng 1\nDòng 3')
})

test('ghi chú trống → nằm trong nhóm gập; không quyền sửa → ô chỉ đọc', () => {
  expect(nhanAn(ghiChu(null, async () => {}))).toContain('Ghi chú')
  const c = ghiChu('Đã hẹn', null)
  const o = within(c).getByRole('textbox') as HTMLTextAreaElement
  expect([o.readOnly, o.value]).toEqual([true, 'Đã hẹn'])
})

test('ghi chú dài hơn 3 dòng → thu gọn tới khi bấm vào; ngắn thì không', () => {
  const o = (v: string) => within(ghiChu(v, null)).getByRole('textbox')
  expect(o('1\n2\n3').hasAttribute('data-dai')).toBe(false)
  expect(o('1\n2\n3\n4').hasAttribute('data-dai')).toBe(true)
  expect(o('a'.repeat(300)).hasAttribute('data-dai')).toBe(true)
})

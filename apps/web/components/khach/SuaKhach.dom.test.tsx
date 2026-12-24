// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { DsRoot } from '@/components/ui/ds-root'
import { XemNhanh } from '@/components/ui/xem-nhanh'
import { useTheSuaKhach } from './SuaKhach'

const ok = { ok: true as const }
const a = vi.hoisted(() => ({
  addContact: vi.fn(),
  deleteContact: vi.fn(),
  suaDiaChiKhachAction: vi.fn(),
  suaLienHe: vi.fn(),
  themDiaChiKhach: vi.fn(),
  updateCustomer: vi.fn(),
  xoaDiaChiKhach: vi.fn(),
  datSdtMacDinh: vi.fn(),
  datDiaChiMacDinh: vi.fn(),
  luuThongTinKhac: vi.fn(),
  xoaKhach: vi.fn(),
}))
const push = vi.hoisted(() => vi.fn())
const xong = vi.hoisted(() => vi.fn())
vi.mock('@/app/actions', () => a)
vi.mock('@/app/khach/[id]/sdt-actions', () => ({ datSdtMacDinh: a.datSdtMacDinh, datDiaChiMacDinh: a.datDiaChiMacDinh }))
vi.mock('@/app/khach/[id]/thong-tin-khac-actions', () => ({ luuThongTinKhac: a.luuThongTinKhac }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn(), push }) }))
vi.mock('@/components/ui/sonner', async (goc) => ({ ...(await goc<object>()), thongBao: { xong, loi: vi.fn(), dangChay: vi.fn(), dong: vi.fn() } }))

beforeEach(() => {
  for (const f of Object.values(a)) f.mockReset().mockResolvedValue(ok)
})

const KHACH = { id: 'K1', ten: 'Khách thử', sdt: '0900000001', tinh: 'Hà Nội', diaChi: 'Số 1 Hàng Bông', nguon: null, maKh: null, maSales: null, phuTrach: null }

function Khung({ dong, duocXoa = true }: { dong: () => void; duocXoa?: boolean }) {
  const the = useTheSuaKhach({
    mo: true,
    dong,
    demo: false,
    duocXoa,
    khach: KHACH,
    lienHe: [{ id: 'c1', sdt: '0912345678', ten: 'Chị Hoa', vaiTro: 'manager', chinh: false, zalo: true, ghiChu: null }], // pii-ok: số giả
    diaChiPhu: [{ id: 'd1', diaChi: 'Kho Long Biên', loai: 'lap_dat', tinh: 'Hà Nội' }],
    thongTinKhac: [{ id: 't1', nhan: 'Ngày cưới', noiDung: '12/05' }],
  })
  return (
    <XemNhanh coDinh phu the={the} onDong={dong}>
      <div />
    </XemNhanh>
  )
}

function mo(onOpenChange = vi.fn(), duocXoa = true) {
  render(
    <DsRoot>
      <Khung dong={onOpenChange} duocXoa={duocXoa} />
    </DsRoot>,
  )
  return { onOpenChange, panel: screen.getByRole('complementary', { name: 'Chỉnh sửa thông tin' }) }
}

test('mở bằng khung Xem nhanh có lớp phủ: không ↑ ↓, có ⤢ mở toàn màn, con trỏ ở ô Tên, bấm lớp phủ đóng', async () => {
  const u = userEvent.setup()
  const { panel, onOpenChange } = mo()
  expect(within(panel).queryByRole('button', { name: /Bản ghi trước/ })).toBeNull()
  expect(document.activeElement?.id).toBe('sk-full_name')
  await u.click(within(panel).getByRole('button', { name: 'Mở toàn màn Chỉnh sửa thông tin' }))
  expect(panel.getAttribute('data-rong')).toBe('true')
  // Toàn trang (CEO 03/12): đầu trang "← Khách hàng / tên khách / Chỉnh sửa thông tin", không còn lớp phủ.
  expect(within(panel).getByRole('link', { name: 'Khách thử' }).getAttribute('href')).toBe('/khach/K1')
  expect(within(panel).getByText('Chỉnh sửa thông tin', { selector: '[aria-current="page"]' })).toBeTruthy()
  expect(document.querySelector('[data-slot="xem-nhanh-phu"]')).toBeNull()
  await u.click(within(panel).getByRole('button', { name: 'Thu Chỉnh sửa thông tin về thẻ' }))
  expect(panel.getAttribute('data-rong')).toBeNull()
  // Lớp phủ: bấm ra ngoài = đóng.
  await u.click(document.querySelector('[data-slot="xem-nhanh-phu"]')!)
  expect(onOpenChange).toHaveBeenCalled()
})

test('toàn trang: bấm tên khách trên đường dẫn = đóng về hồ sơ', async () => {
  const u = userEvent.setup()
  const { panel, onOpenChange } = mo()
  await u.click(within(panel).getByRole('button', { name: 'Mở toàn màn Chỉnh sửa thông tin' }))
  await u.click(within(panel).getByRole('link', { name: 'Khách thử' }))
  expect(onOpenChange).toHaveBeenCalled()
})

test('mở → đủ bộ ô màn sửa cũ, điền sẵn; Lưu khi không đổi gì → không gọi action nào, đóng panel', async () => {
  const u = userEvent.setup()
  const { panel, onOpenChange } = mo()
  expect((within(panel).getByLabelText(/Tên KH/) as HTMLInputElement).value).toBe('Khách thử')
  // Không còn ô "SĐT chính" riêng: số chính là thẻ đầu nhóm Liên hệ, không có ✕ (CEO 03/12).
  expect(within(panel).queryByLabelText('SĐT chính')).toBeNull()
  const s1 = within(panel).getByRole('group', { name: 'Liên lạc 1' })
  expect((within(s1).getByLabelText('SĐT') as HTMLInputElement).value).toBe('0900000001')
  expect(within(s1).queryByRole('button', { name: /^Bỏ/ })).toBeNull()
  expect(within(s1).getByRole('button', { name: 'Đang là số chính' })).toBeTruthy()
  const s2 = within(panel).getByRole('group', { name: 'Liên lạc 2' })
  expect((within(s2).getByLabelText('Tên') as HTMLInputElement).value).toBe('Chị Hoa')
  expect(within(panel).getAllByRole('heading').map((h) => h.textContent)).toEqual(expect.arrayContaining(['Thông tin KH', 'Địa chỉ', 'Thông tin khác']))
  // Đầu panel chỉ tiêu đề; segment Cá nhân · Công ty; ô công ty ở tab Công ty (CEO 03/12).
  expect(within(panel).queryByText('Khách hàng')).toBeNull()
  expect(within(panel).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Cá nhân', 'Công ty'])
  expect(within(panel).queryByLabelText('Mã số thuế')).toBeNull()
  await u.click(within(panel).getByRole('tab', { name: 'Công ty' }))
  expect((within(panel).getByLabelText('Mã số thuế') as HTMLInputElement).value).toBe('')
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(Object.values(a).every((f) => f.mock.calls.length === 0)).toBe(true)
  expect(onOpenChange).toHaveBeenCalled()
})

test('thêm SĐT phụ + sửa tên dòng cũ + bỏ địa chỉ phụ → addContact / suaLienHe / xoaDiaChiKhach; không đụng hồ sơ khách', async () => {
  const u = userEvent.setup()
  const { panel } = mo()
  const s2 = within(panel).getByRole('group', { name: 'Liên lạc 2' })
  await u.clear(within(s2).getByLabelText('Tên'))
  await u.type(within(s2).getByLabelText('Tên'), 'Chị Hoa Lan')
  await u.click(within(panel).getByRole('button', { name: 'Thêm liên lạc mới' }))
  const moi = within(panel).getByRole('group', { name: 'Liên lạc 3' })
  await u.type(within(moi).getByLabelText('SĐT'), '0987654321') // pii-ok: số giả
  await u.click(within(panel).getByRole('button', { name: 'Bỏ địa chỉ 2' }))
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(a.suaLienHe).toHaveBeenCalledWith('c1', 'K1', expect.objectContaining({ contact_name: 'Chị Hoa Lan', phone: '0912345678' })) // pii-ok: số giả
  expect(a.addContact).toHaveBeenCalledWith('K1', expect.objectContaining({ phone: '0987654321', is_primary: false })) // pii-ok: số giả
  expect(a.xoaDiaChiKhach).toHaveBeenCalledWith('d1', 'K1')
  expect(a.updateCustomer).not.toHaveBeenCalled()
})

test('"Đặt làm số chính" ở dòng phụ → datSdtMacDinh (số cũ ở lại thành phụ) rồi updateCustomer với số mới', async () => {
  const u = userEvent.setup()
  const { panel } = mo()
  await u.click(within(panel).getByRole('button', { name: 'Đặt làm số chính' }))
  expect(within(panel).getByText('Số cũ 0900000001 ở lại thành SĐT phụ.')).toBeTruthy()
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(a.datSdtMacDinh).toHaveBeenCalledWith('K1', '0912345678') // pii-ok: số giả
  expect(a.updateCustomer).toHaveBeenCalledWith('K1', expect.objectContaining({ primary_phone: '0912345678' })) // pii-ok: số giả
  expect(a.datSdtMacDinh.mock.invocationCallOrder[0]).toBeLessThan(a.updateCustomer.mock.invocationCallOrder[0])
})

test('dòng phụ để trống → báo lỗi tại dòng, không lưu; action lỗi → báo lỗi, giữ panel', async () => {
  const u = userEvent.setup()
  const { panel, onOpenChange } = mo()
  await u.click(within(panel).getByRole('button', { name: 'Thêm địa chỉ' }))
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(within(panel).getByText('Nhập địa chỉ, hoặc bấm ✕ để bỏ dòng này.')).toBeTruthy()
  expect(a.themDiaChiKhach).not.toHaveBeenCalled()
  await u.click(within(panel).getByRole('button', { name: 'Bỏ địa chỉ 3' }))
  a.updateCustomer.mockResolvedValue({ ok: false, error: 'SĐT này đã thuộc khách khác — không thể trùng.' })
  await u.clear(within(panel).getByLabelText(/Tên KH/))
  await u.type(within(panel).getByLabelText(/Tên KH/), 'Khách mới')
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(await within(panel).findByText(/SĐT này đã thuộc khách khác/)).toBeTruthy()
  expect(onOpenChange).not.toHaveBeenCalled()
})

test('Thông tin khác: điền sẵn dòng đang có; sửa + thêm + bỏ → luuThongTinKhac đúng thứ tự; có nội dung thiếu tên → báo, không lưu', async () => {
  const u = userEvent.setup()
  const { panel } = mo()
  const t1 = within(panel).getByRole('group', { name: 'Thông tin khác 1' })
  expect((within(t1).getByLabelText('Tên thông tin') as HTMLInputElement).value).toBe('Ngày cưới')
  expect((within(t1).getByLabelText('Nội dung') as HTMLInputElement).value).toBe('12/05')
  await u.type(within(t1).getByLabelText('Nội dung'), '/2010')
  await u.click(within(panel).getByRole('button', { name: 'Thêm thông tin' }))
  const t2 = within(panel).getByRole('group', { name: 'Thông tin khác 2' })
  await u.type(within(t2).getByLabelText('Nội dung'), 'Thích trà')
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(within(t2).getByText('Nhập tên thông tin, hoặc bấm ✕ để bỏ dòng này.')).toBeTruthy()
  expect(a.luuThongTinKhac).not.toHaveBeenCalled()
  await u.type(within(t2).getByLabelText('Tên thông tin'), 'Sở thích')
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(a.luuThongTinKhac).toHaveBeenCalledWith('K1', [
    { id: 't1', nhan: 'Ngày cưới', noiDung: '12/05/2010' },
    { id: undefined, nhan: 'Sở thích', noiDung: 'Thích trà' },
  ])
  expect(a.updateCustomer).not.toHaveBeenCalled()
})

test('Thông tin khác: bỏ dòng đang có → luuThongTinKhac với danh sách rỗng', async () => {
  const u = userEvent.setup()
  const { panel } = mo()
  await u.click(within(panel).getByRole('button', { name: 'Bỏ thông tin khác 1' }))
  await u.click(within(panel).getByRole('button', { name: 'Lưu' }))
  expect(a.luuThongTinKhac).toHaveBeenCalledWith('K1', [])
})

test('Xoá khách: hỏi lại rồi gọi xoaKhach đúng id; ẩn ngay → về danh sách', async () => {
  const u = userEvent.setup()
  a.xoaKhach.mockResolvedValue({ ok: true, applied: true })
  const { panel } = mo()
  await u.click(within(panel).getByRole('button', { name: 'Xoá khách' }))
  expect(a.xoaKhach).not.toHaveBeenCalled()
  const hop = await screen.findByRole('alertdialog', { name: 'Xoá khách Khách thử?' })
  await u.click(within(hop).getByRole('button', { name: 'Xoá khách' }))
  expect(a.xoaKhach).toHaveBeenCalledWith('K1')
  expect(xong).toHaveBeenCalledWith('Đã xoá khách Khách thử')
  expect(push).toHaveBeenCalledWith('/khach-hang')
})

test('Xoá khách khi phải chờ duyệt → báo đã gửi, đóng form, ở lại trang', async () => {
  const u = userEvent.setup()
  push.mockClear()
  a.xoaKhach.mockResolvedValue({ ok: true, applied: false })
  const { panel, onOpenChange } = mo()
  await u.click(within(panel).getByRole('button', { name: 'Xoá khách' }))
  await u.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Xoá khách' }))
  expect(xong).toHaveBeenCalledWith('Đã gửi yêu cầu xoá, chờ duyệt')
  expect(onOpenChange).toHaveBeenCalled()
  expect(push).not.toHaveBeenCalled()
})

test('không có quyền xin xoá → không có nút', () => {
  const { panel } = mo(vi.fn(), false)
  expect(within(panel).queryByRole('button', { name: 'Xoá khách' })).toBeNull()
})

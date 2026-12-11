// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { YeuCauThayDoi } from '@/app/actions'
import { TAB_DUYET } from '@/app/duyet/truong-duyet'
import { KhungChon, ThanhDaChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { DuyetExportList, DuyetHangLoat, DuyetKhachList, DuyetList } from './DuyetList'

const h = vi.hoisted(() => ({
  push: vi.fn(), replace: vi.fn(), refresh: vi.fn(),
  duyetNhieuYeuCau: vi.fn().mockResolvedValue({ ok: true, da_duyet: 1, loi: [] }),
  duyetYeuCau: vi.fn().mockResolvedValue({ ok: true }),
  tuChoiYeuCau: vi.fn().mockResolvedValue({ ok: true }),
  duyetKhach: vi.fn().mockResolvedValue({ ok: true }),
  duyetExport: vi.fn().mockResolvedValue({ ok: true }),
  tuChoiExport: vi.fn().mockResolvedValue({ ok: true }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: h.push, replace: h.replace, refresh: h.refresh }),
  usePathname: () => '/duyet',
  useSearchParams: () => new URLSearchParams(''),
}))
// Tab panel khách đọc hồ sơ (server action) — ngoài phạm vi bảng.
vi.mock('@/components/khach/TabXemNhanhKhach', () => ({ TAB_KHACH_MAC_DINH: 'thong-tin', tabXemNhanhKhach: () => [{ gt: 'thong-tin', nhan: 'Tổng quan', noiDung: null }] }))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(),
  duyetNhieuYeuCau: h.duyetNhieuYeuCau, duyetYeuCau: h.duyetYeuCau, tuChoiYeuCau: h.tuChoiYeuCau,
  duyetKhach: h.duyetKhach, duyetExport: h.duyetExport, tuChoiExport: h.tuChoiExport,
}))

const tab = { coDinh: TAB_DUYET, rieng: [], quyenChung: false }
const sapXep = { cot: 'luc', tang: false, macDinh: true }
const yc: YeuCauThayDoi = {
  id: 'yc1', doi_tuong: 'cs_customers', ban_ghi_id: 'kh1', loai: 'sua',
  payload: { full_name: 'Khách mẫu', address: null }, ly_do: 'gõ nhầm', nguoi_gui: 'nv@vd.test', created_at: '2026-11-26T03:00:00Z',
}
const bao = (ui: ReactNode, chon = false, khoa: string[] = []) =>
  render(<DsRoot><CauHinhBangDs><KhungChon khoaTrang={khoa} tong={khoa.length} bat={chon} thamSo={{}}>{ui}</KhungChon></CauHinhBangDs></DsRoot>)

test('Sửa / xoá theo khuôn: tab ba hàng chờ, nội dung là cột chính (link bản ghi), không "—"; Duyệt / Từ chối ở dòng', async () => {
  const user = userEvent.setup()
  bao(<DuyetList items={[yc]} tab={tab} sapXep={sapXep} />)
  const toolbar = screen.getByRole('heading', { name: 'Chờ duyệt' }).closest('[data-slot="data-view-toolbar"]') as HTMLElement
  expect(within(toolbar).getByRole('textbox', { name: 'Tìm yêu cầu sửa/xoá' })).toBeTruthy()
  expect(within(toolbar).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Sửa / xoá', 'Khách mới', 'Xuất có SĐT / địa chỉ'])
  // Đủ cụm như Ticket (09/12): Lọc + ⇅.
  expect(within(toolbar).getByRole('button', { name: 'Lọc' })).toBeTruthy()
  expect(within(toolbar).getByRole('button', { name: 'Sắp xếp' })).toBeTruthy()
  const table = screen.getByRole('table', { name: 'Chờ duyệt' })
  const lk = within(table).getByRole('link', { name: 'Tên: Khách mẫu · Địa chỉ: (để trống)' })
  expect(lk.getAttribute('href')).toBe('/khach/kh1')
  expect(lk.closest('td')!.hasAttribute('data-ghim')).toBe(true)
  expect(table.textContent).not.toContain('—')
  expect(within(table).getByText('SỬA')).toBeTruthy()
  await user.click(within(table).getByRole('button', { name: /^Từ chối yêu cầu/ }))
  expect(h.tuChoiYeuCau).toHaveBeenCalledWith('yc1')
  await user.click(within(table).getByRole('button', { name: /^Duyệt yêu cầu/ }))
  expect(h.duyetYeuCau).toHaveBeenCalledWith('yc1')
  expect(h.refresh).toHaveBeenCalled()
})

test('bấm nội dung → panel Xem nhanh (không sang trang), panel có ô Duyệt + ⤢ sang bản ghi', () => {
  localStorage.setItem('gwt:xem-nhanh', '1') // công tắc Xem nhanh bật
  bao(<DuyetList items={[yc]} tab={tab} sapXep={sapXep} />)
  fireEvent.click(screen.getByRole('link', { name: /^Tên: Khách mẫu/ }))
  expect(h.push).not.toHaveBeenCalled()
  expect(h.replace).toHaveBeenLastCalledWith('/duyet?xem=yc1', { scroll: false })
  const the = screen.getByRole('complementary', { name: 'Xem nhanh Yêu cầu' })
  expect(within(the).getByRole('link', { name: 'Mở toàn trang Yêu cầu' }).getAttribute('href')).toBe('/khach/kh1')
  expect(within(the).getByText('Người gửi')).toBeTruthy()
  expect(within(the).getByRole('button', { name: /^Duyệt yêu cầu/ })).toBeTruthy()
})

test('duyệt hàng loạt yêu cầu đã chọn sau xác nhận', async () => {
  const user = userEvent.setup()
  bao(
    <DuyetList items={[yc]} tab={tab} sapXep={sapXep} choChon thanhDaChon={<ThanhDaChon nhan="yêu cầu"><DuyetHangLoat /></ThanhDaChon>} />,
    true, ['yc1'],
  )
  await user.click(screen.getByRole('checkbox', { name: 'Chọn 1 yêu cầu trên trang này' }))
  await user.click(screen.getByRole('button', { name: 'Duyệt 1 yêu cầu' }))
  const dialog = screen.getByRole('alertdialog', { name: 'Duyệt 1 yêu cầu đã chọn?' })
  expect(h.duyetNhieuYeuCau).not.toHaveBeenCalled()
  await user.click(within(dialog).getByRole('button', { name: 'Duyệt yêu cầu' }))
  expect(h.duyetNhieuYeuCau).toHaveBeenCalledWith(['yc1'])
})

// Trang Đăng ký BH dùng chính DuyetKhachList (khuôn bảng chuẩn, 09/12) thay ListView riêng (KhachChoDuyetList đã xoá).
test('Khách mới + Xuất: nút duyệt gọi đúng action; tiêu đề riêng cho trang Đăng ký BH', async () => {
  const user = userEvent.setup()
  const k = { id: 'k1', full_name: 'Khách An', primary_phone: '0900000000', trang_thai: 'cho_duyet' }
  const { unmount } = bao(<DuyetKhachList items={[k]} tab={tab} sapXep={{ cot: '', tang: true, macDinh: true }} tieuDe="Khách chờ duyệt kích hoạt" />)
  expect(screen.getByRole('heading', { name: 'Khách chờ duyệt kích hoạt' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Sắp xếp' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Khách An' }).getAttribute('href')).toBe('/khach/k1')
  await user.click(screen.getByRole('button', { name: 'Duyệt khách Khách An' }))
  expect(h.duyetKhach).toHaveBeenCalledWith('k1')
  unmount()

  const x = bao(<DuyetExportList items={[{ id: 'x1', tieu_chi: { q: 'hà nội' }, nguoi_gui: 'nv@vd.test', created_at: '2026-11-26', trang_thai: 'cho_duyet' }]} tab={tab} sapXep={sapXep} />)
  expect(screen.getByRole('button', { name: 'Lọc' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Từ chối xuất Khách lọc “hà nội”' }))
  expect(h.tuChoiExport).toHaveBeenCalledWith('x1')
  x.unmount()
})

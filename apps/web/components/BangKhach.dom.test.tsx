// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { TabView } from '@/app/actions'
import { KhungChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { BangKhach } from './BangKhach'

const { push, replace, sp } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), sp: { v: 'q=an&thieu_sdt=1&trang=2' } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/khach-hang',
  useSearchParams: () => new URLSearchParams(sp.v),
}))
// Tab panel đọc hồ sơ (server action) — ngoài phạm vi bảng.
vi.mock('@/components/khach/TabXemNhanhKhach', () => ({ TAB_KHACH_MAC_DINH: 'thong-tin', tabXemNhanhKhach: () => [{ gt: 'thong-tin', nhan: 'Tổng quan', noiDung: null }] }))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(),
}))

const khach: Parameters<typeof BangKhach>[0]['rows'][number] = {
  id: 'demo', full_name: 'Khách mẫu', ma_kh: 'KH-MAU', customer_code: null,
  primary_phone: null, address: null, province: null, source: null, notes: null, machines: 2,
}

function mo(rows = [khach], choChon = true, tabRieng: TabView[] = [], them: Partial<Parameters<typeof BangKhach>[0]> = {}) {
  render(
    <DsRoot>
      <CauHinhBangDs>
        <KhungChon khoaTrang={rows.map((r) => r.id)} tong={rows.length} bat={choChon} thamSo={{}}>
          <BangKhach
            rows={rows} choChon={choChon} tabRieng={tabRieng} quyenTabChung={false}
            tuyChonLoc={{ tinh: ['Hà Nội'], nguon: [] }}
            tong={rows.length} trang={1} soTrang={1}
            sapXep={{ cot: 'full_name', tang: true, macDinh: true }}
            taoKhach={<button>Tạo khách</button>} xuatExcel={<button>Xuất Excel</button>}
            {...them}
          />
        </KhungChon>
      </CauHinhBangDs>
    </DsRoot>,
  )
}

test('Khách hàng dùng khuôn Ticket F: tìm ở đầu, hàng tab, ⚙, cột ghim, bố cục cố định', () => {
  mo()
  const toolbar = screen.getByRole('heading', { name: 'Khách hàng' }).closest('[data-slot="data-view-toolbar"]')!
  expect(within(toolbar as HTMLElement).getByRole('textbox', { name: 'Tìm khách hàng' })).toBeTruthy()
  expect(within(toolbar as HTMLElement).getByRole('button', { name: 'Cài đặt hiển thị' })).toBeTruthy()
  expect(within(toolbar as HTMLElement).getByRole('tablist', { name: 'Tab khách' })).toBeTruthy()
  expect(within(toolbar as HTMLElement).getByRole('button', { name: 'Thêm tab' })).toBeTruthy()
  // Không còn ô "Chế độ xem" / nút "Lưu chế độ xem" riêng của màn.
  expect(screen.queryByRole('button', { name: 'Lưu chế độ xem' })).toBeNull()
  const table = screen.getByRole('table', { name: 'Khách hàng' })
  expect(table.getAttribute('data-layout')).toBe('fixed')
  expect(within(table).getByRole('columnheader', { name: /Khách/ }).hasAttribute('data-ghim')).toBe(true)
  // Công tắc Xem nhanh mặc định TẮT (CEO 08/12): bấm tên → trang chi tiết.
  fireEvent.click(within(table).getByRole('button', { name: 'Khách mẫu' }))
  expect(push).toHaveBeenLastCalledWith('/khach/demo')
  // Bật ⊟ → mở dòng đầu ở panel; nhớ lựa chọn.
  fireEvent.click(screen.getByRole('button', { name: 'Thẻ xem nhanh bên phải' }))
  expect(localStorage.getItem('gwt:xem-nhanh')).toBe('1')
  // Bật rồi: bấm tên → panel Xem nhanh ngay trên bảng (khuôn 08/12 A3), URL `xem`; trang đầy đủ qua ⤢.
  fireEvent.click(within(table).getByRole('button', { name: 'Khách mẫu' }))
  expect(replace).toHaveBeenLastCalledWith(expect.stringContaining('xem=demo'), { scroll: false })
  const the = screen.getByRole('complementary', { name: 'Xem nhanh KH-MAU' })
  expect(within(the).getByRole('link', { name: 'Mở toàn trang KH-MAU' }).getAttribute('href')).toBe('/khach/demo')
  // Thuộc tính = cột bảng, bỏ cột đã ở tiêu đề (tên) / nhãn (mã KH).
  expect(within(the).queryByText('Mã KH')).toBeNull()
  expect(within(the).getByText('SĐT')).toBeTruthy()
})

test('tab cố định = bộ lọc chọn sẵn; không số đếm trên tab, bộ đếm duy nhất ở phân trang', async () => {
  const user = userEvent.setup()
  mo()
  expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Tất cả')
  expect(screen.getByRole('tab', { name: 'Cần dọn' }).textContent).not.toMatch(/\d/)
  expect(screen.getByRole('tab', { name: 'Nghi trùng' })).toBeTruthy()
  expect(screen.getByText(/trên 1 khách/)).toBeTruthy()
  // Không còn hàng chip "Điều kiện đang áp dụng" dưới thanh công cụ.
  expect(screen.queryByRole('region', { name: 'Điều kiện đang áp dụng' })).toBeNull()
  await user.click(screen.getByRole('tab', { name: /Kênh cần soát/ }))
  // Bấm tab thay bộ lọc cũ (thieu_sdt, q) bằng bộ lọc của tab, bỏ trang.
  expect(replace).toHaveBeenLastCalledWith('/khach-hang?kenh_tu_dong=1&view=kenh', { scroll: false })
})

test('Bảng vẫn hiện tiêu đề và dùng trạng thái rỗng DS khi lọc', () => {
  mo([], false)
  expect(screen.getByRole('table', { name: 'Khách hàng' }).querySelectorAll('col')).toHaveLength(6)
  expect(screen.getByRole('heading', { name: 'Không tìm thấy khách nào' })).toBeTruthy()
  expect(screen.queryByRole('checkbox')).toBeNull()
})

test('tiêu đề cột sắp xếp theo URL, sắp mặc định không có "Bỏ sắp xếp"', async () => {
  const user = userEvent.setup()
  mo()
  const table = screen.getByRole('table', { name: 'Khách hàng' })
  const khachHead = within(table).getByRole('columnheader', { name: /^Khách/ })
  expect(khachHead.getAttribute('aria-sort')).toBe('ascending')
  // Sắp MẶC ĐỊNH: không mũi tên / không "đang sắp" ở nhãn (CEO 27/11) — aria-sort vẫn nói thật.
  expect(khachHead.textContent).not.toMatch(/đang sắp/)
  expect(khachHead.querySelector('svg[class*="arrow" i], [data-on]')).toBeNull()
  await user.click(within(khachHead).getByRole('button'))
  expect(screen.queryByRole('menuitem', { name: 'Bỏ sắp xếp' })).toBeNull()
  await user.click(screen.getByRole('menuitemradio', { name: 'Tên từ Z đến A' }))
  expect(push).toHaveBeenLastCalledWith('/khach-hang?q=an&thieu_sdt=1&cot=full_name&chieu=desc', { scroll: false })
  // CEO 02/12: Mã KH + Máy ẩn mặc định, cột Trạng thái đứng sau Khách.
  expect(within(table).queryByRole('columnheader', { name: /^Mã KH/ })).toBeNull()
  expect(within(table).queryByRole('columnheader', { name: /^Máy/ })).toBeNull()
  expect(within(table).getAllByRole('columnheader').map((h) => h.textContent?.trim().split(' ')[0])).toContain('Trạng')
})

test('lọc ở nhãn cột: đang lọc Tỉnh/TP → tiêu đề thành chip; "Xoá bộ lọc" bỏ điều kiện trường, giữ tìm', async () => {
  const user = userEvent.setup()
  sp.v = 'q=an&tinh=H%C3%A0+N%E1%BB%99i'
  try {
    mo([{ ...khach, province: 'Hà Nội' }])
    const table = screen.getByRole('table', { name: 'Khách hàng' })
    expect(within(table).getByRole('columnheader', { name: /Tỉnh\/TP là Hà Nội/ })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }))
    expect(push).toHaveBeenLastCalledWith('/khach-hang?q=an', { scroll: false })
  } finally {
    sp.v = 'q=an&thieu_sdt=1&trang=2'
  }
})

test('chuột phải dòng khách → menu Mở chi tiết / Xem nhanh / Sao chép mã / Sao chép đường dẫn', async () => {
  mo()
  const dong = screen.getByRole('button', { name: 'Khách mẫu' }).closest('tr')!
  fireEvent.contextMenu(dong)
  expect(await screen.findByRole('menuitem', { name: 'Mở chi tiết' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Xem nhanh' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Sao chép mã khách' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Sao chép đường dẫn' })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Mở chi tiết' }))
  expect(push).toHaveBeenLastCalledWith('/khach/demo')
})

test('tab Nghi trùng (CEO 15/12): tự bật cột "Trùng với" + nút "So sánh" tới trang so sánh của cặp', () => {
  sp.v = 'view=nghi-trung&nghi_trung=1'
  try {
    const giu = { id: 'giu-1', full_name: 'Hà Anh', primary_phone: null, province: null, customer_code: null, so_may: 1, so_ticket: 1, so_plan: 0 }
    const cap = { giu, gop: { ...giu, id: 'demo', full_name: 'Khách mẫu' }, do_chac: 'cao' as const, ly_do: ['trùng tên'] }
    mo([khach], true, [], { capTrung: { demo: cap } })
    expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Nghi trùng')
    const table = screen.getByRole('table', { name: 'Khách hàng' })
    expect(within(table).getByRole('columnheader', { name: /Trùng với/ })).toBeTruthy()
    expect(within(table).getByRole('link', { name: 'Hà Anh' }).getAttribute('href')).toBe('/khach/giu-1')
    expect(within(table).getByRole('link', { name: 'So sánh' }).getAttribute('href')).toBe('/khach/gop?giu=giu-1&gop=demo')
  } finally {
    sp.v = 'q=an&thieu_sdt=1&trang=2'
  }
})

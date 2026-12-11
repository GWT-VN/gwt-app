// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { Machine } from '@/app/actions'
import { KhungChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { ListView } from '@/components/ui/list-view'
import { BangMay, COT_DS_MAY, COT_MAY, SO_MAY } from './BangMay'

const { push, replace, sp } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), sp: { v: 'q=an&bh=chua_kich_hoat&trang=2' } }))
// Panel máy đọc hồ sơ khách (server action) — test bảng chỉ cần đường dẫn.
vi.mock('@/components/khach/TabXemNhanhKhach', () => ({
  XemNhanhMay: () => null,
  duongMayTrongKhach: (k: string, s: string) => `/khach/${k}?tab=ticket&may=${s}`,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(sp.v),
}))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(),
}))

const may = {
  serial: 'SN-MAU-1', product_name: 'Máy lọc GE GN610', internal_code: 'GN610', customer_id: 'k1', customer_name: 'Khách mẫu',
  primary_phone: null, install_date: '2026-11-01', warranty_activated: false, co_chinh_sach_bh: true, con_han_may: null, con_han_loi: null,
} as unknown as Machine

function mo(rows = [may], choChon = true) {
  render(
    <DsRoot>
      <CauHinhBangDs>
        <KhungChon khoaTrang={rows.map((r) => r.serial)} tong={rows.length} bat={choChon} thamSo={{}}>
          <BangMay
            rows={rows} choChon={choChon} quyenTabChung={false}
            tabRieng={[{ id: 't1', ten: 'Chưa kích hoạt', chung: false, loc: 'bh=chua_kich_hoat', suaDuoc: true }]}
            tuyChonSp={[{ giaTri: 'GN610', nhan: 'GN610' }]}
            tong={rows.length} trang={1} soTrang={1}
            sapXep={{ cot: 'install_date', tang: false, macDinh: true }}
            xuatExcel={<button>Xuất Excel</button>}
          />
        </KhungChon>
      </CauHinhBangDs>
    </DsRoot>,
  )
}

test('Máy dùng khuôn Ticket F: tìm ở đầu, hàng tab, ⚙, cột Máy (chính) ghim, link máy/khách, bảo hành = Badge DS', () => {
  mo()
  const toolbar = screen.getByRole('heading', { name: 'Máy đã lắp' }).closest('[data-slot="data-view-toolbar"]') as HTMLElement
  expect(within(toolbar).getByRole('textbox', { name: 'Tìm máy' })).toBeTruthy()
  expect(within(toolbar).getByRole('tablist', { name: 'Tab máy' })).toBeTruthy()
  expect(within(toolbar).getByRole('button', { name: 'Cài đặt hiển thị' })).toBeTruthy()
  expect(within(toolbar).getByRole('button', { name: 'Xuất Excel' })).toBeTruthy()
  expect(screen.queryByRole('combobox', { name: 'Chế độ xem' })).toBeNull()
  const table = screen.getByRole('table', { name: 'Máy đã lắp' })
  expect(table.getAttribute('data-layout')).toBe('fixed')
  // CEO 30/11: cột chính (đầu, ghim) = Mã máy; Serial là cột phụ.
  expect(within(table).getByRole('columnheader', { name: /^Máy/ }).hasAttribute('data-ghim')).toBe(true)
  expect(within(table).getByRole('columnheader', { name: /Serial/ }).hasAttribute('data-ghim')).toBe(false)
  expect(within(table).getByRole('link', { name: 'SN-MAU-1' }).getAttribute('href')).toBe('/khach/k1?tab=ticket&may=SN-MAU-1')
  // Cột chính Mã máy: chỉ mã ngắn ("Máy lọc GE GN610" → "GN610", tên đủ ở title), bấm mở máy; ô chính 14 foreground,
  // ô Serial + Khách là ô phụ (13 muted) — CEO 30/11.
  const oMay = within(table).getByRole('link', { name: 'GN610' })
  expect(oMay.getAttribute('href')).toBe('/khach/k1?tab=ticket&may=SN-MAU-1')
  const tdMay = oMay.closest('td')!
  expect(tdMay.getAttribute('data-vai')).toBe('chinh')
  expect(oMay.getAttribute('title')).toBe('Máy lọc GE GN610')
  expect(tdMay.className).toContain('[font:var(--text-cot-chinh)]')
  for (const ten of ['SN-MAU-1', 'Khách mẫu']) {
    const td = within(table).getByRole('link', { name: ten }).closest('td')!
    expect(td.getAttribute('data-vai')).toBe('phu')
    expect(td.className).toContain('[font:var(--text-cot-phu)]')
    expect(td.className).toContain('text-(--color-text-cot-phu)')
  }
  // Cột chính đứng đầu (ngay sau ô chọn).
  expect(within(table).getAllByRole('columnheader').map((x) => x.textContent?.trim()).slice(1, 3)).toEqual([expect.stringMatching(/^Máy/), expect.stringMatching(/^Serial/)])
  expect(within(table).getByRole('link', { name: 'Khách mẫu' }).getAttribute('href')).toBe('/khach/k1')
  expect(within(table).getByText('Chưa kích hoạt').closest('[data-color]')?.getAttribute('data-color')).toBe('secondary')
  // Lọc Bảo hành trên URL hiện thành chip ở NHÃN CỘT (khuôn F), không còn hàng chip dưới thanh công cụ.
  expect(within(table).getByRole('columnheader', { name: /Bảo hành là Chưa kích hoạt/ })).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Điều kiện đang áp dụng' })).toBeNull()
  // Bộ đếm duy nhất = phân trang.
  expect(screen.getByText(/trên 1 máy/)).toBeTruthy()
})

test('bấm tab tự tạo → URL = bộ lọc của tab + ?tab=id, bỏ trang', async () => {
  const user = userEvent.setup()
  mo()
  // Không số đếm trên tab.
  expect(screen.getByRole('tab', { selected: true }).textContent).toBe('Tất cả')
  await user.click(screen.getByRole('tab', { name: /Chưa kích hoạt/ }))
  expect(replace).toHaveBeenLastCalledWith('/?bh=chua_kich_hoat&tab=t1', { scroll: false })
})

test('rỗng khi lọc → EmptyState kiểu lọc, bảng vẫn có tiêu đề', () => {
  mo([], false)
  expect(screen.getByRole('table', { name: 'Máy đã lắp' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Không tìm thấy máy nào' })).toBeTruthy()
  expect(screen.queryByRole('checkbox')).toBeNull()
})

test('sắp theo tiêu đề cột → URL cot/chieu', async () => {
  const user = userEvent.setup()
  mo()
  const table = screen.getByRole('table', { name: 'Máy đã lắp' })
  await user.click(within(within(table).getByRole('columnheader', { name: /^Khách/ })).getByRole('button'))
  await user.click(screen.getByRole('menuitemradio', { name: 'Tên từ Z đến A' }))
  expect(push).toHaveBeenLastCalledWith('/?q=an&bh=chua_kich_hoat&cot=customer_name&chieu=desc', { scroll: false })
})

test('"Xoá bộ lọc" bỏ điều kiện trường, giữ tìm', async () => {
  const user = userEvent.setup()
  mo()
  await user.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }))
  expect(push).toHaveBeenLastCalledWith('/?q=an', { scroll: false })
})

test('chuột phải dòng máy → Mở chi tiết / Sao chép serial / Sao chép đường dẫn', async () => {
  mo()
  fireEvent.contextMenu(screen.getByRole('link', { name: 'SN-MAU-1' }).closest('tr')!)
  expect(await screen.findByRole('menuitem', { name: 'Sao chép serial' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Sao chép đường dẫn' })).toBeTruthy()
  fireEvent.click(screen.getByRole('menuitem', { name: 'Mở chi tiết' }))
  expect(push).toHaveBeenLastCalledWith('/khach/k1?tab=ticket&may=SN-MAU-1')
})
test('cột ngày "Ngày lắp" lọc ở nhãn cột: đang lọc → chip; bấm tiêu đề mở pop lọc có chân "Định dạng ngày"', async () => {
  const user = userEvent.setup()
  sp.v = 'q=an&lap=hom-nay~'
  try {
    mo()
    const table = screen.getByRole('table', { name: 'Máy đã lắp' })
    const th = within(table).getByRole('columnheader', { name: /Ngày lắp: hôm nay/i })
    await user.click(within(th).getAllByRole('button')[0])
    expect(await screen.findByRole('group', { name: 'Định dạng ngày' })).toBeTruthy()
  } finally {
    sp.v = 'q=an&bh=chua_kich_hoat&trang=2'
  }
})

test('sổ trường máy: một chỗ khai — Bảng + ListView cùng id/tên/vai, cùng hiện mã ngắn "GN610" (tên đủ ở title)', () => {
  const ten = new Map(SO_MAY.map((f) => [f.id, f]))
  for (const c of [...COT_MAY, ...COT_DS_MAY]) {
    expect(c.ten).toBe(ten.get(c.id)!.ten)
    expect(!!c.chinh).toBe(ten.get(c.id)!.vai === 'chinh')
  }
  expect(COT_DS_MAY[0]).toMatchObject({ id: COT_MAY[0].id, chinh: true, dienThoai: 'tren' })
  render(<ListView aria-label="Máy" cot={COT_DS_MAY} dong={[may]} khoa={(m) => m.serial} onMo={() => {}} moKhi="ten" />)
  const oDs = screen.getByRole('button', { name: 'GN610' })
  expect(oDs.getAttribute('title')).toBe('Máy lọc GE GN610')
  expect(oDs.closest('[role=cell]')!.getAttribute('data-vai')).toBe('chinh')
  mo()
  expect(within(screen.getByRole('table', { name: 'Máy đã lắp' })).getByRole('link', { name: 'GN610' }).getAttribute('title')).toBe('Máy lọc GE GN610')
})

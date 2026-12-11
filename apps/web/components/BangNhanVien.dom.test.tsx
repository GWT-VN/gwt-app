// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { BangNhanVien } from './BangNhanVien'

const { push, replace, suaNhanVien, demThamChieuNhanSu, sp } = vi.hoisted(() => ({
  push: vi.fn(), replace: vi.fn(), suaNhanVien: vi.fn(async () => ({ ok: true })),
  demThamChieuNhanSu: vi.fn(async () => ({ ok: true, chan: [] as string[] })), sp: { v: 'q=an' },
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/nhan-vien',
  useSearchParams: () => new URLSearchParams(sp.v),
}))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(),
}))
vi.mock('@/lib/nen-tang/nhan-su', () => ({
  suaNhanVien, capMatKhauMoi: vi.fn(), demThamChieuNhanSu, doiTenNhanVien: vi.fn(), guiLaiMatKhau: vi.fn(), xoaNhanSu: vi.fn(),
}))
vi.mock('@/lib/nen-tang/ma-tran', () => ({ xoaLech: vi.fn() }))

const nv = { id: 'n1', ten: 'An', vai_tro: ['cs'], email: 'an@gwt.vn', hoat_dong: true }

function mo(ds = [nv], them: Partial<Parameters<typeof BangNhanVien>[0]> = {}) {
  render(
    <DsRoot>
      <CauHinhBangDs>
        <BangNhanVien ds={ds} toiId="" choXoa
          nutChinh={<a href="/nhan-vien/phan-quyen">Phân quyền theo vai trò</a>} {...them} />
      </CauHinhBangDs>
    </DsRoot>,
  )
}
async function voiUrl(v: string, f: () => Promise<void>) {
  const cu = sp.v
  sp.v = v
  try {
    await f()
  } finally {
    sp.v = cu
  }
}

test('Nhân viên: đầu khuôn F (tìm, tab, Lọc) + bảng có cột Tên ghim, mỗi vai trò một cột tick', async () => {
  const user = userEvent.setup()
  mo()
  const toolbar = screen.getByRole('heading', { name: 'Nhân viên' }).closest('[data-slot="data-view-toolbar"]') as HTMLElement
  expect(within(toolbar).getByRole('textbox', { name: 'Tìm nhân viên' })).toBeTruthy()
  expect(within(toolbar).getByRole('tablist', { name: 'Tab nhân viên' })).toBeTruthy()
  expect(within(toolbar).getByRole('link', { name: 'Phân quyền theo vai trò' })).toBeTruthy()
  // Khuôn F: không số đếm trên tab; bộ đếm duy nhất = số người khớp lọc ở phân trang.
  expect(screen.getByRole('tab', { name: /Chưa gán vai trò/ }).textContent).toBe('Chưa gán vai trò')
  expect(screen.getByText(/trên 1 nhân viên/)).toBeTruthy()
  // Bấm tab cố định → bộ lọc của tab thay bộ lọc đang có (bỏ q).
  await user.click(screen.getByRole('tab', { name: /Đã khoá/ }))
  expect(replace).toHaveBeenLastCalledWith('/nhan-vien?tt=khoa&view=khoa', { scroll: false })
  const bang = screen.getByRole('table', { name: 'Nhân viên' })
  // Cột chính = Tên, đứng đầu + ghim; ô trống không "—".
  expect(within(bang).getByRole('button', { name: 'An' }).closest('td')!.hasAttribute('data-ghim')).toBe(true)
  expect(bang.textContent).not.toContain('—')
  expect(within(bang).getByRole('columnheader', { name: /Trưởng CS/ })).toBeTruthy()
  // Tick vai trò = ô OSuaTick DS (CEO 09/12, thay hành vi cũ "tick là lưu ngay"): tick chỉ là nháp, [Lưu] của dòng mới ghi.
  // Hai ô cùng dòng ghi lần lượt — ô sau tính trên kết quả ô trước (không ghi đè mất Kho).
  suaNhanVien.mockClear()
  await user.click(within(bang).getByRole('checkbox', { name: /Sửa .*Kho an@gwt\.vn/ }))
  await user.click(within(bang).getByRole('checkbox', { name: /Sửa .*Kế toán an@gwt\.vn/ }))
  expect(suaNhanVien).not.toHaveBeenCalled()
  await user.click(within(bang).getByRole('button', { name: 'Lưu' }))
  expect(suaNhanVien).toHaveBeenNthCalledWith(1, 'n1', { vai_tro: expect.arrayContaining(['cs', 'kho']) })
  expect(suaNhanVien).toHaveBeenNthCalledWith(2, 'n1', { vai_tro: expect.arrayContaining(['cs', 'kho', 'ke_toan']) })
})

test('không ai khớp bộ lọc → EmptyState', () => {
  mo([])
  expect(screen.getByRole('heading', { name: 'Không có nhân viên nào khớp' })).toBeTruthy()
})

test('lọc Trạng thái → chip ở nhãn cột; Vai trò (không có cột) → không chip trên thanh; Xoá giữ tìm', async () => {
  const user = userEvent.setup()
  await voiUrl('q=an&tt=khoa&vt=kho', async () => {
    mo()
    const bang = screen.getByRole('table', { name: 'Nhân viên' })
    expect(within(bang).getAllByRole('button', { name: /Trạng thái/ }).length).toBeGreaterThan(0)
    const toolbar = screen.getByRole('heading', { name: 'Nhân viên' }).closest('[data-slot="data-view-toolbar"]') as HTMLElement
    // CEO 09/12: không còn chip trên thanh công cụ — trường không có cột đang hiện chỉ báo bằng icon Lọc đặc + Xoá bộ lọc.
    expect(within(toolbar).queryAllByRole('button', { name: /Vai trò.*Kho/ })).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }))
    expect(push).toHaveBeenLastCalledWith('/nhan-vien?q=an', { scroll: false })
  })
})

test('chuột phải dòng → Xem nhanh + Sao chép email (không có trang chi tiết)', async () => {
  mo()
  const bang = screen.getByRole('table', { name: 'Nhân viên' })
  fireEvent.contextMenu(within(bang).getByRole('checkbox', { name: /Sửa .*Kho an@gwt\.vn/ }).closest('tr')!)
  expect(await screen.findByRole('menuitem', { name: 'Xem nhanh' })).toBeTruthy()
  expect(screen.getByRole('menuitem', { name: 'Sao chép email' })).toBeTruthy()
  expect(screen.queryByRole('menuitem', { name: /Mở chi tiết/ })).toBeNull()
})

test('bấm tên → thẻ Xem nhanh: nhãn email, vai trò tick trong thẻ, tab Tài khoản (xoá hỏi lại) + Lệch quyền, không ⤢', async () => {
  const user = userEvent.setup()
  mo([nv], {
    lech: [{ email: 'an@gwt.vn', ma_quyen: 'khong_ro', luat_cu: true, ma_tran: false, so_lan: 3, lan_cuoi: '2026-12-01T00:00:00Z' }],
  })
  fireEvent.click(within(screen.getByRole('table', { name: 'Nhân viên' })).getByRole('button', { name: 'An' }))
  expect(replace).toHaveBeenLastCalledWith('/nhan-vien?q=an&xem=n1', { scroll: false })
  const the = screen.getByRole('complementary', { name: 'Xem nhanh an@gwt.vn' })
  expect(within(the).queryByRole('link', { name: /Mở toàn trang/ })).toBeNull()
  // Vai trò = thuộc tính của thẻ (cột bảng); thẻ cũng là một "dòng": tick là nháp, [Lưu] ở đáy thẻ mới ghi.
  await user.click(within(the).getByRole('checkbox', { name: /Sửa .*Kế toán an@gwt\.vn/ }))
  await user.click(within(the).getByRole('button', { name: 'Lưu' }))
  expect(suaNhanVien).toHaveBeenLastCalledWith('n1', { vai_tro: expect.arrayContaining(['cs', 'ke_toan']) })
  expect(within(the).getByRole('button', { name: 'Gửi lại mật khẩu' })).toBeTruthy()
  // Xoá: đếm tham chiếu trước, xoá được mới mở hộp hỏi lại.
  await user.click(within(the).getByRole('button', { name: 'Xoá' }))
  expect(demThamChieuNhanSu).toHaveBeenCalledWith('n1')
  expect(await screen.findByRole('alertdialog', { name: 'Xoá hẳn an@gwt.vn?' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Huỷ' }))
  await user.click(within(the).getByRole('tab', { name: /Lệch quyền/ }))
  expect(within(the).getByText('CHẶN')).toBeTruthy()
  expect(within(the).getByText('3 lần')).toBeTruthy()
})

test('⇅ Sắp xếp: Tên / Email sắp được (đổi ghi ?cot=&chieu= lên URL), cột vai trò không', async () => {
  const user = userEvent.setup()
  mo([nv], { sapXep: { cot: 'ten', tang: true, macDinh: true } })
  await user.click(screen.getByRole('button', { name: 'Sắp xếp' }))
  const pop = await screen.findByRole('dialog', { name: 'Sắp xếp' })
  expect(within(pop).getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual(['Tên', 'Email'])
  await user.click(within(pop).getByRole('button', { name: 'Email từ Z đến A' }))
  expect(push).toHaveBeenLastCalledWith(expect.stringMatching(/cot=email&chieu=desc/), { scroll: false })
})

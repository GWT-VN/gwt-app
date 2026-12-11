// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'

const { replace, xoaNguoi } = vi.hoisted(() => ({ replace: vi.fn(), xoaNguoi: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/ticket/nguoi-actions', () => ({ themNguoi: vi.fn(), xoaNguoi }))
vi.mock('@/app/actions', () => ({ luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => '/danh-sach-nguoi',
  useSearchParams: () => new URLSearchParams('tab=cs'),
}))
import { DanhSachCs } from './DanhSachCs'

const cs = [
  { id: 'c1', ten: 'Hiền', hoat_dong: true, so_ticket: 12, so_lich_hen: 0 },
  { id: 'c2', ten: 'Kiều Trang', hoat_dong: true, so_ticket: 0, so_lich_hen: 0 },
  { id: 'c3', ten: 'Người đã xoá', hoat_dong: false, so_ticket: 0, so_lich_hen: 0 },
]
const mo = () => render(<DsRoot><CauHinhBangDs><DanhSachCs ds={cs} /></CauHinhBangDs></DsRoot>)

describe('DanhSachCs (tab CS theo dõi — khuôn bảng 08/12)', () => {
  it('bảng: tên (cột chính) + số ticket đang mở; người đã xoá không hiện; nút chính "Thêm CS"; không Đổi tên / CTV', () => {
    mo()
    const bang = screen.getByRole('table', { name: 'CS theo dõi' })
    for (const t of ['Hiền', 'Kiều Trang', '12', 'Ticket đang mở']) expect(bang.textContent).toContain(t)
    expect(bang.textContent).not.toContain('Người đã xoá')
    expect(bang.textContent).not.toContain('—')
    expect(screen.getByRole('button', { name: 'Thêm CS' })).toBeTruthy()
    expect(document.body.textContent).not.toContain('Đổi tên')
    expect(document.body.textContent).not.toContain('CTV')
  })
  it('bấm tên → thẻ Xem nhanh, tab Thao tác có Xoá → hộp hỏi lại nêu 12 ticket đang mở', async () => {
    const user = userEvent.setup()
    mo()
    fireEvent.click(within(screen.getByRole('table', { name: 'CS theo dõi' })).getByRole('button', { name: 'Hiền' }))
    expect(replace).toHaveBeenLastCalledWith('/danh-sach-nguoi?tab=cs&xem=c1', { scroll: false })
    const the = screen.getByRole('complementary', { name: /Xem nhanh/ })
    await user.click(within(the).getByRole('button', { name: 'Xoá khỏi danh sách' }))
    const hop = await screen.findByRole('alertdialog', { name: 'Xoá Hiền khỏi danh sách?' })
    expect(hop.textContent).toContain('Chuyển 12 ticket đang mở sang')
    await user.click(within(hop).getByRole('button', { name: 'Xoá' }))
    expect(xoaNguoi).toHaveBeenCalledWith('cs', 'c1', null)
  })
})

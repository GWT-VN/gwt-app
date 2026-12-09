// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'

const { replace, suaKyThuat } = vi.hoisted(() => ({ replace: vi.fn(), suaKyThuat: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/actions', () => ({
  taoKyThuat: vi.fn(), suaKyThuat, capTaiKhoanKyThuat: vi.fn(), thuTaiKhoanKyThuat: vi.fn(),
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(),
}))
vi.mock('@/app/ticket/nguoi-actions', () => ({ xoaNguoi: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => '/danh-sach-nguoi',
  useSearchParams: () => new URLSearchParams('tab=kt'),
}))
import { RosterKyThuat } from './RosterKyThuat'

const kt = (id: string, ten: string, la_ctv = false, hoat_dong = true) =>
  ({ id, ten, la_ctv, hoat_dong, sdt: id === 't1' ? '0900000001' : null, vung: null, tinh: null, email: null }) as never
const mo = (choTaiKhoanKT = false) =>
  render(
    <DsRoot>
      <CauHinhBangDs>
        <RosterKyThuat dsKt={[kt('t1', 'Trần Văn Sơn'), kt('t2', 'Lê Minh Quân', true), kt('t3', 'Thợ đã xoá', false, false)]}
          trangThai={{}} choTaiKhoanKT={choTaiKhoanKT} soTicket={{ t1: 3 }} soLichHen={{ t1: 2 }} />
      </CauHinhBangDs>
    </DsRoot>,
  )

describe('RosterKyThuat (tab Kỹ thuật — khuôn bảng 08/12)', () => {
  it('mỗi thợ: tên (cột chính), loại CTV, số ticket đang mở (mặc định 0); thợ đã xoá không hiện; nút "Thêm kỹ thuật"', () => {
    mo()
    const bang = screen.getByRole('table', { name: 'Kỹ thuật' })
    for (const t of ['Trần Văn Sơn', 'Lê Minh Quân', 'CTV', 'Nhân viên', '3', '0']) expect(bang.textContent).toContain(t)
    expect(bang.textContent).not.toContain('Thợ đã xoá')
    expect(bang.textContent).not.toContain('—')
    expect(bang.textContent).not.toContain('Hoạt động')
    // Cột Đăng nhập chỉ khi có quyền cấp tài khoản.
    expect(within(bang).queryByRole('columnheader', { name: /Đăng nhập/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Thêm kỹ thuật' })).toBeTruthy()
  })
  it('sửa tại ô (thay form "sửa" cũ): đổi SĐT → suaKyThuat gửi ĐỦ hồ sơ', async () => {
    const user = userEvent.setup()
    mo()
    await user.click(screen.getByRole('button', { name: /Sửa SĐT Trần Văn Sơn/ }))
    const o = screen.getByRole('textbox', { name: /SĐT/ })
    await user.clear(o)
    await user.type(o, '0900000002{Enter}')
    // Lưu theo dòng (CEO 09/12): Enter chưa ghi; Huỷ trả giá trị cũ, Lưu mới gọi server.
    expect(suaKyThuat).not.toHaveBeenCalled()
    await user.click(await screen.findByRole('button', { name: 'Lưu' }))
    expect(suaKyThuat).toHaveBeenCalledWith('t1', expect.objectContaining({ ten: 'Trần Văn Sơn', sdt: '0900000002', la_ctv: false, hoat_dong: true }))
  })
  it('Huỷ của dòng: ô về giá trị cũ, không gọi server, cụm Huỷ/Lưu biến mất', async () => {
    const user = userEvent.setup()
    suaKyThuat.mockClear()
    mo()
    await user.click(screen.getByRole('button', { name: /Sửa SĐT Trần Văn Sơn/ }))
    const o = screen.getByRole('textbox', { name: /SĐT/ })
    await user.clear(o)
    await user.type(o, '0900000002{Enter}')
    expect(screen.getByText('0900000002')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByText('0900000002')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull()
    expect(suaKyThuat).not.toHaveBeenCalled()
  })
  it('bấm tên → thẻ: tab Tài khoản có Xoá → hộp nhắc chuyến hẹn; có quyền → cột Đăng nhập', async () => {
    const user = userEvent.setup()
    mo(true)
    expect(within(screen.getByRole('table', { name: 'Kỹ thuật' })).getByRole('columnheader', { name: /Đăng nhập/ })).toBeTruthy()
    fireEvent.click(within(screen.getByRole('table', { name: 'Kỹ thuật' })).getByRole('button', { name: 'Trần Văn Sơn' }))
    expect(replace).toHaveBeenLastCalledWith('/danh-sach-nguoi?tab=kt&xem=t1', { scroll: false })
    const the = screen.getByRole('complementary', { name: /Xem nhanh/ })
    expect(within(the).getByText('Thêm email để cấp đăng nhập.')).toBeTruthy()
    await user.click(within(the).getByRole('button', { name: 'Xoá khỏi danh sách' }))
    const hop = await screen.findByRole('alertdialog', { name: 'Xoá Trần Văn Sơn khỏi danh sách?' })
    expect(hop.textContent).toContain('Chuyển 3 ticket đang mở sang')
    expect(hop.textContent).toContain('Còn 2 chuyến hẹn sắp tới')
  })
})

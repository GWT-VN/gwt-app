// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { KhungChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { DsRoot } from '@/components/ui/ds-root'
import { BangLechQuyen } from './BangLechQuyen'

const { replace, sp } = vi.hoisted(() => ({ replace: vi.fn(), sp: { v: '' } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => '/nhan-vien/phan-quyen',
  useSearchParams: () => new URLSearchParams(sp.v),
}))
vi.mock('@/app/actions', () => ({ luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn() }))
vi.mock('@/lib/nen-tang/ma-tran', () => ({ xoaLech: vi.fn() }))

const d = { email: null, ma_quyen: 'quyen_la', luat_cu: true, ma_tran: false, so_lan: 4, lan_cuoi: '2026-12-01T03:00:00Z' }
const mo = (ds = [d], tong = ds.length) =>
  render(
    <DsRoot><CauHinhBangDs><KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{}}>
      <BangLechQuyen ds={ds} tong={tong} tabRieng={[]} quyenTabChung={false} />
    </KhungChon></CauHinhBangDs></DsRoot>,
  )

test('Lệch quyền theo khuôn: cột chính Việc, nhãn CHẶN, email trống không "—", nút xoá nhật ký, bấm việc → thẻ (nhãn = mã quyền)', () => {
  mo()
  const bang = screen.getByRole('table', { name: 'Lệch — ma trận nói khác luật đang chạy' })
  expect(bang.textContent).not.toContain('—')
  expect(within(bang).getByText('CHẶN')).toBeTruthy()
  expect(within(bang).getByText('làm được')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Xoá nhật ký, đo lại' })).toBeTruthy()
  expect(screen.getByRole('tab', { name: 'Sẽ chặn' })).toBeTruthy()
  fireEvent.click(within(bang).getByRole('button', { name: 'quyen_la' }))
  expect(replace).toHaveBeenLastCalledWith('/nhan-vien/phan-quyen?xem=%7Cquyen_la', { scroll: false })
})

test('chưa ghi nhận lệch → EmptyState giải thích, không nút xoá', () => {
  mo([], 0)
  expect(screen.getByRole('heading', { name: 'Chưa ghi nhận lệch nào' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Xoá nhật ký, đo lại' })).toBeNull()
})

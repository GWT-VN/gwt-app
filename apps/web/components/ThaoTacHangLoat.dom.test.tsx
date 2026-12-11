// @vitest-environment jsdom
// Thanh chọn nhiều Khách hàng (CEO 30/11 "UI không phải dạng button outline thế này mà dạng flat button"): chỉ DS —
// Button ghost sm, Xoá = ghost chữ danger + ConfirmDialog, form = Select / Input DS; Huỷ = Button ghost.
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

const { capNhatHangLoat, xoaHangLoat } = vi.hoisted(() => ({
  capNhatHangLoat: vi.fn(async () => ({ ok: true as const })),
  xoaHangLoat: vi.fn(async () => ({ ok: true as const })),
}))
vi.mock('@/app/actions', () => ({ capNhatHangLoat, xoaHangLoat }))
vi.mock('@/bang', () => ({ useDaChon: () => ({ daChon: ['k1', 'k2'], soDong: 2, boChonHet: vi.fn() }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { DsRoot } from '@/components/ui/ds-root'
import { SUA_HL_KHACH } from '@/lib/danhSach'
import { ThaoTacHangLoat } from './ThaoTacHangLoat'

const ve = (choPhepXoa = true) =>
  render(
    <DsRoot>
      <ThaoTacHangLoat bang="cs_customers" truong={SUA_HL_KHACH} choPhepXoa={choPhepXoa} />
    </DsRoot>,
  )

test('nút thanh = Button DS ghost sm (phẳng, không outline); Xoá chữ danger; không quyền xoá → không có nút Xoá', () => {
  ve()
  for (const ten of ['Cập nhật hàng loạt', 'Xoá hàng loạt']) {
    const nut = screen.getByRole('button', { name: ten })
    expect(nut.getAttribute('data-slot')).toBe('button')
    expect(nut.getAttribute('data-variant')).toBe('ghost')
    expect(nut.getAttribute('data-size')).toBe('sm')
    expect(nut.className).not.toMatch(/bg-white|slate-|red-d|rounded-lg|inset_0_0_0_1px/)
  }
  expect(screen.getByRole('button', { name: 'Xoá hàng loạt' }).className).toContain('[&[data-variant=ghost][data-size]]:text-(--color-text-danger-ghost)!')
})

test('không quyền xoá → chỉ Cập nhật', () => {
  ve(false)
  expect(screen.queryByRole('button', { name: 'Xoá hàng loạt' })).toBeNull()
})

test('mở form: Select DS chọn trường + Input DS; Áp = Button DS; Huỷ = Button ghost đóng form; Áp hỏi ConfirmDialog trước khi gọi', async () => {
  const user = userEvent.setup()
  ve()
  await user.click(screen.getByRole('button', { name: 'Cập nhật hàng loạt' }))
  expect(screen.getByRole('combobox', { name: 'Trường cần cập nhật' }).getAttribute('data-slot')).toBe('select-trigger')
  expect(screen.getByRole('textbox', { name: 'Giá trị Tỉnh/TP' }).getAttribute('data-slot')).toBe('input')
  expect(screen.getByRole('button', { name: 'Áp cho 2' }).getAttribute('data-slot')).toBe('button')
  await user.type(screen.getByRole('textbox', { name: 'Giá trị Tỉnh/TP' }), 'Huế')
  await user.click(screen.getByRole('button', { name: 'Áp cho 2' }))
  const hop = await screen.findByRole('alertdialog')
  expect(capNhatHangLoat).not.toHaveBeenCalled()
  await user.click(within(hop).getByRole('button', { name: 'Huỷ' }))
  expect(capNhatHangLoat).not.toHaveBeenCalled()
  const huy = screen.getByRole('button', { name: 'Huỷ' })
  expect(huy.getAttribute('data-variant')).toBe('ghost')
  await user.click(huy)
  expect(screen.getByRole('button', { name: 'Cập nhật hàng loạt' })).toBeTruthy()
})

test('Xoá hỏi ConfirmDialog (pha) — Huỷ không gọi xoá; xác nhận mới gọi', async () => {
  const user = userEvent.setup()
  ve()
  await user.click(screen.getByRole('button', { name: 'Xoá hàng loạt' }))
  const hop = await screen.findByRole('alertdialog', { name: 'Xoá 2 dòng đã chọn?' })
  await user.click(within(hop).getByRole('button', { name: 'Huỷ' }))
  expect(xoaHangLoat).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Xoá hàng loạt' }))
  await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Xoá 2 dòng' }))
  expect(xoaHangLoat).toHaveBeenCalledWith('cs_customers', ['k1', 'k2'])
})

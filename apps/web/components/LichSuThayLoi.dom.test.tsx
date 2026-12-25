// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { DsRoot } from '@/components/ui/ds-root'
import { LichSuThayLoi } from './LichSuThayLoi'

const { sua, xoa } = vi.hoisted(() => ({ sua: vi.fn(async () => ({ ok: true, applied: true })), xoa: vi.fn(async () => ({ ok: false, error: 'Không đủ quyền' })) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/app/actions', () => ({ suaReplacement: sua, deleteReplacement: xoa }))

const mo = async (muc: string) => {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Thao tác lần thay PCF' }), { key: 'Enter' })
  fireEvent.click(await screen.findByRole('menuitem', { name: muc }))
}

test('sửa ghi chú rồi lưu; xoá bị từ chối thì hộp ở lại và nói lý do', async () => {
  render(<DsRoot><LichSuThayLoi serial="S1" items={[{ id: 'r1', filter_code: 'PCF', replaced_at: '2026-01-05', note: 'cũ' }]} /></DsRoot>)
  await mo('Sửa')
  fireEvent.change(screen.getByLabelText('Ghi chú'), { target: { value: ' mới ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
  await waitFor(() => expect(sua).toHaveBeenCalledWith('r1', { filter_code: 'PCF', replaced_at: '2026-01-05', note: 'mới' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  await mo('Xoá')
  fireEvent.click(screen.getByRole('button', { name: 'Xoá' }))
  expect(await screen.findByText('Không đủ quyền')).toBeTruthy()
  expect(xoa).toHaveBeenCalledWith('r1', 'S1')
})

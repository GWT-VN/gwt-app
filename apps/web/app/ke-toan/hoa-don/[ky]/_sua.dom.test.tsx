// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from '@/components/ui/context-menu'
import { DsRoot } from '@/components/ui/ds-root'
import { Toaster } from '@/components/ui/sonner'

const A = vi.hoisted(() => ({ suaDong: vi.fn(), datLuat: vi.fn(), tatLuat: vi.fn() }))
vi.mock('../../actions', () => A)
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
import { KhuSuaHoaDon, MenuDong, OMa } from './_sua'

const MA = [{ gt: 'cp.vc', nhan: 'cp.vc · Vận chuyển', phu: 'TK 6417' }, { gt: 'BOLOC', nhan: 'BOLOC · Bộ lọc', phu: 'Hàng hóa' }]
const D = { id: 7, so_hd: '11001', code: null as string | null, code_name: null as string | null, ten_ban: 'CONG TY VI DU A', ten_hang: 'Cước vận chuyển tháng', huong: 'vao' as const, can_xem: true }
const ve = (o: React.ReactNode, huong: 'vao' | 'ra' = 'vao') => render(<DsRoot><KhuSuaHoaDon ma={MA} huong={huong}>{o}</KhuSuaHoaDon><Toaster /></DsRoot>)
beforeEach(() => { vi.clearAllMocks(); for (const f of Object.values(A)) f.mockResolvedValue({ ok: true, id: 9, moi: true }) })

test('ô Mã trống: không gạch ngang; bấm → gõ tìm → chọn → lưu đúng dòng, hoàn tác về mã cũ', async () => {
  const user = userEvent.setup()
  ve(<OMa d={{ ...D, code: 'BOLOC', code_name: 'Bộ lọc' }} />)
  await user.click(screen.getByRole('button', { name: /Sửa mã HĐ 11001/ }))
  await user.type(await screen.findByRole('combobox'), 'van chuyen')
  await user.click(await screen.findByRole('option', { name: /Vận chuyển/ }))
  await waitFor(() => expect(A.suaDong).toHaveBeenCalledWith({ lineId: 7, code: 'cp.vc' }))
  await user.click(await screen.findByRole('button', { name: 'Hoàn tác' }))
  await waitFor(() => expect(A.suaDong).toHaveBeenLastCalledWith({ lineId: 7, code: 'BOLOC' }))
})

test('ô Mã chưa có giá trị: nút "Thêm mã", không hiện "—"; bán ra không có mã chi phí để chọn', async () => {
  const user = userEvent.setup()
  const { container } = ve(<OMa d={{ ...D }} />, 'ra')
  expect(container.textContent).not.toContain('—')
  await user.click(screen.getByRole('button', { name: /mã/i }))
  expect((await screen.findAllByRole('option')).map((x) => x.textContent)).toEqual([expect.stringContaining('BOLOC')])
})

test('Đặt thành luật: hỏi lại bằng câu luật rõ ràng, đặt xong gỡ được ngay', async () => {
  const user = userEvent.setup()
  ve(<ContextMenu><ContextMenuTrigger>dòng</ContextMenuTrigger><ContextMenuContent><MenuDong d={{ ...D, code: 'cp.vc', code_name: 'Vận chuyển' }} /></ContextMenuContent></ContextMenu>)
  await user.pointer({ keys: '[MouseRight]', target: screen.getByText('dòng') })
  await user.click(await screen.findByRole('menuitem', { name: 'Đặt luật theo bên bán' }))
  const hop = await screen.findByRole('alertdialog')
  expect(hop.textContent).toContain('CONG TY VI DU A')
  expect(hop.textContent).toContain('cp.vc')
  await user.click(screen.getByRole('button', { name: 'Đặt luật' }))
  await waitFor(() => expect(A.datLuat).toHaveBeenCalledWith({ lineId: 7, kind: 'supplier' }))
  await user.click(await screen.findByRole('button', { name: 'Hoàn tác' }))
  await waitFor(() => expect(A.tatLuat).toHaveBeenCalledWith(9))
})

test('luật đã có sẵn: không đưa nút gỡ (gỡ sẽ mất luật cũ); dòng chưa có mã: không có mục đặt luật', async () => {
  A.datLuat.mockResolvedValue({ ok: true, id: 3, moi: false })
  const user = userEvent.setup()
  const menu = (d: typeof D) => <ContextMenu><ContextMenuTrigger>dòng</ContextMenuTrigger><ContextMenuContent><MenuDong d={d} /></ContextMenuContent></ContextMenu>
  const { unmount } = ve(menu({ ...D }))
  await user.pointer({ keys: '[MouseRight]', target: screen.getByText('dòng') })
  expect(screen.queryByRole('menuitem', { name: /Đặt luật/ })).toBeNull()
  unmount()
  ve(menu({ ...D, code: 'cp.vc', code_name: 'Vận chuyển' }))
  await user.pointer({ keys: '[MouseRight]', target: screen.getByText('dòng') })
  await user.click(await screen.findByRole('menuitem', { name: 'Mã này đúng' }))
  await waitFor(() => expect(A.suaDong).toHaveBeenCalledWith({ lineId: 7 }))
  await user.pointer({ keys: '[MouseRight]', target: screen.getByText('dòng') })
  await user.click(await screen.findByRole('menuitem', { name: 'Đặt luật theo tên hàng' }))
  await user.click(await screen.findByRole('button', { name: 'Đặt luật' }))
  await screen.findByText(/đã có từ trước/)
  expect(screen.queryByRole('button', { name: 'Hoàn tác' })).toBeNull()
})

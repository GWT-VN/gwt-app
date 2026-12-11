// @vitest-environment jsdom
// Phân tích chuyên sâu theo khuôn bảng + panel 08/12 (vỏ BangMkt) — trước 08/12 là Table thường, dòng là link sang `[id]`.
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import DeepAnalysesView from './DeepAnalysesView'
import { DsRoot } from '@/components/ui/ds-root'
import type { DeepRow } from '@/lib/marketing/supabase-mkt'

const { push, replace, url } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), url: { q: '' } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/wiki/marketing/du-lieu/phan-tich-sau',
  useSearchParams: () => new URLSearchParams(url.q),
}))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(),
}))
beforeEach(() => { url.q = '' })

const deep = (id: string, video_title: string, content_category: string, useful_advice: string[] | null) =>
  ({ id, video_title, channel_name: 'Kênh mẫu', platform: 'tiktok', content_category, useful_advice, viral_elements: null,
     gwt_application: 'Áp mẫu cho GWT' }) as unknown as DeepRow
const rows = [deep('d1', 'Mổ video lọc nước', 'A1', ['Mẹo một', 'Mẹo hai']), deep('d2', 'Mổ video RO', 'A2', null)]

test('bảng khuôn F: cột chính Video ghim, ô trống không "—", số mẹo là chữ (không chip)', () => {
  render(<DsRoot><DeepAnalysesView rows={rows} coTab /></DsRoot>)
  const bang = screen.getByRole('table', { name: 'Video đã mổ sâu' })
  expect(within(bang).getByRole('columnheader', { name: /^Video/ }).hasAttribute('data-ghim')).toBe(true)
  expect(within(bang).getByText('2 mẹo')).toBeTruthy()
  expect(within(bang).queryByText('—')).toBeNull()
  expect(screen.getByRole('tablist', { name: 'Tab video' })).toBeTruthy()
  expect(screen.getByText(/trên 2 video/)).toBeTruthy()
})

test('bấm tên → panel Xem nhanh `?xem=`; panel có ⤢ trang đầy đủ + tab Chi tiết (lời khuyên)', async () => {
  localStorage.setItem('gwt:xem-nhanh', '1') // công tắc Xem nhanh bật
  const user = userEvent.setup()
  const { rerender } = render(<DsRoot><DeepAnalysesView rows={rows} /></DsRoot>)
  await user.click(screen.getByRole('button', { name: 'Mổ video lọc nước' }))
  expect(replace).toHaveBeenLastCalledWith(expect.stringContaining('xem=d1'), { scroll: false })
  url.q = 'xem=d1'
  rerender(<DsRoot><DeepAnalysesView rows={rows} /></DsRoot>)
  const panel = await screen.findByRole('complementary', { name: /^Xem nhanh/ })
  expect(within(panel).getByRole('heading', { name: 'Mổ video lọc nước' })).toBeTruthy()
  expect(within(panel).getByRole('link', { name: /Mở toàn trang/ }).getAttribute('href')).toBe('/wiki/marketing/du-lieu/phan-tich-sau/d1')
  expect(within(panel).getByText('Mẹo hai')).toBeTruthy()
})

test('chuột phải dòng → Mở chi tiết sang trang `[id]`', async () => {
  render(<DsRoot><DeepAnalysesView rows={rows} /></DsRoot>)
  fireEvent.contextMenu(screen.getByRole('button', { name: 'Mổ video RO' }).closest('tr')!)
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Mở chi tiết' }))
  expect(push).toHaveBeenLastCalledWith('/wiki/marketing/du-lieu/phan-tich-sau/d2')
})

test('lọc tuyến theo URL (tab A2)', () => {
  url.q = 'tuyen=A2'
  render(<DsRoot><DeepAnalysesView rows={rows} /></DsRoot>)
  expect(screen.getByRole('button', { name: 'Mổ video RO' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Mổ video lọc nước' })).toBeNull()
})

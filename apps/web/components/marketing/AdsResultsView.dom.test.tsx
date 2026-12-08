// @vitest-environment jsdom
// Kết quả Ads theo khuôn bảng + panel 08/12: bảng Chiến dịch (BangMkt) thay bảng Xếp hạng + tab "Theo camp". Dữ liệu = số
// ads tĩnh của repo (lib/marketing/data/ads-results — không có PII).
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import AdsResultsView from './AdsResultsView'
import { campLabel, TenMo } from './ads/shared'
import { DsRoot } from '@/components/ui/ds-root'
import { buildCreatives, judgeCamp } from '@/lib/marketing/ads-analysis'
import { ADS_WEEKS } from '@/lib/marketing/data/ads-results'

const { push, replace, url } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), url: { q: '' } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/wiki/marketing/du-lieu/ads-results',
  useSearchParams: () => new URLSearchParams(url.q),
}))
vi.mock('@/app/actions', () => ({
  luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn(),
}))
beforeEach(() => { url.q = ''; replace.mockClear() })

const groups = buildCreatives(ADS_WEEKS)
const xepHang = groups
  .flatMap((g) => g.camps.flatMap((camp) => {
    const v = judgeCamp(camp, ADS_WEEKS)
    return v && v.decision !== 'stale' ? [{ camp, v }] : []
  }))
  .sort((a, b) => a.v.ratio! - b.v.ratio!)
const bang = () => screen.getByRole('table', { name: 'Chiến dịch' })

test('bảng Chiến dịch: thứ tự mặc định = xếp hạng cũ (rẻ so chuẩn lên đầu), tiền căn phải, số đếm căn trái', () => {
  render(<DsRoot><AdsResultsView weeks={ADS_WEEKS} /></DsRoot>)
  const dong = within(bang()).getAllByRole('row').slice(1)
  expect(within(dong[0]).getByRole('button', { name: campLabel(xepHang[0].camp) })).toBeTruthy()
  // Cột chính đứng đầu, ghim; Hạng là số đếm (căn trái), Cost/result là tiền (căn phải — A7).
  const head = (ten: RegExp) => within(bang()).getByRole('columnheader', { name: ten })
  expect(head(/^Camp/).hasAttribute('data-ghim')).toBe(true)
  expect(head(/^Cost\/result/).className).toMatch(/text-right/)
  expect(head(/^Hạng/).className).not.toMatch(/text-right/)
  expect(head(/^SĐT/).className).not.toMatch(/text-right/)
  // Ô trống không "—" (A4).
  expect(within(bang()).queryByText('—')).toBeNull()
  expect(screen.getByText(/trên \d+ camp/)).toBeTruthy()
})

test('mở camp bằng phím Enter → panel Xem nhanh `?xem=`, một lần cho mỗi thao tác', async () => {
  const user = userEvent.setup()
  render(<DsRoot><AdsResultsView weeks={ADS_WEEKS} /></DsRoot>)
  const nut = within(bang()).getByRole('button', { name: campLabel(xepHang[0].camp) })
  nut.focus()
  await user.keyboard('{Enter}')
  expect(replace).toHaveBeenCalledTimes(1)
  expect(new URL(replace.mock.calls[0][0], 'http://x').searchParams.get('xem')).toBe(xepHang[0].camp.key)
})

test('panel camp: tiêu đề = tên camp, tab Chi tiết = số từng kỳ (thay tab "Theo camp"); creative nhiều camp có thêm bảng gộp', async () => {
  const g = groups.find((x) => x.camps.length > 1)!
  const camp = g.camps[0]
  url.q = `xem=${encodeURIComponent(camp.key)}`
  render(<DsRoot><AdsResultsView weeks={ADS_WEEKS} /></DsRoot>)
  const panel = await screen.findByRole('complementary', { name: /^Xem nhanh/ })
  expect(within(panel).getByRole('heading', { name: campLabel(camp) })).toBeTruthy()
  expect(within(panel).getByRole('table', { name: 'Kết quả từng kỳ của camp' })).toBeTruthy()
  expect(within(panel).getByRole('table', { name: 'Kết quả từng kỳ của cả creative' })).toBeTruthy()
  expect(screen.queryByRole('tab', { name: 'Theo camp' })).toBeNull()
})

test('bấm camp ở thẻ "Cần quyết định" → tab Chiến dịch + `?xem=` camp đó', async () => {
  const user = userEvent.setup()
  render(<DsRoot><AdsResultsView weeks={ADS_WEEKS} /></DsRoot>)
  await user.click(screen.getByRole('tab', { name: 'Xu hướng' }))
  const the = screen.getByRole('heading', { name: /Cần quyết định/ }).closest('section') as HTMLElement
  const nut = within(the).getAllByRole('button')[0]
  await user.click(nut)
  expect(screen.getByRole('tab', { name: 'Chiến dịch', selected: true })).toBeTruthy()
  const xem = new URL(replace.mock.lastCall![0], 'http://x').searchParams.get('xem')
  expect(nut.textContent).toContain(campLabel(groups.flatMap((x) => x.camps).find((c) => c.key === xem)!))
})

test('tên nút = chữ đang hiện, ngữ cảnh ẩn đứng trước — WCAG 2.5.3', () => {
  render(
    <TenMo onOpen={() => {}} ngu="CTS20 chuyên gia">
      <span aria-hidden="true">↳</span> lên 01/11 <span>· Mới</span>
    </TenMo>,
  )
  const nut = screen.getByRole('button', { name: 'CTS20 chuyên gia lên 01/11 · Mới' })
  expect(nut.hasAttribute('aria-label')).toBe(false)
})

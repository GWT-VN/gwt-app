// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import WikiShell, { OTimWiki } from './WikiShell'
import { TabMayWiki } from './TabMayWiki'
import { DsRoot } from '@/components/ui/ds-root'
import { SAN_PHAM } from '@/lib/wiki/data/san-pham'
import { tabCuaMay } from '@/lib/wiki/kieu'
import { duongDanWiki } from '@/lib/wiki/nav'

const duong = vi.hoisted(() => ({ p: '', push: vi.fn() }))
vi.mock('next/navigation', () => ({ usePathname: () => duong.p, useRouter: () => ({ push: duong.push }), useSearchParams: () => new URLSearchParams() }))
afterEach(cleanup)

const mo = (p: string) => {
  duong.p = p
  render(<DsRoot><WikiShell chang={duongDanWiki()} searchIndex={[]}><OTimWiki />Nội dung</WikiShell></DsRoot>)
  const thanh = document.querySelector<HTMLElement>('[data-slot=thanh-tren]')
  if (!thanh) return null
  const nav = within(thanh).getByRole('navigation')
  return {
    link: within(nav).getAllByRole('link').filter((a) => a.getAttribute('href')).map((a) => [a.textContent, a.getAttribute('href')]),
    cuoi: nav.querySelector('[aria-current=page]')?.textContent,
  }
}

test('trang nội dung: thanh trên "‹ Phòng ban / Trang" như mọi trang chi tiết', () => {
  expect(mo('/wiki/marketing/khung/5a')).toEqual({ link: [['Marketing', '/wiki/marketing']], cuoi: 'Chiến lược 5A' })
  cleanup()
  expect(mo('/wiki/san-pham/ush10/phan/an-toan')).toEqual({ link: [['Sản phẩm', '/wiki/san-pham']], cuoi: 'Máy lọc nước GE USH10' })
})

test('trang con sâu hơn: tên trang cha là link', () => {
  expect(mo('/wiki/marketing/khung/quy-trinh/abc')).toEqual({
    link: [['Marketing', '/wiki/marketing'], ['Quy trình sản xuất', '/wiki/marketing/khung/quy-trinh']], cuoi: undefined,
  })
})

test('trang chủ và màn phòng ban: không có đường dẫn', () => {
  for (const p of ['/wiki', '/wiki/san-pham', '/wiki/marketing', '/wiki/ky-thuat']) {
    expect(mo(p), p).toBeNull()
    cleanup()
  }
})

test('tab máy: đường link quyết định tab đang mở; tab hai trang có nút chuyển bên trong', async () => {
  duong.p = '/wiki/san-pham/ush10/phan/nguyen-lieu-mkt'
  render(<DsRoot><TabMayWiki tab={tabCuaMay(SAN_PHAM.find((s) => s.ma === 'ush10')!)}>Nội dung</TabMayWiki></DsRoot>)
  expect(screen.getByRole('tab', { name: 'Được nói gì' }).getAttribute('aria-selected')).toBe('true')
  expect(screen.getByRole('tab', { name: 'Nguyên liệu viết bài' }).getAttribute('aria-selected')).toBe('true')
  await userEvent.click(screen.getByRole('tab', { name: 'Tra số liệu' }))
  expect(duong.push).toHaveBeenCalledWith('/wiki/san-pham/ush10/tra-cuu')
})

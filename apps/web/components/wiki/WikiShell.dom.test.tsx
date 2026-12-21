// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import WikiShell from './WikiShell'
import { DsRoot } from '@/components/ui/ds-root'
import { menuWiki } from '@/lib/wiki/nav'

const duong = vi.hoisted(() => ({ p: '/wiki/marketing/khung/5a' }))
vi.mock('next/navigation', () => ({ usePathname: () => duong.p, useRouter: () => ({ push: vi.fn() }) }))

const ve = () => render(<DsRoot><WikiShell menu={menuWiki()} searchIndex={[]}>Nội dung</WikiShell></DsRoot>)

test('đường dẫn Wiki dựng từ menu app: Wiki › khu › trang; Tổng quan khu không lặp tên trang', () => {
  ve()
  const nav = screen.getByRole('navigation', { name: /breadcrumb|đường dẫn/i })
  expect(within(nav).getByRole('link', { name: 'Wiki' }).getAttribute('href')).toBe('/wiki')
  expect(within(nav).getByRole('link', { name: 'Marketing video' }).getAttribute('href')).toBe('/wiki/marketing')
  expect(within(nav).getByText('Chiến lược 5A').getAttribute('aria-current')).toBe('page')
})

test('trang khu (Tổng quan) và trang con sâu của máy: không có mục thứ ba thừa', () => {
  duong.p = '/wiki/marketing'
  const { unmount } = ve()
  let nav = screen.getByRole('navigation', { name: /breadcrumb|đường dẫn/i })
  expect(within(nav).getByText('Marketing video').getAttribute('aria-current')).toBe('page')
  expect(within(nav).getAllByRole('listitem').filter((li) => li.textContent).length).toBe(2)
  unmount()
  duong.p = '/wiki/san-pham/ush10/tra-cuu'
  ve()
  nav = screen.getByRole('navigation', { name: /breadcrumb|đường dẫn/i })
  expect(within(nav).getByRole('link', { name: 'Sản phẩm' })).toBeTruthy()
})

test('menu Wiki: mỗi khu có nội dung là một nhóm, mở đầu bằng Tổng quan, href không trùng', () => {
  const m = menuWiki()
  expect(m[0]).toMatchObject({ href: '/wiki' })
  const hrefs = m.flatMap((x) => (x.con ? x.con.map((c) => c.href) : [x.href]))
  expect(new Set(hrefs).size).toBe(hrefs.length)
  for (const g of m.slice(1)) expect(g.con?.[0]?.ten).toBe('Tổng quan')
})

import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'

vi.mock('@/app/actions', () => ({ ganKenh: vi.fn() }))
import { logoNguon } from './NguonKhach'

const ve = (ten: string) => renderToStaticMarkup(<>{logoNguon(ten)}</>)

test('logo nguồn: nền tảng → SVG thương hiệu; kênh khác → icon DS; lạ → không có', () => {
  expect(ve('Ecom · Shopee')).toContain('data-logo="Shopee"')
  expect(ve('Ecom · Tiktok')).toContain('data-logo="TikTok"')
  expect(ve('Zalo OA')).toContain('data-logo="Zalo"')
  expect(ve('Facebook')).toContain('data-logo="Facebook"')
  expect(ve('Đại lý · Hume')).toContain('<svg')
  expect(ve('Đại lý · Hume')).not.toContain('data-logo')
  expect(ve('CRM Odoo')).toBe('')
})

// @vitest-environment jsdom
// Sổ trường ticket (CEO 30/11 "phải gom"): mỗi trường khai MỘT lần — Bảng, ListView, Kanban, lọc, Xem nhanh đều sinh từ sổ.
import { render } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'

const { sp } = vi.hoisted(() => ({ sp: { v: '' } }))
vi.mock('@/app/actions', () => ({}))
vi.mock('@/app/work/actions', () => ({}))
vi.mock('@/app/ticket/loi-actions', () => ({}))
vi.mock('@/app/ticket/trang-thai-actions', () => ({}))
vi.mock('./sua-ticket', () => ({}))
vi.mock('./the-tab', () => ({ HopGanViec: () => null }))
vi.mock('@/components/ui/sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn(), dangChay: vi.fn(), dong: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/ticket',
  useSearchParams: () => new URLSearchParams(sp.v),
}))

import { truongTheTu } from '@/components/ui/truong-man'
import { DsRoot } from '@/components/ui/ds-root'
import { COT, COT_DS, TicketF } from './ds-f'
import { SO_TRUONG_F, TRUONG_F } from './truong-f'

const TEN = 'Máy lọc nước GE CTS20'
const T = {
  ticket_code: 'DEMO-1',
  customer_name: 'Khách demo An',
  khan: false,
  state: 'Open',
  created_at: '2026-11-20T02:00:00Z',
  product_name: TEN,
  internal_code: 'GPUN-CTS20',
  serial: 'S-DEMO-1',
  source_serial: 'S-DEMO-1',
  warranty_activated: true,
  con_han_may: true,
  dong_may: [{ nhan: 'CTS20 · CTS20: rò nước', serial: 'S-DEMO-1', internal_code: 'GPUN-CTS20', loi_code: 'L1', loi_ten: 'CTS20: rò nước', chuaPhanLoai: false }],
} as unknown as Ticket

const theoId = new Map(SO_TRUONG_F.map((f) => [f.id, f]))

describe('mọi dạng xem sinh từ sổ: cùng id · tên · vai', () => {
  test('Bảng (COT): Máy (khoá, ghim) · Mã (khoá) · Loại lỗi (chính) — CEO 08/12; cột chính Bảng khai ở `bang.chinh`', () => {
    for (const c of COT) {
      const f = theoId.get(c.id)!
      expect(c.ten).toBe(f.ten)
      expect(!!c.chinh).toBe(f.bang?.chinh ?? f.vai === 'chinh')
    }
    expect(COT.slice(0, 3).map((c) => c.id)).toEqual(['may', 'ma', 'loi'])
    expect(COT.slice(0, 2)).toMatchObject([{ id: 'may', khoa: true }, { id: 'ma', khoa: true }])
    expect(COT.filter((c) => c.chinh).map((c) => c.id)).toEqual(['loi'])
  })
  test('ListView (COT_DS): ô gộp lấy tên các trường; dòng tên "MÃ · Tên khách" khai trong sổ', () => {
    for (const c of COT_DS) {
      const f = theoId.get(c.id)!
      expect(c.ten).toBe((f.ds!.gop ?? [f.id]).map((id) => theoId.get(id)!.ten).join(' · '))
      expect(!!c.chinh).toBe(f.vai === 'chinh')
    }
    expect(theoId.get(COT_DS[0].id)!.ds!.gop).toEqual(['ma', 'khach'])
  })
  test('Kanban + lọc (TRUONG_F)', () => {
    for (const x of truongTheTu(SO_TRUONG_F, T)) expect(x.ten).toBe(theoId.get(x.id)!.ten)
    for (const x of TRUONG_F) expect(x.ten).toBe(theoId.get(x.id)!.ten)
    // URL lọc giữ nguyên (CHUAN-FILTER + tab cũ).
    expect(TRUONG_F.map((x) => x.id)).toEqual(['tt', 'khan', 'cs', 'loi', 'bh', 'loai', 'tinh', 'tao', 'khach', 'ma', 'may'])
  })
})

test.each([
  ['Bảng', ''],
  ['ListView', 'bo_cuc=gon'],
  ['Kanban', 'bo_cuc=kanban'],
  ['Xem nhanh', 'xem=DEMO-1'],
])('%s: trường máy hiện mã NGẮN "CTS20", tên đủ ở title', (_, q) => {
  sp.v = q
  const { container } = render(
    <DsRoot>
      <TicketF rows={[T]} tong={1} trang={1} soTrang={1} loaiList={[]} dsLoi={[]} />
    </DsRoot>,
  )
  // Xem nhanh: chỉ soi thẻ (bảng phía sau cũng có ô máy).
  const vung = q.startsWith('xem') ? document.querySelector<HTMLElement>('[data-slot="xem-nhanh"]')! : container
  const coTitle = [...vung.querySelectorAll<HTMLElement>(`[title*="${TEN}"]`)]
  expect(coTitle.length).toBeGreaterThan(0)
  expect(coTitle.every((e) => e.textContent!.startsWith('CTS20'))).toBe(true)
  // Không còn tên đủ hiện ra ở chữ (chỉ ở title).
  expect(vung.textContent).not.toContain(TEN)
})

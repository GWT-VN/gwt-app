import { expect, test, vi } from 'vitest'
import type { ReactElement } from 'react'

const bang = vi.hoisted(() => vi.fn(() => null))
vi.mock('@/app/actions', () => ({
  bhChoKichHoat: async () => Array.from({ length: 388 }, (_, i) => ({ serial: null, ma_don: `D${i}`, ten_noi_bo: 'Máy', ten_khach: 'A', ngay_dat_hang: '2026-01-01' })),
  listTabView: async () => [],
}))
vi.mock('@/app/may/chua-serial-actions', () => ({ dsMayChoSerial: async () => [] }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ hoiQuyen: async () => ({ viewChung: false }) }))
vi.mock('@/components/BHChoKichHoatList', () => ({ BHChoKichHoatList: bang, BangBHChoSerial: bang }))
import Trang from './page'

/** Lấy props của bảng trong cây JSX trang trả về. */
function propsBang(n: unknown): Record<string, unknown> | null {
  if (Array.isArray(n)) return n.map(propsBang).find(Boolean) ?? null
  const e = n as ReactElement<{ children?: unknown }> | null
  if (!e || typeof e !== 'object' || !('type' in e)) return null
  return (e.type as unknown) === bang ? (e.props as Record<string, unknown>) : propsBang(e.props.children)
}
const mo = async (sp: Record<string, string>) => {
  const p = propsBang(await Trang({ searchParams: Promise.resolve(sp) }))!
  return { so: (p.items as { ma_don: string }[]).length, dau: (p.items as { ma_don: string }[])[0]?.ma_don, tong: p.tong, trang: p.trang, soTrang: p.soTrang }
}

// 388 dòng vẽ một lượt = trang 5 MB, vượt giới hạn CPU của Cloudflare (Error 1102, 28/12).
test('hàng chờ kích hoạt cắt trang, bộ đếm vẫn là tổng', async () => {
  expect(await mo({})).toEqual({ so: 50, dau: 'D0', tong: 388, trang: 1, soTrang: 8 })
  expect(await mo({ trang: '8' })).toEqual({ so: 38, dau: 'D350', tong: 388, trang: 8, soTrang: 8 })
  expect(await mo({ trang: '99' })).toMatchObject({ trang: 8, so: 38 })
  expect(await mo({ trang: 'x' })).toMatchObject({ trang: 1 })
})

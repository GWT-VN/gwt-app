import { beforeEach, describe, expect, it, vi } from 'vitest'

let dong: Record<string, unknown> | null = null
let ghi: Record<string, unknown>[] = []
function bang() {
  const b: Record<string, unknown> = {}
  for (const m of ['select', 'eq']) b[m] = () => b
  b.maybeSingle = async () => ({ data: dong, error: null })
  b.update = (x: Record<string, unknown>) => { ghi.push(x); return b }
  b.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: null, error: null }).then(res)
  return b
}
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/lib/nen-tang/db', () => ({ dataClient: () => ({ from: bang }) }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireNhanSu: vi.fn(async () => ({})) }))
vi.mock('@/lib/nen-tang/gac-cong', () => ({ coTheVaoSales: () => true }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ coQuyen: vi.fn(async () => true) }))
vi.mock('@/lib/nen-tang/nhat-ky', () => ({ ghiAudit: vi.fn(async () => {}) }))
vi.mock('@/bang/locDb', async (goc) => ({ ...(await goc<object>()), homNayVN: () => '2026-12-24' }))

import { ketThucSom } from './actions'

beforeEach(() => { ghi = [] })

describe('ketThucSom', () => {
  it('đã hết hạn → từ chối, không đổi ngày kết thúc', async () => {
    dong = { trang_thai: 'ban_hanh', tu_ngay: '2026-09-01', den_ngay: '2026-09-30' }
    expect(await ketThucSom('1')).toEqual({ ok: false, error: 'Chương trình đã hết hạn, không cần kết thúc sớm.' })
    expect(ghi).toEqual([])
  })
  it('đã kết thúc / còn nháp (tab mở từ trước) → từ chối, không đè ngày kết thúc', async () => {
    for (const trang_thai of ['ket_thuc', 'nhap']) {
      dong = { trang_thai, tu_ngay: '2026-12-01', den_ngay: '2026-12-10' }
      expect(await ketThucSom('1')).toEqual({ ok: false, error: 'Chỉ kết thúc sớm được chương trình đang chạy hoặc sắp chạy.' })
    }
    expect(ghi).toEqual([])
  })
  it('đang chạy → kết thúc hôm nay (giờ Việt Nam)', async () => {
    dong = { trang_thai: 'ban_hanh', tu_ngay: '2026-12-01', den_ngay: null }
    expect(await ketThucSom('1')).toEqual({ ok: true })
    expect(ghi[0]).toMatchObject({ trang_thai: 'ket_thuc', den_ngay: '2026-12-24' })
  })
  it('chưa chạy → ngày kết thúc không sớm hơn ngày bắt đầu', async () => {
    dong = { trang_thai: 'ban_hanh', tu_ngay: '2027-01-05', den_ngay: null }
    expect(await ketThucSom('1')).toEqual({ ok: true })
    expect(ghi[0]).toMatchObject({ trang_thai: 'ket_thuc', den_ngay: '2027-01-05' })
  })
})

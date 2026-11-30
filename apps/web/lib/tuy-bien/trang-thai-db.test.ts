import { beforeEach, describe, expect, test, vi } from 'vitest'

// MD giả: customization.field_options + v_ticket_status; ghi lại mọi truy vấn (bảng + bộ lọc in).
let goi: { bang: string; in?: [string, unknown[]]; range?: [number, number] }[] = []
const OPT = [
  { id: 'c1', label: 'Đã huỷ', color: 'gray', status_group: 'Cancel', is_default: true, stale_days: null, hidden_at: null, sort_order: 11 },
  { id: 'o2', label: 'Chờ khách', color: 'pink', status_group: 'Open', is_default: false, stale_days: 14, hidden_at: null, sort_order: 6 },
  { id: 'd1', label: 'Đã sửa xong', color: 'green', status_group: 'Done', is_default: true, stale_days: null, hidden_at: null, sort_order: 8 },
  { id: 'o1', label: 'Mới tiếp nhận', color: 'gray', status_group: 'Open', is_default: true, stale_days: 14, hidden_at: null, sort_order: 1 },
]
const VIEW = [{ ticket_code: 'TK-1', option_id: 'o2' }, { ticket_code: 'TK-2', option_id: 'd1' }]
function builder(bang: string) {
  const g: (typeof goi)[number] = { bang }
  goi.push(g)
  const b: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'order']) b[k] = () => b
  b.in = (c: string, v: unknown[]) => ((g.in = [c, v]), b)
  b.range = (a: number, z: number) => ((g.range = [a, z]), b)
  const kq = () => {
    if (bang === 'field_options') return { data: OPT, error: null }
    const [c, v] = g.in!
    return { data: VIEW.filter((r) => v.includes(r[c as 'ticket_code'])), error: null }
  }
  b.then = (res: (v: unknown) => unknown) => Promise.resolve(kq()).then(res)
  return b
}
const mdClient = vi.fn(() => ({ schema: () => ({ from: builder }) }))
vi.mock('server-only', () => ({}))
vi.mock('@/lib/nen-tang/db', () => ({ mdClient: () => mdClient() }))

import { docMaTheoOption, docOptionTT, kemTrangThai } from './trang-thai-db'

beforeEach(() => {
  goi = []
  mdClient.mockClear()
  vi.unstubAllEnvs()
  vi.stubEnv('CSKH_NGUON', 'md')
})

describe('kemTrangThai', () => {
  test('md → gắn option hiệu lực (view) cho từng ticket; ticket chưa có trong view → mặc định nhóm state', async () => {
    const r = await kemTrangThai([
      { ticket_code: 'TK-1', state: 'Open' as const },
      { ticket_code: 'TK-2', state: 'Done' as const },
      { ticket_code: 'TK-3', state: 'Open' as const },
    ])
    expect(r.map((x) => x.trang_thai?.nhan)).toEqual(['Chờ khách', 'Đã sửa xong', 'Mới tiếp nhận'])
    expect(goi.map((x) => x.bang)).toEqual(['field_options', 'v_ticket_status'])
  })
  test('st → trả nguyên dòng, không gọi MD', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    const rows = [{ ticket_code: 'TK-1', state: 'Open' as const }]
    expect(await kemTrangThai(rows)).toBe(rows)
    expect(mdClient).not.toHaveBeenCalled()
  })
  test('nhiều mã → chia lô 200 mã mỗi truy vấn (URL ngắn)', async () => {
    const rows = Array.from({ length: 450 }, (_, i) => ({ ticket_code: `TK-${i}`, state: 'Open' as const }))
    await kemTrangThai(rows, await docOptionTT())
    expect(goi.filter((x) => x.bang === 'v_ticket_status').map((x) => x.in![1].length)).toEqual([200, 200, 50])
  })
})

describe('docMaTheoOption', () => {
  test('chỉ hỏi option KHÔNG mặc định; gom mã theo option', async () => {
    expect(await docMaTheoOption(await docOptionTT())).toEqual({ o2: ['TK-1'] })
    expect(goi.at(-1)?.in).toEqual(['option_id', ['o2']])
  })
})

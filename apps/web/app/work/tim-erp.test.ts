import { afterEach, describe, expect, it, vi } from 'vitest'

let kq: unknown[] = []
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/nen-tang/db', () => ({ dataClient: () => ({ rpc: async () => ({ data: kq, error: null }) }), mdClient: vi.fn() }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireNhanSu: vi.fn(async () => ({ email: 'a@gwt.vn' })) }))

import { timErp } from './actions'

const THIEU = { ok: false, loi: 'Không thấy. Ticket và khách tạo ở bản mới chưa gắn được vào việc.' }
afterEach(() => { vi.unstubAllEnvs(); kq = [] })

describe('timErp khi CSKH_NGUON=md (khu Việc vẫn đọc SalesTracking)', () => {
  it.each(['ticket', 'khach'])('%s không ra kết quả → nói rõ vì sao', async (loai) => {
    vi.stubEnv('CSKH_NGUON', 'md')
    expect(await timErp(loai, 'TK-2612')).toEqual(THIEU)
  })
  it('chưa gõ đủ 2 ký tự → chưa tìm, không báo', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    expect(await timErp('ticket', ' T ')).toEqual({ ok: true, duLieu: [] })
  })
  it('đơn hàng (vẫn ở SalesTracking) → rỗng là rỗng', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    expect(await timErp('don', 'S99')).toEqual({ ok: true, duLieu: [] })
  })
  it('có kết quả → trả kết quả', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    kq = [{ ma: 'TK-1', nhan: 'TK-1', phu: null }]
    expect(await timErp('ticket', 'TK-1')).toEqual({ ok: true, duLieu: kq })
  })
  it('st: rỗng như cũ', async () => {
    expect(await timErp('ticket', 'TK-2612')).toEqual({ ok: true, duLieu: [] })
  })
})

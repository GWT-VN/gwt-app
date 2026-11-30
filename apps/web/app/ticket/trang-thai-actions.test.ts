import { beforeEach, describe, expect, test, vi } from 'vitest'

// MD giả: customization.field_options / v_ticket_status (đọc) + rpc set_ticket_status (ghi).
let bangGoi: string[] = []
let locGoi: unknown[][] = []
// customer_care.issue_reports (đã lọc bỏ khong_loi ở DB): lần 1 có xử lý, lần 2 trống, lần 3 chỉ khoảng trắng.
const LAN = [
  { id: 'r1', report_no: 1, customer_said: 'kêu', handling: 'Thay lõi' },
  { id: 'r2', report_no: 2, customer_said: null, handling: null },
  { id: 'r3', report_no: 3, customer_said: 'rỉ', handling: '  ' },
]
let rpcGoi: { ten: string; arg: Record<string, unknown> }[] = []
let rpcKq: { data: unknown; error: { code?: string; message?: string } | null } = { data: null, error: null }
const OPT = [
  { id: 'c1', label: 'Đã huỷ', color: 'gray', status_group: 'Cancel', is_default: true, stale_days: null, hidden_at: null, sort_order: 11 },
  { id: 'o2', label: 'Chờ khách', color: 'pink', status_group: 'Open', is_default: false, stale_days: 14, hidden_at: null, sort_order: 6 },
  { id: 'd1', label: 'Đã sửa xong', color: 'green', status_group: 'Done', is_default: true, stale_days: null, hidden_at: null, sort_order: 8 },
  { id: 'o1', label: 'Mới tiếp nhận', color: 'gray', status_group: 'Open', is_default: true, stale_days: 14, hidden_at: '2026-11-30T00:00:00Z', sort_order: 1 },
]

function builder(bang: string) {
  bangGoi.push(bang)
  const b: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'in', 'order', 'neq']) b[k] = (...a: unknown[]) => (locGoi.push([k, ...a]), b)
  const kq = () =>
    bang === 'issue_reports'
      ? { data: LAN, error: null }
      : bang === 'field_options'
      ? { data: OPT, error: null }
      : { data: [{ ticket_code: 'TK-1', option_id: 'o2' }, { ticket_code: 'TK-2', option_id: 'd1' }], error: null }
  b.then = (res: (v: unknown) => unknown) => Promise.resolve(kq()).then(res)
  return b
}
const mdClient = vi.fn(() => ({
  schema: (s: string) => {
    if (s === 'customer_care') return { from: builder }
    if (s !== 'customization') throw new Error(`sai schema ${s}`)
    return {
      from: builder,
      rpc: async (ten: string, arg: Record<string, unknown>) => {
        rpcGoi.push({ ten, arg })
        return rpcKq
      },
    }
  },
}))

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/nen-tang/db', () => ({ mdClient: () => mdClient() }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireStaff: vi.fn(async () => ({ email: 'cs@gwt.vn' })) }))
vi.mock('@/lib/nen-tang/nhat-ky', () => ({ ghiAudit: vi.fn(async () => {}) }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ doQuyen: vi.fn(async () => {}) }))
vi.mock('@/app/actions', () => ({ updateTicket: vi.fn(async () => ({ ok: true })) }))

import { revalidatePath } from 'next/cache'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { updateTicket } from '@/app/actions'
import { doiTrangThai, dsTrangThai, lanThieuXuLy } from './trang-thai-actions'

const UUID = '33333333-3333-4333-8333-333333333333'
beforeEach(() => {
  bangGoi = []
  locGoi = []
  rpcGoi = []
  rpcKq = { data: { changed: true, group_changed: false, state: 'Open', old_state: 'Open' }, error: null }
  vi.unstubAllEnvs()
  vi.stubEnv('CSKH_NGUON', 'md')
  mdClient.mockClear()
  vi.mocked(ghiAudit).mockClear()
  vi.mocked(updateTicket).mockClear()
  vi.mocked(revalidatePath).mockClear()
  vi.mocked(doQuyen).mockClear()
})

describe('dsTrangThai', () => {
  test('CSKH_NGUON trống → dsTrangThai trả 3 trạng thái cũ, không gọi mdClient', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    expect((await dsTrangThai()).map((x) => x.nhan)).toEqual(['Đang mở', 'Đã xong', 'Đã huỷ'])
    expect(mdClient).not.toHaveBeenCalled()
  })
  test('md → option của customization.field_options, xếp theo nhóm Open → Done → Cancel rồi thứ tự; quyền cs.ticket.xem', async () => {
    const ds = await dsTrangThai()
    expect(bangGoi).toEqual(['field_options'])
    expect(vi.mocked(doQuyen)).toHaveBeenCalledWith('cs.ticket.xem')
    expect(ds.map((x) => x.id)).toEqual(['o1', 'o2', 'd1', 'c1'])
    expect(ds[0]).toEqual({ id: 'o1', nhan: 'Mới tiếp nhận', mau: 'gray', nhom: 'Open', macDinh: true, nguongNgay: 14, an: true })
    expect(ds[1].an).toBe(false)
  })
})

describe('doiTrangThai', () => {
  test('md, đổi trong cùng nhóm → gọi RPC set_ticket_status, không ghiAudit, làm mới trang', async () => {
    expect(await doiTrangThai('TK-1', UUID)).toEqual({ ok: true })
    expect(rpcGoi).toEqual([{ ten: 'set_ticket_status', arg: { p_ticket: 'TK-1', p_option: UUID, p_by: 'cs@gwt.vn' } }])
    expect(vi.mocked(doQuyen)).toHaveBeenCalledWith('cs.ticket.tao_sua')
    expect(ghiAudit).not.toHaveBeenCalled()
    expect(revalidatePath).toHaveBeenCalledWith('/ticket')
    expect(revalidatePath).toHaveBeenCalledWith('/ticket/TK-1')
    expect(updateTicket).not.toHaveBeenCalled()
  })
  test('md, đổi nhóm (Open → Done) → ghiAudit như đóng / mở ticket', async () => {
    rpcKq = { data: { changed: true, group_changed: true, state: 'Done', old_state: 'Open' }, error: null }
    expect(await doiTrangThai('TK-1', UUID)).toEqual({ ok: true })
    expect(ghiAudit).toHaveBeenCalledWith('doi_trang_thai', 'ticket:TK-1', { tu: 'Open', sang: 'Done', option: UUID, nguon: 'md' })
  })
  test('md, dongLan → p_close_reports: true (đóng luôn lần còn mở)', async () => {
    expect(await doiTrangThai('TK-1', UUID, { dongLan: true })).toEqual({ ok: true })
    expect(rpcGoi[0].arg).toEqual({ p_ticket: 'TK-1', p_option: UUID, p_by: 'cs@gwt.vn', p_close_reports: true })
  })
  test('md, RPC báo P0001 → trả đúng câu của DB', async () => {
    rpcKq = { data: null, error: { code: 'P0001', message: 'Trạng thái không dùng được' } }
    expect(await doiTrangThai('TK-1', UUID)).toEqual({ ok: false, error: 'Trạng thái không dùng được' })
  })
  test('md, option không phải uuid / mã ticket rỗng → lỗi, không gọi RPC', async () => {
    expect((await doiTrangThai('TK-1', 'Open')).ok).toBe(false)
    expect((await doiTrangThai('', UUID)).ok).toBe(false)
    expect(rpcGoi).toEqual([])
  })
  test('st → trạng thái cũ đi đúng updateTicket(ma, { state }), không gọi MD', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    expect(await doiTrangThai('TK-1', 'Done')).toEqual({ ok: true })
    expect(updateTicket).toHaveBeenCalledWith('TK-1', { state: 'Done' })
    expect((await doiTrangThai('TK-1', UUID)).ok).toBe(false)
    expect(mdClient).not.toHaveBeenCalled()
  })
})

describe('lanThieuXuLy', () => {
  test('md → lần chưa ghi xử lý (trống / khoảng trắng) của ticket, bỏ khong_loi ở DB', async () => {
    expect(await lanThieuXuLy('TK-1')).toEqual([
      { id: 'r2', lan: 2, khachBao: null },
      { id: 'r3', lan: 3, khachBao: 'rỉ' },
    ])
    expect(bangGoi).toEqual(['issue_reports'])
    expect(locGoi).toContainEqual(['eq', 'ticket_code', 'TK-1'])
    expect(locGoi).toContainEqual(['neq', 'status', 'khong_loi'])
  })
  test('st / mã sai → [], không gọi MD', async () => {
    expect(await lanThieuXuLy('')).toEqual([])
    vi.stubEnv('CSKH_NGUON', '')
    expect(await lanThieuXuLy('TK-1')).toEqual([])
    expect(mdClient).not.toHaveBeenCalled()
  })
})

import { beforeEach, describe, expect, test, vi } from 'vitest'

// MD giả: customization.field_options / v_ticket_status (đọc) + rpc set_ticket_status (ghi).
let bangGoi: string[] = []
let locGoi: unknown[][] = []
// customer_care.issue_reports: lần 1 có xử lý + chờ xử lý (mở), lần 2 trống, lần 3 chỉ khoảng trắng + đang xử lý (mở),
// lần 4 "không lỗi" không xử lý (không tính thiếu).
let LAN: unknown[] = []
const LAN_MAU = [
  { id: 'r1', report_no: 1, customer_said: 'kêu', handling: 'Thay lõi', status: 'cho_xu_ly' },
  { id: 'r2', report_no: 2, customer_said: null, handling: null, status: 'da_xu_ly' },
  { id: 'r3', report_no: 3, customer_said: 'rỉ', handling: '  ', status: 'dang_xu_ly' },
  { id: 'r4', report_no: 4, customer_said: null, handling: null, status: 'khong_loi' },
]
// customer_care.report_entries (luật MD 20261130115846): mốc xu_ly / Việc tiếp đã xong = lần đã xử lý.
let MOC: unknown[] = []
let rpcGoi: { ten: string; arg: Record<string, unknown> }[] = []
let rpcKq: { data: unknown; error: { code?: string; message?: string } | null } = { data: null, error: null }
const OPT = [
  { id: 'c1', label: 'Đã huỷ', color: 'gray', status_group: 'Cancel', is_default: true, stale_days: null, hidden_at: null, sort_order: 11 },
  { id: 'o2', label: 'Chờ khách', color: 'pink', status_group: 'Open', is_default: false, stale_days: 14, hidden_at: null, sort_order: 6, customer_label: 'Chờ anh/chị phản hồi', notify_customer: true },
  { id: 'd1', label: 'Đã sửa xong', color: 'green', status_group: 'Done', is_default: true, stale_days: null, hidden_at: null, sort_order: 8 },
  { id: 'o1', label: 'Mới tiếp nhận', color: 'gray', status_group: 'Open', is_default: true, stale_days: 14, hidden_at: '2026-11-30T00:00:00Z', sort_order: 1, customer_label: null, notify_customer: false },
]

function builder(bang: string) {
  bangGoi.push(bang)
  const b: Record<string, unknown> = {}
  for (const k of ['select', 'eq', 'in', 'order', 'neq']) b[k] = (...a: unknown[]) => (locGoi.push([k, ...a]), b)
  b.maybeSingle = async () => ({ data: { description: 'Máy rò', created_at: '2026-11-20T03:00:00Z', serial: 'SN-1' }, error: null })
  const kq = () =>
    bang === 'issue_reports'
      ? { data: LAN, error: null }
      : bang === 'report_entries'
      ? { data: MOC, error: null }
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
import { doiTrangThai, dsTrangThai, lanKhiDong } from './trang-thai-actions'

const UUID = '33333333-3333-4333-8333-333333333333'
beforeEach(() => {
  bangGoi = []
  locGoi = []
  LAN = LAN_MAU
  MOC = []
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
  test('st → 3 trạng thái cũ không có tên khách thấy, không báo khách', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    expect((await dsTrangThai()).map((x) => [x.khachThay, x.baoKhach])).toEqual([[null, false], [null, false], [null, false]])
  })
  test('md → option của customization.field_options, xếp theo nhóm Open → Done → Cancel rồi thứ tự; quyền cs.ticket.xem', async () => {
    const ds = await dsTrangThai()
    expect(bangGoi).toEqual(['field_options'])
    expect(vi.mocked(doQuyen)).toHaveBeenCalledWith('cs.ticket.xem')
    expect(ds.map((x) => x.id)).toEqual(['o1', 'o2', 'd1', 'c1'])
    expect(ds[0]).toEqual({ id: 'o1', nhan: 'Mới tiếp nhận', mau: 'gray', nhom: 'Open', macDinh: true, nguongNgay: 14, an: true, khachThay: null, baoKhach: false })
    expect(ds[1].an).toBe(false)
    expect([ds[1].khachThay, ds[1].baoKhach]).toEqual(['Chờ anh/chị phản hồi', true])
  })
})

describe('doiTrangThai', () => {
  test('md, đổi trong cùng nhóm → gọi RPC set_ticket_status, không ghiAudit, làm mới trang', async () => {
    expect(await doiTrangThai('TK-1', UUID)).toEqual({ ok: true, lanDong: [], doiNhom: false })
    expect(rpcGoi).toEqual([{ ten: 'set_ticket_status', arg: { p_ticket: 'TK-1', p_option: UUID, p_by: 'cs@gwt.vn' } }])
    expect(vi.mocked(doQuyen)).toHaveBeenCalledWith('cs.ticket.tao_sua')
    expect(ghiAudit).not.toHaveBeenCalled()
    expect(revalidatePath).toHaveBeenCalledWith('/ticket')
    expect(revalidatePath).toHaveBeenCalledWith('/ticket/TK-1')
    expect(updateTicket).not.toHaveBeenCalled()
  })
  test('md, đổi nhóm (Open → Done) → ghiAudit như đóng / mở ticket', async () => {
    rpcKq = { data: { changed: true, group_changed: true, state: 'Done', old_state: 'Open' }, error: null }
    expect(await doiTrangThai('TK-1', UUID)).toEqual({ ok: true, lanDong: [], doiNhom: true })
    expect(ghiAudit).toHaveBeenCalledWith('doi_trang_thai', 'ticket:TK-1', { tu: 'Open', sang: 'Done', option: UUID, nguon: 'md' })
  })
  test('md, dongLan → p_close_reports: true; trả lanDong (trạng thái cũ các lần vừa đóng, để Hoàn tác)', async () => {
    const LD = [{ id: UUID, status: 'cho_xu_ly' }]
    rpcKq = { data: { changed: true, group_changed: true, state: 'Done', old_state: 'Open', closed_reports: LD }, error: null }
    expect(await doiTrangThai('TK-1', UUID, { dongLan: true })).toEqual({ ok: true, lanDong: LD, doiNhom: true })
    expect(rpcGoi[0]).toEqual({ ten: 'set_ticket_status', arg: { p_ticket: 'TK-1', p_option: UUID, p_by: 'cs@gwt.vn', p_close_reports: true } })
  })
  test('md, traLan (Hoàn tác đóng) → RPC undo_close_ticket một lần; traLan sai dạng → lỗi, không gọi RPC', async () => {
    const LD = [{ id: UUID, status: 'dang_xu_ly' as const }]
    expect((await doiTrangThai('TK-1', UUID, { traLan: LD })).ok).toBe(true)
    expect(rpcGoi).toEqual([{ ten: 'undo_close_ticket', arg: { p_ticket: 'TK-1', p_option: UUID, p_by: 'cs@gwt.vn', p_reports: LD } }])
    rpcGoi = []
    const sai = [{ id: 'x', status: 'da_xu_ly' }] as unknown as typeof LD
    expect((await doiTrangThai('TK-1', UUID, { traLan: sai })).ok).toBe(false)
    expect(rpcGoi).toEqual([])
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

describe('lanKhiDong', () => {
  test('md → thiếu = lần chưa ghi xử lý (trống / khoảng trắng, bỏ khong_loi); conMo = số lần chờ / đang xử lý', async () => {
    expect(await lanKhiDong('TK-1')).toEqual({
      thieu: [
        { id: 'r2', lan: 2, khachBao: null },
        { id: 'r3', lan: 3, khachBao: 'rỉ' },
      ],
      conMo: 2,
    })
    expect(bangGoi).toEqual(['issue_reports', 'report_entries'])
    expect(locGoi).toContainEqual(['eq', 'ticket_code', 'TK-1'])
  })
  test('md → lần có mốc xu_ly (handling trống) không thiếu; Việc tiếp CHƯA xong vẫn thiếu, đã xong thì không', async () => {
    MOC = [
      { report_id: 'r2', kind: 'xu_ly', done_at: null },
      { report_id: 'r3', kind: 'viec', done_at: null },
    ]
    expect((await lanKhiDong('TK-1')).thieu.map((x) => x.id)).toEqual(['r3'])
    MOC = [...MOC, { report_id: 'r3', kind: 'viec', done_at: '2026-11-30T03:00:00Z' }]
    expect((await lanKhiDong('TK-1')).thieu).toEqual([])
  })
  test('md, ticket chưa có lần lỗi → một mục lần 1 sẽ tạo (khách báo = mô tả, ngày tạo theo giờ VN, máy của ticket)', async () => {
    LAN = []
    expect(await lanKhiDong('TK-1')).toEqual({ thieu: [{ id: null, lan: 1, khachBao: 'Máy rò', ngay: '2026-11-20', serial: 'SN-1' }], conMo: 0 })
    expect(bangGoi).toEqual(['issue_reports', 'v_tickets'])
  })
  test('st / mã sai → không hỏi gì, không gọi MD', async () => {
    expect(await lanKhiDong('')).toEqual({ thieu: [], conMo: 0 })
    vi.stubEnv('CSKH_NGUON', '')
    expect(await lanKhiDong('TK-1')).toEqual({ thieu: [], conMo: 0 })
    expect(mdClient).not.toHaveBeenCalled()
  })
})

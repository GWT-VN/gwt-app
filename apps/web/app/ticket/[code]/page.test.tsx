import { describe, expect, it, vi } from 'vitest'
import type { Ticket } from '@/app/actions'
import TicketPage from './page'

const quyen = vi.hoisted(() => ({ sua: true, lichKT: true, chiPhi: true, xemKhach: true, xemTatCa: true }))
const nguon = vi.hoisted(() => ({ v: 'st' as 'st' | 'md' }))
const goiSt = vi.hoisted(() => ({ listLanLoi: 0 }))
// Lần lỗi MD trả về (null = mặc định 2 lần có ngày bên dưới); test ngày trống đặt riêng rồi trả null.
const lanMdThay = vi.hoisted(() => ({ v: null as null | { report_no: number; reported_on: string | null }[] }))

vi.mock('next/navigation', () => ({ useRouter: () => ({}), notFound: () => { throw new Error('Not found') }, redirect: (u: string) => { throw new Error(`REDIRECT ${u}`) } }))
vi.mock('@/app/actions', () => ({
  getTicket: async () => ticket,
  groupsOfTicket: async () => [],
  listTicketNotes: async () => [{ id: 'nk-1', noi_dung: 'Đã gọi khách lần đầu', created_at: '2026-11-24T08:00:00Z' }],
  ticketsOfSerial: async () => [
    ticket,
    { ...ticket, ticket_code: 'TK-2611-008', created_at: '2026-11-18T02:00:00Z' },
    { ...ticket, ticket_code: 'TK-2611-004', created_at: '2026-11-16T02:00:00Z', cs_phu_trach: 'staff-2' },
  ],
  ticketsOfCustomer: async () => [{ ...ticket, ticket_code: 'TK-2611-006', created_at: '2026-11-17T02:00:00Z' }],
  listTicketItems: async () => [],
  listCatalogItems: async () => [],
  ticketTypes: async () => ['Rò nước'],
}))
vi.mock('@/lib/nen-tang/nhan-su', () => ({ listStaff: async () => [] }))
vi.mock('@/lib/nen-tang/phien', () => ({ layNhanVien: async () => ({ id: 'staff-1' }) }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ hoiQuyen: async () => quyen }))
vi.mock('@/lib/nen-tang/sua-danh-sach-server', () => ({ coSuaDanhSach: async () => false }))
vi.mock('@/lib/cskh/nguon', () => ({ cskhNguon: () => nguon.v }))
vi.mock('@/app/ticket/loi-actions', () => ({
  dongMayCuaTicket: async () => nguon.v === 'md'
    ? [{ id: 'r2', ticket_code: 'TK-2611-042', thu_tu: 2, serial: 'TEST-001', source_serial: null, internal_code: null, loi_code: 'E3', loi_ten: 'Lỗi E3',
        mo_ta: 'Khách báo lại (MD)', huong_xu_ly: null, huong_xu_ly_nguon: null, trang_thai: 'cho_xu_ly', nguon: 'app', created_at: '2026-11-25T02:00:00Z' }]
    : [],
  danhMucLoi: async () => [],
  dongMayTheoTickets: async () => ({}),
  mayCuaCacKhach: async () => ({}),
}))
vi.mock('@/app/ticket/lan-loi-md-actions', () => ({
  listLanLoiMd: async () => lanMdThay.v?.map((l) => ({ id: `r${l.report_no}`, serial: 'TEST-001', issue_code: 'E3', issue_name: 'Lỗi E3',
    customer_said: 'x', handling: null, status: 'cho_xu_ly', created_by: null, ...l })) ?? [
    { id: 'r1', report_no: 1, serial: 'TEST-001', issue_code: 'E3', issue_name: 'Lỗi E3', reported_on: '2026-11-23', customer_said: 'Nước rò', handling: null, status: 'da_xu_ly', created_by: null },
    { id: 'r2', report_no: 2, serial: 'TEST-001', issue_code: 'E3', issue_name: 'Lỗi E3', reported_on: '2026-11-25', customer_said: 'Khách báo lại (MD)', handling: null, status: 'cho_xu_ly', created_by: null },
  ],
  docLanLoi: async () => ({ md: true, ds: [] }), themLanLoiMd: async () => ({ ok: true }), suaLanLoiMd: async () => ({ ok: true }),
  docMoc: async () => ({ ok: true, lan: [], moc: [] }), nguoiMoc: async () => ({ ds: [], toi: null }),
}))
vi.mock('@/app/ticket/lan-loi-actions', () => ({ listLanLoi: async () => (goiSt.listLanLoi++, [
  {
    id: 'lan-2', lan: 2, ngay: '2026-11-25', created_at: '2026-11-25T02:00:00Z',
    mo_ta: 'Khách báo lại', xu_ly: 'Đã thay gioăng',
  },
]) }))
vi.mock('@/app/ticket/tep-actions', () => ({ listTepNhatKy: async () => [] }))
vi.mock('@/app/ticket/trang-thai-actions', () => ({ dsTrangThai: async () => [], doiTrangThai: vi.fn() }))
vi.mock('@/app/ticket/dau-ticket-actions', () => ({ docThemTicket: async () => ({ ngay_bao: '2026-11-23', cs_theo_doi: null }) }))
vi.mock('@/app/ticket/nguoi-actions', () => ({ docNguoiTicket: async () => null }))

const ticket: Ticket = {
  ticket_code: 'TK-2611-042', state: 'Open', ticket_type: 'Rò nước',
  description: 'Nước rò đáy máy', last_note: null, khan: false,
  created_at: '2026-11-23T02:00:00Z', province: 'Hà Nội',
  serial: 'TEST-001', source_serial: 'TEST-001', product_name: 'Máy mẫu', internal_code: null,
  may_khong_trong_he_thong: false, customer_id: 'khach-mau', customer_name: 'Khách mẫu',
  primary_phone: '0900000000', warranty_activated: null, warranty_full_end: null,
  con_han_may: null, con_han_loi: null, cs_phu_trach: 'staff-1', ky_thuat: null,
  cs_ten: 'Nhân viên mẫu', ky_thuat_ten: null,
}

describe('/ticket/[mã] = trang chi tiết ticket (CEO 09/12 "vào trang chi tiết của ticket thay vì sideview", dựng theo panel)', () => {
  const vao = (sp: Record<string, string> = {}) => TicketPage({ params: Promise.resolve({ code: ticket.ticket_code }), searchParams: Promise.resolve(sp) })
  const trang = async (sp: Record<string, string> = {}) => ((await vao(sp)).props as { children: { props: Record<string, unknown> } }).children.props
  it('ticket CÓ khách → không chuyển sang trang khách; trang ticket nhận đúng ticket + tab mở sẵn + quyền sửa', async () => {
    const p = await trang({ xem_tab: 'vt' })
    expect(p).toMatchObject({ t: { ticket_code: ticket.ticket_code, customer_id: 'khach-mau' }, quyenSua: true, tabDau: 'vt' })
  })
  it('có quyền chi phí → tab Vật tư ghi được (đọc vật tư + danh mục); không quyền → không đọc', async () => {
    expect((await trang()).vatTu).toEqual({ items: [], catalog: [] })
    quyen.chiPhi = false
    try {
      expect((await trang()).vatTu).toBeNull()
    } finally {
      quyen.chiPhi = true
    }
  })
})

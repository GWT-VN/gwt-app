import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Hai DB giả: ghi lại `nguồn:schema.bảng` mỗi lần đọc; dữ liệu theo khoá đó (không có → rỗng).
const goi: string[] = []
/** Đối số các lần `.or(...)` (kiểm câu lọc không mang danh sách mã ticket). */
const orGoi: string[] = []
let duLieu: Record<string, Record<string, unknown>[]> = {}
/** Các lần update / insert: [bảng, dòng]. */
const ghi: [string, unknown][] = []
const rpc: [string, unknown][] = []
let rpcKq: unknown = null
function bang(nguon: 'st' | 'md', schema: string, ten: string) {
  const khoa = `${nguon}:${schema}.${ten}`
  goi.push(khoa)
  const kq = () => ({ data: duLieu[khoa] ?? [], error: null, count: (duLieu[khoa] ?? []).length })
  const b: Record<string, unknown> = new Proxy({}, {
    get: (_, p: string) =>
      p === 'then' ? (res: (v: unknown) => unknown) => Promise.resolve(kq()).then(res)
        : p === 'maybeSingle' ? async () => ({ data: (duLieu[khoa] ?? [])[0] ?? null, error: null })
          : p === 'update' || p === 'insert' ? (x: unknown) => (ghi.push([khoa, x]), b)
          : p === 'or' ? (x: string) => (orGoi.push(x), b)
            : () => b,
  })
  return b
}
const client = (nguon: 'st' | 'md') => ({
  from: (t: string) => bang(nguon, 'public', t),
  schema: (s: string) => ({
    from: (t: string) => bang(nguon, s, t),
    rpc: async (ten: string, a: unknown) => (rpc.push([ten, a]), { data: rpcKq, error: null }),
  }),
})

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/nen-tang/db', () => ({ dataClient: () => client('st'), mdClient: () => client('md') }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireStaff: vi.fn(async () => ({})), layNhanVien: vi.fn(async () => ({ id: 'nv1' })) }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({
  doQuyen: vi.fn(async () => {}), coQuyen: vi.fn(async () => true), coQuyenHienNut: vi.fn(async () => true),
}))

import { capNhatDiaChiMay, createTicket, getTicket, machinesOfCustomer, searchTickets, ticketsOfSerial, updateTicket } from './actions'
import { suaTicketDb } from '@/lib/cskh/ticket'
import { datGhiChu, docThemTicket } from './ticket/dau-ticket-actions'
import { danhMucLoi, datDangDungNhomLoi, doiMayTicket, luuNhomLoi, suaDongMay, themDongMay, xacNhanHuongXuLy, xoaDongMay, xoaNhomLoiDanhMuc } from './ticket/loi-actions'
import { DONG_MAY_CHI_XEM_MD } from '@/lib/loi/dongMayTicket'
import { suaLanLoi, themLanLoi, xoaLanLoi } from './ticket/lan-loi-actions'
import { LAN_LOI_O_MD } from '@/lib/loi/lanLoi'

beforeEach(() => {
  goi.length = 0
  ghi.length = 0
  rpc.length = 0
  rpcKq = null
  orGoi.length = 0
  duLieu = {}
})
afterEach(() => vi.unstubAllEnvs())

describe('searchTickets theo CSKH_NGUON', () => {
  it('md: đọc customer_care.v_tickets kể cả khi lọc mã lỗi (view MD có sẵn loi_codes); dòng máy từ issue_reports', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    duLieu = {
      'md:customer_care.v_tickets': [{ ticket_code: 'TK-1', state: 'Open', created_at: '2026-11-20T02:00:00Z', khan: false }],
      'md:customer_care.issue_reports': [{
        id: 'r1', ticket_code: 'TK-1', report_no: 1, serial: null, source_serial: null, internal_code: null, issue_code: 'E3',
        customer_said: null, handling: null, handling_source: null, status: 'khong_loi', created_at: '2026-11-20T02:00:00Z', issue_codes: { name: 'Lỗi E3' },
      }],
    }
    const kq = await searchTickets('', undefined, false, undefined, { loiCode: 'E3' })
    expect(kq.rows.map((r) => r.ticket_code)).toEqual(['TK-1'])
    expect(kq.rows[0].dong_may?.map((d) => d.loi_code)).toEqual(['E3'])
    expect(goi).toContain('md:customer_care.v_tickets')
    expect(goi).not.toContain('st:public.v_tickets_loi')
    expect(goi).not.toContain('st:public.v_tickets')
    expect(goi).not.toContain('st:public.ticket_may')
  })

  it('md + lọc Trạng thái theo option → đọc customization.v_tickets_with_status, câu lọc chỉ mang id option (không mã ticket)', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    const opt = (id: string, status_group: string, is_default: boolean, sort_order: number) =>
      ({ id, label: id, color: 'gray', status_group, is_default, stale_days: null, hidden_at: null, sort_order })
    duLieu = {
      'md:customization.field_options': [opt('o-xong', 'Done', true, 1), opt('o-doi', 'Done', false, 2)],
      'md:customization.v_tickets_with_status': [{ ticket_code: 'TK-1', state: 'Done', created_at: '2026-11-20T02:00:00Z', khan: false }],
    }
    const kq = await searchTickets('', undefined, false, undefined, { locTruong: [{ truong: 'tt', phep: 'la', giaTri: ['o-xong'] }] })
    expect(kq.rows.map((r) => r.ticket_code)).toEqual(['TK-1'])
    expect(goi).toContain('md:customization.v_tickets_with_status')
    expect(goi).not.toContain('md:customer_care.v_tickets')
    expect(orGoi).toContain('status_option_id.in.("o-xong")')
    expect(orGoi.join()).not.toMatch(/ticket_code\.(not\.)?in/)
  })

  it('st: như cũ — lọc mã lỗi đi v_tickets_loi của ST, không gọi MD', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    duLieu = { 'st:public.v_tickets_loi': [{ ticket_code: 'TK-1', state: 'Open', created_at: '2026-11-20T02:00:00Z', khan: false }] }
    const kq = await searchTickets('', undefined, false, undefined, { loiCode: 'E3' })
    expect(kq.rows.map((r) => r.ticket_code)).toEqual(['TK-1'])
    expect(goi).toContain('st:public.v_tickets_loi')
    expect(goi.filter((g) => g.startsWith('md:'))).toEqual([])
  })
})

describe('getTicket / ticketsOfSerial theo CSKH_NGUON', () => {
  it('md: đọc customer_care.v_tickets, không đọc ST', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    duLieu = { 'md:customer_care.v_tickets': [{ ticket_code: 'SEED-TK-001', serial: 'S1' }] }
    expect((await getTicket('SEED-TK-001'))?.ticket_code).toBe('SEED-TK-001')
    expect((await ticketsOfSerial('S1')).map((t) => t.ticket_code)).toEqual(['SEED-TK-001'])
    // + đọc trạng thái kiểu Notion (customization, kemTrangThai) — vẫn MD, không ST.
    expect(goi.filter((g) => !g.startsWith('md:customization.'))).toEqual(['md:customer_care.v_tickets', 'md:customer_care.v_tickets'])
    expect(goi.every((g) => g.startsWith('md:'))).toBe(true)
  })
  it('st: v_tickets của ST như cũ', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    duLieu = { 'st:public.v_tickets': [{ ticket_code: 'TK-1', serial: 'S1' }] }
    expect((await getTicket('TK-1'))?.ticket_code).toBe('TK-1')
    expect((await ticketsOfSerial('S1')).map((t) => t.ticket_code)).toEqual(['TK-1'])
    expect(goi).toEqual(['st:public.v_tickets', 'st:public.v_tickets'])
  })
})

describe('machinesOfCustomer: ảnh product_master', () => {
  it('md: chỉ nhận URL http(s) — dấu CHUA_LAY / rỗng / đường dẫn lạ → null (ô icon)', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    duLieu = {
      'md:customer_care.v_machines': ['A', 'B', 'C', 'D'].map((x) => ({ serial: `S${x}`, internal_code: `M${x}` })),
      'md:public.product_master': [
        { internal_code: 'MA', image_url: 'https://anh.test/a.png' },
        { internal_code: 'MB', image_url: 'CHUA_LAY' },
        { internal_code: 'MC', image_url: '' },
        { internal_code: 'MD', image_url: 'javascript:alert(1)' },
      ],
    }
    expect((await machinesOfCustomer('k')).map((m) => m.image_url)).toEqual(['https://anh.test/a.png', null, null, null])
  })
  it('md: cờ chờ serial có sẵn trong customer_care.v_machines, không đọc ST', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    duLieu = { 'md:customer_care.v_machines': [{ serial: 'TAM202611001', internal_code: null, cho_serial: true }, { serial: 'S2', internal_code: null, cho_serial: false }] }
    expect((await machinesOfCustomer('k')).map((m) => m.cho_serial)).toEqual([true, false])
    expect(goi.filter((g) => g.startsWith('st:'))).toEqual([])
  })
  it('st: cờ chờ serial từ installed_base.cho_serial (v_installed_base chưa có cột), không gọi MD', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    duLieu = {
      'st:public.v_installed_base': [{ serial: 'TAM202611001' }, { serial: 'S2' }],
      'st:public.installed_base': [{ serial: 'TAM202611001' }], // truy vấn đã lọc cho_serial = true ở DB
    }
    expect((await machinesOfCustomer('k')).map((m) => m.cho_serial)).toEqual([true, false])
    expect(goi).toContain('st:public.installed_base')
    expect(goi.filter((g) => g.startsWith('md:'))).toEqual([])
  })
})

describe('danhMucLoi theo CSKH_NGUON', () => {
  it('md: customer_care.issue_codes đổi sang khuôn LoiDanhMuc', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    duLieu = {
      'md:customer_care.issue_codes': [{
        code: 'E3', group_code: 'NUOC', name: 'Lỗi E3', aliases: ['e3'], model_patterns: ['CTS20'], signs: 'đèn đỏ', handling: 'thay van',
        source: 'app', status: 'da_duyet', approved_by: 'a@gwt.vn', approved_at: '2026-11-01T00:00:00Z', sort_order: null,
      }],
    }
    expect(await danhMucLoi()).toEqual([{
      code: 'E3', nhom: 'NUOC', ten: 'Lỗi E3', aliases: ['e3'], ma_may: ['CTS20'], dau_hieu: 'đèn đỏ', huong_xu_ly: 'thay van',
      nguon: 'app', trang_thai: 'da_duyet', duyet_boi: 'a@gwt.vn', duyet_luc: '2026-11-01T00:00:00Z', thu_tu: 0,
    }])
    expect(goi).toEqual(['md:customer_care.issue_codes'])
  })

  it('st: loi_danh_muc như cũ', async () => {
    vi.stubEnv('CSKH_NGUON', '')
    duLieu = { 'st:public.loi_danh_muc': [{ code: 'E3', ten: 'Lỗi E3' }] }
    expect(await danhMucLoi()).toEqual([{ code: 'E3', ten: 'Lỗi E3' }])
    expect(goi).toEqual(['st:public.loi_danh_muc'])
  })
})

describe('danhMucLoi(…, chiSt)', () => {
  it('md + chiSt: đọc loi_danh_muc ST (màn còn ghép dữ liệu ST), không đọc MD', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    duLieu = { 'st:public.loi_danh_muc': [{ code: 'E3', ten: 'Lỗi E3' }] }
    expect(await danhMucLoi(false, true)).toEqual([{ code: 'E3', ten: 'Lỗi E3' }])
    expect(goi).toEqual(['st:public.loi_danh_muc'])
  })
})

describe('CSKH_NGUON=md: ghi ticket / lỗi vào MD, không chạm bảng ticket ở ST', () => {
  const ID = '11111111-1111-4111-8111-111111111111'
  beforeEach(() => vi.stubEnv('CSKH_NGUON', 'md'))
  const khongGhiSt = () => expect(goi.filter((x) => x.startsWith('st:') && !x.endsWith('audit_log'))).toEqual([])

  it('thêm / xoá dòng máy vẫn chặn (đi đường lần lỗi)', async () => {
    for (const r of [await themDongMay('TK-1', { loi_code: 'E3' }), await xoaDongMay(ID)])
      expect(r).toEqual({ ok: false, error: DONG_MAY_CHI_XEM_MD })
    expect(goi).toEqual([])
  })
  it('ô Loại lỗi: suaDongMay → issue_reports.issue_code', async () => {
    duLieu = {
      'md:customer_care.issue_reports': [{ id: ID, ticket_code: 'TK-1' }],
      'md:customer_care.issue_codes': [{ status: 'da_duyet' }],
    }
    expect(await suaDongMay(ID, { loi_code: 'E3' })).toEqual({ ok: true })
    expect(ghi).toContainEqual(['md:customer_care.issue_reports', { issue_code: 'E3' }])
    khongGhiSt()
  })
  it('hướng xử lý → handling + handling_source, không gửi cs_sua', async () => {
    duLieu = { 'md:customer_care.issue_reports': [{ id: ID, ticket_code: 'TK-1' }] }
    expect(await xacNhanHuongXuLy(ID, 'thay van', false)).toEqual({ ok: true })
    expect(ghi).toContainEqual(['md:customer_care.issue_reports', { handling: 'thay van', handling_source: 'cs' }])
    khongGhiSt()
  })
  it('đổi máy, sửa ticket, tạo ticket → hàm DB của MD', async () => {
    rpcKq = true
    expect(await doiMayTicket('TK-1', 'S2')).toEqual({ ok: true, loiVeChuaPhanLoai: true })
    rpcKq = null
    expect(await updateTicket('TK-1', { khan: true })).toEqual({ ok: true })
    rpcKq = 'THU-2612-001'
    const r = await createTicket({ customer_id: 'k1', ticket_type: 'Lỗi máy', description: 'rò nước', created_at: '2026-12-01' })
    expect(r).toEqual({ ok: true, code: 'THU-2612-001' })
    expect(rpc.map((x) => x[0])).toEqual(['change_ticket_machine', 'update_ticket', 'create_ticket'])
    expect(rpc[1][1]).toEqual({ p_ticket: 'TK-1', p_patch: { khan: true } })
    expect(rpc[2][1]).toMatchObject({ p: { prefix: 'THU', day: '2026-12-01', customer_id: 'k1', cs_phu_trach: 'nv1' } })
    khongGhiSt()
  })
  it('ngày báo / CS theo dõi → cột ticket_details', async () => {
    rpcKq = null
    await suaTicketDb('TK-1', { ngay_bao: '2026-12-01', cs_theo_doi: 'Trang', kt_ho_so: null })
    expect(rpc[0]).toEqual(['update_ticket', { p_ticket: 'TK-1', p_patch: { reported_on: '2026-12-01', cs_follow: 'Trang', technician_profile_id: null } }])
  })
})

describe('cập nhật địa chỉ máy theo CSKH_NGUON', () => {
  it('md: ghi installed_base của Masterdata', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    expect((await capNhatDiaChiMay('k1', ' 12 Lê Lợi ')).ok).toBe(true)
    expect(ghi).toContainEqual(['md:public.installed_base', expect.objectContaining({ install_address: '12 Lê Lợi' })])
    expect(goi.filter((g) => g.startsWith('st:'))).toEqual([])
  })
  it('st: ghi installed_base như cũ', async () => {
    expect((await capNhatDiaChiMay('k1', ' 12 Lê Lợi ')).ok).toBe(true)
    expect(ghi).toContainEqual(['st:public.installed_base', expect.objectContaining({ install_address: '12 Lê Lợi' })])
  })
})

describe('lần lỗi ST (ticket_lan_loi) bị chặn ghi khi CSKH_NGUON=md', () => {
  const ID = '11111111-1111-4111-8111-111111111111'
  it('md: themLanLoi / suaLanLoi / xoaLanLoi → ok:false, không gọi DB', async () => {
    vi.stubEnv('CSKH_NGUON', 'md')
    for (const r of [
      await themLanLoi('TK-1', { mo_ta: 'báo lại' }),
      await suaLanLoi(ID, 'TK-1', { mo_ta: 'báo lại' }),
      await xoaLanLoi(ID, 'TK-1'),
    ]) expect(r).toEqual({ ok: false, error: LAN_LOI_O_MD })
    expect(goi).toEqual([])
  })
})

describe('ghi chú ticket + nhóm lỗi ở MD (gộp main 29/12)', () => {
  beforeEach(() => { vi.stubEnv('CSKH_NGUON', 'md') })
  it('ghi chú: đọc ticket_details, ghi qua update_ticket; trống = xoá', async () => {
    duLieu = { 'md:customer_care.ticket_details': [{ ngay_bao: null, cs_theo_doi: null, kt_ho_so: null, note: 'Đã hẹn' }] }
    expect(await docThemTicket('TK-1')).toMatchObject({ note: 'Đã hẹn' })
    expect(await datGhiChu('TK-1', ' a\r\nb ')).toEqual({ ok: true })
    expect(await datGhiChu('TK-1', '  ')).toEqual({ ok: true })
    expect(rpc.map((x) => x[1])).toEqual([{ p_ticket: 'TK-1', p_patch: { note: 'a\nb' } }, { p_ticket: 'TK-1', p_patch: { note: null } }])
    expect(goi.filter((g) => g.startsWith('st:public.tickets'))).toEqual([])
  })
  it('thêm / sửa / ngừng / xoá nhóm lỗi: chặn, không ghi ST (issue_group của MD chưa có cột đang dùng)', async () => {
    for (const r of [await luuNhomLoi({ ten: 'Điện' }, true), await datDangDungNhomLoi('MAIN', false), await xoaNhomLoiDanhMuc('MAIN')]) {
      expect(r).toEqual({ ok: false, error: expect.stringContaining('app cũ') })
    }
    expect(ghi).toEqual([])
  })
})

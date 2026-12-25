import { beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  cs: true, kt: false, quyen: new Set<string>(), hoi: vi.fn(),
  searchTickets: vi.fn(), searchCustomers: vi.fn(), maintenanceDue: vi.fn(), coreForecast: vi.fn(), vieCcuaToi: vi.fn(), luotTrongChuyen: vi.fn(), plan: [] as object[],
}))
vi.mock('@/app/actions', () => m)
vi.mock('@/app/work/actions', () => ({ vieCcuaToi: m.vieCcuaToi }))
vi.mock('@/lib/cskh/bao-tri', () => ({ luotTrongChuyen: m.luotTrongChuyen }))
vi.mock('@/lib/cskh/bang', () => ({ bangCskh: () => ({ select: () => ({ in: async () => ({ data: m.plan }) }) }) }))
vi.mock('@/lib/nen-tang/gac-cong', () => ({ coTheVaoCS: async () => m.cs, laChiKyThuatVien: async () => m.kt }))
vi.mock('@/lib/nen-tang/phien', () => ({ layNhanVien: async () => ({ id: 'nv1' }) }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ coQuyenHienNut: async (ma: string, gate: string) => { m.hoi(ma, gate); return m.quyen.has(ma) } }))
import { che, congCuApp } from './cong-cu-app'

const THEO_QUYEN = { 'cs.ticket.xem': 'tra_ticket', 'cs.khach.xem': 'tra_khach', 'cs.bao_tri.xem': 'lich_bao_tri', 'cs.may.thay_loi': 'lich_thay_loi' }
const ten = async () => (await congCuApp()).map((c) => c.name)
const chay = async (t: string, a: object) => String(await (await congCuApp()).find((c) => c.name === t)!.run(a as never))
const khongLo = (r: string) => {
  expect(r.replace(/\D/g, '')).not.toContain('900000001')
  expect(r).not.toContain('12 Đường Thử')
}
beforeEach(() => { vi.clearAllMocks(); m.cs = true; m.kt = false; m.quyen = new Set([...Object.keys(THEO_QUYEN), 'cs.ky_thuat.xep_lich']) })

it('mỗi quyền đúng một công cụ; ngoài CS / kỹ thuật thuần chỉ có việc của mình', async () => {
  expect(await ten()).toEqual(['viec_cua_toi', ...Object.values(THEO_QUYEN)])
  // Cùng cổng NHANVIEN với doQuyen trong hàm đọc: lệch là chuyển hướng giữa chừng.
  expect(m.hoi.mock.calls.every(([, gate]) => gate === 'NHANVIEN')).toBe(true)
  for (const [ma, cc] of Object.entries(THEO_QUYEN)) {
    m.quyen.delete(ma)
    expect(await ten()).not.toContain(cc)
    m.quyen.add(ma)
  }
  m.cs = false
  expect(await ten()).toEqual(['viec_cua_toi'])
  m.cs = true; m.kt = true
  expect(await ten()).toEqual(['viec_cua_toi'])
})

it('che số điện thoại mọi kiểu gõ, giữ serial, ngày, số tiền', () => {
  for (const s of ['0900000001', '0900. 000. 001', '0900 - 000 - 001', '(0900) 000 001', '0900/000/001', '+84 (0)900000001', '84900000001', '900000001', '0900–000–001'])
    expect(che(`gọi ${s} nhé`)).toBe('gọi [SĐT] nhé')
  for (const s of ['F00000156TCK00010004', 'GTE202611002', 'lắp 23/08/2025', '12.500.000đ', 'WH30A ECO 15/02/27']) expect(che(s)).toBe(s)
})

it('ticket: không SĐT kể cả trong tên và lời khách, có link; bộ lọc dịch đúng', async () => {
  m.searchTickets.mockResolvedValue({ tong: 1, rows: [{
    ticket_code: 'TK-1', state: 'Open', khan: true, customer_name: 'Khách Thử 0900000001', primary_phone: '0900000001', address: '12 Đường Thử', product_name: 'CTS20', serial: 'SN1',
    description: 'Rò nước, gọi 0900 000.001', last_note: null, created_at: '2026-12-20T03:00:00Z', hoat_dong_cuoi: '2026-12-21T03:00:00Z', cs_ten: 'An', ky_thuat_ten: null, province: 'Hà Nội',
  }] })
  const r = await chay('tra_ticket', { tu_khoa: 'thử', trang_thai: 'dang_mo', cua_toi: true, chi_khan: true, sap: 'lau_chua_dung' })
  expect(r).toContain('/ticket/TK-1')
  expect(r).toContain('Khách Thử')
  khongLo(r)
  expect(m.searchTickets).toHaveBeenCalledWith('thử', 'Open', true, 'nv1', expect.objectContaining({ kemDongMay: false, cot: 'hoat_dong', chieu: 'asc' }))
})

it('khách: không SĐT, địa chỉ; nhiều hơn 10 thì nói rõ còn nữa', async () => {
  const k = { id: 'k1', full_name: 'Khách Thử', primary_phone: '0900000001', address: '12 Đường Thử', province: 'Hà Nội', ticket_mo: 1, may: [{ ten: 'CTS20', serial: 'SN1', cha: null, bh: 'con' }] }
  m.searchCustomers.mockResolvedValue([k])
  const r = await chay('tra_khach', { tu_khoa: 'thử' })
  expect(JSON.parse(r)).toMatchObject({ tong: 1, dong: [{ khach: 'Khách Thử', link: '/khach/k1' }] })
  khongLo(r)
  m.searchCustomers.mockResolvedValue(Array.from({ length: 11 }, () => k))
  expect(JSON.parse(await chay('tra_khach', { tu_khoa: 'thử' }))).toMatchObject({ tong: 'hơn 10', hien: 10 })
  m.searchCustomers.mockResolvedValue([])
  expect(await chay('tra_khach', { tu_khoa: 'zz' })).toMatch(/Không có/)
})

it('bảo trì: trạng thái xếp chuyến hỏi đúng các lượt đang hiện; hỏi hỏng thì báo lỗi, KHÔNG nói "đã xếp"', async () => {
  const d = { lan_thu: 2, tong_lan: 12, due_date: '2026-12-28', completed_at: null, bo_may: 'WH15A', customer_name: 'Khách Thử', primary_phone: '0900000001', tinh_trang: 'còn hạn', chua_khop_khach: false, plan_id: 'p1' }
  m.plan = [{ id: 'p1', customer_id: 'k1' }]
  m.maintenanceDue.mockResolvedValue({ tong: 3, rows: [{ ...d, visit_id: 'a' }, { ...d, visit_id: 'b' }, { ...d, visit_id: 'c', plan_id: null, chua_khop_khach: true }] })
  m.luotTrongChuyen.mockResolvedValue(new Set(['a']))
  const r = await chay('lich_bao_tri', { tinh_trang: 'chua_lam', tu: '2026-12-25', den: '2026-12-31' })
  expect(JSON.parse(r).dong.map((x: { ky_thuat: string }) => x.ky_thuat)).toEqual(['đã xếp chuyến', 'chưa xếp', 'chưa gắn khách'])
  expect(JSON.parse(r).dong.map((x: { link: string }) => x.link)).toEqual(['/khach/k1', '/khach/k1', '/bao-tri?q=Kh%C3%A1ch%20Th%E1%BB%AD'])
  khongLo(r)
  expect(m.luotTrongChuyen).toHaveBeenCalledWith(['a', 'b', 'c'])
  expect(m.maintenanceDue).toHaveBeenCalledWith('khong-la~đã xong', '', expect.objectContaining({ ngtu: '2026-12-25', ngden: '2026-12-31' }))
  m.luotTrongChuyen.mockRejectedValue(new Error('hết giờ'))
  await expect(chay('lich_bao_tri', {})).rejects.toThrow('hết giờ')
  m.quyen.delete('cs.ky_thuat.xep_lich') // không có quyền lịch kỹ thuật: vẫn xem bảo trì, không có cột xếp chuyến
  expect(await chay('lich_bao_tri', {})).not.toContain('chuyến')
})

it('thay lõi, việc của tôi: link đúng, không SĐT', async () => {
  m.coreForecast.mockResolvedValue({ tong: 1, rows: [{ customer_name: 'Khách Thử', primary_phone: '0900000001', product_name: 'CTS20', serial: 'SN 1', filter_code: 'L1', filter_name: null, han_som: '2026-12-27', tinh_trang: 'sắp đến hạn (≤30 ngày)', lan_thay_gan_nhat: null }] })
  m.vieCcuaToi.mockResolvedValue([{ id: 7, ref: 'TK-7', title: 'Gọi 0900000001', status: 'todo', priority: 3, due_at: null, assignees: [{ ten: 'An', staff_id: 'nv1' }] }])
  const [l, v] = [await chay('lich_thay_loi', {}), await chay('viec_cua_toi', {})]
  expect(JSON.parse(l).dong[0]).toMatchObject({ loi: 'L1', link: '/may/SN%201' })
  expect(JSON.parse(v).dong[0]).toMatchObject({ link: '/work?xem=7', viec: 'Gọi [SĐT]' })
  khongLo(l + v)
})

// @vitest-environment jsdom
import { fireEvent, render, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Ticket } from '@/app/actions'
import { DsRoot } from '@/components/ui/ds-root'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import type { LoiCD } from './chan-dung'
import type { BaoTriHoSo, MayHoSo } from './HoSoKhach'
import { SoDoHe, baoTriCuaMay, CotHeLocTong, loiTheoDot, sapLoi, TabMay, thoiGianToiHan, vaiTroThietBi } from './TabMay'

const { replace, sp, logReplacement } = vi.hoisted(() => ({
  replace: vi.fn(),
  sp: { v: 'tab=may' },
  logReplacement: vi.fn<(v: { serial: string; filter_code: string; replaced_at: string }) => Promise<{ ok: true }>>(async () => ({ ok: true })),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn() }),
  usePathname: () => '/khach/K1',
  useSearchParams: () => new URLSearchParams(sp.v),
}))
vi.mock('@/app/ticket/_danh-sach/luu-ticket', () => ({ luuTicket: vi.fn(), luuTrangThai: vi.fn() }))
vi.mock('@/components/ticket/HopDongTicket', () => ({ useHopDong: () => ({ moHop: vi.fn(), hop: null }) }))
vi.mock('@/app/actions', () => ({ logReplacement }))

const MAY: MayHoSo[] = [
  { serial: 'S1', product_name: 'Máy lọc nước GE CTS20', internal_code: 'GPUN-CTS20', warranty_activated: true, warranty_full_end: '2099-01-01', install_date: '2025-01-10', install_address: 'Số 1 Hàng Bông' },
  { serial: 'TAM1', product_name: 'Máy lọc nước GE GN610', internal_code: 'GN610', warranty_activated: false, warranty_full_end: null, cho_serial: true },
]
const loi = (p: Partial<LoiCD>): LoiCD => ({
  serial: 'S1', product_name: 'Máy lọc nước GE CTS20', internal_code: 'GPUN-CTS20', filter_code: 'L', filter_name: 'Lõi', han_som: '2026-01-01', han_muon: '2026-01-01', tinh_trang: 'còn hạn', ...p,
})
const LOI = [
  loi({ filter_code: 'L5', filter_name: 'Lõi T33', han_som: '2027-05-01', tinh_trang: 'còn hạn' }),
  loi({ filter_code: 'L4', filter_name: 'Màng RO', han_som: '2026-12-20', tinh_trang: 'sắp đến hạn (≤30 ngày)' }),
  loi({ filter_code: 'L1', filter_name: 'Lõi PP', han_som: '2026-11-01', tinh_trang: 'QUÁ HẠN', lan_thay_gan_nhat: '2026-05-01' }),
  loi({ serial: 'TAM1', product_name: 'Máy lọc nước GE GN610', internal_code: 'GN610', filter_code: 'X', filter_name: 'Lõi X', han_som: null, tinh_trang: 'không rõ (máy thiếu ngày lắp)' }),
]
const BT: BaoTriHoSo[] = [{ id: 'b1', lan: 1, ngay: '2026-10-01', xong: '2026-10-02', boMay: 'CTS20' }]
const TK = [{ ticket_code: 'T1', state: 'Open', created_at: '2026-11-01T02:00:00Z', product_name: 'CTS20', serial: 'S1', ticket_type: 'Bảo hành' } as Ticket]

const moTicket = vi.fn()
function ve(p: { may?: MayHoSo[]; loi?: LoiCD[] | null } = {}) {
  return render(
    <DsRoot>
      <TabMay may={p.may ?? MAY} baoTri={BT} tickets={TK} dongLoi={[]} loi={p.loi === undefined ? LOI : p.loi} demo={false} moTicket={moTicket} />
    </DsRoot>,
  )
}
/** Dòng dữ liệu của một bảng (bỏ dòng tiêu đề, dòng nhóm, dòng chi tiết mở rộng). */
const dongCua = (el: Element) => [...el.querySelectorAll('tbody > tr:not([data-chi-tiet-may]):has(> td:not([colspan]))')] as HTMLElement[]
const dongMay = (el: Element) => [...el.querySelectorAll('tr[data-may]')] as HTMLElement[]
const cot = (d: Element, i: number) => d.querySelectorAll(':scope > td')[i].textContent

beforeEach(() => {
  sp.v = 'tab=may'
  replace.mockClear()
  moTicket.mockClear()
})

test('Lõi lọc: nhóm theo máy; quá hạn → sắp đến hạn → còn hạn → không rõ; Badge trạng thái; lần thay gần nhất', () => {
  const the = ve().container.querySelector('[data-module="loi-loc"]')!
  const dong = dongCua(the)
  // Đầu cột cùng kiểu tab Đơn hàng: Table vẻ thường (chữ kiểu câu, không VIẾT HOA).
  expect([...the.querySelectorAll('th')].map((x) => x.textContent)).toEqual(['Lõi', 'Lần thay', 'Hạn thay', 'Trạng thái'])
  expect(the.querySelector('table')!.getAttribute('data-variant')).toBe('thuong')
  expect(dong.map((d) => cot(d, 0))).toEqual(['Lõi PP', 'Màng RO', 'Lõi T33', 'Lõi X'])
  expect(dong.map((d) => cot(d, 3))).toEqual(['Quá hạn', 'Sắp đến hạn', 'Còn hạn', 'Không rõ'])
  expect(dong[0].querySelector(':scope > td:nth-child(4) [data-slot="badge"]')).toBeTruthy()
  expect(cot(dong[0], 1)).toBe(hienNgay('2026-05-01'))
  expect(cot(dong[1], 1)).toBe('Chưa thay')
  // Nhóm theo máy: máy có lõi quá hạn trước (S1), máy chờ serial hiện nhãn thay mã tạm.
  expect([...the.querySelectorAll('[data-nhom]')].map((g) => g.getAttribute('data-nhom'))).toEqual(['S1', 'TAM1'])
  expect(the.querySelector('[data-nhom="S1"] td[colspan]')!.textContent).toContain('CTS20 S1')
  expect(the.querySelector('[data-nhom="TAM1"] td[colspan]')!.textContent).toContain('Chờ serial')
  // Bấm lõi → mở máy của lõi đó ở thẻ Sản phẩm đã mua (tên lõi là nút cho bàn phím).
  fireEvent.click(within(dong[3]).getByRole('button', { name: 'Lõi X' }))
  expect(replace).toHaveBeenLastCalledWith('/khach/K1?tab=may&may=TAM1', { scroll: false })
  expect(sapLoi([LOI[0], LOI[2]]).map((l) => l.filter_code)).toEqual(['L1', 'L5'])
})

test('Lõi lọc trống: không đọc được ≠ chưa có lịch', () => {
  const a = ve({ loi: null })
  expect(a.container.querySelector('[data-module="loi-loc"]')!.textContent).toContain('Chưa đọc được lịch lõi')
  a.unmount()
  expect(ve({ loi: [] }).container.querySelector('[data-module="loi-loc"]')!.textContent).toContain('Chưa có lịch thay lõi')
})

test('bấm máy → chi tiết NGAY DƯỚI dòng (khuôn Đơn hàng), URL ?may=; bấm máy khác → máy trước gập; bấm lại → gập', () => {
  const { container } = ve()
  const the = container.querySelector('[data-module="may"]')!
  const nut = (ten: string) => within(the.querySelector('thead')!.closest('table')!).getAllByRole('button', { name: ten })[0]
  // Cùng khuôn tab Đơn hàng: Table vẻ thường, đầu cột kiểu câu, cột chevron chỉ có chữ cho trình đọc.
  expect(the.querySelector('table')!.getAttribute('data-variant')).toBe('thuong')
  expect([...the.querySelectorAll('th')].map((x) => x.textContent)).toEqual(['Máy', 'Serial', 'Mở chi tiết'])
  expect(the.querySelector('[data-chi-tiet-may]')).toBeNull()
  expect(nut('CTS20').getAttribute('aria-expanded')).toBe('false')
  fireEvent.click(dongMay(the)[0])
  const ct = the.querySelector('tr[data-chi-tiet-may="S1"]') as HTMLElement
  expect(ct).toBeTruthy()
  expect(ct.previousElementSibling?.getAttribute('data-may')).toBe('S1')
  expect(replace).toHaveBeenLastCalledWith('/khach/K1?tab=may&may=S1', { scroll: false })
  expect(nut('CTS20').getAttribute('aria-expanded')).toBe('true')
  expect(nut('CTS20').getAttribute('aria-controls')).toBe(ct.querySelector('td')!.id)
  // Thông số + BH + lõi của máy + bảo trì + ticket; link trang máy.
  const dl = ct.querySelector('dl')!.textContent!
  for (const s of ['Máy lọc nước GE CTS20', 'GPUN-CTS20', 'S1', hienNgay('2025-01-10'), 'Số 1 Hàng Bông', 'Còn BH', `đến ${hienNgay('2099-01-01')}`]) expect(dl).toContain(s)
  expect(within(ct).getByRole('link', { name: 'Mở trang máy' }).getAttribute('href')).toBe('/may/S1')
  const bangLoi = within(ct).getByRole('table', { name: /^Lõi lọc của/ })
  expect([...bangLoi.querySelectorAll('th')].map((x) => x.textContent)).toEqual(['Lõi', 'Lần thay', 'Hạn thay', 'Trạng thái'])
  expect(dongCua(bangLoi).map((d) => cot(d, 0))).toEqual(['Lõi PP', 'Màng RO', 'Lõi T33'])
  // Máy lẻ có gói bảo trì riêng (bộ máy ghi CTS20) → có nhóm Bảo trì (24/12).
  expect(within(ct).getByRole('heading', { name: 'Bảo trì' })).toBeTruthy()
  fireEvent.click(dongCua(within(ct).getByRole('table', { name: /^Ticket của/ }))[0])
  expect(moTicket).toHaveBeenCalledWith('T1')
  // Ticket bấm bằng phím: mã là nút thật.
  fireEvent.click(within(ct).getByRole('button', { name: 'T1' }))
  expect(moTicket).toHaveBeenCalledTimes(2)

  fireEvent.click(dongMay(the)[1])
  expect(the.querySelector('[data-chi-tiet-may="S1"]')).toBeNull()
  expect(the.querySelector('[data-chi-tiet-may="TAM1"]')).toBeTruthy()
  expect(replace).toHaveBeenLastCalledWith('/khach/K1?tab=may&may=TAM1', { scroll: false })

  fireEvent.click(dongMay(the)[1])
  expect(the.querySelector('[data-chi-tiet-may]')).toBeNull()
  expect(replace).toHaveBeenLastCalledWith('/khach/K1?tab=may', { scroll: false })
})

test('?may= trên URL (F5) → mở đúng máy; serial lạ → không mở', () => {
  sp.v = 'tab=may&may=S1'
  const a = ve()
  expect(a.container.querySelector('[data-chi-tiet-may="S1"]')).toBeTruthy()
  a.unmount()
  sp.v = 'tab=may&may=KHONG-CO'
  expect(ve().container.querySelector('[data-chi-tiet-may]')).toBeNull()
})

test('máy lẻ: có lượt bảo trì (gói mua riêng) → hiện khối Bảo trì; không có → không hiện khối', () => {
  sp.v = 'tab=may&may=S1'
  const { container, rerender } = ve({ may: [MAY[0]], loi: [] })
  const ct = () => container.querySelector('[data-chi-tiet-may="S1"]') as HTMLElement
  expect(dongCua(within(ct()).getByRole('table', { name: /^Bảo trì của/ }))).toHaveLength(1)
  rerender(
    <DsRoot>
      <TabMay may={[MAY[0]]} baoTri={[]} tickets={[]} dongLoi={[]} loi={[]} demo={false} moTicket={moTicket} />
    </DsRoot>,
  )
  expect(within(ct()).queryByText('Bảo trì')).toBeNull()
  // Gói ghi bộ máy KHÁC (khách mới đăng ký một phần máy) → không gán nhầm vào máy này.
  rerender(
    <DsRoot>
      <TabMay may={[MAY[0]]} baoTri={[{ ...BT[0], boMay: 'WH30A' }]} tickets={[]} dongLoi={[]} loi={[]} demo={false} moTicket={moTicket} />
    </DsRoot>,
  )
  expect(within(ct()).queryByText('Bảo trì')).toBeNull()
})

test('hệ lọc tổng WH15A/WH30A (±ECO): khối Bảo trì luôn có', () => {
  sp.v = 'tab=may&may=S1'
  const wh = { ...MAY[0], product_name: 'Hệ thống lọc nước GE WH30A ECO', internal_code: 'WH30A-ECO' }
  const ct = ve({ may: [wh], loi: [] }).container.querySelector('[data-chi-tiet-may="S1"]') as HTMLElement
  expect(dongCua(within(ct).getByRole('table', { name: /^Bảo trì của/ }))).toHaveLength(1)
})

test('rỗng: máy chưa có serial (nhãn + mã tạm) · máy không lõi / không bảo trì / không ticket; khách không máy', () => {
  sp.v = 'tab=may&may=TAM1'
  const a = ve({ loi: [] })
  const ct = a.container.querySelector('[data-chi-tiet-may="TAM1"]') as HTMLElement
  expect(ct.querySelector('dl')!.textContent).toContain('Chờ serial')
  expect(ct.querySelector('dl')!.textContent).toContain('mã tạm TAM1')
  expect(ct.querySelector('dl')!.textContent).toContain('Chưa kích hoạt')
  for (const s of ['Chưa có lịch thay lõi', 'Chưa có ticket']) expect(ct.textContent).toContain(s)
  expect(ct.textContent).not.toContain('Chưa có lượt bảo trì') // GN610 không phải hệ lọc tổng
  a.unmount()
  const b = ve({ may: [], loi: [] }).container
  expect(b.querySelector('[data-module="may"]')!.textContent).toContain('Chưa có máy nào')
})

test('bảo trì của máy: một máy → mọi lượt; nhiều máy → khớp bộ máy với mã ngắn / mã nội bộ', () => {
  expect(baoTriCuaMay(BT, MAY[1], 1)).toEqual(BT)
  expect(baoTriCuaMay(BT, MAY[0], 2)).toEqual(BT)
  expect(baoTriCuaMay(BT, MAY[1], 2)).toEqual([])
})

test('thoiGianToiHan: ≤30 ngày đếm ngày, xa hơn đếm tháng, quá hạn nói "quá"', () => {
  const nay = new Date(2026, 11, 8)
  expect(thoiGianToiHan('2026-12-08', nay)).toBe('hôm nay')
  expect(thoiGianToiHan('2026-12-28', nay)).toBe('còn 20 ngày')
  expect(thoiGianToiHan('2027-03-31', nay)).toBe('còn 4 tháng')
  expect(thoiGianToiHan('2026-11-26', nay)).toBe('quá 12 ngày')
  expect(thoiGianToiHan(null, nay)).toBeNull()
})

// ── Hệ lọc tổng (bố cục A, CEO 15/12) ────────────────────────────────────────────────────────────────────────────────
const HE = [
  { serial: 'C1', internal_code: 'GTEC-30A01-G', product_name: 'Thiết bị làm mềm nước trung tâm GE GTEC-30A01-G' },
  { serial: 'P1', internal_code: 'GTEP-50A01-G', product_name: 'Thiết bị tiền lọc GE GTEP-50A01-G' },
  { serial: 'F1', internal_code: 'GTEF-30A01-G', product_name: 'Thiết bị lọc nước trung tâm GE GTEF-30A01-G' },
]
const LOI_HE = HE.map((c, i) =>
  loi({ serial: c.serial, product_name: c.product_name, internal_code: c.internal_code, filter_code: `${c.internal_code}-LOI`, han_som: ['2031-07-09', '2025-07-09', '2029-07-09'][i], tinh_trang: i === 1 ? 'QUÁ HẠN' : 'còn hạn' }),
)

test('vaiTroThietBi: đọc vai trò từ tên sản phẩm, bỏ chữ "nước"; không khớp → mã', () => {
  expect(HE.map((c) => vaiTroThietBi(c.product_name, c.internal_code))).toEqual(['Làm mềm', 'Tiền lọc', 'Lọc trung tâm'])
  expect(vaiTroThietBi('Máy lọc nước GE CTS20', 'GPUN-CTS20')).toBe('GPUN-CTS20')
  expect(vaiTroThietBi(null, null)).toBe('Thiết bị')
})

test('hệ ECO: hai bộ UPF10 ghi rõ lõi của từng bộ, PAC đứng trước PP theo dòng nước', () => {
  const con = [
    { serial: 'C1', internal_code: 'GTEC-30A01-G', product_name: 'Thiết bị làm mềm nước trung tâm GE GTEC-30A01-G' },
    { serial: 'U2', internal_code: 'GTEP-00X00', product_name: 'Thiết bị lọc GE UPF10' },
    { serial: 'U1', internal_code: 'GTEP-00X00', product_name: 'Thiết bị lọc GE UPF10' },
  ]
  const ds = [
    loi({ ...con[2], filter_code: 'LX-PP-003-G', filter_name: 'Bộ lọc GE PP cho máy UPF10', chu_ky_raw: '3-6 tháng' }),
    loi({ ...con[1], filter_code: 'LX-PAC-001-G', filter_name: 'Bộ lọc GE PAC cho máy UPF10', chu_ky_raw: '3-6 tháng' }),
    loi({ ...con[0], filter_code: 'GTEC-LOI', chu_ky_raw: '7 năm' }),
  ]
  const { container } = render(<DsRoot><SoDoHe con={con} loi={ds} /></DsRoot>)
  expect([...container.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Lọc UPF10 · PAC', 'Lọc UPF10 · PP', 'Làm mềm'])
  expect([...container.querySelectorAll('[data-thay]')].map((a) => a.textContent)).toEqual(['Thay lõi PAC 3-6 tháng/lần', 'Thay lõi PP 3-6 tháng/lần', 'Thay lõi lọc 7 năm/lần'])
  expect(vaiTroThietBi('Thiết bị lọc GE UPF10', 'GTEP-00X00')).toBe('Lọc UPF10')
})

test('loiTheoDot: lõi vào đợt NGAY TRƯỚC hạn; quá hạn → đợt đầu; hạn sau khi gói hết → không đợt nào', () => {
  const bt: BaoTriHoSo[] = [
    { id: 'b1', lan: 1, ngay: '2026-01-01', xong: '2026-01-02', boMay: 'WH30A' },
    { id: 'b3', lan: 3, ngay: '2027-04-01', xong: null, boMay: 'WH30A' },
    { id: 'b2', lan: 2, ngay: '2027-01-01', xong: null, boMay: 'WH30A' },
  ]
  const ds = [
    ...LOI_HE, // tiền lọc quá hạn 2025 · lọc 2029 · làm mềm 2031 (sau khi gói hết 2027-07)
    loi({ serial: 'P1', filter_code: 'X', han_som: '2027-05-15' }), // giữa đợt 3 (04/27) và hết gói (07/27) → đợt 3
    loi({ serial: 'P1', filter_code: 'Y', han_som: '2027-02-01' }), // giữa đợt 2 và đợt 3 → đợt 2
  ]
  const m = loiTheoDot(ds, bt)
  expect([...m.keys()]).toEqual(['b2', 'b3'])
  expect(m.get('b2')!.map((l) => l.filter_code)).toEqual(['GTEP-50A01-G-LOI', 'Y'])
  expect(m.get('b3')!.map((l) => l.filter_code)).toEqual(['X'])
})

test('thẻ Bảo trì hệ lọc tổng: mở sẵn đợt chưa làm sớm nhất (lõi phải thay); bấm đợt đã làm → chỉ số nước + ghi chú KTV', () => {
  const bt: BaoTriHoSo[] = [
    { id: 'b1', lan: 1, ngay: '2026-01-01', xong: '2026-01-02', boMay: 'WH30A',
      doNuoc: { tds_truoc: null, tds_sau: null, ph_truoc: null, ph_sau: null, do_cung_truoc: 300, do_cung_sau: 20, clo_truoc: null, clo_sau: null, ket_qua_ghi_chu: 'Sục rửa đúng chu trình' } },
    { id: 'b2', lan: 2, ngay: '2027-01-01', xong: null, boMay: 'WH30A', viec: { task_id: 9, ref: 'CS-9', status: 'todo' } },
  ]
  const may: MayHoSo = { serial: 'H1', product_name: 'Hệ thống lọc nước GE WH30A', internal_code: 'WH30A', warranty_activated: true, warranty_full_end: '2027-01-01' }
  const { container } = render(
    <DsRoot>
      <CotHeLocTong m={may} loi={LOI_HE} baoTri={bt} />
    </DsRoot>,
  )
  const the = container.querySelector('[data-module="he-loc-tong"]')!
  expect(the.textContent).toContain('1/2 đã làm')
  expect([...the.querySelectorAll('[data-chi-tiet-dot]')].map((x) => (x as HTMLElement).dataset.chiTietDot)).toEqual(['b2'])
  expect([...the.querySelectorAll('[data-hang-muc]')].map((x) => x.textContent)).toEqual(['Thay tiền lọc09/07/25'])
  expect(within(the.querySelector('[data-chi-tiet-dot="b2"]') as HTMLElement).getByRole('link', { name: 'CS-9' }).getAttribute('href')).toBe('/work?xem=9')
  fireEvent.click(within(the.querySelector('[data-dot="b1"]') as HTMLElement).getByRole('button'))
  const ct = the.querySelector('[data-chi-tiet-dot="b1"]')!
  expect(ct.textContent).toContain('300 → 20')
  expect(ct.textContent).toContain('Sục rửa đúng chu trình')
  expect(the.querySelector('[data-chi-tiet-dot="b2"]')).toBeNull()
})

test('sơ đồ hệ: theo dòng nước (tiền lọc → lọc → làm mềm); "Đã thay" ghi ĐÚNG serial thiết bị, không phải serial hệ', async () => {
  logReplacement.mockClear()
  const { container, getByRole, getAllByRole } = render(
    <DsRoot>
      <SoDoHe con={HE} loi={LOI_HE} thayLoi />
    </DsRoot>,
  )
  const dong = [...container.querySelectorAll('[data-module="thiet-bi-he"] li')] as HTMLElement[]
  expect(dong.map((d) => d.dataset.thietBi)).toEqual(['P1', 'F1', 'C1'])
  expect(within(dong[0]).getByRole('link').getAttribute('href')).toBe('/may/P1')
  fireEvent.click(getAllByRole('button', { name: /Đã thay lõi/ })[0])
  fireEvent.click(getByRole('button', { name: 'Ghi thay lõi' }))
  await waitFor(() => expect(logReplacement).toHaveBeenCalledTimes(1))
  expect(logReplacement.mock.calls[0][0]).toMatchObject({ serial: 'P1', filter_code: 'GTEP-50A01-G-LOI' })
})

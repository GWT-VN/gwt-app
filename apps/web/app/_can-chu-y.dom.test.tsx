// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  cs: true, q: {} as Record<string, boolean>,
  vieCcuaToi: vi.fn(), searchTickets: vi.fn(), baoTriChuaXep: vi.fn(), listYeuCauThayDoi: vi.fn(), listKhachChoDuyet: vi.fn(), listYeuCauExport: vi.fn(),
}))
vi.mock('@/app/actions', () => m)
vi.mock('@/app/work/actions', () => ({ vieCcuaToi: m.vieCcuaToi }))
vi.mock('@/lib/nen-tang/gac-cong', () => ({ coTheVaoCS: async () => m.cs }))
vi.mock('@/lib/nen-tang/phien', () => ({ layNhanVien: async () => ({ id: 'nv1' }) }))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ hoiQuyen: async (b: Record<string, unknown>) => Object.fromEntries(Object.keys(b).map((k) => [k, m.q[k] ?? false])) }))
import { CanChuY, cuaSoLich } from './_can-chu-y'

const DU = { ticket: true, xepLich: true, hoSoKt: true, duyet: true, khach: true, xuat: true }
const ds = (n: number) => Array.from({ length: n }, () => ({}))
const xem = async () => { const { container } = render(await CanChuY()); return { chu: container.textContent, link: [...container.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')]) } }
beforeEach(() => {
  vi.clearAllMocks(); m.cs = true; m.q = { ...DU }
  m.vieCcuaToi.mockResolvedValue([{ due_at: '2020-01-01T00:00:00Z', assignees: [{ staff_id: 'nv1' }] }, { due_at: null, assignees: [{ staff_id: 'nv1' }] }, { due_at: null, assignees: [{ staff_id: 'khac' }] }])
  m.searchTickets.mockImplementation(async (_q: string, _s: string, khan: boolean) => ({ tong: khan ? 4 : 3, rows: [] }))
  m.baoTriChuaXep.mockResolvedValue(ds(5)); m.listYeuCauThayDoi.mockResolvedValue(ds(6)); m.listKhachChoDuyet.mockResolvedValue(ds(7)); m.listYeuCauExport.mockResolvedValue(ds(8))
})
afterEach(cleanup)

it('mỗi mục một số, một link tới đúng màn đang đếm', async () => {
  expect((await xem()).link).toEqual([
    ['2 việc giao cho bạn1 việc quá hạn hoặc tới hạn hôm nay', '/work'],
    ['3 ticket bạn phụ trách đang mở', '/ticket?tt=Open&cs=%40toi'],
    ['4 ticket khẩn đang mở', '/ticket?khan=1'],
    ['5 lượt bảo trì chưa xếp kỹ thuậtTới hết tuần này, gồm cả lượt quá hạn', '/ky-thuat/lich'],
    ['6 yêu cầu sửa, xoá chờ duyệt', '/duyet'],
    ['7 khách mới chờ duyệt', '/duyet?hang=khach'],
    ['8 yêu cầu xuất file chờ duyệt', '/duyet?hang=xuat'],
  ])
  // Đếm bằng đúng bộ lọc của link (Phụ trách = Tôi), không phải "tôi phụ trách HOẶC làm kỹ thuật".
  expect(m.searchTickets).toHaveBeenCalledWith('', 'Open', false, undefined, expect.objectContaining({ toiId: 'nv1', locTruong: [{ truong: 'cs', phep: 'la', giaTri: ['@toi'] }] }))
})

it('thiếu quyền hoặc ngoài CSKH thì không gọi hàm đọc (hàm đó chuyển hướng cả trang)', async () => {
  m.q = {}
  expect((await xem()).link).toHaveLength(1)
  m.cs = false; m.q = { ...DU }
  expect((await xem()).link).toHaveLength(1)
  for (const f of [m.searchTickets, m.baoTriChuaXep, m.listYeuCauThayDoi, m.listKhachChoDuyet, m.listYeuCauExport]) expect(f).not.toHaveBeenCalled()
})

it('một mục đọc hỏng: mục khác vẫn hiện và nói rõ có mục chưa đọc được', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  m.baoTriChuaXep.mockRejectedValue(new Error('hết giờ'))
  const r = await xem()
  expect(r.link).toHaveLength(6)
  expect(r.chu).toContain('Có mục chưa đọc được')
})

it('khoảng ngày bảo trì = bảng Lịch mặc định: 60 ngày trước … Chủ nhật tuần này', () => {
  expect(cuaSoLich('2026-12-25')).toEqual(['2026-10-26', '2026-12-27'])
  expect(cuaSoLich('2026-12-27')[1]).toBe('2026-12-27')
  expect(cuaSoLich('2026-12-28')[1]).toBe('2027-01-03')
})

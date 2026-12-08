import { beforeEach, expect, test, vi } from 'vitest'

// DB giả: ghi tên bảng mỗi lần đọc; dữ liệu theo bảng.
const goi: string[] = []
let duLieu: Record<string, unknown[]> = {}
let loiBang: string | null = null
const bang = (ten: string) => {
  goi.push(ten)
  const kq = { data: duLieu[ten] ?? [], error: loiBang === ten ? { message: 'hỏng' } : null }
  const b: Record<string, unknown> = new Proxy({}, {
    get: (_, p: string) =>
      p === 'then'
        ? (res: (v: unknown) => unknown) => Promise.resolve(kq).then(res)
        : p === 'maybeSingle'
          ? async () => ({ ...kq, data: kq.data[0] ?? null })
          : () => b,
  })
  return b
}
vi.mock('server-only', () => ({}))
vi.mock('@/lib/nen-tang/db', () => ({ dataClient: () => ({ from: bang }) }))
const { coTheVaoSales } = vi.hoisted(() => ({ coTheVaoSales: vi.fn(async () => true) }))
vi.mock('@/lib/nen-tang/gac-cong', () => ({ coTheVaoSales }))
const { chiTietDon } = vi.hoisted(() => ({ chiTietDon: vi.fn() }))
vi.mock('@/app/sales/actions', () => ({ chiTietDon }))

import { chiTietDonCuaKhach, donHangCuaKhach } from './don-hang-doc'

beforeEach(() => {
  goi.length = 0
  duLieu = {}
  loiBang = null
  coTheVaoSales.mockResolvedValue(true)
  chiTietDon.mockReset()
})

test('chưa mã Sales → chua-ma, không hỏi quyền, không đọc DB', async () => {
  expect(await donHangCuaKhach(null)).toEqual({ kieu: 'chua-ma' })
  expect(coTheVaoSales).not.toHaveBeenCalled()
  expect(goi).toEqual([])
})

test('không vai Sales → khong-quyen, không đọc DB', async () => {
  coTheVaoSales.mockResolvedValue(false)
  expect(await donHangCuaKhach('KH1')).toEqual({ kieu: 'khong-quyen' })
  expect(goi).toEqual([])
})

test('đọc đơn theo mã khách + tiền theo mã đơn; bảng hỏng → loi', async () => {
  duLieu = {
    customer_purchases: [{ order_code: 'A', order_date: '2026-05-22', source_tab: 'DON_POU', is_gift: false, product_name: 'CTS20' }],
    sales_order_lines: [{ order_code: 'A', amount_vat: 1200, fulfillment_status: 'Hoàn thành' }],
  }
  expect(await donHangCuaKhach('KH1')).toEqual({
    kieu: 'co',
    ds: [{ ma: 'A', ngay: '2026-05-22', nguon: 'DON_POU', qua: false, sp: 'CTS20', soDong: 1, tong: 1200, trangThai: 'Hoàn thành' }],
  })
  expect(goi).toEqual(['customer_purchases', 'sales_orders', 'sales_order_lines'])
  loiBang = 'sales_order_lines'
  expect(await donHangCuaKhach('KH1')).toEqual({ kieu: 'loi' })
})

test('chi tiết chỉ mở đơn thuộc khách; người tạo email → tên nhân sự', async () => {
  const ds = { kieu: 'co' as const, ds: [{ ma: 'A', ngay: null, nguon: null, qua: false, sp: null, soDong: 0, tong: null, trangThai: null }] }
  expect(await chiTietDonCuaKhach('KHAC', ds)).toBeNull()
  expect(await chiTietDonCuaKhach(undefined, ds)).toBeNull()
  expect(chiTietDon).not.toHaveBeenCalled()
  chiTietDon.mockResolvedValue({ order_code: 'A', created_by: 'lan@gwt.vn' })
  duLieu = { staff: [{ ten: 'Lan' }] }
  expect(await chiTietDonCuaKhach('A', ds)).toEqual({ order_code: 'A', created_by: 'Lan' })
})

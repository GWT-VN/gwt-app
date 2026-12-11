import { expect, test } from 'vitest'
import { gomDon, tomTatDon, type DongMua } from './don-hang'

const mua = (order_code: string, order_date: string | null, product_name: string, them: Partial<DongMua> = {}): DongMua => ({
  order_code, order_date, source_tab: 'DON_POU', is_gift: false, product_name, ...them,
})

test('gomDon: mỗi đơn một dòng, mới → cũ, ngày trống cuối; SP chính = dòng đầu không phải quà', () => {
  const ds = gomDon(
    [
      mua('A1', '2026-05-22', 'CTS20'),
      mua('A1', '2026-05-22', 'Vòi'),
      mua('B1', '2026-08-25', 'Bình gas', { source_tab: 'DON_TANG', is_gift: true }),
      mua('C1', null, 'Lõi'),
      mua('D1', '2026-06-11', 'Lõi PP', { is_gift: true }),
      mua('D1', '2026-06-11', 'CTS10'),
    ],
    [
      { order_code: 'A1', amount_vat: 1000, fulfillment_status: 'Hoàn thành' },
      { order_code: 'A1', amount_vat: '500', fulfillment_status: null },
      { order_code: 'B1', amount_vat: 99, fulfillment_status: null },
    ],
  )
  expect(ds.map((d) => d.ma)).toEqual(['B1', 'D1', 'A1', 'C1'])
  expect(ds[2]).toMatchObject({ sp: 'CTS20', soDong: 2, tong: 1500, trangThai: 'Hoàn thành', qua: false })
  // Đơn tặng: không tiền dù dòng Sheet có số; đơn có dòng quà nhưng còn dòng bán → không phải đơn tặng, SP chính = dòng bán.
  expect(ds[0]).toMatchObject({ qua: true, tong: null })
  expect(ds[1]).toMatchObject({ qua: false, sp: 'CTS10', tong: null })
})

test('gomDon: đơn app chưa lên Sheet → lấy từ header + dòng app; đơn app đã lên Sheet → số Sheet', () => {
  const ds = gomDon(
    [mua('X1', '2026-01-02', 'GN610')],
    [{ order_code: 'X1', amount_vat: 700, fulfillment_status: 'Đã giao' }],
    [
      { order_code: 'X1', order_date: '2026-01-02', source_tab: 'DON_POU', status: 'Mới', total_vat: 1 },
      { order_code: 'APP1', order_date: '2026-02-03', source_tab: 'DON_POE', status: 'Mới', total_vat: 5000 },
    ],
    [mua('APP1', '2026-02-03', 'GN620', { source_tab: 'DON_POE' })],
  )
  expect(ds).toEqual([
    { ma: 'APP1', ngay: '2026-02-03', nguon: 'DON_POE', qua: false, sp: 'GN620', soDong: 1, tong: 5000, trangThai: 'Mới' },
    { ma: 'X1', ngay: '2026-01-02', nguon: 'DON_POU', qua: false, sp: 'GN610', soDong: 1, tong: 700, trangThai: 'Đã giao' },
  ])
})

test('tomTatDon: Số đơn không tính đơn tặng; đầu / cuối tính mọi đơn (như customers.first/last_order_date)', () => {
  const ds = gomDon(
    [
      mua('A', '2026-05-22', 'x'),
      mua('B', '2026-06-11', 'y'),
      mua('T', '2026-08-25', 'quà', { source_tab: 'DON_TANG', is_gift: true }),
    ],
    [],
  )
  expect(tomTatDon(ds)).toEqual({ soDon: 2, soDonQua: 1, donDau: '2026-05-22', donCuoi: '2026-08-25' })
  expect(tomTatDon([])).toEqual({ soDon: 0, soDonQua: 0, donDau: null, donCuoi: null })
})

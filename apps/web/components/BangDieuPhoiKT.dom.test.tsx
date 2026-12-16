// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { KyThuat, LichKyThuatRow } from '@/app/actions'
import { BangDieuPhoiKT } from './BangDieuPhoiKT'

const days = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']
const kts = [{ id: 'k1', ten: 'Anh Ánh' }] as KyThuat[]
const rows = [
  { id: 'c1', ky_thuat_id: 'k1', ngay: '2026-11-24', ten_khach: 'Khách A', viec: [{ loai_viec: 'bao_tri' }], tinh: 'Hà Tĩnh', trang_thai: 'hen' },
  { id: 'c2', ky_thuat_id: null, ngay: '2026-11-25', ten_khach: 'Khách B', viec: [], tinh: null, trang_thai: 'xong' },
] as unknown as LichKyThuatRow[]

test('điều phối = lưới người × ngày bằng Table DS: cột Kỹ thuật dính trái, chuyến chưa gán có hàng riêng', () => {
  render(<BangDieuPhoiKT kts={kts} rows={rows} days={days} />)
  expect(screen.getByRole('region', { name: 'Bảng điều phối kỹ thuật' }).getAttribute('data-slot')).toBe('table-wrap')
  const table = screen.getByRole('table', { name: 'Điều phối kỹ thuật theo tuần' })
  expect(within(table).getAllByRole('columnheader')).toHaveLength(8)
  const hang = within(table).getAllByRole('row')
  expect(within(hang[1]).getByRole('cell', { name: 'Anh Ánh' }).hasAttribute('data-ghim')).toBe(true)
  expect(within(hang[1]).getByRole('link', { name: /Khách A/ }).getAttribute('href')).toBe('/ky-thuat/lich?ngay=khoang%7E2026-11-24..2026-11-24')
  // Bấm chuyến → Danh sách thu hẹp đúng ngày đó bằng điều kiện cột Ngày (chip bỏ được), không còn `view=list&tu&den`.
  expect(new URLSearchParams('ngay=khoang%7E2026-11-24..2026-11-24').get('ngay')).toBe('khoang~2026-11-24..2026-11-24')
  expect(within(hang[2]).getByRole('cell', { name: 'Chưa gán KT' })).toBeTruthy()
})

test('lượt bảo trì chưa xếp: hàng riêng, đúng ngày, bấm → Gán lịch điền sẵn khách + lượt + ngày', () => {
  const days = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']
  render(
    <BangDieuPhoiKT
      kts={[{ id: 'k1', ten: 'Anh Tâm' } as KyThuat]}
      rows={[]}
      days={days}
      chuaXep={[{ visit_id: 'v9', ngay: '2026-12-16', lan_thu: 4, customer_id: 'c1', ten_khach: 'Khách D', bo_may: 'WH15A' }]}
    />,
  )
  const hang = screen.getByRole('row', { name: /Bảo trì chưa xếp/ })
  const o = within(hang).getAllByRole('cell')
  expect(o[3].textContent).toContain('Khách D') // T4 16/12 = cột thứ 3 sau cột tên
  expect(within(o[3]).getByRole('link').getAttribute('href')).toBe('/ky-thuat?kh=c1&loai=bao_tri&ref=v9&mota=L%C6%B0%E1%BB%A3t+4&ngay=2026-12-16')
})

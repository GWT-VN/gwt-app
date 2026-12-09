// @vitest-environment jsdom
// Tab Vật tư trang chi tiết ticket (CEO 09/12 "dựng lại theo DS"): Item DS mỗi mục, tên hạng mục lấy từ danh mục, dòng mô tả
// mã · SL · tiền · thu phí; đổi máy ghi serial cũ → mới; rỗng → EmptyState + nút Thêm.
import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import type { TicketMuc } from '@/app/actions'

vi.mock('@/app/actions', () => ({ addTicketItem: vi.fn(), deleteTicketItem: vi.fn(), searchSerials: vi.fn() }))
vi.mock('@/components/ui/sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn() } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

import { VatTuTicket } from './vat-tu'

const muc = (x: Partial<TicketMuc>): TicketMuc =>
  ({ id: x.id ?? '1', loai: 'hang_muc', catalog_code: null, so_luong: null, mo_ta: null, so_tien: null, tinh_phi: false,
    serial_cu: null, serial_moi: null, tac_gia: null, created_at: '2026-12-09', ngay_thu_phi: null, ...x }) as TicketMuc

test('mục hạng mục: tên từ danh mục + "mã · SL · tiền · Thu phí ngày"; đổi máy: serial cũ → mới', () => {
  render(
    <VatTuTicket
      ma="TK-1"
      serial="S-CU"
      catalog={[{ code: 'DVSC', ten: 'Dịch vụ sửa chữa', danh_muc: 'Services' }]}
      mayKhach={[]}
      items={[
        muc({ id: 'a', catalog_code: 'DVSC', so_luong: 2, so_tien: 350000, tinh_phi: true, ngay_thu_phi: '2026-12-09' }),
        muc({ id: 'b', loai: 'doi_may', serial_cu: 'S-CU', serial_moi: 'S-MOI' }),
      ]}
    />,
  )
  expect(screen.getByText('Dịch vụ sửa chữa')).toBeTruthy()
  expect(screen.getByText(/^DVSC · SL 2 · 350\.000 ₫ · Thu phí /)).toBeTruthy()
  expect(screen.getByText('Đổi máy S-CU → S-MOI')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Xoá Dịch vụ sửa chữa' })).toBeTruthy()
})

test('chưa có mục → trạng thái rỗng kèm nút Thêm vật tư', () => {
  render(<VatTuTicket ma="TK-1" serial={null} catalog={[]} mayKhach={[]} items={[]} />)
  expect(screen.getByText('Chưa ghi vật tư')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Thêm vật tư' })).toBeTruthy()
})

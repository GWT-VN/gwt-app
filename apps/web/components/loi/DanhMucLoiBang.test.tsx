import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { LoiDanhMuc } from '@/lib/loi/kieu'
import { KhungChon } from '@/bang'
import { CauHinhBangDs } from '@/components/ui/bang-ds'

// `q` trên URL = đang lọc → trạng thái rỗng là "không khớp" (khuôn Ticket F).
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/danh-muc-loi',
  useSearchParams: () => new URLSearchParams('q=zz'),
}))
vi.mock('@/app/ticket/loi-actions', () => ({ luuLoi: vi.fn(), datTrangThaiLoi: vi.fn() }))
vi.mock('@/app/actions', () => ({ luuTabView: vi.fn(), capNhatTabView: vi.fn(), doiTenTabView: vi.fn(), xoaTabView: vi.fn() }))
import { DanhMucLoiBang } from './DanhMucLoiBang'

const ve = (ui: ReactNode) =>
  renderToStaticMarkup(<CauHinhBangDs><KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{}}>{ui}</KhungChon></CauHinhBangDs>)
/** Chỉ phần bảng — hàng tab (Tất cả · Chờ duyệt · Đã duyệt · Ngừng dùng) có cùng chữ với nút thao tác. */
const bang = (h: string) => h.slice(h.indexOf('<table'), h.indexOf('</table>'))

const mk = (p: Partial<LoiDanhMuc>): LoiDanhMuc => ({
  code: 'X1', nhom: null, ten: 'Lỗi X', aliases: [], ma_may: [], dau_hieu: null, huong_xu_ly: null, nguon: null,
  trang_thai: 'cho_duyet', duyet_boi: null, duyet_luc: null, thu_tu: 1, ...p,
})
const rows = [
  mk({ code: 'A1', ten: 'Rò nước', aliases: ['a', 'b', 'c', 'd'], huong_xu_ly: 'x'.repeat(100), trang_thai: 'da_duyet' }),
  mk({ code: 'CHUA_PHAN_LOAI', ten: 'Chưa phân loại' }),
]

describe('DanhMucLoiBang', () => {
  it('hiện danh sách, cách ghi chỉ giá trị đầu (không "+N", đủ ở title + sr-only), phương án cắt 80 ký tự', () => {
    const h = ve(<DanhMucLoiBang rows={rows} choSua={false} />)
    expect(h).toContain('data-slot="table"')
    expect(h).toContain('Rò nước')
    // CEO 30/11: bỏ bộ đếm "+N" trong ô ở mọi bảng.
    expect(h).not.toContain('+1')
    expect(h).toContain('title="a, b, c, d"')
    expect(h).toMatch(/sr-only">, thêm (<!-- -->)?b, c, d</)
    expect(h).toContain('x'.repeat(80) + '…')
    expect(h).toContain('Đã duyệt')
  })
  it('không có quyền thì ẩn Sửa/Duyệt/Ngừng dùng', () => {
    const h = bang(ve(<DanhMucLoiBang rows={rows} choSua={false} />))
    expect(h).not.toMatch(/>Sửa<|>Duyệt<|>Ngừng dùng</)
  })
  it('có quyền thì hiện nút, nhưng dòng CHUA_PHAN_LOAI chỉ đọc', () => {
    const h = bang(ve(<DanhMucLoiBang rows={rows} choSua />))
    expect(h.match(/>Sửa</g)).toHaveLength(1)
    expect(h).toContain('(hệ thống)')
    expect(h.match(/>Ngừng dùng</g)).toHaveLength(1)
    expect(h.match(/>Duyệt</g)).toBeNull() // A1 đã duyệt; CHUA_PHAN_LOAI không sửa được
  })
  it('danh sách rỗng báo không khớp', () => {
    expect(ve(<DanhMucLoiBang rows={[]} choSua={false} />)).toContain('Không có mã lỗi nào khớp')
  })
})

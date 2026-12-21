'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import type { TabView } from '@/app/actions'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF, type TruongF } from '@/components/BangDanhSachF'
import type { CotDanhSach } from '@/components/ui/list-view'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import type { KhachRow } from '../actions'
import { TAB_KHACH_SALES } from '../truong-sales'

const href = (c: KhachRow) => `/sales/khach/${encodeURIComponent(c.customer_code)}`

const COT: CotF<KhachRow>[] = [
  // CEO 30/11: cột chính (đầu, ghim, chữ chính, bấm mở khách) = Tên; Mã KH thành cột phụ (chữ phụ).
  {
    id: 'ten', ten: 'Tên', kieu: 'sap', khoa: true, chinh: true, toiThieu: 128, rongToiDa: 280, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    o: (c) => <Link href={href(c)} prefetch={false} className="font-medium hover:underline">{c.name}</Link>,
    title: (c) => c.name,
  },
  {
    id: 'ma', ten: 'Mã KH', kieu: 'sap', toiThieu: 100, nghia: { tang: 'Mã nhỏ trước', giam: 'Mã lớn trước' },
    o: (c) => <Link href={href(c)} prefetch={false} className="tabular-nums hover:underline">{c.customer_code}</Link>,
  },
  { id: 'phone', ten: 'SĐT', kieu: 'sap', toiThieu: 112, nghia: { tang: 'Số nhỏ trước', giam: 'Số lớn trước' }, o: (c) => c.phone || null },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'sap', rongToiDa: 200, nghia: { tang: 'Tỉnh/TP từ A đến Z', giam: 'Tỉnh/TP từ Z đến A' }, o: (c) => c.province || null },
  { id: 'don', ten: 'Đơn', kieu: 'sap', phai: true, nghia: { tang: 'Ít đơn trước', giam: 'Nhiều đơn trước' }, o: (c) => c.total_orders ?? 0 },
  { id: 'mua', ten: 'Mua gần nhất', kieu: 'sap', ngay: true, nghia: { tang: 'Lâu nhất trước', giam: 'Gần nhất trước' }, o: (c, k) => hienNgay(c.last_order_date, k) },
]

const COT_DS: CotDanhSach<KhachRow>[] = [
  {
    id: 'ten', ten: 'Khách', rong: 'minmax(0,2fr)', dienThoai: 'tren',
    o: (c) => <Link href={href(c)} prefetch={false} className="min-w-0 truncate font-medium hover:underline">{c.name || c.customer_code}</Link>,
  },
  { id: 'ma', ten: 'Mã KH', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (c) => c.customer_code },
  { id: 'sdt', ten: 'SĐT', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (c) => c.phone || null },
  { id: 'tinh', ten: 'Tỉnh/TP', rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai', o: (c) => c.province || null },
]

/** Danh sách khách Sales — khung bảng chung (khuôn Ticket F, docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). */
export function BangKhachSales(p: {
  rows: KhachRow[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  truong: TruongF[]
  taoKhach: ReactNode
  ghiChu?: ReactNode
}) {
  return (
    <BangDanhSachF<KhachRow>
      tieuDe="Khách hàng"
      nhan="khách"
      timKiem={{ placeholder: 'Tên, SĐT, mã KH…', nhan: 'Tìm khách hàng' }}
      rows={p.rows}
      tong={p.tong}
      trang={p.trang}
      soTrang={p.soTrang}
      sapXep={p.sapXep}
      khoa={(c) => c.customer_code}
      moTa={(c) => c.name || c.customer_code}
      cot={COT}
      cotDs={COT_DS}
      hrefDong={href}
      tenMo="Mở hồ sơ khách"
      maDong={(c) => c.customer_code}
      tenMa="mã KH"
      tab={{ bang: 'sales_khach_tab', coDinh: TAB_KHACH_SALES, rieng: p.tabRieng, quyenChung: p.quyenTabChung, khu: 'Sales', viDuTen: 'VD: Khách Hà Nội' }}
      truong={p.truong}
      co={[{ id: 'trung_sdt', nhan: 'SĐT', giaTri: 'Trùng nhiều hồ sơ' }]}
      nutChinh={p.taoKhach}
      ghiChu={p.ghiChu}
      xemNhanh={{ boQua: ['ma'] }}
      // Mã KH… từ Sheet, Mã KA… tạo trên app (trước là dòng mô tả dưới tiêu đề trang).
      ghiChuLoc="Mã KH… đồng bộ từ Google Sheet · Mã KA… tạo trên app."
      rong={{ tieuDe: 'Chưa có khách hàng', moTa: 'Khách từ Google Sheet và khách tạo trên app sẽ hiện ở đây.' }}
      rongLoc={{ tieuDe: 'Không tìm thấy khách nào', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
    />
  )
}

'use client'

import type { ReactNode } from 'react'
import type { TabView } from '@/app/actions'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF, type TruongF } from '@/components/BangDanhSachF'
import { Badge } from '@/components/ui/badge'
import { NutMoTen, type CotDanhSach } from '@/components/ui/list-view'
import { fmtVnd } from '../_ui'
import { TAB_GIA } from '../truong-sales'
import type { DongGia } from './actions'

/** Hàng hoá không chịu / không kê khai thuế (KCT/KAD) → nhãn cảnh báo; còn lại hiện %. */
function Thue({ x }: { x: DongGia }) {
  if (x.vat_loai === 'KCT' || x.vat_loai === 'KAD') return <Badge variant="soft" color="warning">{x.vat_loai}</Badge>
  // Ô trống không "—" (luật bảng chốt ở Ticket/KH).
  if (x.vat_pct == null) return null
  return <span className="text-muted-foreground">{`${Math.round(x.vat_pct * 100)}%`}</span>
}

const COT: CotF<DongGia>[] = [
  // CEO 30/11: cột chính (đầu, ghim, chữ chính) = Tên sản phẩm; Mã nội bộ thành cột phụ (chữ phụ).
  { id: 'ten', ten: 'Tên sản phẩm', kieu: 'sap', khoa: true, chinh: true, toiThieu: 160, rongToiDa: 400, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' }, o: (x) => x.ten, title: (x) => x.ten },
  { id: 'ma', ten: 'Mã nội bộ', kieu: 'sap', toiThieu: 100, nghia: { tang: 'Mã từ A đến Z', giam: 'Mã từ Z đến A' }, o: (x) => <span className="tabular-nums">{x.ma}</span> },
  { id: 'thue', ten: 'Thuế', kieu: 'thuong', o: (x) => <Thue x={x} /> },
  { id: 'gia', ten: 'Giá niêm yết (gồm VAT)', kieu: 'sap', phai: true, nghia: { tang: 'Rẻ trước', giam: 'Đắt trước' }, o: (x) => <span className="font-semibold tabular-nums">{fmtVnd(x.gia_vat)}</span> },
]

const COT_DS: CotDanhSach<DongGia>[] = [
  // ListView `moKhi="ten"` chỉ mở khi bấm NutMoTen — span trần thì bấm tên không mở gì (như BangKhach).
  { id: 'ten', ten: 'Sản phẩm', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (x) => <NutMoTen ten={x.ten} /> },
  { id: 'gia', ten: 'Giá', rong: 'minmax(0,1fr)', phai: true, dienThoai: 'trenPhai', o: (x) => fmtVnd(x.gia_vat) },
  { id: 'ma', ten: 'Mã', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (x) => x.ma },
  { id: 'thue', ten: 'Thuế', rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai', o: (x) => <Thue x={x} /> },
]

/** Bảng giá niêm yết Sales — khung bảng chung (khuôn Ticket F). Chỉ đọc, không trang chi tiết. */
export function BangGia(p: {
  rows: DongGia[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  /** Lọc ▸ trường (đã kèm giá trị) — server lọc theo cùng tham số URL. */
  truong?: TruongF[]
  tabRieng: TabView[]
  quyenTabChung: boolean
  lienKet: ReactNode
}) {
  return (
    <BangDanhSachF<DongGia>
      tieuDe="Bảng giá niêm yết"
      nhan="sản phẩm"
      timKiem={{ placeholder: 'Mã hoặc tên sản phẩm…', nhan: 'Tìm sản phẩm' }}
      rows={p.rows}
      tong={p.tong}
      trang={p.trang}
      soTrang={p.soTrang}
      sapXep={p.sapXep}
      khoa={(x) => x.ma}
      moTa={(x) => x.ten}
      cot={COT}
      cotDs={COT_DS}
      maDong={(x) => x.ma}
      tenMa="mã sản phẩm"
      tab={{ bang: 'sales_gia_tab', coDinh: TAB_GIA, rieng: p.tabRieng, quyenChung: p.quyenTabChung, khu: 'Sales', viDuTen: 'VD: Máy lọc POE' }}
      truong={p.truong}
      nutChinh={p.lienKet}
      xemNhanh={{ boQua: ['ma'] }}
      ghiChuLoc="Gương từ Masterdata — khu Sales chỉ đọc. Sản phẩm chưa có giá thì không kéo về."
      rong={{ tieuDe: 'Chưa có giá niêm yết', moTa: 'Giá niêm yết đồng bộ từ Masterdata sẽ hiện ở đây.' }}
      rongLoc={{ tieuDe: 'Không có mã nào khớp', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
    />
  )
}

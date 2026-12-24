'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import type { TabView } from '@/app/actions'
import type { SapXep } from '@/bang'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { BangDanhSachF, type CotF, type TruongF } from '@/components/BangDanhSachF'
import type { CotDanhSach } from '@/components/ui/list-view'
import { hienNgay, type KieuNgay } from '@/lib/dinh-dang-ngay'
import { nhanKieuGiam, nhanNhomKhach } from '../_ctkm'
import { fmtVnd } from '../_ui'
import { NHAN_TT_CTKM, TAB_CTKM } from '../truong-sales'
import type { CtkmRow } from './actions'
import { CtkmActions } from './CtkmActions'

const MAU_TT = { ban_hanh: 'success', sap_chay: 'info', nhap: 'warning', het_han: 'secondary', ket_thuc: 'secondary' } as const
const MO_TA_TT: Record<string, string> = { nhap: 'Nháp — chưa áp cho đơn nào' }

const thoiGian = (c: CtkmRow, kieu?: KieuNgay) =>
  `${hienNgay(c.tu_ngay, kieu)} → ${c.den_ngay ? hienNgay(c.den_ngay, kieu) : 'vô thời hạn'}`

function TrangThai({ c, choDuyet }: { c: CtkmRow; choDuyet: boolean }) {
  const mau = MAU_TT[c.trang_thai as keyof typeof MAU_TT] ?? 'secondary'
  return (
    <span className="inline-flex items-center gap-2">
      <Badge variant="soft" color={mau} title={MO_TA_TT[c.trang_thai]}>{NHAN_TT_CTKM[c.trang_thai] ?? c.trang_thai}</Badge>
      {/* Người không có quyền duyệt: bản nháp chờ người duyệt ban hành (trước là chữ "Chờ duyệt" trên thanh nút). */}
      {choDuyet && c.trang_thai === 'nhap' && <span className="text-muted-foreground">chờ duyệt</span>}
    </span>
  )
}

function Kenh({ c }: { c: CtkmRow }) {
  if (c.so_kenh === 0) return <span className="text-(--color-text-danger)">chưa chọn kênh — sẽ không áp cho đơn nào</span>
  // Ô chỉ hiện kênh ĐẦU, không "+N" (CEO 30/11 — mọi bảng); đủ danh sách ở title + sr-only.
  const khac = c.kenh_nhan.slice(1)
  return (
    <span className="inline-flex min-w-0 items-center gap-1" title={c.kenh_nhan.join(', ')}>
      <Badge variant="soft" color="info" className="min-w-0">
        <span className="min-w-0 truncate">{c.kenh_nhan[0]}</span>
      </Badge>
      {khac.length > 0 && <span className="sr-only">, thêm {khac.join(', ')}</span>}
    </span>
  )
}

/** Danh sách chương trình khuyến mãi — khung bảng chung (khuôn Ticket F, docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). */
export function BangCtkm(p: {
  rows: CtkmRow[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  truong: TruongF[]
  quyen: { soan: boolean; duyet: boolean }
  ghiChu?: ReactNode
  ghiChuLoc?: ReactNode
}) {
  const { quyen } = p
  const ten = (c: CtkmRow) =>
    quyen.soan ? (
      <Link href={`/sales/ctkm/${c.id}`} prefetch={false} className="min-w-0 truncate font-medium hover:underline">{c.ten}</Link>
    ) : (
      <span className="min-w-0 truncate font-medium">{c.ten}</span>
    )
  const cotDs: CotDanhSach<CtkmRow>[] = [
    { id: 'ten', ten: 'Chương trình', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: ten },
    { id: 'tt', ten: 'Trạng thái', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (c) => <TrangThai c={c} choDuyet={!quyen.duyet} /> },
    { id: 'ngay', ten: 'Thời gian', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (c) => thoiGian(c) },
    { id: 'tac', ten: '', rong: '40px', dienThoai: 'duoiPhai', o: (c) => <CtkmActions id={c.id} ten={c.ten} trangThai={c.trang_thai} quyen={quyen} /> },
  ]

  const cot: CotF<CtkmRow>[] = [
    {
      id: 'ten', ten: 'Chương trình', kieu: 'sap', khoa: true, chinh: true, toiThieu: 160, rongToiDa: 320, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
      o: ten, title: (c) => c.ten,
    },
    { id: 'ma', ten: 'Mã', kieu: 'thuong', o: (c) => <span className="tabular-nums">{c.ma}</span> },
    { id: 'ngay', ten: 'Thời gian', kieu: 'sap', ngay: true, nghia: { tang: 'Bắt đầu sớm trước', giam: 'Bắt đầu muộn trước' }, o: (c, k) => thoiGian(c, k) },
    { id: 'tt', ten: 'Trạng thái', kieu: 'thuong', o: (c) => <TrangThai c={c} choDuyet={!quyen.duyet} /> },
    {
      id: 'giam', ten: 'Giảm giá', kieu: 'thuong', rongToiDa: 260,
      o: (c) => (
        <>
          {nhanKieuGiam(c.kieu_giam, c.muc_chung)}
          {c.kieu_giam === 'PCT' && c.giam_toi_da != null && <span className="text-muted-foreground"> (tối đa {fmtVnd(c.giam_toi_da)})</span>}
        </>
      ),
    },
    { id: 'sp', ten: 'Áp dụng', kieu: 'thuong', rongToiDa: 260, o: (c) => `${nhanNhomKhach(c.nhom_khach)} · ${c.so_sp === 0 ? 'mọi sản phẩm' : `${c.so_sp} sản phẩm`}` },
    { id: 'kenh', ten: 'Kênh', kieu: 'thuong', rongToiDa: 360, o: (c) => <Kenh c={c} />, title: (c) => c.kenh_nhan.join(', ') || undefined },
    { id: 'qua', ten: 'Quà kèm', kieu: 'thuong', o: (c) => (c.so_qua === 0 ? 'không có' : `${c.so_qua} món`) },
    { id: 'tac', ten: 'Thao tác', kieu: 'thuong', batBuoc: true, o: (c) => <CtkmActions id={c.id} ten={c.ten} trangThai={c.trang_thai} quyen={quyen} /> },
  ]

  return (
    <BangDanhSachF<CtkmRow>
      tieuDe="Chương trình khuyến mãi"
      nhan="chương trình"
      timKiem={{ placeholder: 'Tên hoặc mã chương trình…', nhan: 'Tìm chương trình' }}
      rows={p.rows}
      tong={p.tong}
      trang={p.trang}
      soTrang={p.soTrang}
      sapXep={p.sapXep}
      khoa={(c) => c.id}
      moTa={(c) => c.ten}
      cot={cot}
      cotDs={cotDs}
      hrefDong={quyen.soan ? (c) => `/sales/ctkm/${c.id}` : undefined}
      maDong={(c) => c.ma}
      tenMa="mã chương trình"
      tab={{ bang: 'sales_ctkm_tab', coDinh: TAB_CTKM, rieng: p.tabRieng, quyenChung: p.quyenTabChung, khu: 'Sales', viDuTen: 'VD: Khuyến mãi tháng 12' }}
      truong={p.truong}
      nutChinh={quyen.soan && <Button asChild><Link href="/sales/ctkm/moi">Tạo chương trình</Link></Button>}
      ghiChu={p.ghiChu}
      ghiChuLoc={p.ghiChuLoc}
      xemNhanh={{ boQua: ['ma'] }}
      rong={{ tieuDe: 'Chưa có chương trình nào', moTa: 'Chương trình khuyến mãi theo kênh sẽ hiện ở đây.' }}
      rongLoc={{ tieuDe: 'Không có chương trình nào khớp', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
    />
  )
}

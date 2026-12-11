'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import type { IssueReport, TabView } from '@/app/actions'
import { MUC_DO_LOI, TAB_NHOM_LOI, TRUONG_NHOM_LOI } from '@/app/nhom-loi/truong-nhom-loi'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { BaoHangBadge, MucDoBadge } from '@/components/NhomLoiBadge'
import type { CotDanhSach } from '@/components/ui/list-view'

const href = (r: IssueReport) => `/nhom-loi/${r.code}`

const COT: CotF<IssueReport>[] = [
  {
    id: 'ten', ten: 'Nhóm lỗi', kieu: 'sap', khoa: true, chinh: true, toiThieu: 160, rongToiDa: 300, title: (r) => r.ten,
    nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    o: (r) => (
      <span className="inline-flex items-center gap-2">
        <Link href={href(r)} prefetch={false} className="font-medium hover:underline">{r.ten}</Link>
        {r.bao_hang && <BaoHangBadge />}
      </span>
    ),
  },
  { id: 'mo_ta', ten: 'Mô tả', kieu: 'thuong', rongToiDa: 360, o: (r) => r.mo_ta, title: (r) => r.mo_ta },
  {
    id: 'muc_do', ten: 'Mức', kieu: 'sap', nghia: { tang: 'Nhẹ nhất trước', giam: 'Nặng nhất trước' },
    o: (r) => <MucDoBadge muc_do={r.muc_do} />,
  },
  { id: 'so_ticket', ten: 'Ticket', kieu: 'sap', nghia: { tang: 'Ít ticket trước', giam: 'Nhiều ticket trước' }, o: (r) => r.so_ticket },
  {
    id: 'dang_mo', ten: 'Đang mở', kieu: 'sap', nghia: { tang: 'Ít đang mở trước', giam: 'Nhiều đang mở trước' },
    o: (r) => (r.dang_mo > 0 ? <span className="font-medium text-(--color-text-warning)">{r.dang_mo}</span> : <span className="text-muted-foreground">0</span>),
  },
  { id: 'trong_90_ngay', ten: '90 ngày', kieu: 'sap', nghia: { tang: 'Ít ticket 90 ngày trước', giam: 'Nhiều ticket 90 ngày trước' }, o: (r) => r.trong_90_ngay },
  { id: 'so_khach', ten: 'Khách', kieu: 'sap', nghia: { tang: 'Ít khách trước', giam: 'Nhiều khách trước' }, o: (r) => r.so_khach },
  { id: 'so_may', ten: 'Máy', kieu: 'sap', nghia: { tang: 'Ít máy trước', giam: 'Nhiều máy trước' }, o: (r) => r.so_may },
  {
    id: 'cac_model', ten: 'Model dính', kieu: 'thuong', rongToiDa: 280, title: (r) => r.cac_model,
    o: (r) => <span className="tabular-nums text-muted-foreground">{r.cac_model ?? 'chưa gắn máy'}</span>,
  },
]

const COT_DS: CotDanhSach<IssueReport>[] = [
  {
    id: 'ten', ten: 'Nhóm lỗi', rong: 'minmax(0,2fr)', dienThoai: 'tren',
    o: (r) => <Link href={href(r)} prefetch={false} className="min-w-0 truncate font-medium hover:underline">{r.ten}</Link>,
  },
  { id: 'muc_do', ten: 'Mức', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (r) => <MucDoBadge muc_do={r.muc_do} /> },
  { id: 'so_ticket', ten: 'Ticket', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (r) => `${r.so_ticket} ticket · ${r.dang_mo} đang mở` },
]

/**
 * Danh sách nhóm lỗi — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). Lọc ▸ Mức + ⇅ chạy ở server
 * (page, trong bộ nhớ); mặc định nặng nhất trước (an toàn đầu bảng), cùng mức thì nhiều ticket trước.
 */
export function BangNhomLoi({
  rows, sapXep, tabRieng, quyenTabChung, nutChinh,
}: {
  rows: IssueReport[]
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  nutChinh?: ReactNode
}) {
  return (
    <BangDanhSachF
      tieuDe="Nhóm lỗi"
      nhan="nhóm lỗi"
      timKiem={{ placeholder: 'Tên nhóm, mô tả lỗi, mã ticket…', nhan: 'Tìm nhóm lỗi' }}
      rows={rows}
      khoa={(r) => r.code}
      moTa={(r) => `nhóm ${r.ten}`}
      cot={COT}
      cotDs={COT_DS}
      hrefDong={href}
      maDong={(r) => r.code}
      tenMa="mã nhóm"
      tong={rows.length}
      sapXep={sapXep}
      tab={{
        bang: 'nhom_loi_tab', coDinh: TAB_NHOM_LOI, rieng: tabRieng, quyenChung: quyenTabChung,
        khu: 'CSKH', viDuTen: 'VD: Nhóm rò nước',
      }}
      truong={TRUONG_NHOM_LOI}
      tuyChonLoc={{ muc_do: MUC_DO_LOI }}
      nutChinh={nutChinh}
      // Nhóm rủi ro an toàn: tô nền đỏ cả dòng (như bảng cũ) — đập vào mắt kể cả khi ticket đã đóng.
      lopDong={(r) => (r.muc_do === 'an_toan' ? '[&>td]:bg-(--color-background-danger-surface)' : undefined)}
      rong={{ tieuDe: 'Chưa có nhóm lỗi', moTa: 'Tạo nhóm lỗi để hệ tự gom ticket theo triệu chứng.' }}
    />
  )
}

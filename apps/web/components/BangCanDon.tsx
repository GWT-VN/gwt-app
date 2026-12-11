'use client'

// Data cần dọn /can-don — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md) trên vỏ BangDanhSachF. Hai danh sách
// cũ (ticket thiếu máy/khách · bộ combo thiếu con) thành hai TAB cố định `hang` (app/can-don/truong-can-don.ts), mỗi tab một
// bảng khác cột — như BH chờ kích hoạt. Bấm mã → panel Xem nhanh; ⤢ = trang ticket / trang máy như link cũ.
import type { ReactNode } from 'react'
import Link from 'next/link'
import type { BoThieuCon, TabView, TicketThieu } from '@/app/actions'
import { TAB_CAN_DON, TRUONG_BO_THIEU, TRUONG_TICKET_THIEU } from '@/app/can-don/truong-can-don'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { Badge } from '@/components/ui/badge'
import type { CotDanhSach } from '@/components/ui/list-view'
import { hienNgay } from '@/lib/dinh-dang-ngay'

/** Lọc + sắp: page (server) đã áp lên `rows`; bảng chỉ dựng nút Lọc / ⇅ từ đây. */
type Chung = {
  tabRieng: TabView[]; quyenTabChung: boolean; ghiChu?: ReactNode
  sapXep: SapXep; tuyChonLoc: Record<string, { giaTri: string; nhan: string }[]>
}
const tabCua = (c: Chung) => ({
  bang: 'can_don_tab' as const, coDinh: TAB_CAN_DON, rieng: c.tabRieng, quyenChung: c.quyenTabChung, khu: 'CSKH', viDuTen: 'VD: Thiếu khách',
})

// ---- Ticket thiếu máy / khách
const hrefTicket = (t: TicketThieu) => `/ticket/${t.ticket_code}`
const MaTicket = ({ t }: { t: TicketThieu }) => (
  <Link href={hrefTicket(t)} prefetch={false} className="font-medium tabular-nums hover:underline">{t.ticket_code}</Link>
)
const Khach = ({ t }: { t: TicketThieu }) =>
  t.customer_id ? <Link href={`/khach/${t.customer_id}`} prefetch={false} className="hover:underline">{t.customer_name}</Link> : t.customer_name

const COT_TICKET: CotF<TicketThieu>[] = [
  { id: 'ticket_code', ten: 'Ticket', kieu: 'thuong', khoa: true, chinh: true, title: (t) => t.ticket_code, o: (t) => <MaTicket t={t} /> },
  { id: 'thieu', ten: 'Thiếu', kieu: 'thuong', o: (t) => <Badge variant="soft" color="warning">thiếu {t.thieu}</Badge> },
  {
    id: 'khach', ten: 'Khách', kieu: 'sap', rongToiDa: 260, title: (t) => t.customer_name, o: (t) => <Khach t={t} />,
    nghia: { tang: 'Tên khách từ A đến Z', giam: 'Tên khách từ Z đến A' },
  },
  { id: 'source_serial', ten: 'Serial ghi trên ticket', kieu: 'thuong', o: (t) => <span className="tabular-nums">{t.source_serial}</span> },
  {
    id: 'created_at', ten: 'Ngày tạo', kieu: 'sap', ngay: true, nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' },
    o: (t, kieu) => <span className="tabular-nums">{hienNgay(t.created_at, kieu)}</span>,
  },
]
const COT_TICKET_DS: CotDanhSach<TicketThieu>[] = [
  { id: 'ma', ten: 'Ticket', rong: 'minmax(0,1fr)', dienThoai: 'tren', chinh: true, o: (t) => <MaTicket t={t} /> },
  { id: 'thieu', ten: 'Thiếu', rong: 'auto', dienThoai: 'trenPhai', o: (t) => <Badge variant="soft" color="warning">thiếu {t.thieu}</Badge> },
  { id: 'khach', ten: 'Khách', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (t) => t.customer_name },
]

/** Ticket thiếu MÁY (serial không có trong hệ) hoặc thiếu KHÁCH — cần bổ sung. */
export function BangTicketThieu({ rows, nutChinh, ...c }: Chung & { rows: TicketThieu[]; nutChinh?: ReactNode }) {
  return (
    <BangDanhSachF
      tieuDe="Data cần dọn"
      nhan="ticket"
      timKiem={{ placeholder: 'Mã ticket, tên khách, serial…', nhan: 'Tìm ticket thiếu dữ liệu' }}
      rows={rows}
      khoa={(t) => t.ticket_code}
      moTa={(t) => `ticket ${t.ticket_code}`}
      cot={COT_TICKET}
      cotDs={COT_TICKET_DS}
      hrefDong={hrefTicket}
      maDong={(t) => t.ticket_code}
      tenMa="mã ticket"
      tong={rows.length}
      tab={tabCua(c)}
      sapXep={c.sapXep}
      truong={TRUONG_TICKET_THIEU}
      tuyChonLoc={c.tuyChonLoc}
      nutChinh={nutChinh}
      ghiChuLoc={c.ghiChu}
      rong={{ tieuDe: 'Không có ticket nào thiếu dữ liệu' }}
    />
  )
}

// ---- Bộ combo thiếu con
const hrefBo = (b: BoThieuCon) => `/may/${encodeURIComponent(b.ma_bo)}`
const MaBo = ({ b }: { b: BoThieuCon }) => (
  <Link href={hrefBo(b)} prefetch={false} className="font-medium tabular-nums hover:underline">{b.ma_bo}</Link>
)
const SoCon = ({ b }: { b: BoThieuCon }) => <Badge variant="soft" color="danger">{b.so_con}/3 thiết bị</Badge>

const COT_BO: CotF<BoThieuCon>[] = [
  {
    id: 'ma_bo', ten: 'Mã bộ', kieu: 'sap', khoa: true, chinh: true, title: (b) => b.ma_bo, o: (b) => <MaBo b={b} />,
    nghia: { tang: 'Mã bộ từ A đến Z', giam: 'Mã bộ từ Z đến A' },
  },
  { id: 'so_con', ten: 'Đã có', kieu: 'sap', o: (b) => <SoCon b={b} />, nghia: { tang: 'Ít thiết bị trước', giam: 'Nhiều thiết bị trước' } },
  { id: 'combo', ten: 'Combo', kieu: 'thuong', o: (b) => <span className="tabular-nums">{b.combo}</span> },
  {
    id: 'khach', ten: 'Khách', kieu: 'sap', rongToiDa: 260, title: (b) => b.customer_name, o: (b) => b.customer_name,
    nghia: { tang: 'Tên khách từ A đến Z', giam: 'Tên khách từ Z đến A' },
  },
]
const COT_BO_DS: CotDanhSach<BoThieuCon>[] = [
  { id: 'ma', ten: 'Mã bộ', rong: 'minmax(0,1fr)', dienThoai: 'tren', chinh: true, o: (b) => <MaBo b={b} /> },
  { id: 'so_con', ten: 'Đã có', rong: 'auto', dienThoai: 'trenPhai', o: (b) => <SoCon b={b} /> },
  { id: 'khach', ten: 'Khách', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (b) => b.customer_name },
]

/** Bộ WH15A / WH30A (ECO) chưa đủ 3 thiết bị con — mở máy để bổ sung serial thiết bị. */
export function BangBoThieuCon({ rows, ...c }: Chung & { rows: BoThieuCon[] }) {
  return (
    <BangDanhSachF
      tieuDe="Data cần dọn"
      nhan="bộ"
      timKiem={{ placeholder: 'Mã bộ, combo, tên khách…', nhan: 'Tìm bộ thiếu thiết bị' }}
      rows={rows}
      khoa={(b) => b.ma_bo}
      moTa={(b) => `bộ ${b.ma_bo}`}
      cot={COT_BO}
      cotDs={COT_BO_DS}
      hrefDong={hrefBo}
      maDong={(b) => b.ma_bo}
      tenMa="mã bộ"
      tong={rows.length}
      tab={tabCua(c)}
      sapXep={c.sapXep}
      truong={TRUONG_BO_THIEU}
      tuyChonLoc={c.tuyChonLoc}
      ghiChuLoc={c.ghiChu}
      rong={{ tieuDe: 'Không có bộ nào thiếu thiết bị' }}
    />
  )
}

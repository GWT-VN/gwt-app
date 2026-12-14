'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import type { DongSoatKenh, Kenh, TabView } from '@/app/actions'
import { TAB_KENH, TRUONG_KENH } from '@/app/khach/kenh/truong-kenh'
import type { SapXep } from '@/bang'
import { xemKhach } from '@/components/khach/TabXemNhanhKhach'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { SuaKenhNhanh } from '@/components/SuaKenhNhanh'
import type { CotDanhSach } from '@/components/ui/list-view'

const href = (r: DongSoatKenh) => `/khach/${r.id}`
const Ten = ({ r }: { r: DongSoatKenh }) => (
  <Link href={href(r)} prefetch={false} className="min-w-0 truncate font-medium hover:underline">{r.ten ?? '(chưa có tên)'}</Link>
)

const TenKenh = ({ r }: { r: DongSoatKenh }) =>
  r.kenh ? <span className="min-w-0 truncate">{r.kenh}</span> : <span className="text-muted-foreground">chưa có</span>
const Sua = ({ r, kenh }: { r: DongSoatKenh; kenh: Kenh[] }) => (
  <SuaKenhNhanh customerId={r.id} channelId={r.channel_id} tuDong={r.tu_dong} kenh={kenh} />
)

function cotKenh(kenh: Kenh[]): CotF<DongSoatKenh>[] {
  return [
    {
      id: 'ten', ten: 'Khách', kieu: 'sap', khoa: true, chinh: true, toiThieu: 128, rongToiDa: 200, title: (r) => r.ten, o: (r) => <Ten r={r} />,
      nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    },
    // Đứng ngay sau Khách (14/12): cột cần soát, để cuối thì phải cuộn ngang mới thấy ở 1440. Không còn nhãn "máy điền"
    // (CEO 14/12 bỏ — tab "Máy điền" đã nói).
    { id: 'kenh', ten: 'Kênh', kieu: 'thuong', batBuoc: true, title: (r) => r.kenh, o: (r) => <TenKenh r={r} /> },
    { id: 'sdt', ten: 'SĐT', kieu: 'thuong', o: (r) => <span className="tabular-nums">{r.sdt}</span> },
    {
      // Mã KH + Máy ẩn mặc định (bật lại ở menu cột): đủ 7 cột thì cột Thao tác cuối dòng tràn khỏi khung ở 1440.
      id: 'ma_kh', ten: 'Mã KH', kieu: 'sap', anMacDinh: true, o: (r) => <span className="tabular-nums">{r.ma_kh}</span>,
      nghia: { tang: 'Mã nhỏ trước', giam: 'Mã lớn trước' },
    },
    { id: 'tinh', ten: 'Tỉnh', kieu: 'sap', rongToiDa: 140, o: (r) => r.tinh, nghia: { tang: 'Tỉnh từ A đến Z', giam: 'Tỉnh từ Z đến A' } },
    { id: 'so_may', ten: 'Máy', kieu: 'thuong', anMacDinh: true, o: (r) => r.so_may || null },
    // Sửa được NGAY TẠI DÒNG (mở 113 hồ sơ để đổi một ô chọn là sai cách dùng) — nút ở cột cuối như DanhMucLoiBang
    // (CEO 14/12 "cho action ở cuối").
    { id: 'thao_tac', ten: 'Thao tác', kieu: 'thuong', batBuoc: true, o: (r) => <Sua r={r} kenh={kenh} /> },
  ]
}

/**
 * Soát KÊNH của khách CSKH (CEO 31/08) — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). Ba tab
 * đúng ba mức tin cậy khác nhau (máy điền cần duyệt · người điền · còn trống), sửa kênh ngay tại dòng.
 */
export function BangSoatKenh({
  rows, tong, trang, soTrang, sapXep, tuyChonLoc, kenh, tabRieng, quyenTabChung, moTaNhom,
}: {
  rows: DongSoatKenh[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  /** Giá trị Lọc ▸ trường (`kenh` = id kênh, `tinh`) — page (server) lọc ở DB. */
  tuyChonLoc: Record<string, { giaTri: string; nhan: string }[]>
  kenh: Kenh[]
  tabRieng: TabView[]
  quyenTabChung: boolean
  /** Một dòng nói nhóm đang xem là gì ("Hệ tự suy từ đơn/khách — cần anh duyệt"). */
  moTaNhom: string
}) {
  const cot = useMemo(() => cotKenh(kenh), [kenh])
  const cotDs: CotDanhSach<DongSoatKenh>[] = [
    { id: 'ten', ten: 'Khách', rong: 'minmax(0,1.4fr)', dienThoai: 'tren', o: (r) => <Ten r={r} /> },
    // Điện thoại: SĐT cạnh tên; dòng dưới tên kênh bên trái, nút ở góc phải (đúng chỗ "cuối dòng" của bảng).
    { id: 'sdt', ten: 'SĐT', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (r) => r.sdt },
    { id: 'kenh', ten: 'Kênh', rong: 'minmax(0,1.4fr)', dienThoai: 'duoi', o: (r) => <TenKenh r={r} /> },
    { id: 'thao_tac', ten: 'Thao tác', rong: 'auto', dienThoai: 'duoiPhai', o: (r) => <Sua r={r} kenh={kenh} /> },
  ]
  return (
    <BangDanhSachF
      tieuDe="Soát kênh khách"
      nhan="khách"
      timKiem={{ placeholder: 'Tên khách, SĐT hoặc mã KH…', nhan: 'Tìm khách để soát kênh' }}
      rows={rows}
      khoa={(r) => r.id}
      moTa={(r) => `khách ${r.ten ?? ''}`}
      cot={cot}
      cotDs={cotDs}
      hrefDong={href}
      xemNhanh={{ tab: (r) => xemKhach(r.id) }}
      maDong={(r) => r.ma_kh}
      tenMa="mã KH"
      tong={tong}
      trang={trang}
      soTrang={soTrang}
      sapXep={sapXep}
      truong={TRUONG_KENH}
      tuyChonLoc={tuyChonLoc}
      tab={{
        bang: 'kenh_tab', coDinh: TAB_KENH, rieng: tabRieng, quyenChung: quyenTabChung,
        khu: 'CSKH', viDuTen: 'VD: Máy điền Hà Nội',
      }}
      ghiChuLoc={moTaNhom}
      rong={{ tieuDe: 'Không có khách nào trong nhóm này' }}
    />
  )
}

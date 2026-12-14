'use client'

import type { Kenh, TabView } from '@/app/actions'
import { TAB_DM_KENH, TRUONG_DM_KENH } from '@/app/kenh/truong-dm-kenh'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import type { CotDanhSach } from '@/components/ui/list-view'

const COT: CotF<Kenh>[] = [
  {
    id: 'ten', ten: 'Kênh', kieu: 'sap', khoa: true, chinh: true, toiThieu: 160, rongToiDa: 320, title: (k) => k.channel_l2,
    nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    o: (k) => k.channel_l2 || 'Không phân nhánh',
  },
  {
    id: 'l1', ten: 'Nhóm kênh', kieu: 'sap', toiThieu: 120, rongToiDa: 240, title: (k) => k.channel_l1,
    nghia: { tang: 'Nhóm từ A đến Z', giam: 'Nhóm từ Z đến A' },
    o: (k) => k.channel_l1,
  },
  {
    id: 'so_khach', ten: 'Khách đã gắn', kieu: 'sap',
    nghia: { tang: 'Ít khách nhất trước', giam: 'Nhiều khách nhất trước' },
    o: (k) => <span className="tabular-nums">{k.so_khach ?? 0}</span>,
  },
]

const COT_DS: CotDanhSach<Kenh>[] = [
  { id: 'ten', ten: 'Kênh', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (k) => k.channel_l2 || 'Không phân nhánh' },
  { id: 'l1', ten: 'Nhóm kênh', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (k) => k.channel_l1 },
  { id: 'so_khach', ten: 'Khách', rong: '96px', dienThoai: 'trenPhai', o: (k) => <span className="tabular-nums">{k.so_khach ?? 0} khách</span> },
]

/**
 * Danh mục kênh / đối tác (`dim_channel`, CHỈ ĐỌC) — khuôn bảng Ticket F (CEO 11/12 "giữ 4 màn riêng", dựng theo khuôn bảng
 * như màn Khách hàng). Không panel / trang chi tiết: kênh dùng chung với Sales, CSKH không sửa danh mục, chỉ gắn khách ở hồ sơ
 * khách / Soát kênh.
 */
export function DanhMucKenh({
  rows, sapXep, tabRieng, quyenTabChung, nhomKenh,
}: {
  rows: Kenh[]
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  /** Giá trị Lọc ▸ Nhóm kênh (channel_l1 có trong DB). */
  nhomKenh: { giaTri: string; nhan: string }[]
}) {
  const tongGan = rows.reduce((s, k) => s + (k.so_khach ?? 0), 0)
  return (
    <BangDanhSachF
      tieuDe="Kênh / đối tác"
      nhan="kênh"
      timKiem={{ placeholder: 'Tên kênh, nhóm kênh…', nhan: 'Tìm kênh' }}
      rows={rows}
      khoa={(k) => String(k.id)}
      moTa={(k) => `kênh ${k.channel_l2 || k.channel_l1}`}
      cot={COT}
      cotDs={COT_DS}
      tong={rows.length}
      sapXep={sapXep}
      tab={{
        bang: 'dm_kenh_tab', coDinh: TAB_DM_KENH, rieng: tabRieng, quyenChung: quyenTabChung,
        khu: 'CSKH', viDuTen: 'VD: Đại lý',
      }}
      truong={TRUONG_DM_KENH}
      tuyChonLoc={{ l1: nhomKenh }}
      xemNhanh={false}
      ghiChuLoc={rows.length > 0 && `${tongGan} khách đang gắn các kênh trên. Danh mục dùng chung với Sales — CSKH chỉ gắn khách (ở hồ sơ khách hoặc Soát kênh), không sửa kênh ở đây.`}
      rong={{ tieuDe: 'Chưa có kênh', moTa: 'Danh mục kênh do Sales quản lý.' }}
    />
  )
}

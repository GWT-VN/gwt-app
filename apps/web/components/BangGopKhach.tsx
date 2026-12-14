'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import type { TabView } from '@/app/actions'
import { DO_CHAC_GOP, TAB_GOP, TRUONG_GOP, hrefGop } from '@/app/khach/gop/truong-gop'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { Badge } from '@/components/ui/badge'
import type { CotDanhSach } from '@/components/ui/list-view'
import type { CapNghiTrung, KhachTenGon } from '@/lib/nghiTrung'

const khoa = (c: CapNghiTrung) => `${c.giu.id}-${c.gop.id}`
const href = (c: CapNghiTrung) => hrefGop(c.giu.id, c.gop.id)

function Muc({ c }: { c: CapNghiTrung }) {
  return c.do_chac === 'cao'
    ? <Badge variant="soft" color="danger">Trùng tên</Badge>
    : <Badge variant="soft" color="warning">Nghi ngờ</Badge>
}

/** "2 máy · 1 ticket · 1 lịch" — bỏ mục bằng 0; không có gì → null (ô trống, như mọi bảng). */
function duLieu(k: KhachTenGon): string | null {
  const ds = [k.so_may && `${k.so_may} máy`, k.so_ticket && `${k.so_ticket} ticket`, k.so_plan && `${k.so_plan} lịch`].filter(Boolean)
  return ds.length ? ds.join(' · ') : null
}

const COT: CotF<CapNghiTrung>[] = [
  // Cùng chiều trang so sánh: hồ sơ bị gộp → hồ sơ giữ lại (CEO 14/12 "rõ ràng A → B").
  {
    id: 'gop', ten: 'Hồ sơ bị gộp', kieu: 'sap', khoa: true, chinh: true, toiThieu: 120, rongToiDa: 190, title: (c) => c.gop.full_name,
    nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    o: (c) => <Link href={href(c)} prefetch={false} className="font-medium hover:underline">{c.gop.full_name}</Link>,
  },
  { id: 'giu', ten: 'Gộp vào', kieu: 'thuong', toiThieu: 120, rongToiDa: 190, title: (c) => c.giu.full_name, o: (c) => c.giu.full_name },
  {
    id: 'do_chac', ten: 'Mức', kieu: 'sap',
    nghia: { tang: 'Trùng tên trước', giam: 'Nghi ngờ trước' },
    o: (c) => <Muc c={c} />,
  },
  { id: 'du_lieu', ten: 'Dữ liệu', kieu: 'thuong', rongToiDa: 150, title: (c) => `Hồ sơ giữ: ${duLieu(c.giu) ?? 'chưa có dữ liệu'}`, o: (c) => duLieu(c.giu) },
  { id: 'ly_do', ten: 'Lý do', kieu: 'thuong', rongToiDa: 230, title: (c) => c.ly_do.join(' · '), o: (c) => <span className="text-muted-foreground">{c.ly_do.join(' · ')}</span> },
]

const COT_DS: CotDanhSach<CapNghiTrung>[] = [
  {
    id: 'gop', ten: 'Hồ sơ bị gộp', rong: 'minmax(0,1fr)', dienThoai: 'tren',
    o: (c) => <Link href={href(c)} prefetch={false} className="min-w-0 truncate font-medium hover:underline">{c.gop.full_name}</Link>,
  },
  { id: 'giu', ten: 'Gộp vào', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (c) => <span className="min-w-0 truncate">→ {c.giu.full_name}</span> },
  { id: 'do_chac', ten: 'Mức', rong: '96px', dienThoai: 'trenPhai', o: (c) => <Muc c={c} /> },
]

/**
 * Cặp hồ sơ khách NGHI TRÙNG (lib/nghiTrung, dò theo TÊN — SĐT có ràng buộc UNIQUE nên không bao giờ trùng) — khuôn bảng
 * Ticket F (CEO 11/12 "giữ 4 màn riêng"). Bấm cặp → trang so sánh `?giu=&gop=` (GopKhachManHinh) để chọn trường rồi gộp.
 */
export function BangGopKhach({
  rows, sapXep, tabRieng, quyenTabChung, nutChinh,
}: {
  rows: CapNghiTrung[]
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  nutChinh?: ReactNode
}) {
  return (
    <BangDanhSachF
      tieuDe="Gộp khách trùng"
      nhan="cặp"
      timKiem={{ placeholder: 'Tên khách…', nhan: 'Tìm cặp nghi trùng' }}
      rows={rows}
      khoa={khoa}
      moTa={(c) => `gộp ${c.gop.full_name} vào ${c.giu.full_name}`}
      cot={COT}
      cotDs={COT_DS}
      hrefDong={href}
      tenMo="Xem & gộp"
      tong={rows.length}
      sapXep={sapXep}
      tab={{
        bang: 'gop_khach_tab', coDinh: TAB_GOP, rieng: tabRieng, quyenChung: quyenTabChung,
        khu: 'CSKH', viDuTen: 'VD: Trùng tên y hệt',
      }}
      truong={TRUONG_GOP}
      tuyChonLoc={{ do_chac: DO_CHAC_GOP }}
      xemNhanh={false}
      nutChinh={nutChinh}
      ghiChuLoc={rows.length > 0 && 'Dò theo tên. Gộp xong, máy, ticket, lịch bảo trì và liên hệ chuyển sang hồ sơ giữ; hồ sơ bị gộp chỉ bị ẩn, không xoá hẳn.'}
      rong={{ tieuDe: 'Không có cặp nào nghi trùng', moTa: 'Cần gộp hai hồ sơ cụ thể thì bấm "Gộp thủ công".' }}
    />
  )
}

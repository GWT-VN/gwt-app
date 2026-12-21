'use client'

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { DownloadSimple, Trash } from '@phosphor-icons/react/ssr'
import type { TabView } from '@/app/actions'
import { ThanhDaChon, useDaChon, type SapXep } from '@/bang'
import { BangDanhSachF, type CotF, type TruongF } from '@/components/BangDanhSachF'
import { taiBangCsv } from '@/components/NutXuat'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import type { CotDanhSach } from '@/components/ui/list-view'
import { thongBao } from '@/components/ui/sonner'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { fmtVnd, TabBadge } from './_ui'
import { xoaDon, type DonRow } from './actions'
import { TAB_DON } from './truong-sales'

const href = (d: DonRow) => `/sales/don/${encodeURIComponent(d.order_code)}`

function MaDon({ d }: { d: DonRow }) {
  return (
    <Link href={href(d)} prefetch={false} className="inline-flex min-w-0 items-center gap-2 font-medium hover:underline">
      {d.source_tab && <TabBadge tab={d.source_tab} />}
      <span className="truncate">{d.order_code}</span>
      {/* Nhãn "App" = đơn tạo trên app, sửa hoặc xoá được (trước là dòng mô tả dưới tiêu đề trang). */}
      {d.is_app && <Badge variant="soft" color="info" title="Tạo trên app — sửa hoặc xoá được">App</Badge>}
    </Link>
  )
}

const COT: CotF<DonRow>[] = [
  // CEO 30/11 "cột chính phải ở cột đầu" (như Ticket → Khách): Khách = cột chính (đầu, ghim, chữ chính, bấm mở đơn);
  // Mã đơn thành cột phụ (chữ phụ).
  {
    id: 'khach', ten: 'Khách', kieu: 'sap', khoa: true, chinh: true, toiThieu: 128, rongToiDa: 280, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    o: (d) => <Link href={href(d)} prefetch={false} className="block truncate hover:underline">{d.customer_name}</Link>,
    title: (d) => d.customer_name,
  },
  { id: 'ma', ten: 'Mã đơn', kieu: 'sap', toiThieu: 140, nghia: { tang: 'Mã từ A đến Z', giam: 'Mã từ Z đến A' }, o: (d) => <MaDon d={d} />, title: (d) => d.order_code },
  { id: 'ngay', ten: 'Ngày', kieu: 'sap', ngay: true, nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' }, o: (d, k) => hienNgay(d.order_date, k) },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'thuong', rongToiDa: 200, o: (d) => d.province || null },
  { id: 'tt', ten: 'Tình trạng', kieu: 'thuong', rongToiDa: 200, o: (d) => d.fulfillment_status || null },
  { id: 'tp', ten: 'Thanh toán', kieu: 'thuong', rongToiDa: 200, o: (d) => d.payment_status || null },
  { id: 'tong', ten: 'Tổng (VAT)', kieu: 'sap', phai: true, nghia: { tang: 'Nhỏ trước', giam: 'Lớn trước' }, o: (d) => fmtVnd(d.total_vat || null) },
]

const COT_DS: CotDanhSach<DonRow>[] = [
  // Dòng tên = cột chính Khách (CEO 30/11, như bảng); Mã đơn là chữ phụ.
  {
    id: 'ten', ten: 'Khách', rong: 'minmax(0,1.6fr)', dienThoai: 'tren',
    o: (d) => <Link href={href(d)} prefetch={false} className="min-w-0 truncate hover:underline">{d.customer_name}</Link>,
  },
  { id: 'tong', ten: 'Tổng', rong: 'minmax(0,1fr)', phai: true, dienThoai: 'trenPhai', o: (d) => fmtVnd(d.total_vat || null) },
  { id: 'ma', ten: 'Mã đơn', rong: 'minmax(0,1.4fr)', dienThoai: 'duoi', o: (d) => <MaDon d={d} /> },
  { id: 'ngay', ten: 'Ngày', rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai', o: (d) => hienNgay(d.order_date) },
]

/**
 * Thanh hàng loạt (CEO 21/12): xuất các đơn đã chọn · xoá các đơn TẠO TRÊN APP (đơn Google Sheet bỏ qua, như trang chi
 * tiết). Lựa chọn giữ qua các trang → đọc dòng từ `daThay` (mọi dòng đã hiện), không chỉ trang đang xem.
 */
function ThaoTacDon({ daThay }: { daThay: RefObject<Map<string, DonRow>> }) {
  const router = useRouter()
  const { daChon, boChonHet } = useDaChon()
  const [xoa, setXoa] = useState<{ app: string[]; boQua: number } | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const chon = () => daChon.flatMap((k) => daThay.current.get(k) ?? [])

  function xuat() {
    taiBangCsv(
      [
        ['Mã đơn', 'Ngày', 'Khách', 'Tỉnh/TP', 'Tình trạng', 'Thanh toán', 'Tổng (VAT)'],
        ...chon().map((d) => [d.order_code, d.order_date, d.customer_name, d.province, d.fulfillment_status, d.payment_status, d.total_vat]),
      ],
      'don_hang',
    )
  }
  function moXoa() {
    const ds = chon()
    const app = ds.filter((d) => d.is_app).map((d) => d.order_code)
    if (!app.length) return void thongBao.loi('Không có đơn tạo trên app trong số đã chọn — đơn từ Google Sheet không xoá ở đây.')
    setLoi(null)
    setXoa({ app, boQua: ds.length - app.length })
  }
  async function xacNhanXoa() {
    if (!xoa) return
    const hong: string[] = []
    for (const ma of xoa.app) if (!(await xoaDon(ma)).ok) hong.push(ma)
    if (hong.length === xoa.app.length) {
      setLoi('Không xoá được đơn nào — thử lại hoặc mở từng đơn để xoá.')
      throw new Error('xoa_hang_loat')
    }
    boChonHet()
    router.refresh()
    const da = xoa.app.length - hong.length
    if (hong.length) thongBao.loi(`Đã xoá ${da} đơn · ${hong.length} đơn không xoá được: ${hong.join(', ')}.`)
    else thongBao.xong(`Đã xoá ${da} đơn.`)
  }

  return (
    <>
      <ThanhDaChon nhan="đơn">
        <Button variant="ghost" size="sm" onClick={xuat}>
          <DownloadSimple aria-hidden="true" />
          Xuất Excel
        </Button>
        <Button variant="ghost" size="sm" onClick={moXoa}>
          <Trash aria-hidden="true" />
          Xoá đơn app
        </Button>
      </ThanhDaChon>
      <ConfirmDialog
        open={!!xoa}
        onOpenChange={(mo) => !mo && setXoa(null)}
        color="danger"
        pha
        tieuDe={`Xoá ${xoa?.app.length ?? 0} đơn tạo trên app?`}
        moTa={`Không hoàn tác được. Google Sheet Sales giữ dòng đơn và đánh dấu Tình trạng hàng là Huỷ.${
          xoa?.boQua ? ` ${xoa.boQua} đơn từ Google Sheet được bỏ qua — chỉ xoá được đơn tạo trên app.` : ''
        }`}
        nutXacNhan="Xoá đơn"
        loi={loi}
        onXacNhan={xacNhanXoa}
      />
    </>
  )
}

/** Danh sách đơn Sales — khung bảng chung (khuôn Ticket F, docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). */
export function BangDon(p: {
  rows: DonRow[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  truong: TruongF[]
  /** Đang lọc sản phẩm → nhắc cột Tổng chỉ cộng dòng khớp. */
  ghiChu?: ReactNode
}) {
  const daThay = useRef(new Map<string, DonRow>())
  useEffect(() => {
    for (const d of p.rows) daThay.current.set(d.order_code, d)
  }, [p.rows])

  return (
    <BangDanhSachF<DonRow>
      tieuDe="Đơn hàng"
      nhan="đơn"
      timKiem={{ placeholder: 'Mã đơn, tên khách, sản phẩm…', nhan: 'Tìm đơn hàng' }}
      rows={p.rows}
      tong={p.tong}
      trang={p.trang}
      soTrang={p.soTrang}
      sapXep={p.sapXep}
      khoa={(d) => d.order_code}
      moTa={(d) => `đơn ${d.order_code}`}
      cot={COT}
      cotDs={COT_DS}
      hrefDong={href}
      maDong={(d) => d.order_code}
      tenMa="mã đơn"
      choChon
      tab={{ bang: 'sales_don_tab', coDinh: TAB_DON, rieng: p.tabRieng, quyenChung: p.quyenTabChung, khu: 'Sales', viDuTen: 'VD: Đơn POE chưa thu' }}
      truong={p.truong}
      nutChinh={<Button asChild><Link href="/sales/don/moi">Tạo đơn</Link></Button>}
      ghiChu={p.ghiChu}
      thanhDaChon={<ThaoTacDon daThay={daThay} />}
      xemNhanh={{ boQua: ['ma'] }}
      rong={{ tieuDe: 'Chưa có đơn hàng', moTa: 'Đơn từ Google Sheet và đơn tạo trên app sẽ hiện ở đây.' }}
      rongLoc={{ tieuDe: 'Không có đơn nào khớp', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
    />
  )
}

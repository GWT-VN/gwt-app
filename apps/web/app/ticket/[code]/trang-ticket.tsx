'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LinkSimple } from '@phosphor-icons/react/ssr'
import type { CatalogItem, Ticket, TicketMuc } from '@/app/actions'
import type { MayKhach } from '@/app/ticket/loi-actions'
import { MucGiua } from '@/components/khung/DuongVe'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { duongHoSoKhach } from '@/components/khach/HoSoKhach'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { xnNhanMa } from '@/components/ui/data-view-styles'
import { PageHeader } from '@/components/ui/page-header'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { useCotBang } from '@/components/ui/use-cot-bang'
import { saoChep } from '@/lib/sao-chep'
import { cn } from '@/lib/utils'
import type { NguoiDs } from '@/lib/loi/nguoiTicket'
import type { OptionTT } from '@/lib/tuy-bien/trang-thai'
import { mucLoai, tenKhach, type DuLieuTicket } from '../_danh-sach/chung'
import { datGhiChu, datNgayBao } from '../dau-ticket-actions'
import { ganCsTheoDoi } from '../nguoi-actions'
import { luuTicket } from '../_danh-sach/luu-ticket'
import { luuMay } from '../_danh-sach/sua-ticket'
import { COT_F } from '../_danh-sach/truong-f'
import { TAB_XEM, theXemNhanhF, type TabXem } from '../_danh-sach/xem-nhanh-f'
import { VatTuTicket } from './vat-tu'

/**
 * TRANG CHI TIẾT một ticket (CEO 09/12 "bấm ticket vào trang chi tiết thay vì sideview", chọn "dựng theo panel"): ĐÚNG nội dung
 * panel Xem nhanh ticket (`theXemNhanhF` — nhãn máy · mã, tiêu đề lỗi, thuộc tính, tab Lần lỗi · Nhật ký · Vật tư · Ticket khác)
 * trải trong khung trang chi tiết dùng chung với trang khách (thanh trên "← Ticket" + cột danh sách vừa mở). Panel vẫn dùng
 * khi đang ở trang khách bấm ticket.
 */
export function TrangTicket({
  t,
  nhanVien,
  loaiList,
  ngayBao,
  coNgayBao,
  ghiChu,
  csTheoDoi,
  quyenSua,
  ttDs,
  dsLoi,
  mayKhach,
  tabDau,
  canhBao,
  vatTu,
}: {
  t: Ticket
  nhanVien: { gt: string; nhan: string; anMa?: boolean }[]
  /** Loại ticket có trong dữ liệu (ticketTypes) — ô Loại sửa tại chỗ. */
  loaiList: string[]
  /** tickets.ngay_bao; `coNgayBao` false = DB chưa có cột → dòng chỉ đọc (ngày tạo). */
  ngayBao: string | null
  coNgayBao: boolean
  /** Ghi chú tự do (tickets.note). */
  ghiChu: string | null
  /** CS theo dõi đang gán + danh sách chọn; null = không đọc được → ẩn dòng. */
  csTheoDoi: { ten: string | null; ds: NguoiDs[] } | null
  quyenSua: boolean
  ttDs?: OptionTT[]
  dsLoi: DuLieuTicket['dsLoi']
  /** Máy đã lắp của khách (đổi máy ở nhãn trên tiêu đề). */
  mayKhach: MayKhach[]
  tabDau?: string
  /** Cảnh báo sau khi tạo ticket (`?canhBao=` — form tạo ticket chuyển sang đây). */
  canhBao?: string | null
  /** Có quyền chi phí → tab Vật tư là khối ghi vật tư / chi phí (`VatTuTicket`); null → tab như panel (chỉ xem). */
  vatTu?: { items: TicketMuc[]; catalog: CatalogItem[] } | null
}) {
  const router = useRouter()
  const [tab, setTab] = useState<TabXem>(TAB_XEM.includes(tabDau as TabXem) ? (tabDau as TabXem) : 'lan')
  // Thuộc tính: bộ cột riêng của trang (như panel ticket trang khách) — ẩn/hiện + đổi chỗ ở nút Tuỳ chỉnh.
  const cot = useCotBang(COT_F)
  const ma = t.ticket_code
  const the = theXemNhanhF({
    t,
    rows: [t],
    nhanVien,
    loai: mucLoai(loaiList),
    ngayBao: {
      value: ngayBao,
      onLuu:
        quyenSua && coNgayBao
          ? async (ngay) => {
              const r = await datNgayBao(ma, ngay)
              if (!r.ok) throw new Error(r.error)
              router.refresh()
            }
          : null,
    },
    ghiChu: coNgayBao
      ? {
          value: ghiChu,
          onLuu: quyenSua
            ? async (v) => {
                const r = await datGhiChu(ma, v)
                if (!r.ok) throw new Error(r.error)
                router.refresh()
              }
            : null,
        }
      : undefined,
    csTheoDoi: csTheoDoi
      ? {
          ...csTheoDoi,
          onLuu: quyenSua
            ? async (id) => {
                const r = await ganCsTheoDoi(ma, id)
                if (!r.ok) throw new Error(r.error)
                router.refresh()
              }
            : null,
        }
      : undefined,
    luu: quyenSua
      ? async (patch) => {
          await luuTicket(ma, patch)
          router.refresh()
        }
      : null,
    tab,
    onTab: setTab,
    // Ticket khác → trang chi tiết của ticket đó.
    moDuoc: () => false,
    onMo: (x) => router.push(`/ticket/${encodeURIComponent(x)}`),
    ttDs,
    thuTuCot: cot.thuTu,
    anCot: cot.an,
    quanLyCot: { onAn: (an) => COT_F.forEach((x) => cot.anHien(x.id, !an.includes(x.id))), onDoiCho: cot.doiCho },
    dsLoi,
    suaMay:
      quyenSua && t.customer_id
        ? {
            ds: mayKhach,
            doi: async (serial) => {
              await luuMay(ma, serial)
              router.refresh()
            },
          }
        : undefined,
  })
  const pill = the.tab!.kieu === 'pill'
  const tabDs = the.tab!.ds.map((x) =>
    x.gt === 'vt' && vatTu ? { ...x, noiDung: <VatTuTicket ma={ma} serial={t.serial} items={vatTu.items} catalog={vatTu.catalog} mayKhach={mayKhach} /> } : x,
  )
  return (
    <KhungTrangChiTiet
      // Ticket thuộc khách → "‹ Khách hàng / tên khách / mã" dù mở từ đâu (CEO 09/12); chưa gắn khách → "‹ Ticket / mã".
      ve={t.customer_id ? { nhan: 'Khách hàng', href: '/khach-hang' } : { nhan: 'Ticket', href: '/ticket' }}
      tenDs="Ticket"
      nhanDs="ticket"
      giua={t.customer_id ? <MucGiua href={duongHoSoKhach(t.customer_id)}>{tenKhach(t) || 'Khách'}</MucGiua> : null}
      hienTai={ma}
      thaoTac={
        <>
          {the.thaoTac}
          <TooltipNhanh content="Sao chép đường dẫn">
            <Button variant="chip" size="icon-sm" aria-label="Sao chép đường dẫn" onClick={() => void saoChep(location.href)}>
              <LinkSimple aria-hidden="true" />
            </Button>
          </TooltipNhanh>
        </>
      }
    >
      {/* Nhãn trên tiêu đề = máy (bấm đổi máy) · mã ticket — như panel (CEO 08/12 "mã máy lên trước"). */}
      <div className="contents [&_[data-slot=page-header-top]]:min-h-0">
        <PageHeader
          duongDan={
            <span className="flex items-center gap-1.5 border-none border-current">
              {the.co}
              <span className={cn(xnNhanMa, the.khan && 'text-(--color-text-danger)')}>
                {the.khan && <span className="sr-only">Khẩn: </span>}
                {ma}
              </span>
            </span>
          }
          tieuDe={the.tieuDe}
        />
      </div>
      {/* Tiêu đề → thuộc tính 12 như panel (`xnTieuDe` pb-3). */}
      <div className="mt-3 border-none border-current">
        {canhBao && (
          <Alert color="warning" className="mb-3">
            <AlertDescription>{canhBao}</AlertDescription>
          </Alert>
        )}
        {the.thuocTinh}
      </div>
      <Tabs value={the.tab!.value} onValueChange={the.tab!.onDoi} className="mt-4">
        <TabsList variant={pill ? 'pill' : 'line'} thuGon aria-label={`Thông tin ${ma}`}>
          {tabDs.map((x) => (
            <TabsTrigger key={x.gt} value={x.gt} className={pill ? undefined : 'text-[13px]'}>
              {x.icon}
              {x.nhan}
            </TabsTrigger>
          ))}
        </TabsList>
        {!pill && <Separator className="mt-0.5" />}
        {tabDs.map((x) => (
          <TabsContent key={x.gt} value={x.gt} className={pill ? 'pt-3' : 'pt-4'}>
            {x.noiDung}
          </TabsContent>
        ))}
      </Tabs>
    </KhungTrangChiTiet>
  )
}

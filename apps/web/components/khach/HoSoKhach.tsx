'use client'

/**
 * HỒ SƠ KHÁCH — màn "view full" của một khách (CEO 27/11: "view full ở đây là coi như view full một KH luôn… chuyển các tab
 * thành các dạng module"; chốt 2 cột). Khách là trục: ticket, máy, bảo trì đều nối qua khách.
 * - Ba tab CỐ ĐỊNH (`?tab=`, Tabs line dưới PageHeader; CEO 30/11 tổng quan đầu, ticket cuối): Thông tin (Liên hệ · Địa
 *   chỉ · Kênh + Sản phẩm đã mua) · Bảo trì & lõi (Bảo trì + Lõi lọc) · Ticket (một thẻ mỗi máy). Không có `?tab=` → Thông tin.
 * - ≥ 1200: 2 cột — TRÁI các module (`TheGap`) của tab, PHẢI thẻ Khách (dính khi cuộn). < 1200: 1 cột, thẻ Khách lên đầu
 *   (đứng đầu DOM, ≥ 1200 đặt sang cột 2 bằng lưới). Thẻ Khách GỌN ở Ticket / Bảo trì, ĐẦY ĐỦ ở Thông tin.
 * - Tab Ticket (CEO 27/11 "tên máy KH mua → mở detail ra có ticket riêng cho máy đó, trạng thái bảo hành luôn"): mỗi máy
 *   một `TheGap` — đầu thẻ tên · serial · BH · chip `Mã ×n` · số ticket; thân = bảo hành + ticket CỦA máy đó.
 * - `?ticket=`: thẻ máy chứa ticket đó mở (máy khác gập), ticket mở sẵn tới các lần lỗi. Không có → thẻ đầu + ticket mới nhất.
 * - Chỉ đọc ở đợt này; sửa tại chỗ (qua hàng chờ duyệt) để đợt 2.
 * Ảnh sản phẩm: app chưa có nguồn ảnh → ô vuông icon (ponytail: thay bằng ảnh catalog khi có cột ảnh).
 */
import { useState, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { CaretDown, CaretLeft, CheckSquare, Cube, Drop, NotePencil, Phone, Ticket as TicketIcon, Wrench } from '@phosphor-icons/react/ssr'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { Card } from '@/components/ui/card'
import { maMayNgan } from '@/lib/may/ten-ngan'
import type { Ticket } from '@/app/actions'
import { ChipTT } from '@/components/ticket/TrangThaiTicket'
import { DsTheLan } from '@/app/ticket/_danh-sach/the-lan'
import { NguonKhach, OKenhBan, type KenhKhach } from './NguonKhach'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { ListView } from '@/components/ui/list-view'
import { PageHeader } from '@/components/ui/page-header'
import { DuongVe } from '@/components/khung/DuongVe'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { StatCard, StatGrid } from '@/components/ui/stat-card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TheGap } from '@/components/ui/the-gap'
import { XemNhanh } from '@/components/ui/xem-nhanh'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ThanhPhuongAn } from '@/app/prototype/_chung/ThanhPhuongAn'

// PROTOTYPE vứt đi (01/12) — các bản chi tiết ticket trong tab Ticket (`?variant=`).
const PA_CHI_TIET = [
  { ma: 'hien-tai', ten: 'Hiện tại · mở tại chỗ, khối gập' },
  { ma: 'tab', ten: 'Mở tại chỗ · tab con' },
  { ma: 'vao', ten: 'Vào hẳn ticket' },
  { ma: 'ben', ten: 'Panel bên phải' },
  { ma: 'toi-gian', ten: 'Tối giản · chỉ các lần lỗi' },
  // Lần 2 (CEO 01/12 "thêm option khác, check Mobbin"):
  { ma: 'hop-thu', ten: 'Hộp thư 3 khung (Plain/Zendesk)' },
  { ma: 'cot-phai', ten: 'Cột phải theo ticket (Intercom)' },
  { ma: 'dong', ten: 'Một dòng hoạt động (Attio/HubSpot)' },
  { ma: 'tom-tat', ten: 'Thẻ tóm tắt + hộp thoại (Salesforce)' },
  // Lần 4 (CEO 01/12 "thêm vài option tối giản"):
  { ma: 'moi-nhat', ten: 'Tối giản · chỉ lần mới nhất' },
  { ma: 'viec-tiep', ten: 'Tối giản · chỉ việc phải làm tiếp' },
  { ma: 'van-ban', ten: 'Tối giản · các lần viết thành chữ' },
]
import { timelineList } from '@/components/ui/detail-styles'
import { TimelineDay, TimelineItem } from '@/components/ui/timeline'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { gomTicketTheoMay, type DongLoiMay, type NhomMay } from '@/lib/khach/thong-ke-loi'
import { cn } from '@/lib/utils'

export type KhachHoSo = {
  id: string
  ten: string
  sdt: string | null
  tinh: string | null
  diaChi: string | null
  nguon: string | null
  maKh: string | null
  maSales: string | null
  phuTrach: string | null
}
export type MayHoSo = {
  serial: string
  product_name: string | null
  internal_code: string | null
  warranty_activated: boolean | null
  warranty_full_end: string | null
  install_date?: string | null
  /** Ảnh sản phẩm (chỉ khi CSKH_NGUON=md: product_master.image_url). Không có → ô icon. */
  image_url?: string | null
  /** Kích hoạt BH khi chưa có serial — `serial` đang là mã tạm TAM… (ST installed_base.cho_serial · MD machine_details). */
  cho_serial?: boolean
}
export type BaoTriHoSo = { id: string; lan: number | null; ngay: string | null; xong: string | null; boMay: string | null }
export type LienHeHoSo = { id: string; sdt: string | null; ten: string | null; vaiTro: string | null; chinh: boolean }
export type DiaChiHoSo = { id: string; diaChi: string; loai: string; tinh: string | null }

const TAB = [
  // CEO 30/11: Thông tin (tổng quan) đầu, Ticket cuối.
  { gt: 'thong-tin', nhan: 'Thông tin' },
  { gt: 'bao-tri', nhan: 'Bảo trì & lõi' },
  { gt: 'ticket', nhan: 'Ticket' },
] as const
export type TabHoSo = (typeof TAB)[number]['gt']
const laTab = (v: string | null): v is TabHoSo => TAB.some((t) => t.gt === v)

export function HoSoKhach({
  khach,
  may,
  tickets,
  dongLoi = [],
  baoTri,
  lienHe = [],
  diaChiPhu = [],
  kenh = null,
  demo,
  tab: tabDau,
  chiTiet = null,
  chiTietPhu = null,
}: {
  /** PROTOTYPE F (cot-phai): thuộc tính ticket đang mở — đặt đầu cột phải. */
  chiTietPhu?: ReactNode
  khach: KhachHoSo
  may: MayHoSo[]
  tickets: Ticket[]
  /** Dòng máy báo lỗi của các ticket (gom ticket theo máy + chip lỗi). */
  dongLoi?: DongLoiMay[]
  baoTri: BaoTriHoSo[]
  lienHe?: LienHeHoSo[]
  diaChiPhu?: DiaChiHoSo[]
  /** Kênh bán hàng (dim_channel) — dropdown sửa tại chỗ; null = demo / không nạp được. */
  kenh?: KenhKhach | null
  demo: boolean
  tab?: TabHoSo
  /** Chi tiết ĐỦ của ticket đang mở (server dựng — ChiTietTicket `trongKhach`); ticket khác mở ra → URL đổi → server dựng lại. */
  chiTiet?: { ma: string; node: ReactNode } | null
}) {
  const sp = useSearchParams()
  const router = useRouter()
  const duong = usePathname()
  const [tab, setTab] = useState<TabHoSo>(() => {
    const q = sp.get('tab')
    return tabDau ?? (laTab(q) ? q : 'thong-tin')
  })
  const doiTab = (v: string) => {
    if (!laTab(v)) return
    setTab(v)
    const q = new URLSearchParams(sp.toString())
    q.set('tab', v)
    q.delete('view') // tham số cũ (ô chọn thứ tự xem) — bỏ khi đổi tab
    router.replace(`${duong}?${q}`, { scroll: false })
  }

  // Ticket đang xem: `?ticket=` nếu là của khách này → thẻ máy chứa nó mở; không thì ticket mặc định (dưới).
  // Giữ ở state: bấm ticket ở Tổng quan → tab Ticket mở ngay đúng ticket (URL cập nhật sau).
  // '' = người dùng gập hết (không mở ticket mặc định).
  const [q, setQ] = useState(() => sp.get('ticket'))
  const moTicket = (ma?: string) => {
    setQ(ma ?? null)
    setTab('ticket')
    const u = new URLSearchParams(sp.toString())
    u.set('tab', 'ticket')
    if (ma) u.set('ticket', ma)
    else u.delete('ticket')
    u.delete('view')
    router.replace(`${duong}?${u}`, { scroll: false })
  }
  const xem = q && tickets.some((t) => t.ticket_code === q) ? q : null
  const nhom = gomTicketTheoMay(tickets, dongLoi, may, xem)
  // PROTOTYPE vứt đi (01/12): `?variant=` vao = vào hẳn ticket (thay danh sách máy) · ben = panel Xem nhanh bên phải.
  // Hai bản này không tự mở ticket mặc định — hiện danh sách trước, bấm mới vào.
  const pa = sp.get('variant')
  const tuMo = pa !== 'vao' && pa !== 'ben' && pa !== 'tom-tat'
  const goi = pa === 'ben' || pa === 'tom-tat' // ticket KHÔNG mở tại chỗ trong thẻ máy
  // Mặc định = ticket mới nhất của thẻ máy ĐẦU TIÊN CÓ ticket (thẻ đầu có thể là máy chưa có ticket nào).
  const ticketMo = q === '' ? null : (xem ?? (tuMo ? nhom.find((n) => n.tickets.length)?.tickets[0]?.ticket_code ?? null : null))
  const theMo = Math.max(0, nhom.findIndex((n) => n.tickets.some((t) => t.ticket_code === ticketMo)))
  const theoSerial = new Map(may.map((m) => [m.serial, m]))
  const thuTu = nhom.flatMap((n) => n.tickets)
  const iMo = thuTu.findIndex((t) => t.ticket_code === ticketMo)
  const tMo = iMo >= 0 ? thuTu[iMo] : null
  const choChiTiet = (ma: string) => (chiTiet?.ma === ma ? chiTiet.node : (
    <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label={`Đang tải ${ma}`}>
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-24 w-full" />
    </div>
  ))

  const dsMay = (
    <>
      {nhom.map((n, i) => (
        <TheMay
          key={n.serial ?? ''}
          n={n}
          may={n.serial ? theoSerial.get(n.serial) : undefined}
          moSan={goi || i === theMo}
          ticketMo={goi ? null : ticketMo}
          chiTiet={!goi && i === theMo ? chiTiet : null}
          moTicket={moTicket}
          demo={demo}
          tomTat={pa === 'tom-tat'}
        />
      ))}
      {nhom.length === 0 && (
        <TheGap tieuDe="Máy" data-module="may-ticket">
          <EmptyState size="sm" tieuDe="Chưa có máy nào" />
        </TheGap>
      )}
    </>
  )

  const anCotKhach = tab === 'ticket' && ((pa === 'ben' && !!tMo) || pa === 'hop-thu')

  const noiDung: Record<TabHoSo, ReactNode> = {
    ticket:
      pa === 'vao' && tMo ? (
        // C · Vào hẳn ticket: thay cả danh sách máy, nút ← về danh sách.
        <div className="flex min-w-0 flex-col gap-3 border-none border-current" data-pa="vao">
          <Button variant="ghost" size="sm" className="-ml-[calc(var(--control-gutter-sm)*1.33)] self-start" onClick={() => moTicket('')}>
            <CaretLeft aria-hidden="true" />
            Tất cả máy &amp; ticket
          </Button>
          <TheGap
            tieuDe={
              <span>
                {tMo.ticket_code}
                <span className="font-normal text-muted-foreground"> · {tMo.ticket_type ?? 'Ticket'}{tMo.product_name ? ` · ${maMayNgan(tMo)}` : ''}</span>
              </span>
            }
            khit
          >
            <div className="border-none border-current px-4 pt-3 pb-4">{choChiTiet(tMo.ticket_code)}</div>
          </TheGap>
        </div>
      ) : pa === 'hop-thu' ? (
        // E · Hộp thư (Plain / Zendesk / Gorgias): danh sách ticket | ticket đang chọn (nội dung | thuộc tính). Cột khách ẩn.
        <div className="grid min-w-0 items-start gap-3 border-none border-current md:grid-cols-[260px_minmax(0,1fr)]" data-pa="hop-thu">
          <TheGap tieuDe={`Ticket · ${thuTu.length}`} khit>
            <nav aria-label="Ticket của khách" className="flex flex-col border-none border-current pb-2">
              {nhom.filter((n) => n.tickets.length).map((n) => (
                <div key={n.serial ?? ''} className="flex flex-col border-none border-current">
                  <span className="truncate px-4 pt-3 pb-1 ds-text-sm text-muted-foreground" title={n.ten ?? undefined}>
                    {n.serial === null ? 'Chưa rõ máy' : `${n.ten ? maMayNgan({ product_name: n.ten, internal_code: theoSerial.get(n.serial)?.internal_code ?? null }) : 'Máy'} · ${n.serial}`}
                  </span>
                  {n.tickets.map((t) => (
                    <button
                      key={t.ticket_code}
                      type="button"
                      aria-current={t.ticket_code === ticketMo || undefined}
                      onClick={() => moTicket(t.ticket_code)}
                      className={cn(
                        'mx-2 flex cursor-pointer flex-col gap-1 rounded-(--radius-md) border-none bg-transparent px-2 py-2 text-left [font:inherit] text-inherit',
                        'hover:bg-(--alpha-04) aria-[current]:bg-(--alpha-06) [outline:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring)',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2 border-none border-current">
                        <span className="font-semibold tabular-nums">{t.ticket_code}</span>
                        <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{hienNgay(t.created_at)}</span>
                      </span>
                      <span className="flex min-w-0 items-center gap-2 border-none border-current">
                        <span className="min-w-0 truncate text-muted-foreground">{t.ticket_type ?? 'Ticket'}</span>
                        <ChipTT t={t} className="ml-auto shrink-0" />
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </nav>
          </TheGap>
          {tMo ? (
            <TheGap tieuDe={<span>{tMo.ticket_code}<span className="font-normal text-muted-foreground"> · {tMo.ticket_type ?? 'Ticket'}</span></span>} khit>
              <div className="border-none border-current px-4 pt-3 pb-4">{choChiTiet(tMo.ticket_code)}</div>
            </TheGap>
          ) : (
            <TheGap tieuDe="Ticket"><EmptyState size="sm" tieuDe="Chọn một ticket bên trái" /></TheGap>
          )}
        </div>
      ) : (
        dsMay
      ),
    // CEO 30/11: tổng quan đọc nhanh (học hành vi CRM — điểm nhanh, sắp tới, liên kết gọn, hoạt động); thuộc tính ở cột phải.
    'thong-tin': <TongQuan tickets={tickets} may={may} baoTri={baoTri} demo={demo} moTicket={moTicket} gon={sp.get('bo-cuc') === 'hubspot'} />,
    'bao-tri': (
      <>
        <KhoiBaoTri baoTri={baoTri} />
        <TheGap tieuDe="Lõi lọc" data-module="loi-loc">
          <EmptyState size="sm" tieuDe="Chưa nối dữ liệu lõi" />
        </TheGap>
      </>
    ),
  }

  const thuocTinh = nhomThuocTinh(khach, lienHe, diaChiPhu, kenh && <OKenhBan khachId={khach.id} ma={khach.maKh ?? khach.ten} k={kenh} />, kenh?.id != null, may.length > 0)

  // PROTOTYPE vứt đi (02/12, CEO "áp dụng thử… thông tin trước tab"): bố cục 3 cột học HubSpot contact record —
  // TRÁI cố định (danh tính + nút ghi nhanh + thuộc tính) · GIỮA tab · PHẢI thẻ liên kết (Máy · Ticket · Bảo trì) có số đếm.
  // Đổi tab chỉ đổi cột giữa. < 900: một cột đầu khách → tab → liên kết → thuộc tính; 900–1599: 2 cột, cột trái đầu khách
  // → thẻ liên kết → thuộc tính (1440: 3 cột thì cột giữa còn ~500, ô số liệu dồn 1 cột — đo 02/12); ≥ 1600: 3 cột.
  if (sp.get('bo-cuc') === 'hubspot') {
    return (
      <TrangDuLieu>
        <div
          className={cn(
            'grid items-start gap-3 border-none border-current',
            "[grid-template-areas:'dau'_'giua'_'phai'_'tt']",
            "min-[900px]:grid-cols-[300px_minmax(0,1fr)] min-[900px]:[grid-template-areas:'dau_giua'_'phai_giua'_'tt_giua']",
            "min-[1600px]:grid-cols-[300px_minmax(0,1fr)_300px] min-[1600px]:[grid-template-areas:'dau_giua_phai'_'tt_giua_phai']",
            // Hàng cuối giãn hết phần còn lại → hàng trên ôm sát nội dung (không bị cột giữa kéo cao).
            'min-[900px]:grid-rows-[auto_auto_1fr] min-[1600px]:grid-rows-[auto_1fr]',
          )}
        >
          <div className="min-w-0 [grid-area:dau]" data-module="dau-khach">
            <DauKhach khach={khach} />
          </div>
          <div className="flex min-w-0 flex-col gap-3 border-none border-current [grid-area:tt]" data-module="khach">
            {thuocTinh.map((n) => (
              <NhomThuocTinh key={n.ma} n={n} />
            ))}
          </div>
          <Tabs value={tab} onValueChange={doiTab} className="min-w-0 [grid-area:giua]">
            <TabsList variant="line" aria-label="Phần hồ sơ khách">
              {TAB.map((t) => (
                <TabsTrigger key={t.gt} value={t.gt}>
                  {t.nhan}
                </TabsTrigger>
              ))}
            </TabsList>
            <Separator className="mt-0.5" />
            {TAB.map((t) => (
              <TabsContent key={t.gt} value={t.gt} className="mt-4 flex min-w-0 flex-col gap-3 pt-0">
                {noiDung[t.gt]}
              </TabsContent>
            ))}
          </Tabs>
          <div className="flex min-w-0 flex-col gap-3 border-none border-current [grid-area:phai]" data-module="lien-ket">
            <LienKetMay may={may} demo={demo} />
            <LienKetTicket tickets={tickets} moTicket={moTicket} />
            <KhoiBaoTri baoTri={baoTri} gon />
          </div>
        </div>
      </TrangDuLieu>
    )
  }

  return (
    <TrangDuLieu>
      <PageHeader
        // Tỉnh, SĐT… đã có ở thẻ Khách bên phải → không lặp dòng meta; mã KH lên đường dẫn (CEO 30/11).
        duongDan={
          <DuongVe
            macDinh={{ nhan: 'Khách hàng', href: '/khach-hang' }}
            hienTai={khach.maKh ? <span className="tabular-nums">{khach.maKh}</span> : khach.ten}
          />
        }
        tieuDe={khach.ten}
      />
      <Tabs value={tab} onValueChange={doiTab} className="mt-4">
        <TabsList variant="line" aria-label="Phần hồ sơ khách">
          {TAB.map((t) => (
            <TabsTrigger key={t.gt} value={t.gt}>
              {t.nhan}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* CEO 01/12 "add 1 đường line mờ" dưới dải tab: cùng màu viền thẻ (token `--border`, ds/be-mat.css) chạy hết bề ngang, đáy trùng đáy vạch tab đang chọn
            (vạch nằm −5px dưới nút tab, cao 2; hàng tab đệm dưới 2) → mt-0.5; vạch tab là phần tử định vị nên vẽ đè lên kẻ. */}
        <Separator className="mt-0.5" />
        {/* CEO 01/12 "spacing giữa các thẻ… 12px": mọi khoảng giữa thẻ (lưới 2 cột, cột khách, cột tab) = 12, bằng hàng ô số liệu. */}
        {/* PROTOTYPE D (01/12): panel Xem nhanh bọc CẢ lưới — trang nhường chỗ cho panel; panel mở thì ẩn cột khách. */}
        <XemNhanh
          coDinh
          the={tab === 'ticket' && pa === 'ben' && tMo ? { ma: tMo.ticket_code, phu: tMo.ticket_type ?? 'Ticket', noiDung: choChiTiet(tMo.ticket_code) } : null}
          onDong={() => moTicket('')}
          onTruoc={iMo > 0 ? () => moTicket(thuTu[iMo - 1].ticket_code) : undefined}
          onSau={iMo >= 0 && iMo < thuTu.length - 1 ? () => moTicket(thuTu[iMo + 1].ticket_code) : undefined}
        >
        <div className={cn('mt-4 grid items-start gap-3 border-none border-current', !anCotKhach && 'min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]')}>
          {/* Thuộc tính khách (mọi tab): nhóm gập, chỉ trường có dữ liệu; ≥ 1200 dính khi cuộn, dài quá thì tự cuộn. */}
          <div
            data-module="khach"
            className={cn('flex flex-col gap-3 border-none border-current min-[1200px]:sticky min-[1200px]:top-4 min-[1200px]:col-start-2 min-[1200px]:row-start-1 min-[1200px]:max-h-[calc(100dvh-2rem)] min-[1200px]:overflow-y-auto min-[1200px]:pb-1', anCotKhach && 'hidden')}
          >
            {tab === 'ticket' && pa === 'cot-phai' && tMo && (
              // F · Cột phải theo ticket (Intercom "Details"): mở ticket → thuộc tính ticket lên đầu cột phải, thông tin khách dưới.
              <TheGap tieuDe={`Ticket ${tMo.ticket_code}`} khit data-pa="cot-phai">
                <div className="border-none border-current px-4 pt-3 pb-4">{chiTietPhu ?? <Skeleton className="h-24 w-full" />}</div>
              </TheGap>
            )}
            {thuocTinh.map((n) => (
              <NhomThuocTinh key={n.ma} n={n} />
            ))}
          </div>
          {TAB.map((t) => (
            <TabsContent
              key={t.gt}
              value={t.gt}
              className="flex min-w-0 flex-col gap-3 pt-0 min-[1200px]:col-start-1 min-[1200px]:row-start-1"
            >
              {noiDung[t.gt]}
            </TabsContent>
          ))}
        </div>
        </XemNhanh>
      </Tabs>
      {pa === 'tom-tat' && (
        // H · Thẻ tóm tắt + hộp thoại (Salesforce related list): bấm "Mở" ở thẻ → chi tiết trong hộp thoại lớn.
        <Dialog open={tab === 'ticket' && !!tMo} onOpenChange={(v) => { if (!v) moTicket('') }}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[880px]">
            <DialogHeader>
              <DialogTitle>{tMo ? `${tMo.ticket_code} · ${tMo.ticket_type ?? 'Ticket'}` : 'Ticket'}</DialogTitle>
            </DialogHeader>
            <DialogBody>{tMo && choChiTiet(tMo.ticket_code)}</DialogBody>
          </DialogContent>
        </Dialog>
      )}
      {process.env.NODE_ENV === 'development' && tab === 'ticket' && <ThanhPhuongAn ds={PA_CHI_TIET} hienTai={pa ?? 'hien-tai'} />}
    </TrangDuLieu>
  )
}

/**
 * Một máy của khách: đầu thẻ tên + serial mờ (khổ hẹp cắt "…") · `thaoTac` chip BH + số ticket (không cắt); thân = Bảo hành
 * đến · Ngày lắp (máy của khách) · Lỗi đã báo (chip `Mã ×n`) + ticket của máy, mới → cũ (dòng ticket không lặp tên máy).
 */
function TheMay({
  n,
  may,
  moSan,
  ticketMo,
  chiTiet,
  moTicket,
  demo,
  tomTat = false,
}: {
  n: NhomMay<Ticket>
  may: MayHoSo | undefined
  moSan: boolean
  ticketMo: string | null
  chiTiet: { ma: string; node: ReactNode } | null
  moTicket: (ma?: string) => void
  demo: boolean
  /** PROTOTYPE H: mỗi ticket = thẻ tóm tắt + nút Mở (hộp thoại), không gập/mở tại chỗ. */
  tomTat?: boolean
}) {
  // Mã máy NGẮN "CTS20" như bảng / thẻ ticket (CEO 30/11 "Tên ngắn") — tên đủ ở title.
  const ten = n.ten && (
    <span className="truncate" title={n.ten}>
      {maMayNgan({ product_name: n.ten, internal_code: may?.internal_code ?? null })}
    </span>
  )
  return (
    <TheGap
      data-module="may-ticket"
      data-may={n.serial ?? ''}
      moSan={moSan}
      khit
      tieuDe={
        may?.cho_serial ? (
          // Máy chờ serial: nhãn thay mã tạm (mã tạm ở thân, dòng Serial). Tên cắt "…", nhãn giữ nguyên.
          <span className="flex min-w-0 items-center gap-2 border-none border-current">
            {ten || <span className="truncate">Chưa rõ tên máy</span>}
            <ChoSerial />
          </span>
        ) : (
          <span>
            {n.serial === null ? 'Chưa rõ máy' : (ten || 'Chưa rõ tên máy')}
            {n.serial && <span className="font-normal tabular-nums text-muted-foreground"> {n.serial}</span>}
          </span>
        )
      }
      thaoTac={
        <span className="flex items-center gap-2 border-none border-current">
          {may && (
            <Badge variant="soft" color={BH[loaiBh(may)].color}>
              {BH[loaiBh(may)].nhan}
            </Badge>
          )}
          <span className="whitespace-nowrap tabular-nums text-muted-foreground">{n.tickets.length} ticket</span>
        </span>
      }
    >
      <div className="mx-4 border-0 border-b border-solid border-(--border) py-3">
        <PropertyList>
          {may?.cho_serial && (
            <PropertyRow nhan="Serial">
              <span>
                Chưa có <span className="tabular-nums text-muted-foreground">· mã tạm {may.serial}</span>
              </span>
            </PropertyRow>
          )}
          {may && (
            <>
              <PropertyRow nhan="Bảo hành đến">
                {may.warranty_full_end && <span className="tabular-nums">{hienNgay(may.warranty_full_end)}</span>}
              </PropertyRow>
              <PropertyRow nhan="Ngày lắp">{may.install_date && <span className="tabular-nums">{hienNgay(may.install_date)}</span>}</PropertyRow>
            </>
          )}
          <PropertyRow nhan="Lỗi đã báo">
            {n.loi.length > 0 && (
              <span className="flex min-w-0 flex-wrap gap-1 border-none border-current">
                {n.loi.map((l) => (
                  <Badge key={l.code} variant="soft" color="secondary" title={l.ten} className="tabular-nums">
                    {`${l.ten === 'Chưa phân loại' ? l.ten : l.code} ×${l.so_lan}`}
                  </Badge>
                ))}
              </span>
            )}
          </PropertyRow>
        </PropertyList>
      </div>
      {n.tickets.length === 0 ? (
        <div className="border-none border-current px-4 pt-3 pb-4">
          <EmptyState size="sm" tieuDe="Chưa có ticket" />
        </div>
      ) : (
        tomTat ? (
          n.tickets.map((t, i) => <TheTomTat key={t.ticket_code} t={t} cuoi={i === n.tickets.length - 1} mo={() => moTicket(t.ticket_code)} />)
        ) : n.tickets.map((t, i) => (
          <DongTicket
            key={t.ticket_code}
            t={t}
            mo={t.ticket_code === ticketMo}
            doiMo={(v) => moTicket(v ? t.ticket_code : '')}
            chiTiet={chiTiet?.ma === t.ticket_code ? chiTiet.node : null}
            cuoi={i === n.tickets.length - 1}
            anMay={n.serial !== null}
            demo={demo}
          />
        ))
      )}
    </TheGap>
  )
}

/**
 * Một ticket gập/mở. Mở = ticket đang xem (một ticket một lúc, theo URL `?ticket=`) → chi tiết ĐỦ (`chiTiet`, server dựng);
 * đang chờ server (vừa bấm) → khung chờ; Demo → thẻ lần lỗi mẫu. `anMay` = đang nằm trong thẻ máy → không lặp tên máy.
 */
function DongTicket({ t, mo, doiMo, chiTiet, cuoi, anMay, demo }: {
  t: Ticket; mo: boolean; doiMo: (mo: boolean) => void; chiTiet: ReactNode; cuoi: boolean; anMay: boolean; demo: boolean
}) {
  return (
    <Collapsible open={mo} onOpenChange={doiMo} data-ticket={t.ticket_code}>
      <div className={cn('border-none border-current', !cuoi && 'border-0 border-b border-solid border-(--border)')}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className={cn(
              'flex min-h-12 w-full cursor-pointer items-center gap-2 border-none bg-transparent px-4 py-2 text-left [font:inherit] text-inherit',
              'hover:bg-(--alpha-03) [outline:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-(--ring)',
            )}
          >
            <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums">{t.ticket_code}</span>
            <span className="min-w-0 truncate text-muted-foreground">
              · {t.ticket_type ?? 'Ticket'}
              {/* Mã máy NGẮN (CTS20) như mọi bảng / thẻ — tên đủ ở title (Ruling T1.5-b). */}
              {!anMay && (
                <>
                  {' · '}
                  {t.product_name ? <span title={t.product_name}>{maMayNgan(t)}</span> : 'chưa có máy'}
                </>
              )}
            </span>
            {/* md: option kiểu Notion (ticketsOfCustomer gắn trang_thai); st: 3 trạng thái cũ. */}
            <ChipTT t={t} className="shrink-0" />
            <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{hienNgay(t.created_at)}</span>
            <CaretDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted-foreground transition-transform', mo && 'rotate-180')} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="border-none border-current px-4 pb-4">
            {chiTiet ?? (demo ? (
              <DsTheLan
                ds={[{ so: 1, ngay: t.created_at.slice(0, 10), khach: t.description, xuLy: t.last_note, vatTu: [] }]}
                nguoi={t.ky_thuat_ten ?? t.cs_ten ?? 'CSKH'}
              />
            ) : (
              // Chờ server dựng chi tiết (URL vừa đổi). KHÔNG dựng phần tạm gọi server action (LanLoiThat): action đang bay làm Next
              // bỏ lượt chuyển trang (router.replace) → tab Ticket treo, chi tiết không bao giờ tới.
              <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label={`Đang tải ${t.ticket_code}`}>
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-24 w-full" />
              </div>
            ))}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

/** PROTOTYPE H (Salesforce related list): thẻ tóm tắt một ticket — đọc được việc chính không cần mở. */
function TheTomTat({ t, cuoi, mo }: { t: Ticket; cuoi: boolean; mo: () => void }) {
  return (
    <div data-ticket={t.ticket_code} className={cn('flex flex-col gap-2 border-none border-current px-4 py-3', !cuoi && 'border-0 border-b border-solid border-(--border)')}>
      <div className="flex min-w-0 items-center gap-2 border-none border-current">
        <span className="font-semibold tabular-nums">{t.ticket_code}</span>
        <span className="min-w-0 truncate text-muted-foreground">· {t.ticket_type ?? 'Ticket'}</span>
        <ChipTT t={t} className="shrink-0" />
        <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{hienNgay(t.created_at)}</span>
      </div>
      <PropertyList>
        <PropertyRow nhan="Khách báo">{t.description && <span className="line-clamp-2">{t.description}</span>}</PropertyRow>
        <PropertyRow nhan="Xử lý gần nhất">{t.last_note && <span className="line-clamp-2">{t.last_note}</span>}</PropertyRow>
        <PropertyRow nhan="Người làm">{[t.cs_ten, t.ky_thuat_ten].filter(Boolean).join(' · ') || null}</PropertyRow>
      </PropertyList>
      <Button variant="outline" size="sm" className="self-start" onClick={mo}>
        Mở chi tiết
      </Button>
    </div>
  )
}

/** Danh sách dòng trong một ô PropertyRow (SĐT, địa chỉ). */
const DsTrongO = ({ children }: { children: ReactNode }) => (
  <ul className="m-0 flex list-none flex-col gap-1 border-none border-current p-0">{children}</ul>
)

/** `luon`: ô sửa được — luôn hiện (kể cả trống), `co` = đã có giá trị (để đếm). */
type TruongTT = { nhan: string; gt?: ReactNode; luon?: boolean; co?: boolean }
type NhomTT = { ma: string; ten: string; moSan: boolean; truong: TruongTT[] }
const coGiaTri = (v: ReactNode) => !(v === null || v === undefined || v === false || v === '')

/**
 * Nhóm thuộc tính khách cho cột phải (học HÀNH VI HubSpot "About this contact" / Attio "Record details", CEO 30/11
 * "nghiên cứu CRM khác"): mọi trường của khách gom MỘT chỗ, theo nhóm; chỉ trường CÓ dữ liệu hiện sẵn, trường trống gập
 * sau nút "Hiện N trường trống" (bấm → hiện đủ theo đúng thứ tự, trống ghi "Chưa có"). Dữ liệu nhiều kênh import sau.
 */
function nhomThuocTinh(khach: KhachHoSo, lienHe: LienHeHoSo[], phu: DiaChiHoSo[], oKenh: ReactNode, coKenh: boolean, daMua: boolean): NhomTT[] {
  // Khách chưa có dòng liên hệ riêng → SĐT chính của hồ sơ.
  const sdt: LienHeHoSo[] = lienHe.length > 0 ? lienHe : khach.sdt ? [{ id: 'chinh', sdt: khach.sdt, ten: null, vaiTro: null, chinh: true }] : []
  const diaChi = [...(khach.diaChi ? [{ id: 'chinh', diaChi: khach.diaChi, loai: 'Chính' }] : []), ...phu]
  return [
    {
      ma: 'lien-he',
      ten: 'Liên hệ',
      moSan: true,
      truong: [
        {
          nhan: 'Số điện thoại',
          gt: sdt.length > 0 && (
            <DsTrongO>
              {sdt.map((c) => (
                <li key={c.id} className="flex min-w-0 items-center gap-2 border-none border-current">
                  <span className="shrink-0 tabular-nums">{c.sdt ?? 'Chưa có SĐT'}</span>
                  {(c.ten || c.vaiTro) && (
                    <span className="min-w-0 truncate text-muted-foreground">· {[c.ten, c.vaiTro].filter(Boolean).join(' · ')}</span>
                  )}
                  {c.chinh && sdt.length > 1 && (
                    <Badge variant="soft" color="secondary" className="shrink-0">
                      Chính
                    </Badge>
                  )}
                </li>
              ))}
            </DsTrongO>
          ),
        },
        {
          nhan: 'Địa chỉ',
          gt: diaChi.length > 0 && (
            <DsTrongO>
              {diaChi.map((d) => (
                <li key={d.id} className="min-w-0">
                  {d.diaChi}
                  {diaChi.length > 1 && <span className="text-muted-foreground"> · {d.loai}</span>}
                </li>
              ))}
            </DsTrongO>
          ),
        },
        { nhan: 'Tỉnh/TP', gt: khach.tinh },
        { nhan: 'Phường/Xã' },
        { nhan: 'Email' },
      ],
    },
    {
      ma: 'ban-hang',
      ten: 'Bán hàng',
      moSan: true,
      truong: [
        {
          nhan: 'Phân loại',
          gt: (
            <Badge variant="soft" color={daMua ? 'success' : 'secondary'}>
              {daMua ? 'Đã mua' : 'Chưa mua'}
            </Badge>
          ),
        },
        { nhan: 'Phụ trách', gt: khach.phuTrach },
        { nhan: 'Trạng thái quan tâm' },
        { nhan: 'Độ nóng' },
        { nhan: 'Thẻ' },
        { nhan: 'Hành động đã làm' },
        { nhan: 'Chưa gọi được' },
        { nhan: 'Hẹn liên hệ lần sau' },
        { nhan: 'Mã Sales', gt: khach.maSales && <span className="tabular-nums">{khach.maSales}</span> },
      ],
    },
    {
      ma: 'kenh',
      ten: 'Kênh',
      moSan: true,
      truong: [
        // CEO 30/11: nguồn khách là MỘT giá trị kèm logo (không liệt kê Facebook/Zalo/Shopee… thành trường riêng); kênh bán hàng
        // (dim_channel) tách riêng ngay dưới, là dropdown, mặc định tự nhận khi bot chuyển dữ liệu về.
        { nhan: 'Nguồn khách', gt: khach.nguon && <NguonKhach ten={khach.nguon} /> },
        { nhan: 'Kênh bán hàng', gt: oKenh, luon: !!oKenh, co: coKenh },
      ],
    },
    {
      ma: 'ca-nhan',
      ten: 'Cá nhân',
      moSan: false,
      truong: [
        { nhan: 'Mã khách', gt: khach.maKh && <span className="tabular-nums">{khach.maKh}</span> },
        { nhan: 'Ngày sinh' },
        { nhan: 'Giới tính' },
        { nhan: 'Nghề nghiệp' },
      ],
    },
    // Nhóm "Doanh nghiệp" (tên công ty, MST…) ẩn — CEO 30/11; bật lại khi có khách công ty cần.
  ]
}

function NhomThuocTinh({ n }: { n: NhomTT }) {
  const [hienTrong, setHienTrong] = useState(false)
  const co = n.truong.filter((t) => (t.luon ? t.co : coGiaTri(t.gt)))
  const soTrong = n.truong.filter((t) => !t.luon && !coGiaTri(t.gt)).length
  const hien = hienTrong ? n.truong : n.truong.filter((t) => t.luon || coGiaTri(t.gt))
  return (
    <TheGap tieuDe={<>{n.ten} <Dem n={co.length} chu={`${co.length}/${n.truong.length}`} /></>} moSan={n.moSan} data-module={`tt-${n.ma}`}>
      {hien.length > 0 && (
        <PropertyList layout="stack">
          {hien.map((t) => (
            <PropertyRow key={t.nhan} nhan={t.nhan}>
              {t.gt}
            </PropertyRow>
          ))}
        </PropertyList>
      )}
      {soTrong > 0 && (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={hienTrong}
          className={cn('-ml-[calc(var(--control-gutter-sm)*1.33)]', hien.length > 0 && 'mt-2')}
          onClick={() => setHienTrong((v) => !v)}
        >
          {hienTrong ? 'Ẩn trường trống' : `Hiện ${soTrong} trường trống`}
        </Button>
      )}
    </TheGap>
  )
}

/**
 * Tab Thông tin = TỔNG QUAN (học hành vi CRM, CEO 30/11): điểm nhanh → sắp tới → ticket gần đây → máy → đơn hàng → hoạt
 * động. Chỉ bày thứ đọc nhanh; thuộc tính khách ở cột phải (`NhomThuocTinh`).
 */
function TongQuan({
  tickets,
  may,
  baoTri,
  demo,
  moTicket,
  gon,
}: {
  tickets: Ticket[]
  may: MayHoSo[]
  baoTri: BaoTriHoSo[]
  demo: boolean
  moTicket: (ma?: string) => void
  /** PROTOTYPE bố cục HubSpot: máy + ticket đã ở cột liên kết bên phải → không lặp ở tổng quan. */
  gon?: boolean
}) {
  const dangMo = tickets.filter((t) => t.state === 'Open').length
  const conBh = may.filter((m) => loaiBh(m) === 'con').length
  const daLam = baoTri.filter((v) => v.xong).length
  const ke = baoTri.find((v) => !v.xong)
  const moiTruoc = [...tickets].sort((a, b) => b.created_at.localeCompare(a.created_at))
  return (
    <>
      <StatGrid data-module="diem-nhanh">
        <StatCard nhan="Ticket đang mở" giaTri={dangMo} />
        <StatCard nhan="Máy còn bảo hành" giaTri={may.length ? conBh : null} donVi={`/ ${may.length} máy`} trong="Chưa có máy" />
        <StatCard nhan="Bảo trì đã làm" giaTri={baoTri.length ? daLam : null} donVi={`/ ${baoTri.length} lần`} trong="Chưa có lịch" />
        <StatCard nhan="Liên hệ gần nhất" giaTri={null} trong="Chờ dữ liệu kênh" />
      </StatGrid>
      <TheGap tieuDe="Sắp tới" data-module="sap-toi">
        {ke ? (
          <p className="m-0">
            Bảo trì lần {ke.lan ?? '?'}
            <span className="tabular-nums text-muted-foreground">
              {ke.ngay ? ` · ${hienNgay(ke.ngay)}` : ''}
              {ke.boMay ? ` · ${ke.boMay}` : ''}
            </span>
          </p>
        ) : (
          <p className="m-0 text-muted-foreground">Không có việc sắp tới</p>
        )}
      </TheGap>
      {!gon && <TheGap tieuDe={<>Ticket gần đây <Dem n={tickets.length} /></>} data-module="ticket-gan-day" khit={tickets.length > 0}>
        {tickets.length === 0 ? (
          <p className="m-0 text-muted-foreground">Chưa có ticket</p>
        ) : (
          <>
            <ListView<Ticket>
              aria-label="Ticket gần đây"
              cot={[
                { id: 'ma', ten: 'Mã', rong: '120px', dienThoai: 'tren', o: (t) => <span className="font-medium tabular-nums">{t.ticket_code}</span> },
                {
                  id: 'loai',
                  ten: 'Loại',
                  rong: 'minmax(0,1fr)',
                  dienThoai: 'duoi',
                  o: (t) => <span className="min-w-0 truncate text-muted-foreground">{t.ticket_type ?? 'Ticket'}</span>,
                },
                { id: 'tt', ten: 'Trạng thái', rong: '140px', dienThoai: 'trenPhai', o: (t) => <ChipTT t={t} /> },
                {
                  id: 'ngay',
                  ten: 'Ngày tạo',
                  rong: '96px',
                  anKhiHep: true,
                  o: (t) => <span className="tabular-nums text-muted-foreground">{hienNgay(t.created_at)}</span>,
                },
              ]}
              dong={moiTruoc.slice(0, 3)}
              khoa={(t) => t.ticket_code}
              onMo={(t) => moTicket(t.ticket_code)}
            />
            {tickets.length > 3 && (
              <div className="border-none border-current px-4 pb-2">
                <Button variant="ghost" size="sm" className="-ml-[calc(var(--control-gutter-sm)*1.33)]" onClick={() => moTicket()}>
                  Xem tất cả {tickets.length} ticket
                </Button>
              </div>
            )}
          </>
        )}
      </TheGap>}
      {!gon && <KhoiMay may={may} demo={demo} />}
      <TheGap tieuDe={<>Đơn hàng <Dem n={0} /></>} data-module="don-hang">
        <p className="m-0 text-muted-foreground">Chưa có đơn hàng</p>
      </TheGap>
      <TheGap tieuDe="Hoạt động" data-module="hoat-dong">
        <HoatDong tickets={moiTruoc} may={may} baoTri={baoTri} />
      </TheGap>
    </>
  )
}

type SuKien = { id: string; ngay: string; luc?: string; ai: string; loai: string; icon: ReactNode }

/** Dòng hoạt động gộp (mới → cũ): ticket tạo · máy lắp · bảo trì xong. Ghi chú / tin nhắn kênh vào sau khi import. */
function HoatDong({ tickets, may, baoTri }: { tickets: Ticket[]; may: MayHoSo[]; baoTri: BaoTriHoSo[] }) {
  const [het, setHet] = useState(false)
  const ds = ([
    ...tickets.map((t) => ({
      id: `t-${t.ticket_code}`,
      ngay: new Date(Date.parse(t.created_at) + 7 * 3600e3).toISOString().slice(0, 10),
      luc: t.created_at,
      ai: t.cs_ten ?? 'CSKH',
      loai: `tạo ticket ${t.ticket_code}${t.ticket_type ? ` · ${t.ticket_type}` : ''}`,
      icon: <TicketIcon />,
    })),
    ...may.flatMap((m) =>
      m.install_date ? [{ id: `m-${m.serial}`, ngay: m.install_date.slice(0, 10), ai: 'Lắp máy', loai: `${maMayNgan(m)} · ${m.serial}`, icon: <Wrench /> }] : [],
    ),
    ...baoTri.flatMap((v) =>
      v.xong ? [{ id: `b-${v.id}`, ngay: v.xong.slice(0, 10), ai: 'Bảo trì', loai: `lần ${v.lan ?? '?'}${v.boMay ? ` · ${v.boMay}` : ''}`, icon: <Drop /> }] : [],
    ),
  ] as SuKien[]).sort((a, b) => b.ngay.localeCompare(a.ngay) || (b.luc ?? '').localeCompare(a.luc ?? ''))
  if (ds.length === 0) return <p className="m-0 text-muted-foreground">Chưa có hoạt động</p>
  const HIEN = 6
  const xem = het ? ds : ds.slice(0, HIEN)
  return (
    <>
      <ol aria-label="Hoạt động" className={timelineList}>
        {xem.flatMap((s, i) => [
          s.ngay !== xem[i - 1]?.ngay && <TimelineDay key={`ngay-${s.ngay}-${i}`}>{hienNgay(s.ngay)}</TimelineDay>,
          <TimelineItem key={s.id} ai={s.ai} loai={s.loai} luc={s.luc} icon={s.icon} />,
        ])}
      </ol>
      {ds.length > HIEN && !het && (
        <Button variant="ghost" size="sm" className="-ml-[calc(var(--control-gutter-sm)*1.33)] mt-2" onClick={() => setHet(true)}>
          Hiện {ds.length - HIEN} hoạt động cũ hơn
        </Button>
      )}
    </>
  )
}

/** Sản phẩm đã mua = bảng inline: ảnh · tên + mã · serial · bảo hành (CEO 27/11). */
function KhoiMay({ may, demo }: { may: MayHoSo[]; demo: boolean }) {
  const router = useRouter()
  return (
    <TheGap tieuDe={<>Sản phẩm đã mua <Dem n={may.length} /></>} data-module="may" khit={may.length > 0}>
      {may.length === 0 ? (
        <EmptyState size="sm" tieuDe="Chưa có máy nào" />
      ) : (
        <ListView<MayHoSo>
          aria-label="Sản phẩm đã mua"
          cot={[
            {
              id: 'sp',
              ten: 'Sản phẩm',
              rong: 'minmax(0,1fr)',
              dienThoai: 'tren',
              o: (m) => (
                <span className="flex min-w-0 items-center gap-3 border-none border-current">
                  {m.image_url ? (
                    // Ảnh trang trí (tên máy ngay bên cạnh) → alt rỗng. Ảnh ở host ngoài (product_master) → <img> thường.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.image_url} alt="" width={32} height={32} loading="lazy" decoding="async"
                      className="size-8 shrink-0 rounded-(--radius-md) bg-(--alpha-05) object-cover" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="grid size-8 shrink-0 place-content-center rounded-(--radius-md) border-none border-current bg-(--alpha-05) text-muted-foreground [&_svg]:size-4"
                    >
                      <Cube />
                    </span>
                  )}
                  <span className="flex min-w-0 flex-col border-none border-current">
                    {m.product_name ? (
                      <span className="truncate" title={m.product_name}>
                        {maMayNgan(m)}
                      </span>
                    ) : (
                      <span className="truncate">Chưa rõ tên máy</span>
                    )}
                    {m.internal_code && m.internal_code !== maMayNgan(m) && <span className="truncate text-[12px] leading-[18px] tabular-nums text-muted-foreground">{m.internal_code}</span>}
                  </span>
                </span>
              ),
            },
            {
              id: 'serial',
              ten: 'Serial',
              rong: '150px',
              dienThoai: 'duoi',
              o: (m) =>
                m.cho_serial ? (
                  // Chờ serial: nhãn + mã tạm mờ dòng dưới (như mã nội bộ ở cột Sản phẩm).
                  <span className="flex min-w-0 flex-col items-start border-none border-current">
                    <ChoSerial />
                    <span title={m.serial} className="max-w-full truncate text-[12px] leading-[18px] tabular-nums text-muted-foreground">
                      {m.serial}
                    </span>
                  </span>
                ) : (
                  // Serial dài (vd F00000214AW1N00040039) cắt "…" trong ô 150px, rê chuột xem đủ.
                  <span title={m.serial} className="min-w-0 truncate tabular-nums">
                    {m.serial}
                  </span>
                ),
            },
            {
              id: 'lap',
              ten: 'Ngày lắp',
              rong: '96px',
              anKhiHep: true,
              o: (m) => <span className="tabular-nums text-muted-foreground">{m.install_date ? hienNgay(m.install_date) : '—'}</span>,
            },
            { id: 'bh', ten: 'Bảo hành', rong: '112px', dienThoai: 'trenPhai', o: (m) => <ChuBh m={m} /> },
          ]}
          dong={may}
          khoa={(m) => m.serial}
          // Ticket demo: máy demo không có trang máy thật.
          onMo={(m) => !demo && router.push(`/may/${encodeURIComponent(m.serial)}`)}
        />
      )}
    </TheGap>
  )
}

const BH = {
  chua: { nhan: 'Chưa kích hoạt', color: 'secondary' },
  het: { nhan: 'Hết BH', color: 'danger' },
  con: { nhan: 'Còn BH', color: 'success' },
} as const
const loaiBh = (m: MayHoSo): keyof typeof BH =>
  !m.warranty_activated ? 'chua' : m.warranty_full_end && m.warranty_full_end < new Date().toISOString().slice(0, 10) ? 'het' : 'con'

const ChoSerial = () => (
  <Badge variant="soft" color="warning" className="shrink-0">
    Chờ serial
  </Badge>
)

function ChuBh({ m }: { m: MayHoSo }) {
  const k = loaiBh(m)
  return <span className={k === 'het' ? 'text-(--color-text-danger)' : 'text-muted-foreground'}>{BH[k].nhan}</span>
}

function KhoiBaoTri({ baoTri, gon }: { baoTri: BaoTriHoSo[]; gon?: boolean }) {
  const xong = baoTri.filter((v) => v.xong).length
  return (
    <TheGap tieuDe={<>Bảo trì <Dem n={baoTri.length} chu={baoTri.length ? `${xong}/${baoTri.length} đã làm` : undefined} /></>} data-module="baotri">
      {baoTri.length === 0 ? (
        // gon: thẻ liên kết cột phải (PROTOTYPE bố cục HubSpot) — rỗng = một dòng như thẻ Máy/Ticket.
        gon ? <p className="m-0 text-muted-foreground">Chưa có lịch bảo trì</p> : <EmptyState size="sm" tieuDe="Chưa có lịch bảo trì" />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 border-none border-current p-0">
          {baoTri.map((v) => (
            <li key={v.id} className="flex items-center gap-2 border-none border-current">
              <span className="text-muted-foreground">Lần {v.lan ?? '?'}</span>
              <span className="tabular-nums">{v.ngay ? hienNgay(v.ngay) : '—'}</span>
              {v.boMay && <span className="min-w-0 truncate text-muted-foreground">· {v.boMay}</span>}
              <Badge variant="soft" color={v.xong ? 'success' : 'warning'} className="ml-auto shrink-0">
                {v.xong ? 'Đã làm' : 'Chưa làm'}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </TheGap>
  )
}

/** PROTOTYPE bố cục HubSpot — thẻ đầu cột trái: đường về · avatar + tên · mã KH · SĐT · nút ghi nhanh (học HubSpot 5 nút tròn). */
function DauKhach({ khach }: { khach: KhachHoSo }) {
  const nut = [
    { nhan: 'Ghi chú', icon: <NotePencil /> },
    { nhan: 'Gọi', icon: <Phone />, href: khach.sdt ? `tel:${khach.sdt}` : undefined },
    { nhan: 'Ticket', icon: <TicketIcon /> },
    { nhan: 'Việc', icon: <CheckSquare /> },
  ]
  return (
    <Card className="flex flex-col gap-3">
      <DuongVe
        macDinh={{ nhan: 'Khách hàng', href: '/khach-hang' }}
        hienTai={khach.maKh ? <span className="tabular-nums">{khach.maKh}</span> : khach.ten}
      />
      <div className="flex min-w-0 items-center gap-3 border-none border-current">
        <Avatar size="lg" className="shrink-0">
          <AvatarFallback>{chuCaiDau(khach.ten)}</AvatarFallback>
        </Avatar>
        <h1 className="m-0 min-w-0 ds-heading-md [overflow-wrap:anywhere]">{khach.ten}</h1>
      </div>
      {(khach.sdt || khach.tinh || khach.nguon) && (
        <div className="flex min-w-0 flex-col gap-1 border-none border-current text-muted-foreground">
          {khach.sdt && <span className="tabular-nums text-foreground">{khach.sdt}</span>}
          {(khach.tinh || khach.nguon) && (
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 border-none border-current">
              {khach.tinh}
              {khach.tinh && khach.nguon && <span aria-hidden="true">·</span>}
              {khach.nguon && <NguonKhach ten={khach.nguon} />}
            </span>
          )}
        </div>
      )}
      <ul className="m-0 grid list-none grid-cols-4 gap-1 border-none border-current p-0">
        {nut.map((n) => (
          <li key={n.nhan} className="flex flex-col items-center gap-1 border-none border-current">
            {n.href ? (
              <Button asChild variant="outline" size="icon-lg" aria-label={n.nhan}>
                <a href={n.href}>{n.icon}</a>
              </Button>
            ) : (
              // Demo: chưa nối luồng tạo ghi chú / ticket / việc từ hồ sơ khách.
              <Button variant="outline" size="icon-lg" aria-label={`${n.nhan} (demo, chưa nối)`} disabled>
                {n.icon}
              </Button>
            )}
            <span aria-hidden="true" className="ds-text-xs text-muted-foreground">{n.nhan}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

const soNgayMo = (t: Ticket) => Math.max(0, Math.floor((Date.now() - Date.parse(t.created_at)) / 864e5))

/** PROTOTYPE bố cục HubSpot — thẻ liên kết Ticket (cột phải): mới → cũ, mỗi ticket mã · loại · chip trạng thái · tuổi. */
function LienKetTicket({ tickets, moTicket }: { tickets: Ticket[]; moTicket: (ma?: string) => void }) {
  const ds = [...tickets].sort((a, b) => b.created_at.localeCompare(a.created_at))
  const HIEN = 5
  return (
    <TheGap tieuDe={<>Ticket <Dem n={tickets.length} /></>} data-module="lk-ticket" khit={ds.length > 0}>
      {ds.length === 0 ? (
        <p className="m-0 text-muted-foreground">Chưa có ticket</p>
      ) : (
        <ul className="m-0 flex list-none flex-col border-none border-current px-2 py-2">
          {ds.slice(0, HIEN).map((t) => (
            <li key={t.ticket_code} className="border-none border-current">
              <button
                type="button"
                onClick={() => moTicket(t.ticket_code)}
                className={cn(
                  'flex w-full cursor-pointer flex-col gap-1 rounded-(--radius-md) border-none bg-transparent px-2 py-2 text-left [font:inherit] text-inherit',
                  'hover:bg-(--alpha-04) [outline:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring)',
                )}
              >
                <span className="flex min-w-0 items-center gap-2 border-none border-current">
                  <span className="font-semibold tabular-nums">{t.ticket_code}</span>
                  <ChipTT t={t} className="ml-auto shrink-0" />
                </span>
                <span className="flex min-w-0 items-center gap-2 border-none border-current text-muted-foreground">
                  <span className="min-w-0 truncate">{t.ticket_type ?? 'Ticket'}</span>
                  <span className="ml-auto shrink-0 tabular-nums">
                    {t.state === 'Open' ? `Mở ${soNgayMo(t)} ngày` : hienNgay(t.created_at)}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {ds.length > HIEN && (
            <li className="border-none border-current px-2 pt-1">
              <Button variant="ghost" size="sm" className="-ml-[calc(var(--control-gutter-sm)*1.33)]" onClick={() => moTicket()}>
                Xem tất cả {ds.length} ticket
              </Button>
            </li>
          )}
        </ul>
      )}
    </TheGap>
  )
}

/** PROTOTYPE bố cục HubSpot — thẻ liên kết Máy (cột phải): tên ngắn · serial · bảo hành; bấm mở trang máy. */
function LienKetMay({ may, demo }: { may: MayHoSo[]; demo: boolean }) {
  const router = useRouter()
  return (
    <TheGap tieuDe={<>Máy <Dem n={may.length} /></>} data-module="lk-may" khit={may.length > 0}>
      {may.length === 0 ? (
        <p className="m-0 text-muted-foreground">Chưa có máy</p>
      ) : (
        <ul className="m-0 flex list-none flex-col border-none border-current px-2 py-2">
          {may.map((m) => (
            <li key={m.serial} className="border-none border-current">
              <button
                type="button"
                disabled={demo}
                onClick={() => router.push(`/may/${encodeURIComponent(m.serial)}`)}
                className={cn(
                  'flex w-full cursor-pointer flex-col gap-1 rounded-(--radius-md) border-none bg-transparent px-2 py-2 text-left [font:inherit] text-inherit disabled:cursor-default',
                  'hover:bg-(--alpha-04) [outline:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring)',
                )}
              >
                <span className="flex min-w-0 items-center gap-2 border-none border-current">
                  <span className="min-w-0 truncate font-semibold" title={m.product_name ?? undefined}>
                    {m.product_name ? maMayNgan(m) : 'Chưa rõ tên máy'}
                  </span>
                  <span className="ml-auto shrink-0"><ChuBh m={m} /></span>
                </span>
                <span className="flex min-w-0 items-center gap-2 border-none border-current text-muted-foreground">
                  {m.cho_serial ? <ChoSerial /> : <span className="min-w-0 truncate tabular-nums" title={m.serial}>{m.serial}</span>}
                  {m.install_date && <span className="ml-auto shrink-0 tabular-nums">Lắp {hienNgay(m.install_date)}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </TheGap>
  )
}

const Dem = ({ n, chu }: { n: number; chu?: string }) => (
  <span className="font-normal tabular-nums text-muted-foreground">· {chu ?? n}</span>
)

export { duongHoSoKhach } from '@/lib/khach/duong'

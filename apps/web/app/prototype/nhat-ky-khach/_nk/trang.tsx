'use client'

// PROTOTYPE vứt đi — 5 cách hiện khối "Nhật ký" của trang khách (HoSoKhach `NhatKy`). Học HÀNH VI CRM (lọc theo loại + ghim,
// feed một dòng, tách ghi chú khỏi sự kiện hệ thống, bảng quét nhanh), dựng bằng component DS. State chỉ trong bộ nhớ.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CaretDown, ChatCircleDots, Drop, NotePencil, Plus, PushPin, Sparkle, Ticket as TicketIcon, Wrench } from '@phosphor-icons/react/ssr'
import { ThanhPhuongAn } from '@/app/prototype/_chung/ThanhPhuongAn'
import { isoNgay } from '@/bang/ngay'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Composer } from '@/components/ui/composer'
import { DatePicker } from '@/components/ui/date-picker'
import { ListView, type CotDanhSach } from '@/components/ui/list-view'
import { Message, MessageContent, MessageGroup, MessageHeader } from '@/components/ui/message'
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TheGap } from '@/components/ui/the-gap'
import { TimeInput } from '@/components/ui/time-input'
import { TimelineDay, TimelineItem, TimelineYear } from '@/components/ui/timeline'
import { timelineList } from '@/components/ui/detail-styles'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ghepIso, hienNgayGioGon, tachIso } from '@/lib/gio'
import { cn } from '@/lib/utils'
import {
  duLieuDau,
  laGhiChu,
  LOAI_CUA,
  MOC_TUONG_DOI,
  mocTuongDoi,
  moiTruoc,
  ngayVN,
  NHOM_LOC,
  type Loai,
  type Nguon,
  type SuKien,
} from './du-lieu'

export type BienThe = 'a' | 'b' | 'c' | 'd' | 'e'
const PA = [
  { ma: 'a', ten: 'Hiện tại' },
  { ma: 'b', ten: 'Lọc theo loại + ghim' },
  { ma: 'c', ten: 'Feed gọn một dòng' },
  { ma: 'd', ten: 'Tách Ghi chú / Hoạt động' },
  { ma: 'e', ten: 'Bảng' },
]
const CACH: Record<BienThe, string> = {
  a: 'Mốc so sánh = khối đang chạy ở trang khách: cây Năm ▾ → ngày dd/mm → mục, mới → cũ; chỉ hiện 3 mốc gần nhất, phần cũ sau "Hiện N mốc cũ hơn".',
  b: 'Hàng lọc theo loại (kèm số đếm) ở đầu thẻ; ghi chú quan trọng ghim lên mục "Đã ghim" (bấm ghim trong khung ghi chú); còn lại nhóm theo tháng.',
  c: 'Mỗi sự kiện một dòng (icon · người + việc · thời điểm dồn phải); ghi chú cắt "…", bấm dòng để mở đủ. Nhóm theo mốc tương đối, "hôm nay" cố định 03/12/2026 (Tuần này = 7 ngày, Tháng này = 30 ngày).',
  d: 'Hai tab: "Ghi chú" = những gì người/AI viết (ô viết luôn sẵn ở đầu tab), "Hoạt động" = sự kiện hệ thống (ticket, lắp máy, bảo trì) dạng dòng thời gian gọn.',
  e: 'Bảng mới → cũ: Ngày giờ · Loại · Người · Nội dung (cắt một dòng, rê để xem đủ) — quét nhanh khi khách có nhiều mốc.',
}

// = `TAB_PHU` của components/khach/SuaKhach (segment Cá nhân · Công ty) BỎ `flex-1` — segment lọc B ôm nội dung (CEO 03/12);
// chép vì SuaKhach kéo theo module server-only.
const TAB_PHU = 'justify-center whitespace-nowrap px-2.5 text-[12px]'

const ICON: Record<Nguon, ReactNode> = {
  tay: <NotePencil aria-hidden="true" />,
  pancake: <ChatCircleDots aria-hidden="true" />,
  ai: <Sparkle aria-hidden="true" />,
  ticket: <TicketIcon aria-hidden="true" />,
  lap: <Wrench aria-hidden="true" />,
  'bao-tri': <Drop aria-hidden="true" />,
}
const mau = (s: SuKien) => (s.nguon === 'pancake' ? 'info' : undefined)
/** Lắp máy / bảo trì chỉ có NGÀY ở dữ liệu thật (install_date, ngày xong) → không hiện giờ, như HoSoKhach. */
const coGio = (s: SuKien) => s.nguon !== 'lap' && s.nguon !== 'bao-tri' && !!tachIso(s.luc).gio
const ddmm = (ngay: string) => `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`

/**
 * Ô viết ghi chú (khuôn NhatKy hiện tại): Composer DS + DatePicker (không quá hôm nay) + TimeInput. Cả hai trống = bây giờ;
 * chỉ ngày = lưu chỉ ngày; chỉ giờ = hôm nay lúc đó. `tuFocus`: mở ra thì con trỏ vào ô viết.
 */
function OViet({ onGui, tuFocus = true, className }: { onGui(noiDung: string, luc: string): void; tuFocus?: boolean; className?: string }) {
  const [ngay, setNgay] = useState<string | null>(null)
  const [gio, setGio] = useState<string | null>(null)
  const vung = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (tuFocus) vung.current?.querySelector('textarea')?.focus()
  }, [tuFocus])
  return (
    <div ref={vung} data-slot="o-viet" className={cn('flex flex-col gap-2 border-none border-current', className)}>
      <Composer
        tep={false}
        placeholder="Ghi chú về khách: gọi điện, khách nói gì, hẹn gì…"
        onGui={(noiDung) => {
          onGui(noiDung, ngay || gio ? ghepIso(ngay ?? isoNgay(new Date()), gio) : new Date().toISOString())
          setNgay(null)
          setGio(null)
        }}
      />
      <div className="flex items-center gap-2 border-none border-current">
        <div className="min-w-0 flex-1 border-none border-current">
          <DatePicker value={ngay} onValueChange={setNgay} max={isoNgay(new Date())} placeholder="dd/mm/yyyy" aria-label="Ngày của ghi chú" />
        </div>
        <div className="w-28 shrink-0 border-none border-current">
          <TimeInput value={gio} onValueChange={setGio} aria-label="Giờ của ghi chú" />
        </div>
      </div>
    </div>
  )
}

/** Thẻ Nhật ký chung của A/B/C/E: TheGap cố định + kẻ + nút "Thêm nhật ký" (outline bo 8) mở ô viết; gửi xong gập. */
function TheNhatKy({ them, khit, children }: { them(noiDung: string, luc: string): void; khit?: boolean; children: ReactNode }) {
  const [viet, setViet] = useState(false)
  return (
    <TheGap
      coDinh
      ke
      khit={khit}
      tieuDe="Nhật ký"
      data-module="nhat-ky"
      thaoTac={
        <Button type="button" variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)" aria-expanded={viet} onClick={() => setViet((v) => !v)}>
          <Plus aria-hidden="true" />
          Thêm nhật ký
        </Button>
      }
    >
      <div className="flex flex-col gap-4 border-none border-current">
        {viet && (
          <OViet
            className={cn(khit && 'px-4 pt-4')}
            onGui={(n, luc) => {
              them(n, luc)
              setViet(false)
            }}
          />
        )}
        {children}
      </div>
    </TheGap>
  )
}

const ThanGhiChu = ({ s }: { s: SuKien }) => (s.noiDung ? <p className="m-0 whitespace-pre-line">{s.noiDung}</p> : null)

/** Cây Năm → ngày → mục, mới → cũ (y `HoatDong` của HoSoKhach). `hien` = số mốc hiện sẵn, còn lại sau nút ở CUỐI. */
function CayNam({ ds, hien = Infinity }: { ds: SuKien[]; hien?: number }) {
  const [het, setHet] = useState(false)
  if (ds.length === 0) return <p className="m-0 text-muted-foreground">Chưa có hoạt động</p>
  const xem = het ? ds : ds.slice(0, hien)
  const an = ds.length - xem.length
  const nam: { nam: string; ds: SuKien[] }[] = []
  for (const x of xem) {
    const y = ngayVN(x.luc).slice(0, 4)
    if (nam.at(-1)?.nam !== y) nam.push({ nam: y, ds: [] })
    nam.at(-1)!.ds.push(x)
  }
  return (
    <div aria-label="Hoạt động" role="group" className="pl-5 border-none border-current">
      {nam.map((g) => (
        <TimelineYear key={g.nam} nam={g.nam}>
          {g.ds.flatMap((s, i) => [
            ngayVN(s.luc) !== (g.ds[i - 1] && ngayVN(g.ds[i - 1].luc)) && <TimelineDay key={`ngay-${s.id}`}>{ddmm(ngayVN(s.luc))}</TimelineDay>,
            <TimelineItem key={s.id} ai={s.ai} loai={s.viec} luc={coGio(s) ? s.luc : undefined} icon={ICON[s.nguon]} color={mau(s)}>
              <ThanGhiChu s={s} />
            </TimelineItem>,
          ])}
        </TimelineYear>
      ))}
      {an > 0 && (
        <Button variant="ghost" size="sm" className="-ml-[calc(var(--control-gutter-sm)*1.33)]" onClick={() => setHet(true)}>
          <CaretDown />
          Hiện {an} mốc cũ hơn
        </Button>
      )}
    </div>
  )
}

/** A — hiện tại. */
function PaA({ ds, them }: PropsPa) {
  return (
    <TheNhatKy them={them}>
      <CayNam ds={ds} hien={3} />
    </TheNhatKy>
  )
}

/** "ghi chú · 03/12 09:20" trong dòng đầu TimelineItem (nhóm theo tháng/ghim → giờ thôi là thiếu ngày). Khe = gap 6 của dòng đầu. */
const ViecLuc = ({ s }: { s: SuKien }) => (
  <>
    {s.viec}
    <span aria-hidden="true" className="mx-1.5">
      ·
    </span>
    <time dateTime={s.luc}>{coGio(s) ? hienNgayGioGon(s.luc) : hienNgay(ngayVN(s.luc))}</time>
  </>
)

/** B — lọc theo loại (segment DS Tabs rect + TabsCount) + mục "Đã ghim" + nhóm theo tháng. */
function PaB({ ds, them, ghim }: PropsPa) {
  const [loc, setLoc] = useState<Loai | 'tat-ca'>('tat-ca')
  const dem = (gt: Loai | 'tat-ca') => (gt === 'tat-ca' ? ds.length : ds.filter((s) => LOAI_CUA[s.nguon] === gt).length)
  const hop = ds.filter((s) => loc === 'tat-ca' || LOAI_CUA[s.nguon] === loc)
  const daGhim = hop.filter((s) => s.ghim)
  const thang: { gt: string; ds: SuKien[] }[] = []
  for (const s of hop.filter((x) => !x.ghim)) {
    const t = ngayVN(s.luc).slice(0, 7)
    if (thang.at(-1)?.gt !== t) thang.push({ gt: t, ds: [] })
    thang.at(-1)!.ds.push(s)
  }
  const muc = (s: SuKien) => (
    <TimelineItem key={s.id} ai={s.ai} loai={<ViecLuc s={s} />} icon={ICON[s.nguon]} color={mau(s)}>
      {s.noiDung && (
        <div className="flex items-start gap-2 border-none border-current">
          <p className="m-0 min-w-0 flex-1 whitespace-pre-line">{s.noiDung}</p>
          {/* DS THIẾU: TimelineItem chưa có khe thao tác → nút ghim tạm đặt trong khung ghi chú, toả ra ngoài (âm lề) để dòng chữ đầu
              không bị đẩy cao. */}
          <Button
            variant="ghost"
            size="icon-xs"
            className="-my-0.5 -mr-1.5"
            aria-pressed={!!s.ghim}
            aria-label={s.ghim ? 'Bỏ ghim' : 'Ghim lên đầu'}
            onClick={() => ghim(s.id)}
          >
            <PushPin weight={s.ghim ? 'fill' : 'regular'} />
          </Button>
        </div>
      )}
    </TimelineItem>
  )
  return (
    <TheNhatKy them={them}>
      {/* Segment DS (CEO 03/12, như "Cá nhân · Công ty" của thẻ KH): Tabs + TabsList rect cao 24, ÔM NỘI DUNG = `w-fit` mặc định
          của tabsListVariants (không ghi đè w-full), tab không flex-1. */}
      <Tabs value={loc} onValueChange={(v) => setLoc(v as Loai | 'tat-ca')}>
        <TabsList variant="rect" aria-label="Lọc theo loại" className="h-(--control-size-2xs)">
          {NHOM_LOC.map((n) => (
            <TabsTrigger key={n.gt} value={n.gt} className={TAB_PHU}>
              {n.nhan} <TabsCount>{dem(n.gt)}</TabsCount>
            </TabsTrigger>
          ))}
        </TabsList>
        {/* "Về khách" đã tách khỏi Nhật ký (CEO 03/12) → tab Insight của hồ sơ khách (components/khach/ChanDungKhach). */}
        <TabsContent value={loc} className="flex flex-col gap-4 pt-4">
          {hop.length === 0 ? (
            <p className="m-0 text-muted-foreground">Chưa có mục nào thuộc loại này</p>
          ) : (
            <ol className={timelineList} aria-label="Nhật ký">
              {daGhim.length > 0 && [<TimelineDay key="ghim">Đã ghim</TimelineDay>, ...daGhim.map(muc)]}
              {thang.flatMap((g) => [<TimelineDay key={g.gt}>{`Tháng ${g.gt.slice(5, 7)}/${g.gt.slice(0, 4)}`}</TimelineDay>, ...g.ds.map(muc)])}
            </ol>
          )}
        </TabsContent>
      </Tabs>
    </TheNhatKy>
  )
}

/** C — feed: ListView DS trơn (dòng 36, không kẻ), nhóm theo mốc tương đối; bấm dòng có ghi chú → mở đủ. */
function PaC({ ds, them }: PropsPa) {
  const [mo, setMo] = useState<ReadonlySet<string>>(new Set())
  // Một cột: thời điểm nằm CUỐI dòng đầu (không cột riêng) — cột riêng thì ListView căn giữa dọc, mở ghi chú nhiều dòng là giờ
  // trôi xuống giữa (đo 03/12: lệch 47px). DS THIẾU: ListView chưa có dòng mở rộng / căn ô theo dòng đầu.
  const cot: CotDanhSach<SuKien>[] = [
    {
      id: 'viec',
      ten: 'Hoạt động',
      rong: 'minmax(0,1fr)',
      chinh: true,
      dienThoai: 'tren',
      o: (s) => {
        const dangMo = mo.has(s.id)
        const hn = mocTuongDoi(s.luc) === 'hom-nay' && coGio(s)
        return (
          <div data-mo={dangMo ? '' : undefined} className="flex min-w-0 flex-1 items-start gap-2 border-none border-current">
            <span className="flex h-5 shrink-0 items-center text-muted-foreground [&_svg]:size-4 border-none border-current">{ICON[s.nguon]}</span>
            <div className="flex min-w-0 flex-1 flex-col gap-1 border-none border-current">
              <div className="flex min-w-0 items-center gap-3 border-none border-current">
                <span className={cn('min-w-0 flex-1', !dangMo && 'truncate')}>
                  {s.ai} <span className="font-normal text-muted-foreground">{s.viec}</span>
                  {s.noiDung && !dangMo && <span className="font-normal">: {s.noiDung.split('\n')[0]}</span>}
                </span>
                <time dateTime={s.luc} title={hienNgayGioGon(s.luc)} className="shrink-0 ds-text-xs font-normal tabular-nums text-muted-foreground">
                  {hn ? tachIso(s.luc).gio : hienNgay(ngayVN(s.luc))}
                </time>
              </div>
              {s.noiDung && dangMo && <p className="m-0 font-normal whitespace-pre-line">{s.noiDung}</p>}
            </div>
          </div>
        )
      },
    },
  ]
  return (
    <TheNhatKy them={them} khit>
      <ListView
        aria-label="Nhật ký"
        tron
        cot={cot}
        dong={ds}
        khoa={(s) => s.id}
        nhom={{ theo: (s) => mocTuongDoi(s.luc), muc: MOC_TUONG_DOI }}
        onMo={(s) =>
          s.noiDung &&
          setMo((cu) => {
            const m = new Set(cu)
            if (!m.delete(s.id)) m.add(s.id)
            return m
          })
        }
      />
    </TheNhatKy>
  )
}

/** D — Tabs line: Ghi chú (Message + Bubble DS, ô viết luôn ở đầu) · Hoạt động (cây Năm gọn, chỉ sự kiện hệ thống). */
function PaD({ ds, them }: PropsPa) {
  const ghiChu = ds.filter(laGhiChu)
  const hoatDong = ds.filter((s) => !laGhiChu(s))
  return (
    <TheGap coDinh tieuDe="Nhật ký" data-module="nhat-ky">
      <Tabs defaultValue="ghi-chu">
        <TabsList variant="line" aria-label="Phần nhật ký">
          <TabsTrigger value="ghi-chu">
            Ghi chú <TabsCount>{ghiChu.length}</TabsCount>
          </TabsTrigger>
          <TabsTrigger value="hoat-dong">
            Hoạt động <TabsCount>{hoatDong.length}</TabsCount>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="ghi-chu" className="flex flex-col gap-6">
          <OViet tuFocus={false} onGui={them} />
          <MessageGroup className="gap-4">
            {ghiChu.map((s) => (
              <Message key={s.id} data-nguon={s.nguon}>
                {/* Avatar 22 ↔ dòng đầu 18: kéo lên 2 cho tâm avatar = tâm dòng tên (đo lệch 2,5 → 0,5). */}
                <Avatar aria-hidden="true" className="-mt-0.5 self-start">
                  <AvatarFallback>{s.nguon === 'ai' ? <Sparkle /> : chuCaiDau(s.ai)}</AvatarFallback>
                </Avatar>
                <MessageContent className="gap-1">
                  {/* DS lệch: BubbleContent viền 1px + đệm 12 → chữ bong bóng thụt 13, MessageHeader chỉ 12 → bù 1px cho mép chữ thẳng. */}
                  <MessageHeader className="flex-wrap gap-1.5 pl-[calc(var(--spacing)*3+1px)]">
                    <span className="text-foreground">{s.ai}</span>
                    <span>{s.viec}</span>
                    <time dateTime={s.luc} className="tabular-nums">
                      {coGio(s) ? hienNgayGioGon(s.luc) : hienNgay(ngayVN(s.luc))}
                    </time>
                  </MessageHeader>
                  <Bubble variant="muted">
                    <BubbleContent className="whitespace-pre-line">{s.noiDung}</BubbleContent>
                  </Bubble>
                </MessageContent>
              </Message>
            ))}
          </MessageGroup>
        </TabsContent>
        <TabsContent value="hoat-dong">
          <CayNam ds={hoatDong} />
        </TabsContent>
      </Tabs>
    </TheGap>
  )
}

const BADGE: Record<Nguon, { nhan: string; color: 'secondary' | 'info' | 'discovery' | 'warning' | 'success' }> = {
  tay: { nhan: 'Ghi chú', color: 'secondary' },
  pancake: { nhan: 'Pancake', color: 'info' },
  ai: { nhan: 'Trợ lý AI', color: 'discovery' },
  ticket: { nhan: 'Ticket', color: 'warning' },
  lap: { nhan: 'Lắp máy', color: 'success' },
  'bao-tri': { nhan: 'Bảo trì', color: 'success' },
}
const COT_BANG: CotDanhSach<SuKien>[] = [
  {
    id: 'luc',
    ten: 'Ngày giờ',
    rong: '104px',
    dienThoai: 'duoi',
    o: (s) => (
      <time dateTime={s.luc} className="tabular-nums">
        {coGio(s) ? hienNgayGioGon(s.luc) : hienNgay(ngayVN(s.luc))}
      </time>
    ),
  },
  {
    id: 'loai',
    ten: 'Loại',
    rong: '80px',
    dienThoai: 'trenPhai',
    o: (s) => (
      <Badge variant="soft" color={BADGE[s.nguon].color}>
        {BADGE[s.nguon].nhan}
      </Badge>
    ),
  },
  // Lắp máy / bảo trì là sự kiện hệ thống — không có người → ô trống (luật bảng: không "—").
  { id: 'nguoi', ten: 'Người', rong: '72px', o: (s) => (s.nguon === 'lap' || s.nguon === 'bao-tri' ? null : <span className="truncate">{s.ai}</span>) },
  {
    id: 'noi-dung',
    ten: 'Nội dung',
    rong: 'minmax(0,1fr)',
    chinh: true,
    dienThoai: 'tren',
    o: (s) => (
      <span className="truncate" title={s.noiDung ?? s.viec}>
        {s.noiDung?.split('\n')[0] ?? s.viec}
      </span>
    ),
  },
]

/** E — bảng: ListView DS, mới → cũ. */
function PaE({ ds, them }: PropsPa) {
  return (
    <TheNhatKy them={them} khit>
      <ListView aria-label="Nhật ký" cot={COT_BANG} dong={ds} khoa={(s) => s.id} moKhi="ten" onMo={() => {}} />
    </TheNhatKy>
  )
}

type PropsPa = { ds: SuKien[]; them(noiDung: string, luc: string): void; ghim(id: string): void }

export function TrangNhatKy({ variant }: { variant: BienThe }) {
  const [ds, setDs] = useState(duLieuDau)
  const them = (noiDung: string, luc: string) => setDs((cu) => [...cu, { id: `moi-${cu.length}`, nguon: 'tay', ai: 'Bạn', viec: 'ghi chú', luc, noiDung }])
  const ghim = (id: string) => setDs((cu) => cu.map((s) => (s.id === id ? { ...s, ghim: !s.ghim } : s)))
  const View = { a: PaA, b: PaB, c: PaC, d: PaD, e: PaE }[variant]

  return (
    <div className="mx-auto flex max-w-[1080px] flex-col gap-6 px-4 pt-6 pb-32 md:px-6 md:pt-8">
      <header className="flex flex-col gap-2 border-none border-current">
        <div className="flex flex-wrap items-center gap-2 border-none border-current">
          <Badge variant="soft" color="warning">
            Prototype — không lưu
          </Badge>
          <Badge variant="soft" color="info">
            Phương án {variant.toUpperCase()} · {PA.find((p) => p.ma === variant)?.ten}
          </Badge>
        </div>
        <h1 className="m-0 ds-heading-lg">Nhật ký khách</h1>
        <p className="m-0 max-w-[72ch] ds-text-sm text-muted-foreground">
          {CACH[variant]} Cùng 12 mốc demo (2025–2026) cho cả 5 phương án; đổi bằng thanh góc phải dưới hoặc phím ← →. Tải lại trang = về dữ liệu
          đầu.
        </p>
      </header>
      {/* Cột rộng ~560 = cột trái trang khách. */}
      <div className="w-full max-w-[560px] border-none border-current">
        <View key={variant} ds={moiTruoc(ds)} them={them} ghim={ghim} />
      </div>
      <ThanhPhuongAn ds={PA} hienTai={variant} />
    </div>
  )
}

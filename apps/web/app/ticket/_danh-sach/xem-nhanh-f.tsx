'use client'

// Thẻ Xem nhanh của danh sách ticket F (/ticket) theo bố cục panel bản ghi của Twenty (CEO duyệt 26/11 "Duyệt, dựng đi"):
// đầu thẻ mã + khách (+ Khẩn) · hàng tab line có icon (gom "+N Thêm") · Tổng quan = các nhóm trường gập/mở, dòng icon +
// nhãn + giá trị, trống hiện tên trường mờ · thanh thao tác dính đáy (⋮ + Hẹn KTV). Học BỐ CỤC + HÀNH VI, giao diện là DS
// (XemNhanh `tab`/`chan`/`co`, Tabs line `thuGon`, Accordion, PropertyList `trong`). Chưa gọi mutation — nối ở bước 4
// (docs/rework/2026-11-26-ticket-f-dung-that.md). Lần lỗi mượn khối của prototype chi tiết (ct-gon) tới khi chi tiết dựng thật.
import Link from 'next/link'
import {
  ChatText,
  Package,
  Plus,
  Ticket as IconTicket,
  User,
  Wrench,
  AddressBook,
  CaretDown,
  CaretUp,
  SlidersHorizontal,
} from '@phosphor-icons/react/ssr'
import { useId, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { TRUOC } from '@/app/ticket/[code]/_prototype/ct-gon'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { cat, nguoi } from '@/components/ui/inline-edit-styles'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { OSuaChon, OSuaNguoi } from '@/components/ui/inline-edit'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CotHienThi } from '@/components/ui/cot-hien-thi'
import { cdKhung, xnNhanMa } from '@/components/ui/data-view-styles'
import type { BenTha } from '@/components/ui/use-cot-bang'
import { Timeline, type MucTimeline } from '@/components/ui/timeline'
import type { XemNhanh } from '@/components/ui/xem-nhanh'
import { chuaLuu, laDemo, mayLoi, mucLoai, ngayNgan, tenKhach, type DuLieuTicket } from './chung'
import { LanLoiThat, NhatKyThat, TicketKhacThat, VatTuThat } from './the-tab'
import { MayVaLanLoi, NhatKyHoSo, TicketKhacHoSo } from './the-tab-ho-so'
import type { HoSoNguon } from '@/components/khach/ho-so-nguon'
import { DsTheLan } from './the-lan'
import { duongHoSoKhach } from '@/components/khach/HoSoKhach'
import { laKhan, mucLoi, type DongF } from './ds-f'
import { ChuBaoHanh, COT_F, dongDau, maMayDong, maMayNgan, SO_TRUONG_F } from './truong-f'
import type { MayKhach } from '@/app/ticket/loi-actions'
import { giaTri, truong } from '@/components/ui/truong-man'
import { ChipTT, OTrangThai } from '@/components/ticket/TrangThaiTicket'
import type { OptionTT } from '@/lib/tuy-bien/trang-thai'
import { luuLoi, taoLoiMoi, type SuaTruong } from './sua-ticket'
import { CHUA_PHAN_LOAI } from '@/lib/loi/dongMay'
import { tenLoiNgan } from '@/lib/may/ten-ngan'

type Luu = ((patch: SuaTruong) => Promise<void>) | null
/** Đổi máy của ticket (như ô Máy của bảng — ds-f `doiMay`): máy của khách + hàm đổi (lỗi không hợp máy mới → Chưa phân loại). */
export type SuaMay = { ds: MayKhach[]; doi: (serial: string) => Promise<void> }
type NhanVien = { gt: string; nhan: string; anMa?: boolean }[]

/** Tab của thẻ — `xem_tab` trên URL (mặc định `tong` không ghi). */
export const TAB_XEM = ['tong', 'lan', 'nk', 'vt', 'khac'] as const
export type TabXem = (typeof TAB_XEM)[number]


/**
 * Một dòng trường: icon + nhãn mờ (cột trái) · giá trị; trống → "Chưa có" mờ (mặc định PropertyRow — CEO 27/11, đồng bộ với
 * Xem nhanh Việc 03/12; trước là "—"). Không lặp tên trường ở ô giá trị như Twenty: CEO
 * duyệt bỏ 26/11 ("Sửa luôn") — chữ mờ "Tên máy" nằm cạnh nhãn "Tên máy" trông như đã có dữ liệu.
 */
function Truong({ icon, nhan, children }: { icon: ReactNode; nhan: string; children?: ReactNode }) {
  return (
    <PropertyRow
      nhan={
        <>
          {icon}
          {nhan}
        </>
      }
    >
      {children}
    </PropertyRow>
  )
}

const F = (id: string) => truong(SO_TRUONG_F, id)
/** Thứ tự + cột ẩn MẶC ĐỊNH của bảng ticket (= sổ trường) — khi không có bảng (panel trang khách). */
const THU_TU_MAC_DINH = COT_F.map((c) => c.id)
const AN_MAC_DINH = COT_F.filter((c) => c.anMacDinh).map((c) => c.id)

/**
 * Dòng của một trường trong SỔ (truong-f.tsx): icon + tên từ sổ; giá trị = `children` (ô sửa tại chỗ) hoặc dạng NGẮN của sổ
 * kèm tên đủ ở title (máy "CTS20" — CEO 30/11 "Tên ngắn", như Bảng / Kanban).
 */
function TruongSo({ id, t, children }: { id: string; t: DongF; children?: ReactNode }) {
  const f = F(id)
  const I = f.icon
  return (
    <Truong icon={I && <I aria-hidden="true" />} nhan={f.ten}>
      {children === undefined ? giaTri(f, t) : children}
    </Truong>
  )
}

/**
 * Giá trị CHỈ ĐỌC cùng dáng ô sửa (OSuaNguoi/OSuaChon): avatar chữ đầu (người) hoặc icon trong vòng cỡ avatar (Loại) + tên; bên gọi bỏ qua khi trống để PropertyRow hiện "Chưa có" —
 * panel ticket trang khách không sửa người/loại vẫn hiện như bảng (CEO 07/12 "format các trường… như ảnh tôi gửi").
 */
function ChiDoc({ ten, icon, href }: { ten: string; icon?: ReactNode; href?: string }) {
  const nd = (
    <>
      <Avatar aria-hidden="true" className={icon ? '[&_svg]:size-3' : undefined}>
        {icon ?? <AvatarFallback>{chuCaiDau(ten)}</AvatarFallback>}
      </Avatar>
      <span className={cat}>{ten}</span>
    </>
  )
  // `href` = trường LIÊN KẾT tới bản ghi khác (học relation của Notion): bấm tên mở bản ghi đó, gạch chân khi rê.
  return href ? (
    <Link href={href} prefetch={false} className={cn(nguoi, 'text-inherit no-underline underline-offset-4 hover:underline')}>
      {nd}
    </Link>
  ) : (
    <span className={nguoi}>{nd}</span>
  )
}

/**
 * Thuộc tính chính của ticket — dưới tiêu đề, TRÊN hàng tab (học Notion, CEO 27/11): Trạng thái · Phụ trách · Kỹ thuật · Loại.
 * Dùng lại ở panel ticket trang khách (CEO 07/12 "trong này nên layout kiểu khác" — cùng khuôn Xem nhanh ticket/Việc):
 * `suaTT` = sửa được trạng thái dù không có `luu` (trang khách chỉ có quyền đổi trạng thái)
 * (thẻ ticket ở trang khách có ngày).
 */
export function ThuocTinh({
  t,
  nhanVien,
  loai,
  luu,
  ttDs,
  suaTT = !!luu,
  thuTuCot = THU_TU_MAC_DINH,
  anCot = AN_MAC_DINH,
}: {
  t: DongF
  nhanVien: NhanVien
  loai: NhanVien
  luu: Luu
  ttDs?: OptionTT[]
  suaTT?: boolean
  /** Thứ tự cột của BẢNG đang xem (useCotBang `thuTu`); không có → thứ tự mặc định của sổ trường. */
  thuTuCot?: readonly string[]
  /** Cột đang ẩn ở bảng → xếp SAU các cột đang hiện (như "thuộc tính ẩn" của Notion). */
  anCot?: readonly string[]
}) {
  const [moAn, setMoAn] = useState(false)
  const idAn = useId()
  const ic = (I: typeof User) => <I aria-hidden="true" />
  // Mỗi CỘT của bảng ticket = một dòng "nhãn mờ + giá trị" (CEO 07/12, học Notion: thuộc tính = cột của bảng; tab = thứ liên quan
  // tới ticket). Mã nằm ở nhãn trên tiêu đề nên không lặp; Khẩn không phải cột (chip cạnh tên khách / mã đỏ) nên không có dòng.
  const dong: Record<string, ReactNode> = {
    // Như ô bảng (TrangThaiTicket.tsx): md = option kiểu Notion, lưu doiTrangThai; st = 3 trạng thái cũ, lưu updateTicket.
    tt: <TruongSo key="tt" id="tt" t={t}>{suaTT ? <OTrangThai t={t} ds={ttDs} /> : <ChipTT t={t} ds={ttDs} />}</TruongSo>,
    cs: (
      <TruongSo key="cs" id="cs" t={t}>
        {luu ? (
          <OSuaNguoi
            ma={t.ticket_code}
            truong="người phụ trách"
            value={t.cs_phu_trach}
            mucDangChon={t.cs_phu_trach ? { gt: t.cs_phu_trach, nhan: t.cs_ten ?? '—' } : undefined}
            options={nhanVien}
            onLuu={(v) => luu({ cs_phu_trach: v })}
          />
        ) : (
          t.cs_ten && <ChiDoc ten={t.cs_ten} />
        )}
      </TruongSo>
    ),
    // Loại sửa tại chỗ như ô bảng (CEO 27/11 "không chỉnh được loại").
    loai: (
      <TruongSo key="loai" id="loai" t={t}>
        {luu && loai.length > 0 ? (
          <OSuaChon
            ma={t.ticket_code}
            truong="loại"
            value={t.ticket_type}
            chuaGiao="Chưa có"
            options={loai}
            onLuu={(v) => (v ? luu({ ticket_type: v }) : Promise.reject(new Error('Loại không được trống.')))}
          />
        ) : (
          t.ticket_type && <ChiDoc ten={t.ticket_type} icon={mucLoai([t.ticket_type])[0].icon} />
        )}
      </TruongSo>
    ),
    // Khách = trường LIÊN KẾT (CEO 07/12 "logic notion cũng đang nối thông tin như vậy"): bấm mở hồ sơ khách. Ticket chưa gắn khách
    // → tên chữ thường.
    khach: (
      <TruongSo key="khach" id="khach" t={t}>
        {t.customer_id ? (
          <ChiDoc ten={tenKhach(t)} icon={<AddressBook />} href={duongHoSoKhach(t.customer_id)} />
        ) : (
          tenKhach(t) && <ChiDoc ten={tenKhach(t)} icon={<AddressBook />} />
        )}
      </TruongSo>
    ),
    // Bảo hành = trạng thái chỉ đọc → chữ thường như "DN810", không mờ (CEO 08/12).
    bh: <TruongSo key="bh" id="bh" t={t}>{t.serial && <ChuBaoHanh t={t} dam />}</TruongSo>,
  }
  // Kỹ thuật chưa là cột của bảng → đứng NGAY SAU Phụ trách (CEO 27/11: hai ô người liền nhau).
  const kyThuat = (
    <Truong key="kt" icon={ic(Wrench)} nhan="Kỹ thuật">
      {luu ? (
        <OSuaNguoi
          ma={t.ticket_code}
          truong="kỹ thuật"
          value={t.ky_thuat}
          mucDangChon={t.ky_thuat ? { gt: t.ky_thuat, nhan: t.ky_thuat_ten ?? '—' } : undefined}
          options={nhanVien}
          chuaGiao="Chưa có"
          onLuu={(v) => luu({ ky_thuat: v })}
        />
      ) : (
        t.ky_thuat_ten && <ChiDoc ten={t.ky_thuat_ten} />
      )}
    </Truong>
  )
  // THỨ TỰ = thứ tự cột của bảng (CEO 07/12 "thứ tự các trường cũng phải có nguyên tắc khi chuyển về dạng view side"): cột đang
  // hiện trước, cột đang ẩn sau; bỏ Mã + Máy (đã ở nhãn trên tiêu đề — `MayCanhMa`) và Loại lỗi (= tiêu đề — CEO 08/12
  // "Trùng. Trường đó là trường chính đã nằm ở tiêu đề").
  const boQua = (id: string) => id === 'ma' || id === 'may' || id === 'loi'
  const hang = (ids: readonly string[]) =>
    ids
      .filter((id) => !boQua(id))
      .flatMap((id) => {
        const o = dong[id] ?? <TruongSo key={id} id={id} t={t} />
        return id === 'cs' ? [o, kyThuat] : [o]
      })
  const an = thuTuCot.filter((id) => anCot.includes(id) && !boQua(id))
  // Nút phẳng ghost, chữ mờ, nền rê bo chữ nhật + đệm gọn (CEO 07/12 "padding hover gọn… border rect thay vì pill"); âm lề
  // trái bằng đệm nút → icon thẳng icon nhãn thuộc tính (trang trí toả ra ngoài).
  // Cỡ xs (chữ 12, icon 14) — nhỏ hơn chữ thuộc tính để tách khỏi danh sách phía trên (CEO 07/12). Âm lề bớt 1px = nửa
  // chênh icon 14 ↔ icon nhãn 16 → tâm icon thẳng tâm icon nhãn.
  const nutChan = cn(NUT_PHANG, '-ml-[calc(var(--control-gutter-2xs)-1px)] [&_svg]:size-(--control-icon-size-xs)')
  return (
    <>
      <PropertyList>
        {hang(thuTuCot.filter((id) => !anCot.includes(id)))}
        {/* Cột đang ẩn ở bảng: thẻ hẹp gập lại sau "N thuộc tính nữa" (CEO 07/12 "ẩn các phần thiếu quan trọng khi mở side
            view… hiển thị đến đoạn dev thôi"), mở toàn màn (aside[data-rong]) thì hiện hết. `contents` → dt/dd vẫn chung lưới. */}
        {an.length > 0 && (
          <div id={idAn} data-slot="props-an" className={cn('contents', !moAn && 'hidden in-data-rong:contents')}>
            {hang(an)}
          </div>
        )}
      </PropertyList>
      {an.length > 0 && (
        <Button
          variant="ghost"
          size="xs"
          shape="rounded"
          // Mở ra ("Ẩn bớt") không giữ nền — ghost mặc định tô nền khi aria-expanded (CEO 07/12 "bỏ trạng thái có nền ở ẩn bớt").
          // mt 9: khoảng CHỮ dòng cuối → chữ nút = 21 = khoảng chữ ↔ chữ giữa các dòng thuộc tính (đo 07/12, CEO "cho đều spacing").
          className={cn(nutChan, 'mt-2.25 in-data-rong:hidden aria-expanded:bg-transparent')}
          aria-expanded={moAn}
          aria-controls={idAn}
          onClick={() => setMoAn((m) => !m)}
        >
          {moAn ? <CaretUp aria-hidden="true" /> : <CaretDown aria-hidden="true" />}
          {moAn ? 'Ẩn bớt' : `${an.length} thuộc tính nữa`}
        </Button>
      )}
    </>
  )
}

/** Nút phẳng của panel (thuộc tính nữa · Tuỳ chỉnh): ghost, chữ mờ, nền rê bo chữ nhật, đệm gọn, icon 16 như icon nhãn. */
const NUT_PHANG = 'gap-1 rounded-(--radius-md) px-(--control-gutter-2xs) text-muted-foreground [&_svg]:size-(--control-icon-size-sm)'

/** State cột của bảng ticket (useCotBang) mà panel được sửa: ẩn/hiện + đổi chỗ. */
export type QuanLyCot = { onAn: (an: string[]) => void; onDoiCho: (id: string, dich: string, ben: BenTha) => void }

/**
 * "Tuỳ chỉnh" ở mép phải đầu thẻ Xem nhanh (CEO 07/12 "cho lên trên đi. Nút giống phần thêm lần lỗi"): mở `CotHienThi` (DS)
 * — ẩn/hiện + kéo đổi chỗ thuộc tính = đổi cột của bảng.
 */
export function TuyChinhThuocTinh({ thuTuCot = THU_TU_MAC_DINH, anCot = AN_MAC_DINH, quanLyCot }: { thuTuCot?: readonly string[]; anCot?: readonly string[]; quanLyCot: QuanLyCot }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        {/* Nút PHẲNG cùng dáng "N thuộc tính nữa" (CEO 07/12 "cho giống với flat button vừa sửa"), cao 28 = các nút icon đầu thẻ. */}
        <Button variant="ghost" size="sm" shape="rounded" className={NUT_PHANG} aria-label="Tuỳ chỉnh thuộc tính">
          <SlidersHorizontal aria-hidden="true" />
          Tuỳ chỉnh
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Tuỳ chỉnh thuộc tính"
        align="end"
        className={cdKhung}
        // Đang kéo dòng (useEscKhiKeo gắn `data-dang-keo`): Esc chỉ huỷ kéo, không đóng khung — như ⚙ của bảng.
        onEscapeKeyDown={(e) => {
          if (document.body.hasAttribute('data-dang-keo')) e.preventDefault()
        }}
      >
        <CotHienThi
          cot={thuTuCot.map((id) => COT_F.find((c) => c.id === id)!).filter(Boolean)}
          an={[...anCot]}
          onAn={quanLyCot.onAn}
          onDoiCho={quanLyCot.onDoiCho}
        />
      </PopoverContent>
    </Popover>
  )
}

/** Lần lỗi (Demo): chỉ lần 1 (mô tả + ghi chú cuối) — thẻ gập như bản thật. */
function LanLoi({ t }: { t: DongF }) {
  const lan = { so: 1, ngay: t.created_at.slice(0, 10), khach: t.description, xuLy: t.last_note, vatTu: [] }
  return <DsTheLan ds={[lan]} nguoi={t.ky_thuat_ten ?? t.cs_ten ?? 'CSKH'} />
}

/** Nhật ký (Demo): tạo ticket + ghi chú cuối, cũ → mới. */
function NhatKy({ t }: { t: DongF }) {
  const muc: MucTimeline[] = [
    { id: 'tao', ai: t.cs_ten ?? 'CSKH', loai: 'tạo ticket', luc: t.created_at, icon: <Plus aria-hidden="true" /> },
    ...(t.last_note
      ? [
          {
            id: 'note',
            ai: t.ky_thuat_ten ?? t.cs_ten ?? 'CSKH',
            loai: 'ghi chú',
            luc: t.hoat_dong_cuoi ?? t.created_at,
            noiDung: <span className="whitespace-pre-line">{t.last_note}</span>,
          },
        ]
      : []),
  ]
  return (
    <div className="flex flex-col gap-3 border-none border-current">
      <Timeline muc={muc} aria-label={`Nhật ký ${t.ticket_code}`} />
      <p className="m-0 ds-text-xs text-muted-foreground">Demo — nhật ký đầy đủ và ô ghi chú ở trang chi tiết.</p>
    </div>
  )
}

/** Vật tư (Demo theo loại ticket — DB danh sách chưa kèm vật tư). */
function VatTu({ t }: { t: DongF }) {
  const ds = t.ticket_type === 'Thay lõi' ? ['Bộ lõi lọc 1-2-3'] : t.ticket_type === 'Sửa chữa' ? ['Van điện từ cấp nước', 'Gioăng khớp nối'] : []
  const nut = (
    <Button variant="outline" size="sm" onClick={chuaLuu}>
      <Plus aria-hidden="true" />
      Ghi linh kiện
    </Button>
  )
  if (!ds.length) return <EmptyState size="sm" tieuDe="Chưa ghi vật tư" moTa="Linh kiện thay cho ticket này sẽ hiện ở đây.">{nut}</EmptyState>
  return (
    <div className="flex flex-col items-start gap-3 border-none border-current">
      <ItemGroup className="gap-2 self-stretch">
        {ds.map((x) => (
          <Item key={x} size="sm" variant="outline">
            <ItemContent>
              <ItemTitle>{x}</ItemTitle>
              <ItemDescription>Demo · 1 cái</ItemDescription>
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
      {nut}
    </div>
  )
}

/**
 * Ticket khác cùng khách / cùng máy — trong dữ liệu đang tải (trang hiện tại). Ticket Demo (DB local trống, serial/khách
 * không trùng nhau) → mượn 3 ticket Demo của trang chi tiết (`TRUOC`) để thấy dạng có dữ liệu.
 */
function TicketKhac({ t, rows, moDuoc, onMo }: { t: DongF; rows: DongF[]; moDuoc: (ma: string) => boolean; onMo: (ma: string) => void }) {
  const ds = rows.filter(
    (x) => x.ticket_code !== t.ticket_code && ((t.customer_id && x.customer_id === t.customer_id) || (t.serial && x.serial === t.serial)),
  )
  if (!ds.length && t.ticket_code.startsWith('DEMO-'))
    return (
      <div className="flex flex-col gap-3 border-none border-current">
        <ItemGroup className="gap-2">
          {TRUOC.map((x) => (
            <Item key={x.ma} size="sm" variant="outline" asChild>
              <Link href={`/ticket/${encodeURIComponent(x.ma)}?variant=G`} prefetch={false}>
                <ItemContent>
                  <ItemTitle>
                    <span className="tabular-nums">{x.ma}</span> · {x.viec}
                  </ItemTitle>
                  <ItemDescription>
                    <span className="tabular-nums">Khách báo {ngayNgan(x.ngay)}</span> · {x.vi}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Badge variant="soft" color="success">
                    Đã xong
                  </Badge>
                </ItemActions>
              </Link>
            </Item>
          ))}
        </ItemGroup>
        <p className="m-0 ds-text-xs text-muted-foreground">Demo — dữ liệu minh hoạ, chưa truy vấn theo serial / khách.</p>
      </div>
    )
  if (!ds.length)
    return <EmptyState size="sm" tieuDe="Không có ticket khác" moTa="Khách và máy này chưa có ticket nào khác trong danh sách đang tải." />
  return (
    <ItemGroup className="gap-2">
      {ds.map((x) => {
        const nd = (
          <>
            <ItemContent>
              <ItemTitle>
                <span className="tabular-nums">{x.ticket_code}</span> · {mayLoi(x)}
              </ItemTitle>
              <ItemDescription>
                <span className="tabular-nums">Tạo {ngayNgan(x.created_at)}</span> · {t.serial && x.serial === t.serial ? 'Cùng máy' : 'Cùng khách'}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <ChipTT t={x} />
            </ItemActions>
          </>
        )
        return (
          <Item key={x.ticket_code} size="sm" variant="outline" asChild>
            {moDuoc(x.ticket_code) ? (
              <button type="button" className="w-full cursor-pointer bg-transparent text-left" onClick={() => onMo(x.ticket_code)}>
                {nd}
              </button>
            ) : (
              <Link href={`/ticket/${encodeURIComponent(x.ticket_code)}?variant=G`}>{nd}</Link>
            )}
          </Item>
        )
      })}
    </ItemGroup>
  )
}

/** Thẻ Xem nhanh (`XemNhanh` `the`). */
type The = NonNullable<Parameters<typeof XemNhanh>[0]['the']>

/**
 * Mã máy TRƯỚC mã ticket (nhãn trên tiêu đề, `coTruoc` — CEO 08/12 "mã máy lên trước"): "CTD50 ▾ · TK-…". Chữ đậm màu (thông tin chính, CEO 08/12) cùng cỡ nhãn 14/20.
 * Sửa được → ô chọn DS chọn trong máy của khách; đổi máy → lỗi ở tiêu đề lọc theo máy mới (ds-f `doiMay`). Ô chọn cao 30 (đệm
 * rê) → âm lề dọc 5 để nhãn vẫn cao 20 (trang trí toả ra ngoài).
 */
function MayCanhMa({ t, suaMay }: { t: DongF; suaMay?: SuaMay }) {
  const ma = maMayDong(t)
  const sua = !!suaMay?.ds.length
  if (!ma && !sua) return null
  const dang = dongDau(t)?.serial ?? t.serial
  return (
    <>
      {/* ▾ luôn hiện (CEO 08/12 "cho hiện arrow default") — báo đây là ô chọn được; ô sửa khác vẫn chỉ hiện khi rê. */}
      <span className="-my-[5px] min-w-0 border-none border-current text-foreground [font:var(--text-text-sm)] [&_button>svg]:opacity-100">
        {sua ? (
          <OSuaChon
            ma={t.ticket_code}
            truong="máy"
            value={dang}
            mucDangChon={dang ? { gt: dang, nhan: ma } : undefined}
            options={suaMay!.ds.map((m) => ({ gt: m.serial, nhan: maMayNgan(m), phu: m.serial, anMa: true }))}
            onLuu={(v) => (v ? suaMay!.doi(v) : Promise.reject(new Error('Chọn một máy.')))}
          />
        ) : (
          giaTri(F('may'), t)
        )}
      </span>
      <span aria-hidden="true" className={xnNhanMa}>·</span>
    </>
  )
}

function TieuDeLoi({ t, dsLoi }: { t: DongF; dsLoi: DuLieuTicket['dsLoi'] }) {
  const d = t.dong_may?.[0]
  return (
    <OSuaChon
      xuongDong
      ma={t.ticket_code}
      truong="loại lỗi"
      value={d?.loi_code ?? null}
      mucDangChon={d?.loi_code ? { gt: d.loi_code, nhan: d.loi_ten ?? d.loi_code } : undefined}
      hienNhan={tenLoiNgan}
      chuaGiao="Chưa phân loại"
      options={mucLoi(dsLoi, t)}
      onLuu={(v) => luuLoi(t, v ?? CHUA_PHAN_LOAI)}
      onTaoMoi={(q) => taoLoiMoi(t, q)}
    />
  )
}

/** Dữ liệu `the` của XemNhanh cho một ticket F. */
export function theXemNhanhF({
  t,
  rows,
  nhanVien,
  loai,
  luu,
  tab,
  onTab,
  moDuoc,
  onMo,
  ttDs,
  suaTT,
  hoSo,
  trongKhach,
  thuTuCot,
  anCot,
  quanLyCot,
  dsLoi,
  suaMay,
}: {
  t: DongF
  rows: DongF[]
  nhanVien: NhanVien
  /** Các loại ticket (như ô Loại của bảng) — rỗng thì ô Loại chỉ đọc. */
  loai: NhanVien
  /** Lưu trạng thái / phụ trách (updateTicket); null = không quyền sửa → chỉ đọc. */
  luu: Luu
  tab: TabXem
  onTab: (v: TabXem) => void
  moDuoc: (ma: string) => boolean
  onMo: (ma: string) => void
  /** Tăng sau mỗi lần Gắn việc → khối "Việc đã gắn" đọc lại. */
  /** md: option trạng thái kiểu Notion (ô Trạng thái); không có → 3 trạng thái cũ. */
  ttDs?: OptionTT[]
  /** Sửa được trạng thái dù `luu` null (panel ticket trang khách — chỉ có quyền đổi trạng thái). */
  suaTT?: boolean
  /** Hồ sơ khách đã có sẵn (trang khách). Không có → tab tự đọc theo `customer_id` (CEO 07/12: hồ sơ là nguồn của các tab). */
  hoSo?: HoSoNguon | null
  /** Panel ticket mở TRONG hồ sơ khách: bỏ tab Tổng quan (máy + thông tin khách đã nằm ngay trên trang — CEO 07/12 gạch tab). */
  trongKhach?: boolean
  /** Thứ tự / cột ẩn của bảng đang xem → thứ tự dòng thuộc tính (xem ThuocTinh). */
  thuTuCot?: readonly string[]
  anCot?: readonly string[]
  /** Ẩn/hiện + đổi chỗ cột của bảng từ panel (xem ThuocTinh). */
  quanLyCot?: QuanLyCot
  /** Danh mục lỗi (như ô Loại lỗi của bảng) + có quyền sửa → tiêu đề là ô chọn / tạo lỗi. Không có → tiêu đề chỉ đọc. */
  dsLoi?: DuLieuTicket['dsLoi']
  /** Có → mã máy cạnh mã ticket sửa được; danh sách lỗi ở tiêu đề ăn theo máy mới. */
  suaMay?: SuaMay
}): The {
  const demo = laDemo(t.ticket_code)
  const chiTiet = `/ticket/${encodeURIComponent(t.ticket_code)}${demo ? '?variant=G' : ''}`
  const sua = suaTT ?? !!luu
  const lanLoi = demo ? <LanLoi key={t.ticket_code} t={t} /> : <LanLoiThat key={t.ticket_code} t={t} />
  return {
    ma: t.ticket_code,
    // "MÃ · Tên khách" (CEO 26/11 "đổi lại ticket ở đầu"); khẩn → MÃ đỏ + sr-only "Khẩn: ".
    khan: laKhan(t),
    phu: tenKhach(t),
    // Tiêu đề lớn = TÊN lỗi (cột CHÍNH của bảng); mã máy CẠNH mã ticket ở nhãn trên tiêu đề, bấm chọn máy khác (CEO 08/12 "vẫn
    // phải đưa mã máy lên trên đầu cạnh ticket nhưng cho dropdown để chọn" — bỏ dòng thuộc tính Máy).
    // Sửa / tạo lỗi = bấm tiêu đề (CEO 08/12 "Cần sửa lại mã lỗi hoặc tạo mới thì bấm ở trên tiêu đề"): ô chọn DS (OSuaChon
    // `xuongDong`) chọn lỗi CỦA MÁY cùng dòng + "Chưa phân loại"; gõ lỗi chưa có → "＋ Thêm loại lỗi" vào danh mục CHỜ DUYỆT.
    tieuDe: luu && dsLoi ? <TieuDeLoi t={t} dsLoi={dsLoi} /> : (F('loi').hien(t) ?? 'Chưa phân loại'),
    thuocTinh: <ThuocTinh key={t.ticket_code} t={t} nhanVien={nhanVien} loai={loai} luu={luu} ttDs={ttDs} suaTT={sua} thuTuCot={thuTuCot} anCot={anCot} />,
    co: <MayCanhMa t={t} suaMay={suaMay} />,
    coTruoc: true,
    thaoTac: quanLyCot && <TuyChinhThuocTinh thuTuCot={thuTuCot} anCot={anCot} quanLyCot={quanLyCot} />,
    tab: {
      // Bỏ tab Tổng quan (CEO 07/12 ở trang khách, 08/12 ở /ticket) — URL cũ `xem_tab=tong` → Lần lỗi.
      value: tab === 'tong' ? 'lan' : tab,
      onDoi: (v) => onTab(v as TabXem),
      ds: [
        // Ticket thật: đọc DB (the-tab.tsx); ticket Demo (bộ nhớ): khối Demo bên dưới. /ticket: thẻ máy (ngày lắp · bảo hành)
        // đứng đầu tab; trang khách không cần (thẻ máy nằm ngay trên trang). Nhật ký · Ticket khác lấy từ hồ sơ khách.
        {
          gt: 'lan',
          nhan: 'Lần lỗi',
          icon: <Wrench aria-hidden="true" />,
          noiDung: trongKhach ? lanLoi : <MayVaLanLoi key={t.ticket_code} t={t}>{lanLoi}</MayVaLanLoi>,
        },
        {
          gt: 'nk',
          nhan: 'Nhật ký',
          icon: <ChatText aria-hidden="true" />,
          noiDung: (
            <NhatKyHoSo key={t.ticket_code} t={t} sanCo={hoSo} choGhi={sua || demo} thay={demo ? <NhatKy t={t} /> : <NhatKyThat t={t} choGhi={!!luu} />} />
          ),
        },
        { gt: 'vt', nhan: 'Vật tư', icon: <Package aria-hidden="true" />, noiDung: demo ? <VatTu t={t} /> : <VatTuThat key={t.ticket_code} t={t} /> },
        {
          gt: 'khac',
          nhan: 'Ticket khác',
          icon: <IconTicket aria-hidden="true" />,
          noiDung: (
            <TicketKhacHoSo
              key={t.ticket_code}
              t={t}
              sanCo={hoSo}
              sua={sua ? { ttDs } : null}
              moDuoc={moDuoc}
              onMo={onMo}
              thay={demo ? <TicketKhac t={t} rows={rows} moDuoc={moDuoc} onMo={onMo} /> : <TicketKhacThat t={t} moDuoc={moDuoc} onMo={onMo} />}
            />
          ),
        },
      ],
    },
    // ⤢ Mở toàn trang = HỒ SƠ KHÁCH, ticket này mở sẵn tới lần lỗi (CEO 27/11 "view full ở đây là coi như view full một KH
    // luôn"). Ticket chưa gắn khách → trang chi tiết ticket như cũ.
    moTrang: t.customer_id ? duongHoSoKhach(t.customer_id, t.ticket_code) : chiTiet,
    // Bỏ khối "Việc đã gắn" + nút "Gắn việc" ở thẻ (CEO 08/12 gạch) — việc sẽ nối qua Phụ trách / Kỹ thuật (chờ chốt).
  }
}

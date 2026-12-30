'use client'

// Thẻ Xem nhanh của danh sách ticket F (/ticket) theo bố cục panel bản ghi của Twenty (CEO duyệt 26/11 "Duyệt, dựng đi"):
// đầu thẻ mã + khách (+ Khẩn) · hàng tab line có icon (gom "+N Thêm") · Tổng quan = các nhóm trường gập/mở, dòng icon +
// nhãn + giá trị, trống hiện tên trường mờ · thanh thao tác dính đáy (⋮ + Hẹn KTV). Học BỐ CỤC + HÀNH VI, giao diện là DS
// (XemNhanh `tab`/`chan`/`co`, Tabs line `thuGon`, Accordion, PropertyList `trong`). Chưa gọi mutation — nối ở bước 4
// (docs/rework/2026-11-26-ticket-f-dung-that.md).
import Link from 'next/link'
import {
  CalendarCheck,
  ChatText,
  Eye,
  NotePencil,
  Package,
  Plus,
  Ticket as IconTicket,
  User,
  Wrench,
  AddressBook,
} from '@phosphor-icons/react/ssr'
import { useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { cat, nguoi } from '@/components/ui/inline-edit-styles'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { OSuaChon, OSuaHan, OSuaNguoi } from '@/components/ui/inline-edit'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ngayCuaLan } from '@/lib/loi/ngayTicket'
import { dsChoChon, type NguoiDs } from '@/lib/loi/nguoiTicket'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { xnNhanMa } from '@/components/ui/data-view-styles'
import { DongCot, ThuocTinhCot, TuyChinhCot, type QuanLyCot } from '@/components/ui/thuoc-tinh-cot'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'
import { Timeline, type MucTimeline } from '@/components/ui/timeline'
import type { XemNhanh } from '@/components/ui/xem-nhanh'
import { chuaLuu, laDemo, mayLoi, mucLoai, tenKhach, type DuLieuTicket } from './chung'
import { LanLoiThat, NhatKyThat, TicketKhacThat, VatTuThat } from './the-tab'
import { MayVaLanLoi, NhatKyDemo, TicketKhacHoSo } from './the-tab-ho-so'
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
/**
 * Ngày khách báo lần 1 (tickets.ngay_bao, CEO 18/12 "Thêm Ngày khách báo") — chỉ trang chi tiết ticket nạp (v_tickets chưa có cột).
 * `value` null = chưa đặt → hiện ngày tạo; `onLuu` null = chỉ đọc; `onLuu(null)` = bỏ, quay về ngày tạo.
 */
/** CS theo dõi (tickets.cs_theo_doi lưu TÊN; `ds` = cs_theo_doi_ds) — như `NgayBao`, chỉ trang chi tiết ticket nạp. */
export type CsTheoDoi = { ten: string | null; ds: NguoiDs[]; onLuu: ((id: string | null) => Promise<void>) | null }
/** Ghi chú tự do (tickets.note, 26/11: thông tin chưa có ô riêng, bot đọc) — như `NgayBao`; `onLuu` null = chỉ đọc. */
export type GhiChu = { value: string | null; onLuu: ((v: string) => Promise<void>) | null }
export type NgayBao = { value: string | null; onLuu: ((ngay: string | null) => Promise<void>) | null }

/** Tab của thẻ — `xem_tab` trên URL (mặc định `tong` không ghi). */
export const TAB_XEM = ['tong', 'lan', 'nk', 'vt', 'khac'] as const
export type TabXem = (typeof TAB_XEM)[number]


const F = (id: string) => truong(SO_TRUONG_F, id)
/** Thứ tự + cột ẩn MẶC ĐỊNH của bảng ticket (= sổ trường) — khi không có bảng (panel trang khách). */
const THU_TU_MAC_DINH = COT_F.map((c) => c.id)
const AN_MAC_DINH = COT_F.filter((c) => c.anMacDinh).map((c) => c.id)
/** Cột bảng kèm icon của sổ trường — nhãn dòng thuộc tính ở panel. */
const COT_PANEL = COT_F.map((c) => {
  const I = F(c.id).icon
  return { ...c, icon: I && <I aria-hidden="true" /> }
})
const BO_QUA = ['ma', 'may', 'loi']

/**
 * Giá trị CHỈ ĐỌC cùng dáng ô sửa (OSuaNguoi/OSuaChon): avatar chữ đầu (người) hoặc icon trong vòng cỡ avatar (Loại) + tên; bên gọi bỏ qua khi trống để PropertyRow hiện "Chưa có" —
 * panel ticket trang khách không sửa người/loại vẫn hiện như bảng (CEO 07/12 "format các trường… như ảnh tôi gửi").
 */
export function ChiDoc({ ten, icon, href }: { ten: string; icon?: ReactNode; href?: string }) {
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

/** Ô ghi chú nhiều dòng, như "Khách báo" / "Xử lý" của thẻ lần lỗi: Enter xuống dòng, rời ô mới lưu; lưu hỏng → giữ chữ đang gõ. Dài hơn 3 dòng → thu còn 3 dòng mờ dần, bấm vào mới bung hết (không đẩy hàng tab xuống). */
function OGhiChu({ ma, value, onLuu }: { ma: string; value: string; onLuu: GhiChu['onLuu'] }) {
  const [chu, setChu] = useState(value)
  const daLuu = useRef(value)
  const roi = async () => {
    if (!onLuu || chu.trim() === daLuu.current.trim()) return
    try {
      await onLuu(chu)
      daLuu.current = chu
    } catch (e) {
      thongBao.loi(`${ma}: chưa lưu được ghi chú. ${e instanceof Error ? e.message : ''}`)
    }
  }
  const dai = chu.split('\n').length > 3 || chu.length > 240
  return (
    <Textarea
      variant="tran"
      className="py-1.5 data-dai:not-focus:max-h-18 data-dai:not-focus:cursor-pointer data-dai:not-focus:[mask-image:linear-gradient(#000_50%,transparent)]"
      data-dai={dai || undefined}
      readOnly={!onLuu}
      aria-label={`Ghi chú ${ma}`}
      placeholder="Thông tin chưa có ô riêng…"
      value={chu}
      onChange={(e) => setChu(e.target.value)}
      onBlur={() => void roi()}
    />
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
  ngayBao,
  ghiChu,
  csTheoDoi,
}: {
  t: DongF
  nhanVien: NhanVien
  ngayBao?: NgayBao
  ghiChu?: GhiChu
  csTheoDoi?: CsTheoDoi
  loai: NhanVien
  luu: Luu
  ttDs?: OptionTT[]
  suaTT?: boolean
  /** Thứ tự cột của BẢNG đang xem (useCotBang `thuTu`); không có → thứ tự mặc định của sổ trường. */
  thuTuCot?: readonly string[]
  /** Cột đang ẩn ở bảng → xếp SAU các cột đang hiện (như "thuộc tính ẩn" của Notion). */
  anCot?: readonly string[]
}) {
  const ic = (I: typeof User) => <I aria-hidden="true" />
  // Mỗi CỘT của bảng ticket = một dòng "nhãn mờ + giá trị" (CEO 07/12, học Notion: thuộc tính = cột của bảng; tab = thứ liên quan
  // tới ticket). Mã nằm ở nhãn trên tiêu đề nên không lặp; Khẩn không phải cột (chip cạnh tên khách / mã đỏ) nên không có dòng.
  const dong: Record<string, ReactNode> = {
    // Như ô bảng (TrangThaiTicket.tsx): md = option kiểu Notion, lưu doiTrangThai; st = 3 trạng thái cũ, lưu updateTicket.
    tt: suaTT ? <OTrangThai t={t} ds={ttDs} /> : <ChipTT t={t} ds={ttDs} />,
    cs: (
      luu ? (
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
      )
    ),
    // Loại sửa tại chỗ như ô bảng (CEO 27/11 "không chỉnh được loại").
    loai: (
      luu && loai.length > 0 ? (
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
      )
    ),
    // Khách = trường LIÊN KẾT (CEO 07/12 "logic notion cũng đang nối thông tin như vậy"): bấm mở hồ sơ khách. Ticket chưa gắn khách
    // → tên chữ thường.
    khach: (
      t.customer_id ? (
        <ChiDoc ten={tenKhach(t)} icon={<AddressBook />} href={duongHoSoKhach(t.customer_id)} />
      ) : (
        tenKhach(t) && <ChiDoc ten={tenKhach(t)} icon={<AddressBook />} />
      )
    ),
    // Bảo hành = trạng thái chỉ đọc → chữ thường như "DN810", không mờ (CEO 08/12).
    bh: t.serial && <ChuBaoHanh t={t} dam />,
  }
  // Kỹ thuật chưa là cột của bảng → đứng NGAY SAU Phụ trách (CEO 27/11: hai ô người liền nhau).
  const kyThuat = (
    <DongCot cot={{ ten: 'Kỹ thuật', icon: ic(Wrench) }}>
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
    </DongCot>
  )
  // Người đang gán đã rời danh sách → giữ tên (value = tên), chỉ chọn được người đang dùng.
  const cs = csTheoDoi && { ...csTheoDoi, id: csTheoDoi.ds.find((x) => x.ten === csTheoDoi.ten)?.id ?? csTheoDoi.ten }
  const theoDoi = cs && (
    <DongCot cot={{ ten: 'CS theo dõi', icon: ic(Eye) }}>
      {cs.onLuu ? (
        <OSuaNguoi
          ma={t.ticket_code}
          truong="CS theo dõi"
          value={cs.id}
          mucDangChon={cs.id ? { gt: cs.id, nhan: cs.ten! } : undefined}
          options={dsChoChon(cs.ds, cs.id).map((x) => ({ gt: x.id, nhan: x.ten, anMa: true }))}
          chuaGiao="Chưa có"
          onLuu={cs.onLuu}
        />
      ) : (
        cs.ten && <ChiDoc ten={cs.ten} />
      )}
    </DongCot>
  )
  // Ngày khách báo THAY dòng Ngày tạo (CEO 18/12 "bỏ phần ngày tạo đi, nó chính là ngày khách báo"): cùng chỗ, chưa đặt →
  // ngày tạo. Chỉ trang chi tiết (có `ngayBao`); bảng + panel khác vẫn là Ngày tạo.
  const ngay = ngayBao && ngayCuaLan(ngayBao.value, t.created_at)
  if (ngayBao && ngay)
    dong.tao = ngayBao.onLuu ? (
        <OSuaHan
          ma={t.ticket_code}
          truong="ngày khách báo"
          value={ngay}
          hien={(v) => hienNgay(v.slice(0, 10))}
          onLuu={(v) => ngayBao.onLuu!(v.slice(0, 10))}
          onXoa={ngayBao.value ? () => ngayBao.onLuu!(null) : undefined}
        />
      ) : (
        hienNgay(ngay)
      )
  // Ghi chú không phải cột bảng → dòng cuối; trống thì gập cùng các thuộc tính ẩn, có chữ thì hiện sẵn.
  if (ghiChu)
    dong.ghi_chu = (ghiChu.onLuu || ghiChu.value) && <OGhiChu ma={t.ticket_code} value={ghiChu.value ?? ''} onLuu={ghiChu.onLuu} />
  const cotBang = ngayBao ? COT_PANEL.map((c) => (c.id === 'tao' ? { ...c, ten: 'Ngày khách báo', icon: ic(CalendarCheck) } : c)) : COT_PANEL
  const cot = ghiChu ? [...cotBang, { id: 'ghi_chu', ten: 'Ghi chú', kieu: 'thuong' as const, icon: ic(NotePencil) }] : cotBang
  // THỨ TỰ = thứ tự cột của bảng (CEO 07/12): bỏ Mã + Máy (đã ở nhãn trên tiêu đề — `MayCanhMa`) và Loại lỗi (= tiêu đề —
  // CEO 08/12 "Trùng. Trường đó là trường chính đã nằm ở tiêu đề"). Kỹ thuật chưa là cột → đứng NGAY SAU Phụ trách.
  return (
    <ThuocTinhCot cot={cot} thuTu={ghiChu ? [...thuTuCot, 'ghi_chu'] : thuTuCot} an={ghiChu && !ghiChu.value ? [...anCot, 'ghi_chu'] : anCot} boQua={BO_QUA} o={(id) => (id in dong ? dong[id] : giaTri(F(id), t))} sau={{ cs: <>{kyThuat}{theoDoi}</> }} />
  )
}

export type { QuanLyCot }

/** "Tuỳ chỉnh" ở mép phải đầu thẻ (CEO 07/12): DS `TuyChinhCot` trên cột bảng ticket. */
export function TuyChinhThuocTinh({ thuTuCot = THU_TU_MAC_DINH, anCot = AN_MAC_DINH, quanLyCot }: { thuTuCot?: readonly string[]; anCot?: readonly string[]; quanLyCot: QuanLyCot }) {
  return <TuyChinhCot cot={COT_F} thuTu={thuTuCot} an={anCot} quanLyCot={quanLyCot} />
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
 * Ticket khác cùng khách / cùng máy — trong dữ liệu đang tải (trang hiện tại).
 */
function TicketKhac({ t, rows, moDuoc, onMo }: { t: DongF; rows: DongF[]; moDuoc: (ma: string) => boolean; onMo: (ma: string) => void }) {
  const ds = rows.filter(
    (x) => x.ticket_code !== t.ticket_code && ((t.customer_id && x.customer_id === t.customer_id) || (t.serial && x.serial === t.serial)),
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
                <span className="tabular-nums">Tạo {hienNgay(x.created_at)}</span> · {t.serial && x.serial === t.serial ? 'Cùng máy' : 'Cùng khách'}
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
              <Link href={`/ticket/${encodeURIComponent(x.ticket_code)}`}>{nd}</Link>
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
  ngayBao,
  ghiChu,
  csTheoDoi,
}: {
  t: DongF
  csTheoDoi?: CsTheoDoi
  ghiChu?: GhiChu
  /** Trang chi tiết ticket: dòng Ngày khách báo (xem `NgayBao`). */
  ngayBao?: NgayBao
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
  const chiTiet = `/ticket/${encodeURIComponent(t.ticket_code)}`
  const sua = suaTT ?? !!luu
  const lanLoi = demo ? <LanLoi key={t.ticket_code} t={t} /> : <LanLoiThat key={t.ticket_code} t={t} ngayBao={ngayBao?.value} />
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
    thuocTinh: <ThuocTinh key={t.ticket_code} t={t} nhanVien={nhanVien} ngayBao={ngayBao} ghiChu={ghiChu} csTheoDoi={csTheoDoi} loai={loai} luu={luu} ttDs={ttDs} suaTT={sua} thuTuCot={thuTuCot} anCot={anCot} />,
    co: <MayCanhMa t={t} suaMay={suaMay} />,
    coTruoc: true,
    thaoTac: quanLyCot && <TuyChinhThuocTinh thuTuCot={thuTuCot} anCot={anCot} quanLyCot={quanLyCot} />,
    tab: {
      // Tab con dạng pill (CEO 10/12 "phân tách với detail KH chính") — cả panel lẫn trang ticket.
      kieu: 'pill',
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
          noiDung: demo ? (
            <NhatKyDemo key={t.ticket_code} t={t} sanCo={hoSo} thay={<NhatKy t={t} />} />
          ) : (
            <NhatKyThat key={t.ticket_code} t={t} choGhi={sua} />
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
    // ⤢ Mở toàn trang = TRANG CHI TIẾT ticket (CEO 09/12 "cho vào trang chi tiết của ticket" — thay hồ sơ khách của 27/11).
    moTrang: chiTiet,
    // Bỏ khối "Việc đã gắn" + nút "Gắn việc" ở thẻ (CEO 08/12 gạch) — việc sẽ nối qua Phụ trách / Kỹ thuật (chờ chốt).
  }
}

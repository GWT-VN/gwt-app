'use client'

// Thẻ Nhật ký của hồ sơ khách (tab Tổng quan) = phương án B của prototype nhật ký khách (CEO 03/12 chốt B; prototype đã xoá 08/12, còn trong lịch sử git):
// nhóm "Đã ghim" ở đầu · còn lại nhóm theo THÁNG, mới → cũ. Bỏ hàng segment lọc theo loại (CEO 03/12 "bỏ segment ở phần nhật ký").
// Nguồn dữ liệu + cách ghép mốc giữ như `NhatKy`/`HoatDong` cũ của HoSoKhach: ghi chú + ticket tạo + máy lắp + bảo trì xong.
// CEO 07/12 "Detail KH nên là khởi nguồn": ghi chú ticket (`ticket_note`) gộp vào đây, gắn mã; tab Nhật ký của chi tiết ticket
// = CHÍNH nhật ký này lọc theo ticket (`ticket`), ghi chú gõ ở đó lưu vào `ticket_note`.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChatCircleDots, Drop, NotePencil, Plus, PushPin, Sparkle, Ticket as TicketIcon, Wrench, X } from '@phosphor-icons/react/ssr'
import { addTicketNote, type Ticket } from '@/app/actions'
import { isoNgay } from '@/bang/ngay'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { Button } from '@/components/ui/button'
import { Composer } from '@/components/ui/composer'
import { DatePicker } from '@/components/ui/date-picker'
import { timelineList } from '@/components/ui/detail-styles'
import { TheGap } from '@/components/ui/the-gap'
import { TimeInput } from '@/components/ui/time-input'
import { TimelineDay, TimelineItem } from '@/components/ui/timeline'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ghepIso, hienNgayGioGon } from '@/lib/gio'
import { maMayNgan } from '@/lib/may/ten-ngan'
import { thongBao } from '@/components/ui/sonner'
import type { BaoTriHoSo, GhiChuKH, MayHoSo } from './HoSoKhach'
import type { GhiChuTicket } from './ho-so-nguon'

/** `ngay` = ngày VN (YYYY-MM-DD) để sắp + nhóm tháng; `luc` chỉ có khi nguồn có giờ (lắp máy / bảo trì chỉ có ngày). */
/** `viec` = nội dung mốc (đứng TRƯỚC, đậm) · `ai` = người làm, để sau cùng giờ (CEO 04/12); không có người thì bỏ trống. */
type SuKien = {
  id: string
  ngay: string
  luc?: string
  ai?: string
  viec: string
  icon: ReactNode
  color?: 'info'
  noiDung?: string
  ticket?: string
}

const ngayVN = (luc: string) => ngayVNHomNay(new Date(luc))

/** Ghi chú → mục: icon + chữ nói NGUỒN (gõ tay · AI tóm tắt · Pancake). */
const suKienGhiChu = (g: GhiChuKH): SuKien => ({
  id: `g-${g.id}`,
  ngay: ngayVN(g.luc),
  luc: g.luc,
  // Người làm chỉ là tên nguồn "Pancake" (đã nằm trong nội dung) → bỏ, khỏi lặp; tên người thật thì giữ.
  ai: g.nguon === 'pancake' && g.ai === 'Pancake' ? undefined : g.ai,
  viec:
    g.nguon === 'ai'
      ? `Tóm tắt hội thoại Pancake${g.tuDau ? ` · ${g.tuDau}` : ''}`
      : g.nguon === 'pancake'
        ? 'Nhắn qua Pancake'
        : 'Ghi chú',
  icon: g.nguon === 'ai' ? <Sparkle /> : g.nguon === 'pancake' ? <ChatCircleDots /> : <NotePencil />,
  color: g.nguon === 'pancake' ? 'info' : undefined,
  noiDung: g.noiDung,
})

/** Ghi chú ticket → mục gắn mã (`trongTicket` = đang lọc theo chính ticket đó → khỏi lặp mã). */
const suKienGhiChuTicket = (g: GhiChuTicket, trongTicket: boolean): SuKien => ({
  id: `gt-${g.id}`,
  ngay: ngayVN(g.luc),
  luc: g.luc,
  ai: g.ai,
  viec: trongTicket ? 'Ghi chú' : `Ghi chú · ${g.ticketCode}`,
  icon: <NotePencil />,
  noiDung: g.noiDung,
  ticket: g.ticketCode,
})

/** Gộp mọi mốc, MỚI → CŨ (ngày rồi giờ). `ticket` = chỉ mốc của ticket đó (tạo ticket + ghi chú ticket). */
function ghepMoc(
  tickets: Ticket[],
  may: MayHoSo[],
  baoTri: BaoTriHoSo[],
  ghiChu: GhiChuKH[],
  ghiChuTicket: GhiChuTicket[],
  ticket?: string,
): SuKien[] {
  const ds: SuKien[] = [
    ...ghiChuTicket.map((g) => suKienGhiChuTicket(g, !!ticket)),
    ...ghiChu.map(suKienGhiChu),
    ...tickets.map((t): SuKien => ({
      id: `t-${t.ticket_code}`,
      ngay: ngayVN(t.created_at),
      luc: t.created_at,
      ai: t.cs_ten ?? 'CSKH',
      viec: `Tạo ticket ${t.ticket_code}${t.ticket_type ? ` · ${t.ticket_type}` : ''}`,
      icon: <TicketIcon />,
      ticket: t.ticket_code,
    })),
    ...may.flatMap((m): SuKien[] =>
      m.install_date
        ? [
            {
              id: `m-${m.serial}`,
              ngay: m.install_date.slice(0, 10),
              viec: `Lắp máy ${maMayNgan(m)} · ${m.serial}`,
              icon: <Wrench />,
            },
          ]
        : [],
    ),
    ...baoTri.flatMap((v): SuKien[] =>
      v.xong
        ? [
            {
              id: `b-${v.id}`,
              ngay: v.xong.slice(0, 10),
              viec: `Bảo trì lần ${v.lan ?? '?'}${v.boMay ? ` · ${v.boMay}` : ''}`,
              icon: <Drop />,
            },
          ]
        : [],
    ),
  ]
  return (ticket ? ds.filter((s) => s.ticket === ticket) : ds).sort(
    (a, b) => b.ngay.localeCompare(a.ngay) || (b.luc ?? '').localeCompare(a.luc ?? ''),
  )
}

/** Phần sau nội dung: "CSKH · 03/12 09:20" — nhóm theo tháng/ghim nên phải có NGÀY, không chỉ giờ. */
const AiLuc = ({ s }: { s: SuKien }) => (
  <>
    {s.ai && (
      <>
        {s.ai}
        <span aria-hidden="true" className="mx-1.5">
          ·
        </span>
      </>
    )}
    <time dateTime={s.luc ?? s.ngay}>{s.luc ? hienNgayGioGon(s.luc) : hienNgay(s.ngay)}</time>
  </>
)

/**
 * ponytail: ghi chú mức KHÁCH chưa có nơi lưu — gõ ở thẻ khách và trạng thái GHIM chỉ giữ trong bộ nhớ trang (tải lại là mất);
 * nối bảng ghi chú khách (Masterdata, kèm cột ghim) cùng đợt gộp khách. Ghi chú gõ trong tab ticket (`ticket`, không demo) lưu
 * thật vào `ticket_note`.
 * - `ticket`: chế độ TAB của chi tiết ticket — chỉ mốc của ticket đó, không đầu thẻ (tab đã nói "Nhật ký").
 * - `choGhi` = false → ẩn nút "Thêm nhật ký" (không quyền sửa ticket).
 */
export function NhatKyKhach({
  tickets,
  may,
  baoTri,
  ghiChu,
  ghiChuTicket = [],
  ticket,
  demo = true,
  choGhi = true,
  onDaGhi,
}: {
  tickets: Ticket[]
  may: MayHoSo[]
  baoTri: BaoTriHoSo[]
  ghiChu: GhiChuKH[]
  ghiChuTicket?: GhiChuTicket[]
  ticket?: string
  /** Khách demo: ghi chú ticket chỉ giữ trên trang (không gọi DB). */
  demo?: boolean
  choGhi?: boolean
  /** Đã lưu một ghi chú ticket vào DB (bộ nhớ đệm hồ sơ phía gọi cần đọc lại). */
  onDaGhi?: () => void
}) {
  const [moi, setMoi] = useState<GhiChuKH[]>([])
  const [moiTk, setMoiTk] = useState<GhiChuTicket[]>([])
  const [ghim, setGhim] = useState<ReadonlySet<string>>(new Set())
  // Thời điểm ghi chú (CEO 03/12): DatePicker (không quá hôm nay) + TimeInput. Cả hai trống = lúc gửi; chỉ ngày = lưu chỉ ngày;
  // chỉ giờ = hôm nay lúc đó. Ô viết ẩn sau nút "Thêm nhật ký"; mở → con trỏ vào ô viết, gửi xong gập + để trống lại.
  const [ngay, setNgay] = useState<string | null>(null)
  const [gio, setGio] = useState<string | null>(null)
  // Tab ticket: ô viết MỞ SẴN, không nút bật/tắt (CEO 07/12 "cho form nhật ký mở sẵn luôn").
  const [viet, setViet] = useState(!!ticket)
  const vungViet = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Chỉ khi NGƯỜI DÙNG bấm mở (thẻ khách) — mở sẵn ở tab ticket không cướp focus lúc đổi tab.
    if (viet && !ticket) vungViet.current?.querySelector('textarea')?.focus()
  }, [viet, ticket])

  // Chế độ ticket: không hiện ghi chú mức khách (gõ ở thẻ khách) — ghepMoc lọc theo `ticket`.
  const ds = ghepMoc(tickets, may, baoTri, [...ghiChu, ...moi], [...ghiChuTicket, ...moiTk], ticket)
  const daGhim = ds.filter((s) => ghim.has(s.id))
  const thang: { gt: string; ds: SuKien[] }[] = []
  for (const s of ds.filter((x) => !ghim.has(x.id))) {
    const t = s.ngay.slice(0, 7)
    if (thang.at(-1)?.gt !== t) thang.push({ gt: t, ds: [] })
    thang.at(-1)!.ds.push(s)
  }
  const doiGhim = (id: string) =>
    setGhim((cu) => {
      const m = new Set(cu)
      if (!m.delete(id)) m.add(id)
      return m
    })

  const muc = (s: SuKien) => (
    // Khe đậm đầu dòng của TimelineItem (`ai`) nhận NỘI DUNG mốc; người làm + giờ dồn sang khe mờ `loai` (CEO 04/12).
    <TimelineItem key={s.id} ai={s.viec} loai={<AiLuc s={s} />} icon={s.icon} color={s.color}>
      {s.noiDung && (
        <div className="flex items-start gap-2 border-none border-current">
          <p className="m-0 min-w-0 flex-1 whitespace-pre-line">{s.noiDung}</p>
          {/* DS THIẾU: TimelineItem chưa có khe thao tác → nút ghim đặt trong khung ghi chú, toả ra ngoài (âm lề) để dòng chữ đầu
              không bị đẩy cao. */}
          <Button
            variant="ghost"
            size="icon-xs"
            className="-my-0.5 -mr-1.5"
            aria-pressed={ghim.has(s.id)}
            aria-label={ghim.has(s.id) ? 'Bỏ ghim' : 'Ghim lên đầu'}
            onClick={() => doiGhim(s.id)}
          >
            <PushPin weight={ghim.has(s.id) ? 'fill' : 'regular'} />
          </Button>
        </div>
      )}
    </TimelineItem>
  )

  const gui = async (noiDung: string) => {
    const luc = ngay || gio ? ghepIso(ngay ?? isoNgay(new Date()), gio) : new Date().toISOString()
    if (ticket && !demo) {
      const r = await addTicketNote(ticket, noiDung, luc)
      // Lỗi → Composer GIỮ chữ để gửi lại (Promise reject).
      if (!r.ok) {
        thongBao.loi(`${ticket}: chưa ghi được — ${r.error}`)
        throw new Error(r.error)
      }
      onDaGhi?.()
    }
    if (ticket) setMoiTk((d) => [...d, { id: `moi-${d.length}`, ticketCode: ticket, ai: 'Bạn', luc, noiDung }])
    else setMoi((d) => [...d, { id: `moi-${d.length}`, nguon: 'tay', ai: 'Bạn', luc, noiDung }])
    setNgay(null)
    setGio(null)
    if (!ticket) setViet(false)
  }

  const nut = choGhi && (
    // Nút có viền, bo 8 (CEO 03/12 "radius 8, không dùng flat").
    <Button
      type="button"
      variant="outline"
      shape="rounded"
      size="xs"
      className="rounded-(--radius-md)"
      aria-expanded={viet}
      onClick={() => setViet((v) => !v)}
    >
      {/* Ô viết đang mở → nút thành "Đóng" (CEO 04/12 "khi bật ra chỗ nào phải hiện thành nút đóng lại"). */}
      {viet ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
      {viet ? 'Đóng' : 'Thêm nhật ký'}
    </Button>
  )

  const than = (
    <div className="flex flex-col gap-4 border-none border-current">
      {/* Tab ticket: không đầu thẻ, ô viết mở sẵn đầu thân (có quyền ghi); thẻ khách: mở bằng nút ở đầu thẻ. */}
      {(ticket ? choGhi : viet) && (
        <div ref={vungViet} className="flex flex-col gap-2 border-none border-current">
          <Composer
            tep={false}
            placeholder={
              ticket ? `Ghi chú cho ${ticket}: gọi khách, kỹ thuật báo gì, hẹn gì…` : 'Ghi chú về khách: gọi điện, khách nói gì, hẹn gì…'
            }
            onGui={gui}
          />
          <div className="flex items-center gap-2 border-none border-current">
            <div className="min-w-0 flex-1 border-none border-current">
              <DatePicker
                value={ngay}
                onValueChange={setNgay}
                max={isoNgay(new Date())}
                placeholder="dd/mm/yyyy"
                aria-label="Ngày của ghi chú"
              />
            </div>
            <div className="w-28 shrink-0 border-none border-current">
              <TimeInput value={gio} onValueChange={setGio} aria-label="Giờ của ghi chú" />
            </div>
          </div>
        </div>
      )}
      {ds.length === 0 ? (
        <p className="m-0 text-muted-foreground">Chưa có hoạt động</p>
      ) : (
        <ol className={timelineList} aria-label={ticket ? `Nhật ký ${ticket}` : 'Nhật ký'}>
          {daGhim.length > 0 && [<TimelineDay key="ghim">Đã ghim</TimelineDay>, ...daGhim.map(muc)]}
          {thang.flatMap((g) => [
            <TimelineDay key={g.gt}>{`Tháng ${g.gt.slice(5, 7)}/${g.gt.slice(0, 4)}`}</TimelineDay>,
            ...g.ds.map(muc),
          ])}
        </ol>
      )}
    </div>
  )
  if (ticket) return than
  return (
    <TheGap coDinh tieuDe="Nhật ký" data-module="nhat-ky" ke thaoTac={nut}>
      {than}
    </TheGap>
  )
}

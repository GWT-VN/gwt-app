'use client'

/**
 * PROTOTYPE vứt đi (03/12) — 4 phương án tab Ticket của hồ sơ khách (CEO 03/12 "chi tiết nhiều chữ"), theo nghiên cứu
 * docs/rework/2026-12-03-nghien-cuu-ticket-trong-ho-so-khach.md mục 2 (M1–M4). Chọn bằng `?variant=` (ThanhPhuongAn).
 * - `bang` M1: bảng phẳng, bấm dòng → bung các lần lỗi (mỗi lần 1 dòng) + 1 hàng nút.
 * - `cay` M2: cùng bảng, lần lỗi là HÀNG CON thụt lề; mở được nhiều ticket (`?ticket=A,B`).
 * - `mo-tren` M3: đang mở trên, "Đã xử lý · Đã huỷ" gập thành một dòng.
 * - `theo-may` M4: bảng máy (khuôn TabMay), bung máy → Lịch sử (Timeline) trộn ticket · lần lỗi · bảo trì · lắp đặt.
 * Khuôn bảng + dòng mở = dong-mo-rong.tsx (cùng tab Máy / Đơn hàng).
 */
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { CaretDown, Drop, Plus, Ticket as TicketIcon, WarningCircle, Wrench } from '@phosphor-icons/react/ssr'
import type { Ticket } from '@/app/actions'
import { ChipTT } from '@/components/ticket/TrangThaiTicket'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/count'
import { propsEmpty, propsTitle, timelineList } from '@/components/ui/detail-styles'
import { EmptyState } from '@/components/ui/empty-state'
import { nutMoTen } from '@/components/ui/list-view-styles'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { TheGap } from '@/components/ui/the-gap'
import { TimelineItem } from '@/components/ui/timeline'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { gomTicketTheoMay, type DongLoiMay } from '@/lib/khach/thong-ke-loi'
import { maMayNgan } from '@/lib/may/ten-ngan'
import { cn } from '@/lib/utils'
import { AN_HEP, AN_RAT_HEP, BangMoRong, CUOI, DAU, DauCotMo, DongMoRong } from './dong-mo-rong'
import type { BaoTriHoSo, MayHoSo } from './HoSoKhach'
import { baoTriCuaMay, ChoSerial } from './TabMay'

export const PA_TICKET_LAN5 = [
  { ma: 'bang', ten: 'M1 · Bảng + bung lần lỗi' },
  { ma: 'cay', ten: 'M2 · Bảng cây (lần lỗi là hàng con)' },
  { ma: 'mo-tren', ten: 'M3 · Đang mở trên, lịch sử gập' },
  { ma: 'theo-may', ten: 'M4 · Lịch sử dịch vụ theo máy' },
] as const
export type PaLan5 = (typeof PA_TICKET_LAN5)[number]['ma']
export const laPaLan5 = (v: string | null): v is PaLan5 => PA_TICKET_LAN5.some((p) => p.ma === v)

/** Một lần lỗi — một dòng. */
export type LanDong = { so: number; ngay: string; khach: string | null; xuLy: string | null; nguoi: string | null; tt: string }

const ttTicket = (t: Pick<Ticket, 'state' | 'last_note'>) =>
  t.state === 'Done' ? 'đã xử lý' : t.state === 'Cancel' ? 'đã huỷ' : t.last_note ? 'đang xử lý' : 'chờ xử lý'
const congNgay = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString()
// Khách demo: thêm lần lỗi MẪU để thấy ticket nhiều lần (ngày = ngày tạo ticket + n). [sau n ngày, khách báo, xử lý, người, trạng thái]
const LAN_DEMO: Record<string, [number, string, string | null, string, string][]> = {
  'DEMO-1002': [
    [0, 'Không ra nước nóng', 'Reset bo, chạy lại bình thường', 'CS Demo Mai', 'đã xử lý'],
    [1, 'Lại không ra nước nóng sau 1 ngày', 'Hẹn KT qua thay rơ-le nhiệt', 'KT Demo Hùng', 'đã xử lý'],
    [2, 'Nước nóng chỉ ấm, không sôi', null, 'CS Demo Mai', 'chờ xử lý'],
  ],
  'DEMO-1031': [
    [0, 'Áp yếu, chảy nhỏ giọt', 'Súc rửa lõi PP', 'KT Demo Nam', 'đã xử lý'],
    [3, 'Áp yếu lại', 'Đã gọi khách, hẹn thay màng RO', 'CS Demo Mai', 'đang xử lý'],
  ],
}

/**
 * Các lần lỗi của ticket, cũ → mới. ponytail: trang chỉ có danh sách lần của ticket đang mở ở phần server dựng
 * (ChiTietTicket) → ở đây ticket thật = MỘT lần từ chính dòng ticket (mô tả · ghi chú cuối); khách demo có lần mẫu.
 * Chốt bản nào thì nạp lần lỗi thật cho cả danh sách (listLanLoi / listLanLoiMd theo khách).
 */
export function lanCuaTicket(t: Ticket, demo: boolean): LanDong[] {
  const mau = demo ? LAN_DEMO[t.ticket_code] : undefined
  if (mau) return mau.map(([n, khach, xuLy, nguoi, tt], i) => ({ so: i + 1, ngay: congNgay(t.created_at, n), khach, xuLy, nguoi, tt }))
  return [{ so: 1, ngay: t.created_at, khach: t.description, xuLy: t.last_note, nguoi: t.ky_thuat_ten ?? t.cs_ten, tt: ttTicket(t) }]
}

const noiDungLan = (l: LanDong) => `${l.khach ?? 'Chưa ghi khách báo'}${l.xuLy ? ` → ${l.xuLy}` : ''}`
const tenMayTicket = (t: Ticket) => (t.product_name ? maMayNgan(t) : 'Chưa rõ máy')
const loiCua = (t: Ticket, dongLoi: DongLoiMay[]) =>
  [...new Set(dongLoi.filter((d) => d.ticket_code === t.ticket_code).map((d) => d.loi_ten ?? d.loi_code))].join(', ') || t.ticket_type || 'Ticket'
/** Ô viên (chip trạng thái): flex → viên căn giữa hộp nội dung (như `Vien` của TabMay). */
const Vien = ({ children }: { children: ReactNode }) => <span className="flex border-none border-current">{children}</span>

type DongTk = { t: Ticket; lan: LanDong[]; cuoi: string }
const dongTk = (tickets: Ticket[], demo: boolean): DongTk[] =>
  tickets
    .map((t) => {
      const lan = lanCuaTicket(t, demo)
      return { t, lan, cuoi: lan.at(-1)!.ngay }
    })
    .sort((a, b) => b.cuoi.localeCompare(a.cuoi))

type Props = {
  pa: PaLan5
  tickets: Ticket[]
  dongLoi: DongLoiMay[]
  may: MayHoSo[]
  baoTri: BaoTriHoSo[]
  demo: boolean
  /** `?ticket=` hiện tại (HoSoKhach `q`); `cay` = nhiều mã cách dấu phẩy. */
  mo: string | null
  moTicket: (ma?: string) => void
}

export function TicketPhuongAn(p: Props) {
  if (p.pa === 'theo-may') return <TheoMay {...p} />
  if (p.pa === 'cay') return <Cay {...p} />
  return <BangTicket {...p} />
}

// ---------- M1 `bang` + M3 `mo-tren` ----------

const SO_COT = 6
const DauBang = () => (
  <TableHeader>
    <TableRow>
      <TableHead className={DAU}>Mã</TableHead>
      <TableHead className={AN_HEP}>Máy</TableHead>
      <TableHead className="w-full">Lỗi</TableHead>
      <TableHead>Trạng thái</TableHead>
      <TableHead phai className={AN_RAT_HEP}>
        Báo gần nhất
      </TableHead>
      <DauCotMo />
    </TableRow>
  </TableHeader>
)

function BangTicket({ pa, tickets, dongLoi, demo, mo: moDau, moTicket }: Props) {
  const [mo, setMo] = useState(moDau || null)
  const [moCu, setMoCu] = useState(false)
  const doi = (ma: string) => {
    const moi = mo === ma ? null : ma
    setMo(moi)
    moTicket(moi ?? '')
  }
  const ds = dongTk(tickets, demo)
  const dong = (d: DongTk) => (
    <DongMoRong
      key={d.t.ticket_code}
      mo={mo === d.t.ticket_code}
      doi={() => doi(d.t.ticket_code)}
      soCot={SO_COT}
      nut={<span className="tabular-nums">{d.t.ticket_code}</span>}
      dong={{ 'data-ticket': d.t.ticket_code }}
      chiTiet={{ 'data-chi-tiet-ticket': d.t.ticket_code }}
      o={(ke) => (
        <>
          <TableCell className={cn('whitespace-nowrap', AN_HEP, ke)}>
            <span title={d.t.product_name ?? undefined}>{tenMayTicket(d.t)}</span>
            {d.t.serial && <span className="tabular-nums text-muted-foreground"> {d.t.serial}</span>}
          </TableCell>
          <TableCell className={cn('max-w-0', ke)}>
            <span className="block truncate">{loiCua(d.t, dongLoi)}</span>
          </TableCell>
          <TableCell className={ke}>
            <Vien>
              <ChipTT t={d.t} />
            </Vien>
          </TableCell>
          <TableCell phai className={cn('whitespace-nowrap tabular-nums', AN_RAT_HEP, ke)}>
            {hienNgay(d.cuoi)}
            {d.lan.length > 1 && <span className="text-muted-foreground"> · {d.lan.length} lần</span>}
          </TableCell>
        </>
      )}
    >
      {mo === d.t.ticket_code && <ChiTietLan t={d.t} lan={d.lan} demo={demo} />}
    </DongMoRong>
  )

  if (pa === 'bang')
    return (
      <TheGap coDinh tieuDe={<>Ticket <Count so={ds.length} kieu="dong" /></>} data-module="ticket-pa" khit={ds.length > 0}>
        {ds.length === 0 ? (
          <EmptyState size="sm" tieuDe="Chưa có ticket" />
        ) : (
          <BangMoRong aria-label="Ticket của khách">
            <DauBang />
            <TableBody>{ds.map(dong)}</TableBody>
          </BangMoRong>
        )}
      </TheGap>
    )

  // M3: đang mở trên; đã xử lý + đã huỷ gập thành MỘT dòng cuối bảng (cùng bảng → cột thẳng hàng).
  // Không dùng Collapsible DS: Radix vẽ <div> — không đặt được giữa các <tr>; nút gập mang `aria-expanded` như DongMoRong.
  const dangMo = ds.filter((d) => d.t.state === 'Open')
  const daXong = ds.filter((d) => d.t.state !== 'Open')
  return (
    <TheGap coDinh tieuDe={<>Đang mở <Count so={dangMo.length} kieu="dong" /></>} data-module="ticket-pa" khit={ds.length > 0}>
      {ds.length === 0 ? (
        <EmptyState size="sm" tieuDe="Chưa có ticket" />
      ) : (
        <BangMoRong aria-label="Ticket của khách">
          <DauBang />
          <TableBody>
            {dangMo.length ? (
              dangMo.map(dong)
            ) : (
              <TableRow>
                <TableCell colSpan={SO_COT} className={cn(DAU, CUOI, propsEmpty)}>
                  Không có ticket đang mở
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {daXong.length > 0 && (
            <TableBody>
              <TableRow className="cursor-pointer" onClick={() => setMoCu((v) => !v)} data-dong-gap="">
                <TableCell colSpan={SO_COT - 1} className={DAU}>
                  <button type="button" className={cn(nutMoTen, 'text-muted-foreground')} aria-expanded={moCu}>
                    Đã xử lý · Đã huỷ <Count so={daXong.length} kieu="dong" />
                  </button>
                </TableCell>
                <TableCell className={cn('pl-0', CUOI)}>
                  <CaretDown aria-hidden="true" className={cn('block size-4 text-muted-foreground transition-transform', moCu && 'rotate-180')} />
                </TableCell>
              </TableRow>
              {moCu && daXong.map(dong)}
            </TableBody>
          )}
        </BangMoRong>
      )}
    </TheGap>
  )
}

/** Phần bung một ticket (M1/M3): các lần lỗi, mỗi lần MỘT dòng · một hàng nút. Không khối thuộc tính, không nhãn lặp. */
function ChiTietLan({ t, lan: goc, demo }: { t: Ticket; lan: LanDong[]; demo: boolean }) {
  // Prototype: "Thêm lần lỗi" chỉ thêm dòng trống trên màn (không ghi).
  const [them, setThem] = useState<LanDong[]>([])
  const lan = [...goc, ...them]
  return (
    <>
      <TableWrap vien>
        <Table variant="thuong" aria-label={`Lần lỗi của ${t.ticket_code}`}>
          <TableHeader>
            <TableRow>
              <TableHead>Ngày</TableHead>
              <TableHead className="w-full">Khách báo → xử lý</TableHead>
              <TableHead className={AN_HEP}>Người</TableHead>
              <TableHead>Trạng thái</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lan.map((l) => (
              <TableRow key={l.so} data-lan={l.so}>
                <TableCell className="whitespace-nowrap tabular-nums">{hienNgay(l.ngay)}</TableCell>
                <TableCell className="max-w-0">
                  <span className="block truncate" title={noiDungLan(l)}>
                    {noiDungLan(l)}
                  </span>
                </TableCell>
                <TableCell className={cn('whitespace-nowrap', AN_HEP)}>{l.nguoi ?? <span className={propsEmpty}>Chưa giao</span>}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{l.tt}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
      <div className="flex flex-wrap gap-2 border-none border-current">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setThem((x) => [...x, { so: goc.length + x.length + 1, ngay: new Date().toISOString(), khach: null, xuLy: null, nguoi: null, tt: 'chờ xử lý' }])}
        >
          <Plus aria-hidden="true" />
          Thêm lần lỗi
        </Button>
        <Button variant="outline" size="sm" asChild>
          {/* Khách demo: ticket demo không có trang riêng → mở bản đầy đủ ngay trong hồ sơ. */}
          <Link href={demo ? `?tab=ticket&ticket=${t.ticket_code}&variant=hien-tai` : `/ticket/${encodeURIComponent(t.ticket_code)}`} prefetch={false}>
            Mở đầy đủ
          </Link>
        </Button>
      </div>
    </>
  )
}

// ---------- M2 `cay` ----------

const SO_COT_CAY = 5
/** Thụt hàng con: đệm đầu cột (16) + một nấc 16. */
const THUT = 'pl-8'

function Cay({ tickets, dongLoi, demo, mo: moDau, moTicket }: Props) {
  const [mo, setMo] = useState<ReadonlySet<string>>(() => new Set((moDau ?? '').split(',').filter(Boolean)))
  const doi = (ma: string) => {
    const m = new Set(mo)
    if (!m.delete(ma)) m.add(ma)
    setMo(m)
    moTicket([...m].join(','))
  }
  const ds = dongTk(tickets, demo)
  return (
    <TheGap coDinh tieuDe={<>Ticket <Count so={ds.length} kieu="dong" /></>} data-module="ticket-pa" khit={ds.length > 0}>
      {ds.length === 0 ? (
        <EmptyState size="sm" tieuDe="Chưa có ticket" />
      ) : (
        // DS THIẾU: hàng con Table (expand/collapse, thụt lề, role treegrid) — dựng tạm bằng TableRow/TableCell của DS.
        <BangMoRong aria-label="Ticket và các lần lỗi">
          <TableHeader>
            <TableRow>
              <TableHead className={DAU}>Ticket</TableHead>
              <TableHead className="w-full">Nội dung</TableHead>
              <TableHead className={AN_HEP}>Người</TableHead>
              <TableHead>Trạng thái</TableHead>
              <DauCotMo />
            </TableRow>
          </TableHeader>
          <TableBody>
            {ds.map((d) => {
              const m = mo.has(d.t.ticket_code)
              const ke = m ? 'border-b-0' : undefined
              const nguoi = d.t.ky_thuat_ten ?? d.t.cs_ten
              return [
                <TableRow key={d.t.ticket_code} data-ticket={d.t.ticket_code} className="cursor-pointer" onClick={() => doi(d.t.ticket_code)}>
                  <TableCell className={cn(DAU, ke)}>
                    <button type="button" className={cn(nutMoTen, 'font-semibold tabular-nums')} aria-expanded={m}>
                      {d.t.ticket_code}
                    </button>
                  </TableCell>
                  <TableCell className={cn('max-w-0', ke)}>
                    <span className="block truncate">
                      <span title={d.t.product_name ?? undefined}>{tenMayTicket(d.t)}</span> · {loiCua(d.t, dongLoi)}
                      <span className="tabular-nums text-muted-foreground"> · {d.lan.length} lần</span>
                    </span>
                  </TableCell>
                  <TableCell className={cn('whitespace-nowrap', AN_HEP, ke)}>{nguoi ?? <span className={propsEmpty}>Chưa giao</span>}</TableCell>
                  <TableCell className={ke}>
                    <Vien>
                      <ChipTT t={d.t} />
                    </Vien>
                  </TableCell>
                  <TableCell className={cn('pl-0', CUOI, ke)}>
                    <CaretDown aria-hidden="true" className={cn('block size-4 text-muted-foreground transition-transform', m && 'rotate-180')} />
                  </TableCell>
                </TableRow>,
                ...(m
                  ? d.lan.map((l) => (
                      <TableRow key={`${d.t.ticket_code}-${l.so}`} data-lan={l.so} data-cua={d.t.ticket_code}>
                        <TableCell className={cn(THUT, 'whitespace-nowrap tabular-nums text-muted-foreground')}>{hienNgay(l.ngay)}</TableCell>
                        <TableCell className="max-w-0">
                          <span className="block truncate" title={noiDungLan(l)}>
                            {noiDungLan(l)}
                          </span>
                        </TableCell>
                        <TableCell className={cn('whitespace-nowrap', AN_HEP)}>{l.nguoi ?? <span className={propsEmpty}>Chưa giao</span>}</TableCell>
                        <TableCell colSpan={2} className={cn('whitespace-nowrap text-muted-foreground', CUOI)}>
                          {l.tt}
                        </TableCell>
                      </TableRow>
                    ))
                  : []),
              ]
            })}
          </TableBody>
        </BangMoRong>
      )}
    </TheGap>
  )
}

// ---------- M4 `theo-may` ----------

const SO_COT_MAY = 3
const HIEN_TOI_DA = 5
// DS THIẾU: TimelineItem chưa có kiểu MỘT dòng (dòng đầu flex-wrap) → cắt chữ ở đây, đủ chữ ở `title`.
const cat = (s: string, n = 36) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
/** `noi` = chữ ngắn một dòng, `du` = đủ chữ (title). */
type SuKien = { id: string; ngay: string; icon: ReactNode; ten: string; noi: string; du?: string }

/** Lịch sử một máy, MỚI → CŨ: lắp đặt · bảo trì đã làm · ticket (lần 1) · lần lỗi tiếp theo. */
function lichSu(m: MayHoSo | undefined, tickets: Ticket[], dongLoi: DongLoiMay[], baoTri: BaoTriHoSo[], demo: boolean): SuKien[] {
  return [
    ...(m?.install_date ? [{ id: 'lap', ngay: m.install_date, icon: <Wrench />, ten: 'Lắp đặt', noi: m.install_address ?? '' }] : []),
    ...baoTri.flatMap((v) => (v.xong ? [{ id: `bt-${v.id}`, ngay: v.xong, icon: <Drop />, ten: `Bảo trì lần ${v.lan ?? '?'}`, noi: 'đã làm' }] : [])),
    ...tickets.flatMap((t) =>
      lanCuaTicket(t, demo).map((l) =>
        l.so === 1
          ? { id: `${t.ticket_code}-1`, ngay: l.ngay, icon: <TicketIcon />, ten: t.ticket_code, noi: [loiCua(t, dongLoi), l.nguoi, l.tt].filter(Boolean).join(' · ') }
          : {
              id: `${t.ticket_code}-${l.so}`,
              ngay: l.ngay,
              icon: <WarningCircle />,
              ten: `${t.ticket_code} · lần ${l.so}`,
              noi: [cat(noiDungLan(l)), l.nguoi, l.tt].filter(Boolean).join(' · '),
              du: noiDungLan(l),
            },
      ),
    ),
  ].sort((a, b) => b.ngay.localeCompare(a.ngay))
}

function TheoMay({ tickets, dongLoi, may, baoTri, demo }: Props) {
  const sp = useSearchParams()
  const router = useRouter()
  const duong = usePathname()
  const [chon, setChon] = useState(() => sp.get('may'))
  const doi = (serial: string) => {
    const moi = chon === serial ? null : serial
    setChon(moi)
    const u = new URLSearchParams(sp.toString())
    if (moi) u.set('may', moi)
    else u.delete('may')
    router.replace(`${duong}?${u}`, { scroll: false })
  }
  const nhom = gomTicketTheoMay(tickets, dongLoi, may, null)
  return (
    <TheGap coDinh tieuDe={<>Máy <Count so={nhom.length} kieu="dong" /></>} data-module="ticket-pa" khit={nhom.length > 0}>
      {nhom.length === 0 ? (
        <EmptyState size="sm" tieuDe="Chưa có máy nào" />
      ) : (
        <BangMoRong aria-label="Lịch sử dịch vụ theo máy">
          <TableHeader>
            <TableRow>
              <TableHead className={cn('w-full', DAU)}>Máy</TableHead>
              <TableHead phai>Serial</TableHead>
              <DauCotMo />
            </TableRow>
          </TableHeader>
          <TableBody>
            {nhom.map((n) => {
              const khoa = n.serial ?? '-'
              const m = n.serial ? may.find((x) => x.serial === n.serial) : undefined
              return (
                <DongMoRong
                  key={khoa}
                  mo={chon === khoa}
                  doi={() => doi(khoa)}
                  soCot={SO_COT_MAY}
                  nut={<span title={n.ten ?? undefined}>{n.serial === null ? 'Chưa rõ máy' : n.ten ? maMayNgan({ product_name: n.ten, internal_code: m?.internal_code ?? null }) : 'Chưa rõ tên máy'}</span>}
                  lopNut="block max-w-full"
                  dong={{ 'data-may': khoa }}
                  chiTiet={{ 'data-chi-tiet-may': khoa }}
                  o={(ke) => (
                    <TableCell phai className={ke}>
                      {m?.cho_serial ? (
                        <span title={`mã tạm ${m.serial}`} className="flex justify-end border-none border-current">
                          <ChoSerial />
                        </span>
                      ) : (
                        <span className="tabular-nums text-muted-foreground">{n.serial}</span>
                      )}
                    </TableCell>
                  )}
                >
                  {chon === khoa && (
                    <LichSuMay su={lichSu(m, n.tickets, dongLoi, m ? baoTriCuaMay(baoTri, m, may.length) : [], demo)} />
                  )}
                </DongMoRong>
              )
            })}
          </TableBody>
        </BangMoRong>
      )}
    </TheGap>
  )
}

function LichSuMay({ su }: { su: SuKien[] }) {
  const [het, setHet] = useState(false)
  const xem = het ? su : su.slice(0, HIEN_TOI_DA)
  return (
    <div className="flex flex-col gap-2 border-none border-current">
      <h4 className={cn(propsTitle, 'm-0')}>Lịch sử</h4>
      {su.length === 0 ? (
        <p className={cn(propsEmpty, 'm-0')}>Chưa có sự kiện</p>
      ) : (
        <ol className={timelineList} aria-label="Lịch sử dịch vụ">
          {xem.map((s) => (
            <TimelineItem
              key={s.id}
              ai={s.ten}
              icon={s.icon}
              loai={
                <span title={s.du ?? s.noi}>
                  {s.noi && <>{s.noi} · </>}
                  <time dateTime={s.ngay}>{hienNgay(s.ngay)}</time>
                </span>
              }
            />
          ))}
        </ol>
      )}
      {!het && su.length > HIEN_TOI_DA && (
        <Button variant="ghost" size="sm" className="-ml-(--control-gutter-sm) self-start" onClick={() => setHet(true)}>
          Xem tất cả ({su.length})
        </Button>
      )}
    </div>
  )
}

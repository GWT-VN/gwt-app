'use client'

// PROTOTYPE vứt đi — dòng thời gian lần lỗi: A trục = các lần · B một dòng liền · C hai giọng. State chỉ trong bộ nhớ.
// Thứ tự (CEO 30/11): lần MỚI → CŨ theo trục (Lần 5 trên … Lần 1 dưới, lần cũ gập ở đáy); TRONG một lần mốc xếp cũ → mới
// (đọc như hội thoại — ruling của điều phối, CEO lật được). Cột phải = thẻ Khách y hồ sơ khách (HoSoKhach).
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Archive, CaretDown, CheckCircle, Plus, PushPin, User } from '@phosphor-icons/react/ssr'
import { ThanhPhuongAn } from '@/app/prototype/_chung/ThanhPhuongAn'
import { isoNgay } from '@/bang/ngay'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Composer } from '@/components/ui/composer'
import { DatePicker } from '@/components/ui/date-picker'
import { timelineBody, timelineHead, timelineList, timelineMore } from '@/components/ui/detail-styles'
import { nutThem } from '@/components/ui/inline-edit-styles'
import { Message, MessageContent, MessageGroup, MessageHeader } from '@/components/ui/message'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { thongBao } from '@/components/ui/sonner'
import { TheGap } from '@/components/ui/the-gap'
import { TimelineDay, TimelineItem } from '@/components/ui/timeline'
import { cn } from '@/lib/utils'
import { duLieuDau, KHACH_DEMO, lanMoiTruoc, lyDoChuaDong, mocCuaLan, NGUOI, tenNguoi, VAI, viecMo, type DuLieu, type Moc } from './du-lieu'

const PA = [
  { ma: 'a', ten: 'Trục = các lần' },
  { ma: 'b', ten: 'Một dòng liền' },
  { ma: 'c', ten: 'Hai giọng (hội thoại)' },
]
const CACH: Record<string, string> = {
  a: 'Mỗi chấm trên trục là MỘT lần lỗi (Lần 5 trên cùng … lần cũ gập ở đáy, bấm "Hiện 4 lần cũ hơn"); các mốc trao đổi nằm dưới lần, mỗi mốc có ngày giờ riêng.',
  b: 'Cả ticket là một dòng thời gian liền (mỗi mốc một chấm); giữa hai lần chỉ có vạch mảnh "Lần 4".',
  c: 'Khách bên trái (bong bóng xám), CSKH/KT bên phải (bong bóng đậm) — như đọc tin nhắn.',
}

// ponytail: giờ VN = UTC+7 cố định (như Timeline DS). vi-VN của Intl ra "13-11" nên tự ghép dd/MM; khác năm nay → dd/MM/yy.
const vn = (luc: string) => new Date(Date.parse(luc) + 7 * 3600e3).toISOString()
const ngayGio = (luc: string) => {
  const s = vn(luc)
  const nam = s.slice(0, 4) === String(new Date().getFullYear()) ? '' : `/${s.slice(2, 4)}`
  return `${s.slice(8, 10)}/${s.slice(5, 7)}${nam} ${s.slice(11, 16)}`
}
const thuNgay = (luc: string) =>
  new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(luc))
const ngayVN = (luc: string) => vn(luc).slice(0, 10)
const laGop = (d: DuLieu, lan: number) => d.moc.some((x) => x.lan === lan && x.kieu === 'gop')
const lucMoc = (x: Moc) => x.xongLuc ?? x.luc

const BadgeGop = () => (
  <Badge size="sm" variant="soft" color="warning">
    Dữ liệu cũ
  </Badge>
)

/** Việc vừa làm, sau tên người. */
const viecLam = (x: Moc) =>
  x.kieu === 'gop' ? (x.vai === 'khach' ? 'báo (gộp, chưa tách mốc)' : 'gộp, chưa tách mốc') : x.kieu === 'viec' ? 'xong việc tiếp' : x.vai === 'khach' ? 'báo' : 'xử lý'

/**
 * Dòng đầu một mốc (A): khách = chip info "Khách"; nội bộ = tên đậm + chip xám CSKH/KT; rồi việc · ngày giờ. Kiểu chữ =
 * `timelineHead` của Timeline DS.
 */
function DauMoc({ x }: { x: Moc }) {
  return (
    <div className={timelineHead}>
      {x.vai === 'khach' ? (
        <Badge size="sm" variant="soft" color="info">
          Khách
        </Badge>
      ) : x.kieu === 'gop' ? (
        <b>Xử lý</b>
      ) : (
        <>
          <b>{x.ten}</b>
          <Badge size="sm" variant="soft" color="secondary">
            {VAI[x.vai]}
          </Badge>
        </>
      )}
      <span>{viecLam(x)} ·</span>
      <time dateTime={lucMoc(x)}>{ngayGio(lucMoc(x))}</time>
    </div>
  )
}

/** A — trục = các lần (mới → cũ), mốc trao đổi là danh sách con dưới mỗi lần (cũ → mới), lần cũ gập ở đáy. */
function PaA({ d, dau }: { d: DuLieu; dau: ReactNode }) {
  const [moCu, setMoCu] = useState(false)
  const lans = lanMoiTruoc(d)
  const hien = moCu ? lans : lans.slice(0, 1)
  const an = lans.length - hien.length
  return (
    <ol className={timelineList} aria-label="Các lần lỗi">
      {hien.map((lan, i) => {
        const ds = mocCuaLan(d, lan)
        return (
          <TimelineItem key={lan} nhom ai={`Lần ${lan}`} loai={laGop(d, lan) && <BadgeGop />} icon={<span>{lan}</span>}>
            <div data-lan={lan} className="flex flex-col gap-3 border-none border-current">
              {i === 0 && dau}
              {ds.length ? (
                <ul className="m-0 flex list-none flex-col gap-3 p-0" aria-label={`Mốc trao đổi lần ${lan}`}>
                  {ds.map((x) => (
                    <li key={x.id} data-vai={x.vai} className="border-none border-current">
                      <DauMoc x={x} />
                      <div className={timelineBody}>{x.noiDung}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 ds-text-sm text-muted-foreground">Chưa có mốc nào.</p>
              )}
            </div>
          </TimelineItem>
        )
      })}
      {an > 0 && (
        <li className={timelineMore}>
          <Button variant="ghost" size="sm" onClick={() => setMoCu(true)}>
            <CaretDown />
            Hiện {an} lần cũ hơn
          </Button>
        </li>
      )}
    </ol>
  )
}

/** B — một dòng liền (mỗi mốc một chấm), lần mới ở trên, vạch mảnh giữa các lần. Ghép từ TimelineDay/TimelineItem DS. */
function PaB({ d, dau }: { d: DuLieu; dau: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      {dau}
      <ol className={timelineList} aria-label="Dòng thời gian ticket">
        {lanMoiTruoc(d).flatMap((lan) => {
          const ds = mocCuaLan(d, lan)
          return [
            <TimelineDay key={`lan-${lan}`}>
              <span data-lan={lan} className="flex w-full items-center gap-3 border-none border-current">
                <span className="shrink-0">Lần {lan}</span>
                <Separator className="flex-1" />
                {laGop(d, lan) && <BadgeGop />}
              </span>
            </TimelineDay>,
            ...(ds.length ? [] : [<TimelineDay key={`rong-${lan}`}>Chưa có mốc nào</TimelineDay>]),
            ...ds.flatMap((x, i) => {
              const khach = x.vai === 'khach'
              const ngay = ngayVN(lucMoc(x))
              return [
                (i === 0 || ngay !== ngayVN(lucMoc(ds[i - 1]))) && <TimelineDay key={`ngay-${x.id}`}>{thuNgay(lucMoc(x))}</TimelineDay>,
                <TimelineItem
                  key={x.id}
                  ai={khach ? 'Khách' : x.kieu === 'gop' ? 'Xử lý' : (x.ten ?? '')}
                  loai={
                    khach || x.kieu === 'gop' ? (
                      viecLam(x)
                    ) : (
                      <>
                        <Badge size="sm" variant="soft" color="secondary">
                          {VAI[x.vai]}
                        </Badge>{' '}
                        {viecLam(x)}
                      </>
                    )
                  }
                  luc={lucMoc(x)}
                  icon={khach ? <User aria-hidden="true" /> : x.kieu === 'gop' ? <Archive aria-hidden="true" /> : x.kieu === 'viec' ? <CheckCircle aria-hidden="true" /> : undefined}
                  color={khach ? 'info' : x.kieu === 'viec' ? 'success' : undefined}
                >
                  {x.noiDung}
                </TimelineItem>,
              ]
            }),
          ]
        })}
      </ol>
    </div>
  )
}

/** C — hai giọng: khách trái (muted), mình phải (default — tinted ra xám vì primary DS gần đen). Một cột ở mọi khổ. */
function PaC({ d, dau }: { d: DuLieu; dau: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      {dau}
      {lanMoiTruoc(d).map((lan) => {
        const ds = mocCuaLan(d, lan)
        return (
          <section key={lan} data-lan={lan}>
            <h3 className="m-0 mb-3 flex flex-wrap items-center gap-2 ds-heading-xs">
              Lần {lan}
              {laGop(d, lan) && <BadgeGop />}
            </h3>
            {ds.length ? (
              <MessageGroup className="gap-4">
                {ds.map((x) => {
                  const khach = x.vai === 'khach'
                  return (
                    <Message key={x.id} align={khach ? 'start' : 'end'} data-vai={x.vai}>
                      <Avatar aria-hidden="true" className="self-start">
                        <AvatarFallback>{khach ? <User /> : x.ten ? chuCaiDau(x.ten) : <Archive />}</AvatarFallback>
                      </Avatar>
                      <MessageContent className="gap-1">
                        <MessageHeader className="flex-wrap gap-1.5">
                          <span className="text-foreground">{x.kieu === 'gop' && !khach ? 'Xử lý' : tenNguoi(x)}</span>
                          <span>{viecLam(x)}</span>
                          <time dateTime={lucMoc(x)} className="tabular-nums">
                            {ngayGio(lucMoc(x))}
                          </time>
                        </MessageHeader>
                        <Bubble variant={khach ? 'muted' : 'default'} align={khach ? 'start' : 'end'}>
                          <BubbleContent className="whitespace-pre-line">{x.noiDung}</BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  )
                })}
              </MessageGroup>
            ) : (
              <p className="m-0 ds-text-sm text-muted-foreground">Chưa có mốc nào.</p>
            )}
          </section>
        )
      })}
    </div>
  )
}

/**
 * Ô thêm mốc nằm TRONG dòng thời gian, gắn với lần hiện tại: gập = hàng "+ Thêm mốc" (nút `nutThem` như DongThem DS) cạnh
 * "Bắt đầu Lần N"; mở = Ai · Ngày · Là Việc tiếp + Composer DS (Ctrl+Enter / nút Gửi). Esc (trong khối) / Huỷ = gập,
 * focus về nút. Thêm xong vẫn mở để ghi tiếp.
 */
function ThemMoc({ d, them, lanMoi }: { d: DuLieu; them(m: Omit<Moc, 'id'>): void; lanMoi(): void }) {
  const [mo, setMo] = useState(false)
  const [nguoi, setNguoi] = useState('khach')
  const [ngay, setNgay] = useState<string | null>(() => isoNgay(new Date()))
  const [laViec, setLaViec] = useState(false)
  const khoi = useRef<HTMLDivElement>(null)
  const nut = useRef<HTMLButtonElement>(null)
  const n = NGUOI.find((x) => x.ma === nguoi)!
  const viec = laViec && n.vai !== 'khach'
  const daMo = useRef(false)
  const gap = () => {
    setMo(false)
    setLaViec(false)
  }
  // Mở → focus ô chữ; gập (sau khi đã mở) → focus về nút "+ Thêm mốc" (nút mount lại khi gập, nên làm sau commit).
  useEffect(() => {
    if (mo) khoi.current?.querySelector('textarea')?.focus()
    else if (daMo.current) nut.current?.focus()
    daMo.current ||= mo
  }, [mo])
  return (
    <div
      ref={khoi}
      data-slot="them-moc"
      className="flex flex-col gap-2 border-none border-current"
      onKeyDown={(e) => {
        // Pop Select / lịch portal ra ngoài khối DOM nhưng sự kiện React vẫn nổi lên đây → chỉ gập khi Esc từ trong khối.
        if (e.key === 'Escape' && mo && e.currentTarget.contains(e.target as Node)) {
          e.preventDefault()
          gap()
        }
      }}
    >
      {mo && (
        <div role="group" aria-label={`Thêm mốc vào Lần ${d.soLan}`} className="flex flex-col gap-2 border-none border-current">
          <div className="flex flex-wrap items-center gap-2 border-none border-current">
            <Select value={nguoi} onValueChange={setNguoi}>
              <SelectTrigger size="sm" aria-label="Ai" className="w-auto">
                {/* children = chữ hiện sẵn từ lần vẽ đầu (Radix chỉ điền chữ mục chọn sau khi mount). */}
                <SelectValue>{n.nhan}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {NGUOI.map((x) => (
                  <SelectItem key={x.ma} value={x.ma}>
                    {x.nhan}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="w-36 border-none border-current">
              <DatePicker aria-label="Ngày" value={ngay} onValueChange={setNgay} />
            </div>
            <ChoiceLabel nhan="Là Việc tiếp">
              <Checkbox checked={viec} disabled={n.vai === 'khach'} onCheckedChange={(v) => setLaViec(v === true)} />
            </ChoiceLabel>
          </div>
          <Composer
            tep={false}
            aria-label="Nội dung mốc"
            placeholder={viec ? 'Việc cần làm tiếp…' : n.vai === 'khach' ? 'Khách báo gì…' : 'Đã làm gì…'}
            onGui={(noiDung) => {
              const gio = new Date().toTimeString().slice(0, 5)
              them({ lan: d.soLan, vai: n.vai, ten: n.ten, luc: `${ngay ?? isoNgay(new Date())}T${gio}:00+07:00`, noiDung, kieu: viec ? 'viec' : 'moc' })
              setLaViec(false)
            }}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-none border-current">
        {mo ? (
          <Button variant="ghost" size="xs" onClick={gap}>
            Huỷ
          </Button>
        ) : (
          <Button ref={nut} variant="ghost" size="xs" className={nutThem} onClick={() => setMo(true)}>
            <Plus />
            Thêm mốc vào Lần {d.soLan}
          </Button>
        )}
        <Button variant="ghost" size="xs" className={cn(!mo && 'ml-auto')} onClick={lanMoi}>
          Bắt đầu Lần {d.soLan + 1}
        </Button>
      </div>
    </div>
  )
}

export function TrangDongThoiGian({ variant }: { variant: 'a' | 'b' | 'c' }) {
  const [d, setD] = useState(duLieuDau)
  const lyDo = lyDoChuaDong(d)
  const viec = viecMo(d)
  const them = (x: Omit<Moc, 'id'>) => setD((cu) => ({ ...cu, moc: [...cu.moc, { ...x, id: `moi-${cu.moc.length + 1}` }] }))
  const xong = (id: string) => setD((cu) => ({ ...cu, moc: cu.moc.map((x) => (x.id === id ? { ...x, xongLuc: new Date().toISOString() } : x)) }))
  const lanMoi = () => setD((cu) => ({ ...cu, soLan: cu.soLan + 1 }))
  const View = { a: PaA, b: PaB, c: PaC }[variant]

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
        <h1 className="m-0 ds-heading-lg">Dòng thời gian lần lỗi</h1>
        <p className="m-0 max-w-[72ch] ds-text-sm text-muted-foreground">
          {CACH[variant]} Cùng dữ liệu demo cho cả 3 phương án; đổi bằng thanh góc phải dưới hoặc phím ← →. Tải lại trang = về dữ liệu đầu.
        </p>
      </header>

      <Card className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1 border-none border-current">
          <span className="ds-text-xs text-muted-foreground tabular-nums">TK-DEMO-0142 · Máy lọc CTS10</span>
          <h2 className="m-0 flex flex-wrap items-center gap-2 ds-heading-sm">
            Nước có mùi nhựa
            <Badge variant="soft" color="info" data-trang-thai>
              {d.trangThai}
            </Badge>
          </h2>
        </div>
        <div className="flex flex-col items-end gap-1 border-none border-current max-md:items-start">
          <Button
            variant="outline"
            disabled={!!lyDo}
            aria-describedby="ly-do-dong"
            onClick={() => thongBao.xong('Prototype: đủ điều kiện đóng — không đóng thật.')}
          >
            Đóng ticket
          </Button>
          <span id="ly-do-dong" className="ds-text-xs text-muted-foreground">
            {lyDo ?? 'Mỗi lần đã có mốc xử lý — đóng được.'}
          </span>
        </div>
      </Card>

      {/* Khuôn 2 cột của HoSoKhach: thẻ Khách đứng đầu DOM (khổ hẹp lên đầu), ≥ 1200 sang cột 2 và dính khi cuộn. */}
      <div className="grid items-start gap-4 border-none border-current min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
        <div className="border-none border-current min-[1200px]:sticky min-[1200px]:top-4 min-[1200px]:col-start-2 min-[1200px]:row-start-1">
          <TheGap tieuDe="Khách" data-module="khach">
            <PropertyList layout="stack">
              <PropertyRow nhan="Tên">{KHACH_DEMO.ten}</PropertyRow>
              <PropertyRow nhan="SĐT">
                <span className="tabular-nums">{KHACH_DEMO.sdt}</span>
              </PropertyRow>
              <PropertyRow nhan="Tỉnh/TP">{KHACH_DEMO.tinh}</PropertyRow>
              <PropertyRow nhan="Phụ trách">{KHACH_DEMO.phuTrach}</PropertyRow>
            </PropertyList>
          </TheGap>
        </div>
        <section aria-label="Lịch sử lần lỗi" className="flex min-w-0 flex-col gap-4 min-[1200px]:col-start-1 min-[1200px]:row-start-1">
          {viec.length > 0 && (
            <Card className="flex flex-col gap-2 bg-(--sidebar)" aria-label="Việc tiếp">
              <h3 className="m-0 flex items-center gap-1.5 ds-heading-xs">
                <PushPin aria-hidden="true" />
                Việc tiếp
              </h3>
              {viec.map((x) => (
                <ChoiceLabel key={x.id} nhan={x.noiDung} moTa={`Lần ${x.lan} · ${tenNguoi(x)} · ${ngayGio(x.luc)}`}>
                  <Checkbox checked={false} onCheckedChange={() => xong(x.id)} />
                </ChoiceLabel>
              ))}
            </Card>
          )}
          <View key={variant} d={d} dau={<ThemMoc d={d} them={them} lanMoi={lanMoi} />} />
          <Collapsible className="mt-4">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                <CaretDown />
                Dữ liệu đang giữ ({d.moc.length} mốc · {d.soLan} lần)
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <pre data-state-json className="m-0 mt-2 max-h-96 overflow-auto ds-text-xs font-mono whitespace-pre-wrap break-all text-muted-foreground">
                {`trangThai: ${d.trangThai}\nsoLan: ${d.soLan}\n` +
                  d.moc.map((x) => `L${x.lan} ${x.kieu} ${tenNguoi(x)} ${x.luc.slice(0, 16)}${x.xongLuc ? ' ✓' : ''} — ${x.noiDung.slice(0, 40)}`).join('\n')}
              </pre>
            </CollapsibleContent>
          </Collapsible>
        </section>
      </div>

      <ThanhPhuongAn ds={PA} hienTai={variant} />
    </div>
  )
}

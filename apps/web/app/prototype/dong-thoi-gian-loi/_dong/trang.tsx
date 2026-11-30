'use client'

// PROTOTYPE vứt đi — dòng thời gian lần lỗi: A theo từng lần · B một dòng liền · C hai giọng. State chỉ trong bộ nhớ.
import { useState, type FormEvent } from 'react'
import { Archive, CaretDown, CheckCircle, PushPin, User } from '@phosphor-icons/react/ssr'
import { ThanhPhuongAn } from '@/app/prototype/_chung/ThanhPhuongAn'
import { isoNgay } from '@/bang/ngay'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DatePicker } from '@/components/ui/date-picker'
import { timelineList } from '@/components/ui/detail-styles'
import { Field, FieldLabel } from '@/components/ui/field'
import { Message, MessageContent, MessageGroup, MessageHeader } from '@/components/ui/message'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'
import { Timeline, TimelineDay, TimelineItem, type MucTimeline } from '@/components/ui/timeline'
import { duLieuDau, lyDoChuaDong, mocCuaLan, NGUOI, tenNguoi, VAI, viecMo, type DuLieu, type Moc } from './du-lieu'

const PA = [
  { ma: 'a', ten: 'Theo từng lần' },
  { ma: 'b', ten: 'Một dòng liền' },
  { ma: 'c', ten: 'Hai giọng (hội thoại)' },
]
const CACH: Record<string, string> = {
  a: 'Mỗi lần lỗi là một mục có tiêu đề, trong đó là dòng thời gian; lần mới nhất ở dưới, lần cũ gập lại — bấm "Hiện 1 lần cũ hơn".',
  b: 'Cả ticket là một dòng thời gian liền; giữa hai lần lỗi chỉ có vạch mảnh "Lần 2".',
  c: 'Khách bên trái (bong bóng xám), CSKH/KT bên phải (bong bóng đậm) — như đọc tin nhắn.',
}

// ponytail: giờ VN = UTC+7 cố định (như Timeline DS). vi-VN của Intl ra "13-11" nên tự ghép dd/MM.
const vn = (luc: string) => new Date(Date.parse(luc) + 7 * 3600e3).toISOString()
const ngayNgan = (luc: string) => `${vn(luc).slice(8, 10)}/${vn(luc).slice(5, 7)}`
const ngayGio = (luc: string) => `${ngayNgan(luc)} ${vn(luc).slice(11, 16)}`
const thuNgay = (luc: string) =>
  new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(luc))
const ngayVN = (luc: string) => vn(luc).slice(0, 10)
const dsLan = (d: DuLieu) => Array.from({ length: d.soLan }, (_, i) => i + 1)
const laGop = (d: DuLieu, lan: number) => d.moc.some((x) => x.lan === lan && x.kieu === 'gop')

/** Nhãn vai: Khách = info, nội bộ = xám. */
const NhanVai = ({ x }: { x: Moc }) => (
  <Badge size="sm" variant="soft" color={x.vai === 'khach' ? 'info' : 'secondary'}>
    {VAI[x.vai]}
  </Badge>
)

/** Mốc → mục Timeline DS. Khách: mốc icon màu info; nội bộ: Avatar xám chữ cái tên. */
function sangMuc(x: Moc): MucTimeline {
  const luc = x.xongLuc ?? x.luc
  if (x.kieu === 'gop')
    return x.vai === 'khach'
      ? { id: x.id, ai: 'Khách báo (gộp)', loai: 'dữ liệu cũ, chưa tách mốc', luc, icon: <User aria-hidden="true" />, color: 'info', noiDung: x.noiDung }
      : { id: x.id, ai: 'Xử lý (gộp)', loai: 'dữ liệu cũ, chưa tách mốc', luc, icon: <Archive aria-hidden="true" />, noiDung: x.noiDung }
  if (x.vai === 'khach') return { id: x.id, ai: 'Khách', loai: 'báo', luc, icon: <User aria-hidden="true" />, color: 'info', noiDung: x.noiDung }
  const loai = (
    <>
      <NhanVai x={x} /> {x.kieu === 'viec' ? 'xong việc tiếp' : 'xử lý'}
    </>
  )
  return x.kieu === 'viec'
    ? { id: x.id, ai: x.ten ?? '', loai, luc, icon: <CheckCircle aria-hidden="true" />, color: 'success', noiDung: x.noiDung }
    : { id: x.id, ai: x.ten ?? '', loai, luc, noiDung: x.noiDung }
}

function TieuDeLan({ d, lan }: { d: DuLieu; lan: number }) {
  const dau = mocCuaLan(d, lan)[0]
  return (
    <h3 className="m-0 mb-3 flex flex-wrap items-center gap-2 ds-heading-xs">
      Lần {lan}
      {dau && <span className="ds-text-sm font-normal text-muted-foreground">từ {ngayNgan(dau.luc)}</span>}
      {laGop(d, lan) && (
        <Badge size="sm" variant="soft" color="warning">
          Dữ liệu cũ
        </Badge>
      )}
    </h3>
  )
}

const ChuaCoMoc = () => <p className="m-0 ds-text-sm text-muted-foreground">Chưa có mốc nào — thêm ở khung bên cạnh.</p>

/** A — mỗi lần một mục có tiêu đề; lần mới nhất ở dưới, lần cũ gập. */
function PaA({ d }: { d: DuLieu }) {
  const [moCu, setMoCu] = useState(false)
  const lans = dsLan(d)
  const an = moCu ? 0 : lans.length - 1
  return (
    <div className="flex flex-col gap-6">
      {an > 0 && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setMoCu(true)}>
          <CaretDown />
          Hiện {an} lần cũ hơn
        </Button>
      )}
      {lans.slice(an).map((lan) => {
        const muc = mocCuaLan(d, lan).map(sangMuc)
        return (
          <section key={lan} data-lan={lan}>
            <TieuDeLan d={d} lan={lan} />
            {muc.length ? <Timeline muc={muc} aria-label={`Lần ${lan}`} /> : <ChuaCoMoc />}
          </section>
        )
      })}
    </div>
  )
}

/** B — một dòng liền cả ticket, vạch mảnh giữa các lần. Ghép từ TimelineDay/TimelineItem của DS. */
function PaB({ d }: { d: DuLieu }) {
  const lans = dsLan(d)
  return (
    <ol className={timelineList} aria-label="Dòng thời gian ticket">
      {lans.flatMap((lan) => {
        const ds = mocCuaLan(d, lan)
        return [
          <TimelineDay key={`lan-${lan}`}>
            <span data-lan={lan} className="flex w-full items-center gap-3 border-none border-current">
              <span className="shrink-0">Lần {lan}</span>
              <Separator className="flex-1" />
              {laGop(d, lan) && (
                <Badge size="sm" variant="soft" color="warning">
                  Dữ liệu cũ
                </Badge>
              )}
            </span>
          </TimelineDay>,
          ...(ds.length ? [] : [<TimelineDay key={`rong-${lan}`}>Chưa có mốc nào</TimelineDay>]),
          ...ds.flatMap((x, i) => {
            const mu = sangMuc(x)
            const ngay = ngayVN(mu.luc)
            return [
              (i === 0 || ngay !== ngayVN(sangMuc(ds[i - 1]).luc)) && <TimelineDay key={`ngay-${x.id}`}>{thuNgay(mu.luc)}</TimelineDay>,
              <TimelineItem key={x.id} ai={mu.ai} loai={mu.loai} luc={mu.luc} icon={mu.icon} color={mu.color}>
                {mu.noiDung}
              </TimelineItem>,
            ]
          }),
        ]
      })}
    </ol>
  )
}

/** C — hai giọng: khách trái (muted), mình phải (default — tinted ra xám vì primary DS gần đen). Một cột ở mọi khổ. */
function PaC({ d }: { d: DuLieu }) {
  return (
    <div className="flex flex-col gap-6">
      {dsLan(d).map((lan) => {
        const ds = mocCuaLan(d, lan)
        return (
          <section key={lan} data-lan={lan}>
            <TieuDeLan d={d} lan={lan} />
            {ds.length ? (
              <MessageGroup className="gap-4">
                {ds.map((x) => {
                  const khach = x.vai === 'khach'
                  const mu = sangMuc(x)
                  return (
                    <Message key={x.id} align={khach ? 'start' : 'end'} data-vai={x.vai}>
                      <Avatar aria-hidden="true" className="self-start">
                        <AvatarFallback>{khach ? <User /> : chuCaiDau(x.ten ?? mu.ai)}</AvatarFallback>
                      </Avatar>
                      <MessageContent className="gap-1">
                        <MessageHeader className="flex-wrap gap-1.5">
                          <span className="text-foreground">{x.kieu === 'gop' ? mu.ai : tenNguoi(x)}</span>
                          {x.kieu === 'viec' && <span>xong việc tiếp</span>}
                          <time dateTime={mu.luc} className="tabular-nums">
                            {ngayGio(mu.luc)}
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
              <ChuaCoMoc />
            )}
          </section>
        )
      })}
    </div>
  )
}

function FormThem({ d, them, lanMoi }: { d: DuLieu; them(m: Omit<Moc, 'id'>): void; lanMoi(): void }) {
  const [nguoi, setNguoi] = useState('khach')
  const [ngay, setNgay] = useState<string | null>(() => isoNgay(new Date()))
  const [laViec, setLaViec] = useState(false)
  const [noiDung, setNoiDung] = useState('')
  const n = NGUOI.find((x) => x.ma === nguoi)!
  const viec = laViec && n.vai !== 'khach'
  const gui = (e: FormEvent) => {
    e.preventDefault()
    if (!noiDung.trim()) return
    const gio = new Date().toTimeString().slice(0, 5)
    them({ lan: d.soLan, vai: n.vai, ten: n.ten, luc: `${ngay ?? isoNgay(new Date())}T${gio}:00+07:00`, noiDung: noiDung.trim(), kieu: viec ? 'viec' : 'moc' })
    setNoiDung('')
    setLaViec(false)
  }
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="m-0 ds-heading-xs">Thêm mốc vào Lần {d.soLan}</h2>
      <form onSubmit={gui} className="flex flex-col gap-4" aria-label="Thêm mốc">
        <Field>
          <FieldLabel htmlFor="moc-ai">Ai</FieldLabel>
          <Select value={nguoi} onValueChange={setNguoi}>
            <SelectTrigger id="moc-ai">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NGUOI.map((x) => (
                <SelectItem key={x.ma} value={x.ma}>
                  {x.nhan}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="moc-ngay">Ngày</FieldLabel>
          <DatePicker id="moc-ngay" value={ngay} onValueChange={setNgay} />
        </Field>
        <Field>
          <FieldLabel htmlFor="moc-nd">Nội dung</FieldLabel>
          <Textarea id="moc-nd" value={noiDung} onChange={(e) => setNoiDung(e.target.value)} placeholder="Khách báo gì / mình đã làm gì" />
        </Field>
        <ChoiceLabel nhan='Là "Việc tiếp" (ghim lên đầu, tick khi xong)'>
          <Checkbox checked={viec} disabled={n.vai === 'khach'} onCheckedChange={(v) => setLaViec(v === true)} />
        </ChoiceLabel>
        <Button type="submit" disabled={!noiDung.trim()} className="self-start">
          {viec ? 'Thêm việc tiếp' : 'Thêm mốc'}
        </Button>
      </form>
      <Separator />
      <Button variant="outline" className="self-start" onClick={lanMoi}>
        Bắt đầu Lần {d.soLan + 1}
      </Button>
    </Card>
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
          {CACH[variant]} Cùng dữ liệu demo cho cả 3 phương án; đổi bằng thanh dưới đáy hoặc phím ← →. Tải lại trang = về dữ liệu đầu.
        </p>
      </header>

      <Card className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1 border-none border-current">
          <span className="ds-text-xs text-muted-foreground tabular-nums">TK-DEMO-0142 · Máy lọc CTS10 · Khách demo</span>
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

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="Lịch sử lần lỗi" className="flex min-w-0 flex-col gap-4">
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
          <View key={variant} d={d} />
        </section>
        <aside className="flex min-w-0 flex-col gap-4">
          <FormThem d={d} them={them} lanMoi={lanMoi} />
          <Collapsible>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm">
                <CaretDown />
                Dữ liệu đang giữ ({d.moc.length} mốc · {d.soLan} lần)
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <pre data-state-json className="m-0 mt-2 max-h-96 overflow-auto ds-text-xs font-mono whitespace-pre-wrap break-all text-muted-foreground">
                {`trangThai: ${d.trangThai}\nsoLan: ${d.soLan}\n` +
                  d.moc.map((x) => `L${x.lan} ${x.kieu} ${tenNguoi(x)} ${x.luc.slice(5, 16)}${x.xongLuc ? ' ✓' : ''} — ${x.noiDung.slice(0, 40)}`).join('\n')}
              </pre>
            </CollapsibleContent>
          </Collapsible>
        </aside>
      </div>

      <ThanhPhuongAn ds={PA} hienTai={variant} />
    </div>
  )
}

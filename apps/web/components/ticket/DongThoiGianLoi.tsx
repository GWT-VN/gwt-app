'use client'

/**
 * Dòng thời gian lần lỗi (phương án A CEO duyệt 30/11, prototype /prototype/dong-thoi-gian-loi?variant=a — commit 15e6dea):
 * trục = TỪNG LẦN, cũ → mới từ trên xuống (CEO 30/11; "Lần N", không ngày), lần cũ gập sau "Hiện N lần cũ hơn" ở đầu; dưới mỗi lần các mốc
 * "người · việc · ngày giờ" cũ → mới (khách = chip info "Khách", nội bộ = tên + chip CSKH/KT). Ô thêm mốc ở CUỐI lần mới
 * nhất, sau mốc mới nhất (CEO 30/11 "đọc từ trên xuống") + "Bắt đầu Lần N+1". Việc tiếp chưa xong ghim trên cùng, tick xong → vào dòng. KHÔNG có trạng thái nhỏ từng lần
 * (CEO 30/11 "chỉ trạng thái chung của ticket"). Dữ liệu cũ (customer_said / handling) = 2 mốc gộp, nhãn "Dữ liệu cũ".
 * Chỉ nguồn MD (customer_care.report_entries); ST vẫn dùng DsTheLan.
 */
import { useEffect, useRef, useState } from 'react'
import { CaretUp, Plus, PushPin } from '@phosphor-icons/react/ssr'
import { themMoc, xoaLanLoiMd, xongViec } from '@/app/ticket/lan-loi-md-actions'
import { isoNgay } from '@/bang/ngay'
import type { MucChon } from '@/bang/OChonGoiY'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { Composer } from '@/components/ui/composer'
import { DatePicker } from '@/components/ui/date-picker'
import { timelineBody, timelineHead, timelineList, timelineMore } from '@/components/ui/detail-styles'
import { nutThem } from '@/components/ui/inline-edit-styles'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { thongBao } from '@/components/ui/sonner'
import { TimelineItem } from '@/components/ui/timeline'
import type { KQ } from '@/lib/loi/ganDongMayServer'
import { laGop, lanMoiTruoc, lucMoc, mocCuaLan, VAI_MOC, viecMo, type LanMoc, type MocLoi, type VaiMoc } from '@/lib/loi/moc'
import { cn } from '@/lib/utils'

// ponytail: giờ VN = UTC+7 cố định (như Timeline DS). vi-VN của Intl ra "13-11" nên tự ghép dd/MM; khác năm nay → dd/MM/yy.
const vn = (luc: string) => new Date(Date.parse(luc) + 7 * 3600e3).toISOString()
/** Mốc gộp chỉ có ngày ('YYYY-MM-DD') → hiện ngày, không bịa giờ. */
const ngayGio = (luc: string) => {
  const s = luc.length === 10 ? luc : vn(luc)
  const nam = s.slice(0, 4) === String(new Date().getFullYear()) ? '' : `/${s.slice(2, 4)}`
  return `${s.slice(8, 10)}/${s.slice(5, 7)}${nam}${luc.length === 10 ? '' : ` ${s.slice(11, 16)}`}`
}
const tenMoc = (x: Pick<MocLoi, 'vai' | 'nguoi'>) => (x.vai === 'khach' ? 'Khách' : `${VAI_MOC[x.vai]} ${x.nguoi ?? ''}`.trim())

const BadgeGop = () => (
  <Badge size="sm" variant="soft" color="warning">
    Dữ liệu cũ
  </Badge>
)

/** Việc vừa làm, sau tên người. */
const viecLam = (x: MocLoi) =>
  x.kieu === 'gop_khach'
    ? 'báo (gộp, chưa tách mốc)'
    : x.kieu === 'gop_xu_ly'
      ? 'gộp, chưa tách mốc'
      : x.kieu === 'viec'
        ? 'xong việc tiếp'
        : x.vai === 'khach'
          ? 'báo'
          : 'xử lý'

/**
 * Dòng đầu một mốc: khách = chip info "Khách"; nội bộ = tên đậm + chip xám CSKH/KT; rồi việc · ngày giờ (`timelineHead` DS).
 * `items-center` thay `items-baseline` của DS: dòng có chip — căn đáy chữ làm viên chip thấp hơn tâm dòng 1px (luật ≤ 0,5px).
 */
function DauMoc({ x }: { x: MocLoi }) {
  return (
    <div className={cn(timelineHead, 'items-center')}>
      {x.vai === 'khach' ? (
        <Badge size="sm" variant="soft" color="info">
          Khách
        </Badge>
      ) : x.kieu === 'gop_xu_ly' ? (
        <b>Xử lý</b>
      ) : (
        <>
          {x.nguoi && <b>{x.nguoi}</b>}
          <Badge size="sm" variant="soft" color="secondary">
            {VAI_MOC[x.vai]}
          </Badge>
        </>
      )}
      <span>{viecLam(x)} ·</span>
      <time dateTime={lucMoc(x)}>{ngayGio(lucMoc(x))}</time>
    </div>
  )
}

type MocMoi = { kieu: 'khach_bao' | 'xu_ly' | 'viec'; vai: VaiMoc; nguoi: string | null; tenNguoi: string | null; noiDung: string; luc: string }

const VAI_CHON: VaiMoc[] = ['khach', 'cskh', 'kt']
/** Giờ:phút hiện tại theo giờ VN — mốc ghi ngày chọn + giờ lúc bấm gửi. */
const gioVN = () => vn(new Date().toISOString()).slice(11, 16)

/**
 * Ô thêm mốc TRONG dòng thời gian, gắn với lần mới nhất: gập = "+ Thêm mốc vào Lần N" (nút `nutThem` như DongThem DS) cạnh
 * "Bắt đầu Lần N+1"; mở = Ai (Khách/CSKH/KT) · Người (staff, mặc định mình) · Ngày · Là Việc tiếp + Composer DS
 * (Ctrl+Enter / nút Gửi). Esc (trong khối) / Huỷ = gập, focus về nút. Thêm xong vẫn mở để ghi tiếp.
 */
function ThemMoc({
  so,
  nguoi,
  them,
  lanMoi,
  trong,
  xoaLan,
  tuFocus,
}: {
  so: number
  nguoi: { ds: MucChon[]; toi: string | null }
  them(m: MocMoi): Promise<void>
  lanMoi(): Promise<void>
  /** Lần chưa có mốc nào → không cho "Bắt đầu lần mới" (CEO 30/11: bấm nhầm đẻ 4 lần trống). */
  trong: boolean
  /** Có = lần trống, mới nhất, từ Lần 2 → nút "Xoá Lần N" (xoá lần tạo nhầm). */
  xoaLan?(): Promise<void>
  /** Vừa xoá lần sau nó → focus nút "Thêm mốc" (không để focus rơi về đầu trang). */
  tuFocus?: boolean
}) {
  const [mo, setMo] = useState(false)
  const [vai, setVai] = useState<VaiMoc>('khach')
  const [ai, setAi] = useState<string | null>(nguoi.toi)
  const [ngay, setNgay] = useState<string | null>(() => isoNgay(new Date()))
  const [laViec, setLaViec] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const [dangLanMoi, setDangLanMoi] = useState(false)
  const [dangXoa, setDangXoa] = useState(false)
  const khoi = useRef<HTMLDivElement>(null)
  const nut = useRef<HTMLButtonElement>(null)
  const daMo = useRef(false)
  const viec = laViec && vai !== 'khach'
  const gap = () => {
    setMo(false)
    setLaViec(false)
    setLoi(null)
  }
  // Mở → focus ô chữ; gập (sau khi đã mở) → focus về nút "+ Thêm mốc" (nút mount lại khi gập, nên làm sau commit).
  useEffect(() => {
    if (tuFocus) nut.current?.focus()
  }, [tuFocus])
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
        // Pop Select / Combobox / lịch portal ra ngoài khối DOM nhưng sự kiện React vẫn nổi lên đây → chỉ gập khi Esc từ trong khối.
        if (e.key === 'Escape' && mo && e.currentTarget.contains(e.target as Node)) {
          e.preventDefault()
          gap()
        }
      }}
    >
      {mo && (
        <div role="group" aria-label={`Thêm mốc vào Lần ${so}`} className="flex flex-col gap-2 border-none border-current">
          <div className="flex flex-wrap items-center gap-2 border-none border-current">
            <Select value={vai} onValueChange={(v) => setVai(v as VaiMoc)}>
              {/* Cỡ mặc định (cao 32) = Combobox Người + DatePicker cùng hàng. */}
              <SelectTrigger aria-label="Ai" className="w-auto">
                {/* children = chữ hiện sẵn từ lần vẽ đầu (Radix chỉ điền chữ mục chọn sau khi mount). */}
                <SelectValue>{VAI_MOC[vai]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {VAI_CHON.map((x) => (
                  <SelectItem key={x} value={x}>
                    {VAI_MOC[x]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {vai !== 'khach' && (
              <div className="w-44 border-none border-current">
                <Combobox aria-label="Người" value={ai} onValueChange={setAi} options={nguoi.ds} placeholder="Chưa rõ người" searchPlaceholder="Gõ tên…" />
              </div>
            )}
            <div className="w-36 border-none border-current">
              <DatePicker aria-label="Ngày" value={ngay} onValueChange={setNgay} />
            </div>
            <ChoiceLabel nhan="Là Việc tiếp">
              <Checkbox checked={viec} disabled={vai === 'khach'} onCheckedChange={(v) => setLaViec(v === true)} />
            </ChoiceLabel>
          </div>
          <Composer
            tep={false}
            aria-label="Nội dung mốc"
            loi={loi ?? undefined}
            placeholder={viec ? 'Việc cần làm tiếp…' : vai === 'khach' ? 'Khách báo gì…' : 'Đã làm gì…'}
            onGui={async (noiDung) => {
              setLoi(null)
              try {
                await them({
                  kieu: viec ? 'viec' : vai === 'khach' ? 'khach_bao' : 'xu_ly',
                  vai,
                  nguoi: vai === 'khach' ? null : ai,
                  tenNguoi: vai === 'khach' || !ai ? null : (nguoi.ds.find((x) => x.gt === ai)?.nhan ?? null),
                  noiDung,
                  luc: `${ngay ?? isoNgay(new Date())}T${gioVN()}:00+07:00`,
                })
                setLaViec(false)
              } catch (e) {
                setLoi(e instanceof Error ? e.message : 'Chưa lưu được — thử lại.')
                throw e
              }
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
            Thêm mốc vào Lần {so}
          </Button>
        )}
        {xoaLan ? (
          <Button
            variant="ghost"
            size="xs"
            className={cn(!mo && 'ml-auto')}
            loading={dangXoa}
            onClick={async () => {
              setDangXoa(true)
              await xoaLan().finally(() => setDangXoa(false))
            }}
          >
            Xoá Lần {so}
          </Button>
        ) : (
          !trong && (
            <Button
              variant="ghost"
              size="xs"
              className={cn(!mo && 'ml-auto')}
              loading={dangLanMoi}
              onClick={async () => {
                setDangLanMoi(true)
                await lanMoi().finally(() => setDangLanMoi(false))
              }}
            >
              Bắt đầu Lần {so + 1}
            </Button>
          )
        )}
      </div>
    </div>
  )
}

/**
 * `lan` / `moc` = đọc từ `docMoc` (lần `id: null` = lần 1 ảo của ticket chưa có dòng MD). `taoLan(ao)`: tạo lần MD kế tiếp —
 * `ao=true` = biến lần 1 ảo thành thật (bên gọi mang mô tả / ghi chú ticket sang), `false` = "Bắt đầu lần mới".
 */
export function DongThoiGianLoi({
  ma,
  lan: lanDau,
  moc: mocDau,
  nguoi,
  taoLan,
  onDoi,
}: {
  ma: string
  lan: LanMoc[]
  moc: MocLoi[]
  nguoi: { ds: MucChon[]; toi: string | null }
  taoLan(ao: boolean): Promise<KQ<{ id: string; report_no: number }>>
  /** Sau mỗi lần ghi được (thêm mốc / tick xong / lần mới) — bên gọi làm mới phần server (số lần, dải gợi ý đóng). */
  onDoi?(): void
}) {
  const [lan, setLan] = useState(lanDau)
  const [moc, setMoc] = useState(mocDau)
  const [moCu, setMoCu] = useState(false)
  // Lần 1 ảo: mọi lần ghi đầu dùng chung MỘT lần tạo (gửi 2 mốc liền không đẻ 2 dòng).
  const dangTao = useRef<Promise<LanMoc> | null>(null)
  const lans = lanMoiTruoc(lan)
  // CEO 30/11 "các lần cũng cho từ trên xuống dưới": hiện CŨ → MỚI (Lần 1 trên, lần mới nhất dưới cùng, sát ô thêm mốc);
  // mặc định chỉ lần mới nhất, lần cũ gập sau nút "Hiện N lần cũ hơn" ở ĐẦU dòng.
  const hien = (moCu ? lans : lans.slice(0, 1)).toReversed()
  const an = lans.length - hien.length
  const viec = viecMo(moc)

  const thanhThat = (l: LanMoc): Promise<LanMoc> => {
    if (l.id) return Promise.resolve(l)
    dangTao.current ??= taoLan(true).then((r) => {
      if (!r.ok) {
        dangTao.current = null
        throw new Error(r.error)
      }
      const moi = { id: r.id, so: r.report_no }
      setLan((ds) => ds.map((x) => (x.so === l.so ? moi : x)))
      setMoc((ds) => ds.map((x) => (x.lan === l.so ? { ...x, lan: moi.so, reportId: r.id } : x)))
      return moi
    })
    return dangTao.current
  }
  const them = async (x: MocMoi) => {
    const l = await thanhThat(lans[0])
    const r = await themMoc({ ma, reportId: l.id!, kieu: x.kieu, vai: x.vai, nguoi: x.nguoi, noiDung: x.noiDung, luc: x.luc })
    if (!r.ok) throw new Error(r.error)
    setMoc((ds) => [...ds, { id: r.id, lan: l.so, reportId: l.id!, kieu: x.kieu, vai: x.vai, nguoi: x.tenNguoi, noiDung: x.noiDung, luc: x.luc, xongLuc: null }])
    onDoi?.()
  }
  const xong = async (x: MocLoi) => {
    const r = await xongViec(x.id, ma)
    if (!r.ok) return thongBao.loi(`Lần ${x.lan}: chưa đánh dấu xong — ${r.error}`)
    const luc = new Date().toISOString()
    setMoc((ds) => ds.map((m) => (m.id === x.id ? { ...m, xongLuc: luc } : m)))
    onDoi?.()
  }
  const [vuaXoa, setVuaXoa] = useState(false)
  const xoaLan = async (l: LanMoc) => {
    const r = await xoaLanLoiMd(l.id!, ma)
    if (!r.ok) return void thongBao.loi(`${ma}: chưa xoá được Lần ${l.so} — ${r.error}`)
    setVuaXoa(true)
    setLan((ds) => ds.filter((x) => x.id !== l.id))
    thongBao.xong(`${ma}: đã xoá Lần ${l.so}`)
    onDoi?.()
  }
  const lanMoi = async () => {
    setVuaXoa(false)
    const r = await taoLan(false)
    if (!r.ok) return void thongBao.loi(`${ma}: chưa bắt đầu được lần mới — ${r.error}`)
    setLan((ds) => [...ds, { id: r.id, so: r.report_no }])
    onDoi?.()
  }

  return (
    <div className="flex min-w-0 flex-col gap-4 border-none border-current">
      {viec.length > 0 && (
        <Card className="flex flex-col gap-2 bg-(--sidebar)" aria-label="Việc tiếp">
          <h3 className="m-0 flex items-center gap-1.5 ds-heading-xs">
            <PushPin aria-hidden="true" />
            Việc tiếp
          </h3>
          {viec.map((x) => (
            <ChoiceLabel key={x.id} nhan={x.noiDung} moTa={`Lần ${x.lan} · ${tenMoc(x)} · ${ngayGio(x.luc)}`}>
              <Checkbox checked={false} onCheckedChange={() => void xong(x)} />
            </ChoiceLabel>
          ))}
        </Card>
      )}
      <ol className={timelineList} aria-label="Các lần lỗi">
        {an > 0 && (
          <li className={timelineMore}>
            <Button variant="ghost" size="sm" onClick={() => setMoCu(true)}>
              <CaretUp />
              Hiện {an} lần cũ hơn
            </Button>
          </li>
        )}
        {hien.map((l, i) => {
          const ds = mocCuaLan(moc, l.so)
          return (
            <TimelineItem key={l.so} nhom ai={`Lần ${l.so}`} loai={ds.some(laGop) && <BadgeGop />} icon={<span>{l.so}</span>}>
              <div data-lan={l.so} className="flex flex-col gap-3 border-none border-current">
                {ds.length ? (
                  // CEO 30/11 "mỗi lần chỉ cần 1 thẻ": MỘT khung (timelineBody DS) cho cả lần; mỗi mốc = dòng đầu + chữ thường
                  // (không khung riêng), kẻ mảnh alpha-08 giữa các mốc.
                  <ul
                    className={cn(
                      timelineBody,
                      'm-0 flex list-none flex-col gap-3 whitespace-normal',
                      '[&>li+li]:border-0 [&>li+li]:border-t [&>li+li]:border-solid [&>li+li]:border-(--alpha-08) [&>li+li]:pt-3',
                    )}
                    aria-label={`Mốc trao đổi lần ${l.so}`}
                  >
                    {ds.map((x) => (
                      <li key={x.id} data-vai={x.vai} className="border-none border-current">
                        <DauMoc x={x} />
                        <div className="mt-1 whitespace-pre-line text-foreground [overflow-wrap:anywhere]">{x.noiDung}</div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="m-0 ds-text-sm text-muted-foreground">Chưa có mốc nào.</p>
                )}
                {/* CEO 30/11 "đọc từ trên xuống": ô thêm mốc ở CUỐI lần mới nhất, sau mốc mới nhất (như ô trả lời hội thoại). */}
                {i === hien.length - 1 && (
                  <ThemMoc
                    key={l.so}
                    so={l.so}
                    nguoi={nguoi}
                    them={them}
                    lanMoi={lanMoi}
                    trong={ds.length === 0}
                    xoaLan={ds.length === 0 && l.so > 1 && l.id ? () => xoaLan(l) : undefined}
                    tuFocus={vuaXoa}
                  />
                )}
              </div>
            </TimelineItem>
          )
        })}
      </ol>
    </div>
  )
}

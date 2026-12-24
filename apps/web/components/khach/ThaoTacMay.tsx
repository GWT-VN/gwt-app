'use client'

// Thao tác của MỘT máy ngay trên thẻ máy tab "Máy & ticket" (CEO 08/12 "làm thử": gom trang máy cũ /may/[serial] về trang
// khách). Menu ⋯ ở đầu thẻ máy · lõi lọc: chuột phải dòng lõi (khuôn A10). Hộp thoại = ConfirmDialog/Dialog DS.
// ponytail: "Gán đại lý" và "Trạng thái · đổi máy · nhật ký" còn mượn ruột cũ (GanDaiLy / QuanLyMay) trong Dialog DS —
// chuyển sang ô DS khi CEO chốt hướng.
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { lamMoiHoSo } from './use-ho-so'
import { ArrowsClockwise, CalendarBlank, Plus, Pulse, ShieldCheck, Storefront, Trash } from '@phosphor-icons/react/ssr'
import {
  activateWarranty,
  daiLyCuaMay,
  doiTacChon,
  donDaiLyChon,
  dsTrangThai,
  lichSuSerial,
  logReplacement,
  serialsTheoMay,
  type DoiTac,
  type DonDaiLy,
  type SerialKho,
  type SuDungSerial,
  type TrangThai,
} from '@/app/actions'
import { huyLapMay, suaNgayBaoHanhBo, docThongTinLap, type ThongTinLap } from '@/app/may/huy-lap-actions'
import { boSungSerial } from '@/app/may/chua-serial-actions'
import { GanDaiLy } from '@/components/GanDaiLy'
import { QuanLyMay } from '@/components/QuanLyMay'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { thongBao } from '@/components/ui/sonner'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { NHAN_DO_CHAC, type DoChacNgayLap } from '@/lib/danhSach'
import { maLoiNgan, maMayNgan } from '@/lib/may/ten-ngan'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Item, ItemContent, ItemDescription, ItemTitle } from '@/components/ui/item'
import { cn } from '@/lib/utils'
import type { MayHoSo } from './HoSoKhach'

/** Quyền thao tác máy (page hỏi `hoiQuyen` — như trang máy cũ). */
export type QuyenMay = { kichHoat: boolean; lichKT: boolean; lapThuDoi: boolean; suaKhach: boolean; khoSerial: boolean; thayLoi: boolean }

const homNay = ngayVNHomNay
type KQ = { ok: true } | { ok: false; error: string }
/** Server action trả {ok:false} → ném lỗi để ConfirmDialog giữ hộp + hiện Alert. */
const chay = async (p: Promise<KQ>) => {
  const r = await p
  if (!r.ok) throw new Error(r.error)
  return r
}

type Mo = '' | 'kich' | 'bo' | 'serial' | 'huy' | 'dai-ly' | 'quan-ly'

/**
 * Thao tác của MỘT máy (CEO 08/12 "làm thử", rồi "các action thành dạng nút gán giá trị"): hàng CHIP dưới lưới thuộc tính
 * (học hàng chip đầu trang khách — `ChipThuocTinh`): có giá trị → icon + giá trị, trống → "+ tên"; bấm → hộp sửa.
 * Chip: Bảo hành (kích hoạt / sửa ngày · cả bộ) · Bổ sung serial · Đại lý · Trạng thái (đổi máy, nhật ký) · Lịch thay lõi.
 * Việc phá dữ liệu (Huỷ máy nhập nhầm) KHÔNG làm chip — nút "Huỷ máy" hiện sẵn ở đầu thẻ (CEO 08/12 "cho ra ngoài, không
 * nhét vào menu"). Trả `chips`, `menu` (nút đầu thẻ; null = không có), `hop`.
 */
export function useThaoTacMay(may: MayHoSo, khachId: string, quyen: QuyenMay) {
  const router = useRouter()
  const [mo, setMo] = useState<Mo>('')
  const [loi, setLoi] = useState<ReactNode>(null)
  // Bộ combo / huỷ được không + đại lý — đọc khi thẻ hiện (chỉ thẻ của máy đang chọn được dựng). Lỗi → coi như không có.
  const [lap, setLap] = useState<ThongTinLap | null | undefined>(undefined)
  const [daiLy, setDaiLy] = useState<string | null>(null)
  const taiDaiLy = () =>
    void daiLyCuaMay(may.serial)
      .then((d) => setDaiLy(d.dai_ly_ten))
      .catch(() => setDaiLy(null))
  useEffect(() => {
    void docThongTinLap(may.serial).then(setLap).catch(() => setLap(null))
    taiDaiLy()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- đọc lại theo máy; taiDaiLy chỉ đóng gói lời gọi
  }, [may.serial])
  const [ngay, setNgay] = useState<string | null>(null)
  const [lyDo, setLyDo] = useState('')
  const [serial, setSerial] = useState('')
  const [kho, setKho] = useState<SerialKho[]>([])
  const xong = (chu: string) => {
    thongBao.xong(chu)
    router.refresh()
    lamMoiHoSo() // panel Xem nhanh khách (danh sách) đọc lại hồ sơ
  }
  const moHop = (m: Mo) => {
    setLoi(null)
    setMo(m)
    if (m === 'kich') setNgay(may.warranty_start ?? may.install_date ?? homNay())
    if (m === 'bo') setNgay(lap?.install_date ?? may.install_date ?? null)
    if (m === 'huy') setLyDo('')
    if (m === 'serial') {
      setSerial('')
      if (may.internal_code) void serialsTheoMay(may.internal_code).then(setKho).catch(() => setKho([]))
    }
  }
  const dong = (o: boolean) => !o && setMo('')
  const laBo = !!lap?.la_bo
  const ten = laBo ? 'bộ' : 'máy'
  // Tiêu đề hộp gọi máy bằng mã ngắn ("CTD50"), serial dài để ở mô tả — serial 20 ký tự làm tiêu đề xuống dòng.
  const goi = maMayNgan(may)
  const chips = (
    // Ô thẻ (CEO 08/12 "dùng hẳn dạng thẻ"): DS `Item outline sm` asChild <button> — nhãn mờ trên, giá trị dưới; trống → "+ Thêm".
    // 2 cột, khe 12 = lưới thuộc tính trên → mép ô cột 2 thẳng chữ "Bảo hành".
    <div role="group" aria-label={`Thao tác máy ${goi}`} className="grid grid-cols-2 gap-3 border-none border-current">
      {quyen.kichHoat && may.cho_serial && <OThe nhan="Serial" trong="Bổ sung" onClick={() => moHop('serial')} />}
      {quyen.kichHoat && !may.cho_serial && !laBo && (
        <OThe
          nhan="Bảo hành"
          icon={<ShieldCheck aria-hidden="true" />}
          giaTri={may.warranty_activated && 'Đã kích hoạt'}
          trong="Kích hoạt"
          onClick={() => moHop('kich')}
        />
      )}
      {quyen.kichHoat && laBo && (
        <OThe nhan="Ngày BH cả bộ" icon={<CalendarBlank aria-hidden="true" />} giaTri={lap?.install_date && hienNgay(lap.install_date)} onClick={() => moHop('bo')} />
      )}
      <OThe nhan="Đại lý" icon={<Storefront aria-hidden="true" />} giaTri={daiLy} onClick={() => moHop('dai-ly')} />
      <OThe
        nhan="Trạng thái máy"
        icon={<Pulse aria-hidden="true" />}
        giaTri={may.status && (NHAN_TT_MAY[may.status] ?? may.status)}
        onClick={() => moHop('quan-ly')}
      />
      {quyen.lichKT && (
        <OThe
          nhan="Lịch thay lõi"
          trong="Tạo lịch"
          onClick={() => router.push(`/ky-thuat?kh=${encodeURIComponent(khachId)}&loai=thay_loi&ref=${encodeURIComponent(may.serial)}`)}
        />
      )}
    </div>
  )

  const menu =
    quyen.kichHoat && lap?.huy_duoc ? (
      <Button variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)" onClick={() => moHop('huy')} aria-label={`Huỷ ${ten} ${goi} (nhập nhầm)`}>
        <Trash aria-hidden="true" />
        Huỷ {ten}
      </Button>
    ) : null

  const hop = (
    <>
      <ConfirmDialog
        open={mo === 'kich'}
        onOpenChange={dong}
        tieuDe={may.warranty_activated ? `Sửa ngày bắt đầu bảo hành ${goi}?` : `Kích hoạt bảo hành ${goi}?`}
        moTa={`Serial ${may.serial}. ${may.warranty_activated ? 'Hạn bảo hành tính lại từ ngày mới' : 'Hạn bảo hành tính từ ngày này'}; ngày lắp đổi theo.`}
        nutXacNhan={may.warranty_activated ? 'Lưu ngày' : 'Kích hoạt'}
        khoaXacNhan={!ngay}
        loi={loi}
        onXacNhan={() =>
          chay(activateWarranty(may.serial, ngay!))
            .then(() => xong(may.warranty_activated ? `Đã đổi ngày bảo hành sang ${hienNgay(ngay)}` : 'Đã kích hoạt bảo hành'))
            .catch((e: Error) => {
              setLoi(e.message)
              throw e
            })
        }
      >
        <Field>
          <FieldLabel>Ngày bắt đầu bảo hành</FieldLabel>
          <DatePicker value={ngay} onValueChange={setNgay} max={homNay()} aria-label="Ngày bắt đầu bảo hành" />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={mo === 'bo'}
        onOpenChange={dong}
        tieuDe={`Sửa ngày bảo hành cả bộ ${goi}?`}
        moTa={`Ngày lắp bộ và ${lap?.con.length ?? 0} thiết bị đổi theo; hạn bảo hành từng thiết bị tính lại.`}
        nutXacNhan={`Lưu cho ${lap?.con.length ?? 0} thiết bị`}
        khoaXacNhan={!ngay}
        loi={loi}
        onXacNhan={async () => {
          const r = await suaNgayBaoHanhBo(may.serial, ngay!)
          if (!r.ok) {
            setLoi(r.error)
            throw new Error(r.error)
          }
          xong(`Đã đổi ngày bảo hành cả bộ — tính lại ${r.so_thiet_bi} thiết bị`)
        }}
      >
        <Field>
          <FieldLabel>Ngày bắt đầu bảo hành</FieldLabel>
          <DatePicker value={ngay} onValueChange={setNgay} max={homNay()} aria-label="Ngày bắt đầu bảo hành cả bộ" />
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={mo === 'serial'}
        onOpenChange={dong}
        tieuDe="Bổ sung serial thật?"
        moTa={`Máy đang dùng mã tạm ${may.serial}. Bảo hành, ticket, lịch bảo trì giữ nguyên.`}
        nutXacNhan="Lưu serial"
        khoaXacNhan={!serial.trim()}
        loi={loi}
        onXacNhan={async () => {
          const r = await boSungSerial(may.serial, serial)
          if (!r.ok) {
            setLoi(r.error)
            throw new Error(r.error)
          }
          xong(`Đã bổ sung serial ${r.serial}`)
        }}
      >
        <Field>
          <FieldLabel>Serial</FieldLabel>
          {/* Gợi ý serial tồn kho của đúng mã máy — datalist gốc của trình duyệt (gõ để lọc). */}
          <Input data-autofocus value={serial} onChange={(e) => setSerial(e.target.value)} list={`kho-${may.serial}`} placeholder="Chọn serial trong kho hoặc gõ" />
          <datalist id={`kho-${may.serial}`}>
            {kho.map((s) => (
              <option key={s.serial} value={s.serial} />
            ))}
          </datalist>
        </Field>
      </ConfirmDialog>

      <ConfirmDialog
        open={mo === 'huy'}
        onOpenChange={dong}
        tieuDe={`Huỷ ${ten} ${goi}?`}
        moTa={`Serial ${may.serial}`}
        hauQua={[
          laBo ? `Huỷ cả ${lap?.con.length ?? 0} thiết bị trong bộ` : 'Máy rời khỏi khách',
          'Xoá bảo hành đã kích hoạt; serial thật trả về kho',
          'Không hoàn tác được — chỉ dùng khi nhập nhầm',
        ]}
        nutXacNhan={`Huỷ ${ten}`}
        color="danger"
        pha
        khoaXacNhan={lyDo.trim().length < 5}
        loi={loi}
        onXacNhan={async () => {
          const r = await huyLapMay(may.serial, lyDo)
          if (!r.ok) {
            setLoi(r.error)
            throw new Error(r.error)
          }
          xong(`Đã huỷ ${ten} ${goi}`)
        }}
      >
        <Field>
          <FieldLabel>Lý do</FieldLabel>
          <Input value={lyDo} onChange={(e) => setLyDo(e.target.value)} maxLength={320} placeholder="Vd: nhập nhầm khách, chọn sai bộ" />
        </Field>
      </ConfirmDialog>

      {mo === 'dai-ly' && (
        <HopDaiLy
          serial={may.serial}
          goi={goi}
          dong={() => {
            setMo('')
            taiDaiLy() // GanDaiLy lưu ngay trong hộp → đóng hộp thì chip đọc lại tên đại lý
          }}
        />
      )}
      {mo === 'quan-ly' && <HopQuanLy may={may} goi={goi} quyen={quyen} dong={() => setMo('')} />}
    </>
  )
  return { chips, menu, hop }
}

/** Một ô thẻ thao tác: tên trường (mờ) trên · giá trị (icon + chữ) dưới; chưa có → "+ <trong>" mờ. Bấm cả ô mở hộp sửa. */
function OThe({ nhan, giaTri, icon, trong = 'Thêm', onClick }: { nhan: string; giaTri?: ReactNode; icon?: ReactNode; trong?: string; onClick: () => void }) {
  const co = !(giaTri === null || giaTri === undefined || giaTri === false || giaTri === '')
  return (
    <Item variant="outline" size="sm" asChild>
      <button type="button" onClick={onClick}>
        <ItemContent className="min-w-0 gap-0.5">
          <ItemDescription className="text-[12px] leading-4">{nhan}</ItemDescription>
          <ItemTitle className={cn('max-w-full [&_svg]:size-(--control-icon-size-sm) [&_svg]:shrink-0', !co && 'font-normal text-muted-foreground')}>
            {co ? icon : <Plus aria-hidden="true" />}
            <span className="truncate">{co ? giaTri : trong}</span>
          </ItemTitle>
        </ItemContent>
      </button>
    </Item>
  )
}

/** Dialog chờ dữ liệu: tải khi mở, trong lúc chờ hiện spinner. */
function HopTai<T>({ tieuDe, moTa, tai, dong, children }: { tieuDe: string; moTa?: string; tai: T | null; dong: () => void; children: (d: T) => ReactNode }) {
  return (
    <Dialog open onOpenChange={(o) => !o && dong()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{tieuDe}</DialogTitle>
          {moTa && <DialogDescription>{moTa}</DialogDescription>}
        </DialogHeader>
        <DialogBody>{tai ? children(tai) : <Spinner aria-label="Đang tải" />}</DialogBody>
      </DialogContent>
    </Dialog>
  )
}

/** Tải một lần khi hộp mở (hộp mount theo lượt mở). */
function useTai<T>(f: () => Promise<T>) {
  const [d, setD] = useState<T | null>(null)
  useEffect(() => {
    void f().then(setD)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tải đúng một lần mỗi lượt mở
  }, [])
  return d
}

function HopDaiLy({ serial, goi, dong }: { serial: string; goi: string; dong: () => void }) {
  const d = useTai(() => Promise.all([daiLyCuaMay(serial), donDaiLyChon(), doiTacChon()]))
  return (
    <HopTai tieuDe={`Đại lý của ${goi}`} moTa={`Serial ${serial}`} tai={d} dong={dong}>
      {([dl, don, doiTac]: [{ dai_ly_ten: string | null; dai_ly_don: string | null }, DonDaiLy[], DoiTac[]]) => (
        <GanDaiLy serial={serial} daiLyTen={dl.dai_ly_ten} daiLyDon={dl.dai_ly_don} doiTacList={doiTac} donList={don} />
      )}
    </HopTai>
  )
}

function HopQuanLy({ may, goi, quyen, dong }: { may: MayHoSo; goi: string; quyen: QuyenMay; dong: () => void }) {
  const d = useTai(() => Promise.all([lichSuSerial(may.serial), dsTrangThai()]))
  return (
    <HopTai tieuDe={`Trạng thái · nhật ký ${goi}`} moTa={`Serial ${may.serial}`} tai={d} dong={dong}>
      {([vd, ds]: [{ trang_thai: string | null; su_kien: SuDungSerial[] }, TrangThai[]]) => (
        <QuanLyMay
          serial={may.serial}
          internalCode={may.internal_code}
          trangThai={vd.trang_thai}
          suKien={vd.su_kien}
          dangLap
          ds={ds}
          choLapThuDoi={quyen.lapThuDoi}
          choSuaKhach={quyen.suaKhach}
          choKhoSerial={quyen.khoSerial}
        />
      )}
    </HopTai>
  )
}

/**
 * Thay lõi ở đầu THẺ lõi (CEO 08/12 mỗi lõi một thẻ; "cho ra ngoài, không nhét vào menu"): nút "Đã thay" hiện sẵn → hộp
 * chọn ngày, mặc định hôm nay (gộp "hôm nay" + "ngày khác" cũ). `menu(l)` = nút (null khi không quyền), `hop` = hộp ngày.
 */
export function useThayLoi(serial: string, cho: boolean) {
  const router = useRouter()
  // `serial` của lõi (LoiCD.serial) thắng serial máy: lõi thiết bị trong Hệ thuộc serial con, không phải serial hệ.
  const [loi, setLoi] = useState<{ ma: string; ten: string; serial: string } | null>(null)
  const [ngay, setNgay] = useState<string | null>(null)
  const [err, setErr] = useState<ReactNode>(null)
  const ghi = async (s: string, ma: string, ten: string, n: string) => {
    const r = await logReplacement({ serial: s, filter_code: ma, replaced_at: n })
    if (!r.ok) throw new Error(r.error)
    thongBao.xong(`Đã ghi thay ${ten} ngày ${hienNgay(n)}`)
    router.refresh()
    lamMoiHoSo()
  }
  const menu = (l: { filter_code: string; filter_name: string | null; serial?: string }) => {
    if (!cho) return null
    const ten = maLoiNgan(l)
    return (
      <Button
        // Cùng khuôn nút "+ Ticket mới" (CEO 08/12): outline, bo 8, cao 32.
        variant="outline"
        shape="rounded"
        size="xs"
        className="rounded-(--radius-md)"
        aria-label={`Đã thay lõi ${ten}`}
        onClick={() => {
          setErr(null)
          setNgay(homNay())
          setLoi({ ma: l.filter_code, ten, serial: l.serial ?? serial })
        }}
      >
        <ArrowsClockwise aria-hidden="true" />
        Đã thay
      </Button>
    )
  }
  const hop = (
    <ConfirmDialog
      open={!!loi}
      onOpenChange={(o) => !o && setLoi(null)}
      tieuDe={`Ghi thay ${loi?.ten ?? ''}?`}
      moTa="Hạn thay kế tiếp tính từ ngày này."
      nutXacNhan="Ghi thay lõi"
      khoaXacNhan={!ngay}
      loi={err}
      onXacNhan={() =>
        ghi(loi!.serial, loi!.ma, loi!.ten, ngay!).catch((e: Error) => {
          setErr(e.message)
          throw e
        })
      }
    >
      <Field>
        <FieldLabel>Ngày thay</FieldLabel>
        <DatePicker value={ngay} onValueChange={setNgay} max={homNay()} aria-label="Ngày thay" />
      </Field>
    </ConfirmDialog>
  )
  return { menu, hop }
}

/** `installed_base.status` (CHECK active · moved · removed). Ngày bắt đầu BH = ngày lắp (một mốc) → không lặp dòng. */
const NHAN_TT_MAY: Record<string, string> = { active: 'Đang dùng', moved: 'Đã chuyển', removed: 'Đã gỡ' }

/**
 * Thuộc tính phụ của thẻ máy — các Ô CÙNG LƯỚI 2 cột với Ngày lắp | Bảo hành (nhãn trên, giá trị dưới — CEO 08/12 chọn "lưới
 * Ngày lắp/BH", hiện hết, không gập). Trạng thái máy là chip sửa được (`useThaoTacMay`) nên không lặp ở đây. Ngày lắp chỉ là
 * ước lượng → câu cảnh báo luôn hiện (CS đọc hạn BH rồi báo chắc nịch cho khách là sai). `duoi` = hàng chip thao tác.
 */
export function ThuocTinhMay({ may, duoi, thietBi }: { may: MayHoSo; duoi?: ReactNode; thietBi?: ReactNode }) {
  const [thayThe, setThayThe] = useState<string | null>(null)
  useEffect(() => {
    void lichSuSerial(may.serial)
      .then((v) => {
        const s = v.su_kien.find((x) => x.su_kien === 'doi_may_lap_moi')
        setThayThe(s ? (s.ghi_chu ?? 'kế thừa bảo hành + khách của máy cũ') : null)
      })
      .catch(() => setThayThe(null))
  }, [may.serial])
  const doChac = may.ngay_lap_do_chac as DoChacNgayLap | null | undefined
  const o: [string, ReactNode][] = [
    ['Mã nội bộ', may.internal_code],
    ['Nhóm', may.category_l2],
    ['Hết BH linh kiện', may.warranty_core_end && <span className="tabular-nums">{hienNgay(may.warranty_core_end)}</span>],
    ['Ghi chú', may.ghi_chu],
    ...(thayThe ? [['Máy thay thế', thayThe] as [string, ReactNode]] : []),
  ]
  return (
    <>
      {o.map(([nhan, gt]) => (
        <PropertyList key={nhan} layout="stack">
          <PropertyRow nhan={nhan}>{gt}</PropertyRow>
        </PropertyList>
      ))}
      {/* Hệ (bundle — GLOSSARY.md): thiết bị trong hệ trên MỘT dòng cả bề ngang thẻ, bấm mã → trang thiết bị (CEO 15/12 "WH30A gồm 3 sản phẩm"). */}
      {thietBi ?? (!!may.con?.length && (
        <PropertyList layout="stack" className="col-span-2">
          <PropertyRow nhan="Thiết bị trong hệ">
            <span className="flex flex-wrap gap-x-3 border-none border-current">
              {may.con.map((c) => (
                <Link key={c.serial} href={`/may/${encodeURIComponent(c.serial)}`} prefetch={false} title={c.serial} className="hover:underline">
                  {c.internal_code ?? c.serial}
                </Link>
              ))}
            </span>
          </PropertyRow>
        </PropertyList>
      ))}
      {doChac && doChac !== 'chinh_xac' && (
        <p className="col-span-2 text-[13px] leading-5 text-(--color-text-warning)">{NHAN_DO_CHAC[doChac]} — ngày lắp chỉ là ước lượng</p>
      )}
      {duoi && <div className="col-span-2 mt-3 border-none border-current">{duoi}</div>}
    </>
  )
}

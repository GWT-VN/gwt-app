'use client'

// Thao tác của MỘT máy ngay trên thẻ máy tab "Máy & ticket" (CEO 08/12 "làm thử": gom trang máy cũ /may/[serial] về trang
// khách). Menu ⋯ ở đầu thẻ máy · lõi lọc: chuột phải dòng lõi (khuôn A10). Hộp thoại = ConfirmDialog/Dialog DS.
// ponytail: "Gán đại lý" và "Trạng thái · đổi máy · nhật ký" còn mượn ruột cũ (GanDaiLy / QuanLyMay) trong Dialog DS —
// chuyển sang ô DS khi CEO chốt hướng.
import { useEffect, useId, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CaretDown, CaretUp, DotsThree } from '@phosphor-icons/react/ssr'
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
import { ContextMenuItem } from '@/components/ui/context-menu'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { thongBao } from '@/components/ui/sonner'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { NHAN_DO_CHAC, type DoChacNgayLap } from '@/lib/danhSach'
import { cn } from '@/lib/utils'
import { maMayNgan } from '@/lib/may/ten-ngan'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { NUT_PHANG } from '@/components/ui/thuoc-tinh-cot'
import type { MayHoSo } from './HoSoKhach'

/** Quyền thao tác máy (page hỏi `hoiQuyen` — như trang máy cũ). */
export type QuyenMay = { kichHoat: boolean; lichKT: boolean; lapThuDoi: boolean; suaKhach: boolean; khoSerial: boolean; thayLoi: boolean }

const homNay = () => new Date().toISOString().slice(0, 10)
type KQ = { ok: true } | { ok: false; error: string }
/** Server action trả {ok:false} → ném lỗi để ConfirmDialog giữ hộp + hiện Alert. */
const chay = async (p: Promise<KQ>) => {
  const r = await p
  if (!r.ok) throw new Error(r.error)
  return r
}

type Mo = '' | 'kich' | 'bo' | 'serial' | 'huy' | 'dai-ly' | 'quan-ly'

/** Menu ⋯ ở đầu thẻ máy: kích hoạt / sửa ngày BH · bổ sung serial · đại lý · trạng thái & nhật ký · lịch thay lõi · huỷ máy. */
export function MenuMay({ may, khachId, quyen }: { may: MayHoSo; khachId: string; quyen: QuyenMay }) {
  const router = useRouter()
  const [mo, setMo] = useState<Mo>('')
  const [loi, setLoi] = useState<ReactNode>(null)
  // Bộ combo / thiết bị trong bộ / huỷ được không — đọc khi mở menu lần đầu (máy lẻ hay bộ quyết định mục nào hiện).
  const [lap, setLap] = useState<ThongTinLap | null | undefined>(undefined)
  const [ngay, setNgay] = useState<string | null>(null)
  const [lyDo, setLyDo] = useState('')
  const [serial, setSerial] = useState('')
  const [kho, setKho] = useState<SerialKho[]>([])
  const xong = (chu: string) => {
    thongBao.xong(chu)
    router.refresh()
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

  return (
    <>
      <DropdownMenu onOpenChange={(o) => o && lap === undefined && void docThongTinLap(may.serial).then(setLap).catch(() => setLap(null))}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Thao tác máy ${may.serial}`}>
            <DotsThree aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {quyen.kichHoat && may.cho_serial && <DropdownMenuItem onSelect={() => moHop('serial')}>Bổ sung serial…</DropdownMenuItem>}
          {quyen.kichHoat && !may.cho_serial && !laBo && (
            <DropdownMenuItem onSelect={() => moHop('kich')}>{may.warranty_activated ? 'Sửa ngày bắt đầu bảo hành…' : 'Kích hoạt bảo hành…'}</DropdownMenuItem>
          )}
          {quyen.kichHoat && laBo && <DropdownMenuItem onSelect={() => moHop('bo')}>Sửa ngày bảo hành cả bộ…</DropdownMenuItem>}
          {quyen.lichKT && (
            <DropdownMenuItem asChild>
              <Link href={`/ky-thuat?kh=${encodeURIComponent(khachId)}&loai=thay_loi&ref=${encodeURIComponent(may.serial)}`} prefetch={false}>
                Tạo lịch thay lõi
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => moHop('dai-ly')}>Gán đại lý…</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => moHop('quan-ly')}>Trạng thái · đổi máy · nhật ký…</DropdownMenuItem>
          {quyen.kichHoat && (lap === undefined || lap?.huy_duoc) && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" disabled={lap === undefined} onSelect={() => moHop('huy')}>
                Huỷ {ten} (nhập nhầm)…
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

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

      {mo === 'dai-ly' && <HopDaiLy serial={may.serial} goi={goi} dong={() => setMo('')} />}
      {mo === 'quan-ly' && <HopQuanLy may={may} goi={goi} quyen={quyen} dong={() => setMo('')} />}
    </>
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
 * Thay lõi trên dòng lõi (chuột phải — `ListView menuDong`): "Đã thay hôm nay" một chạm (như nút cũ `ThayLoiButton`) ·
 * "Đã thay ngày khác…" hỏi ngày. Trả `menu` cho ListView + `hop` (hộp chọn ngày) để đặt cạnh.
 */
export function useThayLoi(serial: string, cho: boolean) {
  const router = useRouter()
  const [loi, setLoi] = useState<{ ma: string; ten: string } | null>(null)
  const [ngay, setNgay] = useState<string | null>(null)
  const [err, setErr] = useState<ReactNode>(null)
  const ghi = async (ma: string, ten: string, n: string) => {
    const r = await logReplacement({ serial, filter_code: ma, replaced_at: n })
    if (!r.ok) throw new Error(r.error)
    thongBao.xong(`Đã ghi thay ${ten} ngày ${hienNgay(n)}`)
    router.refresh()
  }
  const menu = cho
    ? (l: { filter_code: string; filter_name: string | null }) => {
        const ten = l.filter_name || l.filter_code
        return (
          <>
            <ContextMenuItem onSelect={() => void ghi(l.filter_code, ten, homNay()).catch((e: Error) => thongBao.loi(e.message))}>Đã thay hôm nay</ContextMenuItem>
            <ContextMenuItem
              onSelect={() => {
                setErr(null)
                setNgay(homNay())
                setLoi({ ma: l.filter_code, ten })
              }}
            >
              Đã thay ngày khác…
            </ContextMenuItem>
          </>
        )
      }
    : undefined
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
        ghi(loi!.ma, loi!.ten, ngay!).catch((e: Error) => {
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
 * Thuộc tính phụ của thẻ máy (khuôn panel B4 — gập sau "N thuộc tính nữa", nút phẳng như `ThuocTinhCot`). Ngày lắp chỉ là
 * ước lượng → câu cảnh báo LUÔN hiện (CS đọc hạn BH rồi báo chắc nịch cho khách là sai). Máy thay thế: đọc nhật ký khi mở.
 */
export function ThuocTinhMay({ may }: { may: MayHoSo }) {
  const [mo, setMo] = useState(false)
  const [thayThe, setThayThe] = useState<string | null | undefined>(undefined)
  const id = useId()
  const doMo = () => {
    setMo((m) => !m)
    if (thayThe === undefined)
      void lichSuSerial(may.serial)
        .then((v) => {
          const s = v.su_kien.find((x) => x.su_kien === 'doi_may_lap_moi')
          setThayThe(s ? (s.ghi_chu ?? 'kế thừa bảo hành + khách của máy cũ') : null)
        })
        .catch(() => setThayThe(null))
  }
  const doChac = may.ngay_lap_do_chac as DoChacNgayLap | null | undefined
  const rows: [string, ReactNode][] = [
    ['Mã nội bộ', may.internal_code],
    ['Nhóm', may.category_l2],
    ['Trạng thái máy', may.status && (NHAN_TT_MAY[may.status] ?? may.status)],
    ['Hết BH linh kiện', may.warranty_core_end && <span className="tabular-nums">{hienNgay(may.warranty_core_end)}</span>],
    ['Ghi chú', may.ghi_chu],
    ...(thayThe ? [['Máy thay thế', thayThe] as [string, ReactNode]] : []),
  ]
  return (
    <>
      {doChac && doChac !== 'chinh_xac' && (
        <p className="mt-2 text-[13px] leading-5 text-(--color-text-warning)">{NHAN_DO_CHAC[doChac]} — ngày lắp chỉ là ước lượng</p>
      )}
      {mo && (
        <PropertyList id={id} className="mt-3">
          {rows.map(([nhan, gt]) => (
            <PropertyRow key={nhan} nhan={nhan}>
              {gt}
            </PropertyRow>
          ))}
        </PropertyList>
      )}
      <Button
        variant="ghost"
        size="xs"
        shape="rounded"
        className={cn(NUT_PHANG, 'mt-2 mb-px -ml-(--control-gutter-2xs) [&_svg]:size-(--control-icon-size-xs) aria-expanded:bg-transparent')}
        aria-expanded={mo}
        aria-controls={id}
        onClick={doMo}
      >
        {mo ? <CaretUp aria-hidden="true" /> : <CaretDown aria-hidden="true" />}
        {mo ? 'Ẩn bớt' : `${rows.length} thuộc tính nữa`}
      </Button>
    </>
  )
}

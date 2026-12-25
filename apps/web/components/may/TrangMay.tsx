'use client'

// Nội dung trang máy /may/[serial] — cùng khuôn trang ticket: tiêu đề → trường của máy (`ThuocTinhCot`, KHÔNG bọc thẻ — CEO 25/12
// "sao phần trường thông tin này không cho lên dưới tiêu đề mà lại cho thành thẻ") → Ticket · Lõi / Thiết bị trong hệ · Nhật ký.
// Hộp thoại mượn nguyên của thẻ máy trang khách (`useThaoTacMay`) và `useQuanLyMay` — không có form riêng của trang.
import type { ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { differenceInMonths, parseISO } from 'date-fns'
import { AddressBook, Barcode, CalendarBlank, CalendarCheck, CalendarX, Globe, Hash, MapPin, NotePencil, Package, PencilSimple, Phone, Plus, Pulse, ShieldCheck, Stack, Storefront, Tag, User } from '@phosphor-icons/react/ssr'
import type { Icon } from '@phosphor-icons/react'
import type { Machine, MayKhoInfo, SuDungSerial, Ticket, TrangThai } from '@/app/actions'
import type { ThietBiBo } from '@/app/may/huy-lap-actions'
import { ChiDoc } from '@/app/ticket/_danh-sach/xem-nhanh-f'
import { BaoHanhMay } from '@/components/BangMay'
import { DoiTrangThaiKho } from '@/components/DoiTrangThaiKho'
import type { LoiCD } from '@/components/khach/chan-dung'
import { Dem, TheTicket } from '@/components/khach/HoSoKhach'
import { ChoSerial, SoDoHe, TheLoi } from '@/components/khach/TabMay'
import { useThaoTacMay, useThayLoi, type QuyenMay } from '@/components/khach/ThaoTacMay'
import { LichSuThayLoi, type LanThay } from '@/components/LichSuThayLoi'
import { AnhMay } from '@/components/may/AnhMay'
import { MaBanGhi } from '@/components/khung/DuongVe'
import { useQuanLyMay } from '@/components/QuanLyMay'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ItemGroup } from '@/components/ui/item'
import { PageHeader } from '@/components/ui/page-header'
import { TheGap } from '@/components/ui/the-gap'
import { NUT_PHANG, ThuocTinhCot } from '@/components/ui/thuoc-tinh-cot'
import type { CotBang } from '@/components/ui/use-cot-bang'
import { NHAN_DO_CHAC } from '@/lib/danhSach'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { duongHoSoKhach } from '@/lib/khach/duong'
import { cn } from '@/lib/utils'

type VongDoi = { trangThai: string | null; suKien: SuDungSerial[]; ds: TrangThai[]; quyen: QuyenMay }

const cot = (id: string, ten: string, I: Icon): CotBang => ({ id, ten, icon: <I aria-hidden="true" />, kieu: 'thuong' })
/** Trường của máy, theo thứ tự hiện dưới tiêu đề. */
const TRUONG = [
  cot('khach', 'Khách', User), cot('sdt', 'Số điện thoại', Phone), cot('dia_chi', 'Địa chỉ lắp', MapPin), cot('tt', 'Trạng thái', Pulse), cot('serial', 'Serial', Hash),
  cot('bh', 'Bảo hành', ShieldCheck), cot('bh_tu', 'Bắt đầu BH', CalendarBlank), cot('bh_may', 'Hết BH máy', CalendarX), cot('bh_lk', 'Hết BH linh kiện', CalendarCheck),
  cot('dai_ly', 'Đại lý', Storefront), cot('he', 'Thuộc hệ', Stack), cot('ghi_chu', 'Ghi chú', NotePencil),
  cot('ma', 'Mã nội bộ', Barcode), cot('nhom', 'Nhóm', Tag), cot('ma_goc', 'Mã quốc tế', Globe), cot('po', 'Đợt nhập', Package),
]

/** Mã · tên → trường → nội dung, số đo của trang ticket. Trường không có trong `o` → không hiện; có mà trống → "Chưa có". */
function Khung({ serial, ten, anh, sua, o, an = [], children }: { serial: string; ten: string | null; /** Mã máy để lấy ảnh cạnh cột trường. */ anh?: string | null; sua?: ReactNode; o: Record<string, ReactNode>; an?: string[]; children: ReactNode }) {
  return (
    <>
      <div className="contents [&_[data-slot=page-header-top]]:min-h-0">
        <PageHeader duongDan={<MaBanGhi hienTai={<span className="font-medium tabular-nums">{serial}</span>} />} tieuDe={ten ?? serial} hanhDong={sua} />
      </div>
      <div data-module="thong-tin-may" className="@container mt-3 border-none border-current">
        {/* Ảnh máy bên phải cột trường; khổ hẹp thì lên trên. */}
        <div className="flex flex-col-reverse gap-4 border-none border-current @[600px]:flex-row @[600px]:justify-between">
          <div className="min-w-0 flex-1 border-none border-current">
            <ThuocTinhCot cot={TRUONG} an={an} boQua={TRUONG.filter((x) => !(x.id in o)).map((x) => x.id)} o={(id) => o[id]} />
          </div>
          <AnhMay ma={anh} className="w-32 self-start @[600px]:w-50" />
        </div>
      </div>
      <div className="mt-4 flex min-w-0 flex-col gap-3 border-none border-current">{children}</div>
    </>
  )
}

/** Chỉ giữ trường có giá trị (mã phụ, ghi chú: trống thì bỏ dòng, không ghi "Chưa có"). */
const coGiaTri = (o: Record<string, ReactNode>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v))

/** Giá trị bấm để sửa trong một dòng trường; trống → "+ <tên việc>" mờ. */
function NutTruong({ giaTri, trong, nhan, onClick }: { giaTri?: ReactNode; trong: string; nhan?: string; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="xs"
      shape="rounded"
      aria-label={giaTri ? nhan : undefined}
      className={cn(NUT_PHANG, '-ml-(--control-gutter-2xs) max-w-[calc(100%+var(--control-gutter-2xs))] text-[length:inherit] font-normal', giaTri && 'text-foreground')}
      onClick={onClick}
    >
      {giaTri ? <span className="truncate">{giaTri}</span> : <><Plus aria-hidden="true" />{trong}</>}
    </Button>
  )
}

const TheNhatKy = ({ children }: { children: ReactNode }) => <TheGap coDinh ke tieuDe="Nhật ký">{children}</TheGap>

/** Máy CHƯA lắp cho khách nào (tồn kho, trưng bày, bảo trì…). */
export function TrangMayKho({ kho, trangThai, suKien, ds, quyen }: { kho: MayKhoInfo } & VongDoi) {
  const q = useQuanLyMay({ serial: kho.serial, internalCode: kho.ma_noi_bo, suKien, ds, choKhoSerial: quyen.khoSerial })
  return (
    <>
      <Khung
        serial={kho.serial}
        ten={kho.ten_noi_bo}
        anh={kho.ma_noi_bo}
        o={{
          khach: quyen.khoSerial && <NutTruong trong="Lắp cho khách" onClick={() => q.mo('lap')} />,
          tt: <DoiTrangThaiKho serial={kho.serial} trangThai={trangThai} choDoiTrangThai={quyen.khoSerial} ds={ds} />,
          // Mã quốc tế trùng mã nội bộ (đa số máy) → không lặp.
          ...coGiaTri({ ma: kho.ma_noi_bo, ma_goc: kho.ma_goc !== kho.ma_noi_bo && kho.ma_goc, po: kho.po }),
        }}
      >
        <TheNhatKy>{q.nhatKy}</TheNhatKy>
      </Khung>
      {q.hop}
    </>
  )
}

/** Máy đang lắp cho khách (máy lẻ, thiết bị trong hệ, hoặc cả hệ). */
export function TrangMayLap({
  may, maGoc, po, boCha, con, tickets, loi, thayLoi, trangThai, suKien, ds, quyen,
}: {
  may: Machine
  maGoc?: string | null
  po?: string | null
  boCha: string | null
  con: ThietBiBo[]
  tickets: Ticket[]
  /** Lịch lõi của máy (hệ: của mọi thiết bị); null = không đọc được. */
  loi: LoiCD[] | null
  thayLoi: LanThay[]
} & VongDoi) {
  const router = useRouter()
  const khach = may.customer_id
  const q = useQuanLyMay({ serial: may.serial, internalCode: may.internal_code, suKien, ds, choKhoSerial: quyen.khoSerial })
  // Bổ sung serial → máy mang serial mới; huỷ → trang này không còn: đi tới chỗ còn đúng thay vì tải lại.
  const t = useThaoTacMay(may, khach ?? '', quyen, (serial) => router.replace(serial ? `/may/${encodeURIComponent(serial)}` : khach ? `/khach/${khach}` : '/serial'))
  const tl = useThayLoi(may.serial, quyen.thayLoi)
  const laHe = con.length > 0
  const thayThe = suKien.find((s) => s.su_kien === 'doi_may_lap_moi')
  const viec: [string, () => void][] = [
    ...(quyen.lapThuDoi ? [['Đổi máy (máy lỗi)', () => q.mo('doi_may')] as [string, () => void]] : []),
    ...(quyen.suaKhach ? [['Sửa serial gõ nhầm', () => q.mo('doi_serial')], ['Đổi khách', () => q.mo('doi_khach')]] as [string, () => void][] : []),
    ...(quyen.lichKT && khach ? [['Tạo lịch thay lõi', () => router.push(`/ky-thuat?kh=${khach}&loai=thay_loi&ref=${encodeURIComponent(may.serial)}`)] as [string, () => void]] : []),
  ]
  const pha: [string, () => void][] = [
    ...(quyen.suaKhach ? [['Gỡ khỏi khách', () => q.mo('go')] as [string, () => void]] : []),
    ...(quyen.kichHoat && t.lap?.huy_duoc ? [[`Huỷ ${laHe ? 'bộ' : 'máy'} (nhập nhầm)`, () => t.mo('huy')] as [string, () => void]] : []),
  ]
  const ngayBH = hienNgay(may.warranty_start ?? may.install_date, 'day-du')
  const daiLy = <NutTruong giaTri={t.daiLy} nhan={`Đại lý: ${t.daiLy}`} trong="Đại lý" onClick={() => t.mo('dai-ly')} />
  return (
    <>
      <Khung
        serial={may.serial}
        ten={may.product_name}
        anh={laHe ? null : may.internal_code}
        an={['ma', 'nhom', 'ma_goc', 'po', ...(t.daiLy ? [] : ['dai_ly'])]}
        o={{
          khach: khach && <ChiDoc ten={may.customer_name || 'Khách chưa có tên'} icon={<AddressBook />} href={duongHoSoKhach(khach)} />,
          ...(khach && { sdt: may.primary_phone, dia_chi: may.install_address }),
          ...(!laHe && {
            tt: (
              <span className="flex flex-wrap items-center gap-1.5 border-none border-current">
                <DoiTrangThaiKho serial={may.serial} trangThai={trangThai ?? 'da_lap'} choDoiTrangThai={false} ds={ds} />
                {thayThe && <Badge variant="soft" color="info" title={thayThe.ghi_chu ?? undefined}>Máy thay thế</Badge>}
              </span>
            ),
          }),
          ...(may.cho_serial && { serial: quyen.kichHoat ? <NutTruong trong="Bổ sung serial" onClick={() => t.mo('serial')} /> : <ChoSerial /> }),
          bh: <BaoHanhMay m={may} />,
          bh_tu: (
            <span className="block border-none border-current">
              {quyen.kichHoat ? (
                <NutTruong giaTri={(laHe || may.warranty_activated) && ngayBH} nhan={`Bắt đầu bảo hành: ${ngayBH}`} trong="Kích hoạt bảo hành" onClick={() => t.mo(laHe ? 'bo' : 'kich')} />
              ) : ngayBH}
              {/* Ngày đoán phải nhìn ra ngay — không thì CS báo chắc nịch hạn bảo hành cho khách. */}
              {may.ngay_lap_do_chac && may.ngay_lap_do_chac !== 'chinh_xac' && (
                <span className="block text-(--color-text-warning)">{NHAN_DO_CHAC[may.ngay_lap_do_chac]}, ngày chỉ là ước lượng</span>
              )}
            </span>
          ),
          ...coGiaTri({
            bh_may: may.warranty_full_end && (
              <>{hienNgay(may.warranty_full_end, 'day-du')}{may.con_han_may && <span className="ml-1.5 text-muted-foreground">còn {thangCon(may.warranty_full_end)} tháng</span>}</>
            ),
            bh_lk: hienNgay(may.warranty_core_end, 'day-du'),
            dai_ly: daiLy,
            he: boCha && <Link href={`/may/${encodeURIComponent(boCha)}`} prefetch={false} className="hover:underline">{boCha}</Link>,
            ghi_chu: may.ghi_chu,
            ma: may.internal_code,
            nhom: may.category_l2,
            ma_goc: maGoc !== may.internal_code && maGoc,
            po,
          }),
        }}
        sua={viec.length + pha.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <PencilSimple aria-hidden="true" />
                Chỉnh sửa
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {viec.map(([ten, lam]) => <DropdownMenuItem key={ten} onSelect={lam}>{ten}</DropdownMenuItem>)}
              {viec.length > 0 && pha.length > 0 && <DropdownMenuSeparator />}
              {pha.map(([ten, lam]) => <DropdownMenuItem key={ten} variant="destructive" onSelect={lam}>{ten}</DropdownMenuItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      >
        <TheGap coDinh ke tieuDe={<>Ticket <Dem n={tickets.length} /></>}>
          {tickets.length ? (
            <ItemGroup aria-label="Ticket của máy" className="flex flex-col gap-2">
              {tickets.map((tk) => <TheTicket key={tk.ticket_code} t={tk} mo={() => router.push(`/ticket/${encodeURIComponent(tk.ticket_code)}`)} sua={null} />)}
            </ItemGroup>
          ) : (
            <p className="m-0 text-muted-foreground">Chưa có ticket</p>
          )}
        </TheGap>
        {laHe ? (
          <TheGap coDinh ke tieuDe="Thiết bị trong hệ">
            <SoDoHe con={con.map((c) => ({ ...c, product_name: loi?.find((l) => l.serial === c.serial)?.product_name ?? null }))} loi={loi} thayLoi={quyen.thayLoi} />
          </TheGap>
        ) : loi?.length ? (
          <div className="grid grid-cols-1 gap-3 border-none border-current @[480px]:grid-cols-2">
            {loi.map((l) => <TheLoi key={l.filter_code} l={l} menu={tl.menu(l)} />)}
          </div>
        ) : (
          <TheGap coDinh ke tieuDe="Lõi lọc">
            <p className="m-0 text-muted-foreground">{loi ? 'Chưa có lịch thay lõi' : 'Chưa đọc được lịch lõi'}</p>
          </TheGap>
        )}
        {thayLoi.length > 0 && <LichSuThayLoi serial={may.serial} items={thayLoi} />}
        <TheNhatKy>{q.nhatKy}</TheNhatKy>
      </Khung>
      {q.hop}
      {t.hop}
      {tl.hop}
    </>
  )
}

/** Số tháng tròn còn lại; còn hạn mà chưa đủ 1 tháng → 1, không báo hết sớm. */
const thangCon = (hetHan: string) => Math.max(1, differenceInMonths(parseISO(hetHan), new Date()))

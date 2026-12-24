'use client'

import { useMemo, type ReactNode } from 'react'
import Link from 'next/link'
import { DotsThree, HourglassMedium, Sliders } from '@phosphor-icons/react/ssr'
import type { SerialRow, TabView, TrangThai } from '@/app/actions'
import { tabSerial, TRUONG_SERIAL } from '@/app/serial/truong-serial'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { DoiTrangThaiKho } from '@/components/DoiTrangThaiKho'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { TooltipNhanh } from '@/components/ui/tooltip'
import type { CotDanhSach } from '@/components/ui/list-view'
import { hienNgay } from '@/lib/dinh-dang-ngay'

const href = (s: SerialRow) => `/may/${encodeURIComponent(s.serial)}`

function cotSerial(ds: TrangThai[], choDoi: boolean): CotF<SerialRow>[] {
  return [
    {
      id: 'serial', ten: 'Serial', kieu: 'sap', khoa: true, chinh: true, toiThieu: 120, title: (s) => s.serial,
      nghia: { tang: 'Serial từ A đến Z', giam: 'Serial từ Z đến A' },
      o: (s) => <Link href={href(s)} prefetch={false} className="font-medium tabular-nums hover:underline">{s.serial}</Link>,
    },
    // Máy (CEO 14/12): mã máy ngắn; lõi / linh kiện ghi máy đi kèm. Tên đủ ở title.
    { id: 'may', ten: 'Máy', kieu: 'thuong', toiThieu: 80, rongToiDa: 160, o: (s) => s.may, title: (s) => s.ten_noi_bo },
    // Khách (CEO 15/12): máy đang ở khách nào — bấm mở hồ sơ khách.
    {
      id: 'khach', ten: 'Khách', kieu: 'thuong', toiThieu: 120, rongToiDa: 220, title: (s) => s.ten_khach,
      o: (s) => s.khach_id
        ? <Link href={`/khach/${s.khach_id}`} prefetch={false} className="hover:underline">{s.ten_khach || 'Khách chưa có tên'}</Link>
        : null,
    },
    // Gộp Mã nội bộ + Model (CEO 14/12): hai cột thường cùng một mã; model khác mã thì nằm ở title.
    {
      id: 'internal_code', ten: 'Mã nội bộ', kieu: 'sap', nghia: { tang: 'Mã từ A đến Z', giam: 'Mã từ Z đến A' },
      o: (s) => <span className="tabular-nums">{s.internal_code}</span>,
      title: (s) => (s.model && s.model !== s.internal_code ? `${s.internal_code} · model ${s.model}` : s.internal_code),
    },
    {
      id: 'trang_thai', ten: 'Trạng thái', kieu: 'thuong', batBuoc: true,
      o: (s) => <DoiTrangThaiKho serial={s.serial} trangThai={s.trang_thai} choDoiTrangThai={choDoi} ds={ds} />,
    },
    // Hai mốc của lần đổi trạng thái gần nhất (tên cột CEO 15/12: "Đổi trạng thái" đọc như nút → "Ngày đổi trạng thái") — trước nằm dòng phụ dưới ô Trạng thái, nay thành cột (dòng một hàng).
    {
      id: 'tt_ghi_chu', ten: 'Ghi chú trạng thái', kieu: 'thuong', rongToiDa: 280,
      o: (s) => s.trang_thai_ghi_chu, title: (s) => s.trang_thai_ghi_chu,
    },
    {
      id: 'tt_luc', ten: 'Ngày đổi trạng thái', kieu: 'thuong', ngay: true,
      o: (s, kieu) => <span className="tabular-nums text-muted-foreground">{hienNgay(s.trang_thai_luc, kieu)}</span>,
    },
    { id: 'ten_noi_bo', ten: 'Tên nội bộ', kieu: 'thuong', rongToiDa: 280, o: (s) => s.ten_noi_bo, title: (s) => s.ten_noi_bo },
  ]
}

/**
 * Trang con của Kho serial (khuôn Khách hàng / Ticket: MỘT nút chính "Nhập kho"; việc phụ vào ⋯ ở cụm công cụ của thanh,
 * không số đếm trên nút — bộ đếm chỉ ở PhanTrang). Chờ duyệt ai cũng mở xem được; Cấu hình trạng thái theo quyền.
 */
export function MenuKhoSerial({ cauHinh }: { cauHinh: boolean }) {
  return (
    <DropdownMenu>
      <TooltipNhanh content="Thêm thao tác">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Thêm thao tác kho serial" className="[&_svg]:size-[18px]">
            <DotsThree aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
      </TooltipNhanh>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href="/serial?tab=cho"><HourglassMedium aria-hidden="true" />Serial chờ duyệt</Link>
        </DropdownMenuItem>
        {cauHinh && (
          <DropdownMenuItem asChild>
            <Link href="/serial?tab=cauhinh"><Sliders aria-hidden="true" />Cấu hình trạng thái</Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Kho serial — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). */
export function BangSerial({
  rows, tong, trang, soTrang, sapXep, choChon, choDoiTrangThai, dsTrangThai, dsMay, tabRieng, quyenTabChung, nutChinh, congCu, thanhDaChon,
}: {
  rows: SerialRow[]
  tong: number
  trang: number
  soTrang: number
  /** Thứ tự server THẬT SỰ dùng (`searchSerialsTrang` trả về, sắp ở DB theo `?cot=&chieu=`). Không truyền = không có ⇅. */
  sapXep?: SapXep
  choChon: boolean
  /** cs.serial.kho — đổi trạng thái tại dòng. */
  choDoiTrangThai: boolean
  dsTrangThai: TrangThai[]
  /** Máy có thật trong kho (`tuyChonMaySerial`), cho Lọc ▸ Máy. */
  dsMay: { giaTri: string; nhan: string }[]
  tabRieng: TabView[]
  quyenTabChung: boolean
  nutChinh: ReactNode
  /** Nút icon trước Lọc (MenuKhoSerial). */
  congCu?: ReactNode
  thanhDaChon?: ReactNode
}) {
  const cot = useMemo(() => cotSerial(dsTrangThai, choDoiTrangThai), [dsTrangThai, choDoiTrangThai])
  const nhanTT = (code: string | null) => dsTrangThai.find((t) => t.code === (code ?? 'ton_kho'))?.nhan ?? code
  const cotDs: CotDanhSach<SerialRow>[] = [
    {
      id: 'ten', ten: 'Serial', rong: 'minmax(0,2fr)', dienThoai: 'tren',
      o: (s) => <Link href={href(s)} prefetch={false} className="min-w-0 truncate font-medium tabular-nums hover:underline">{s.serial}</Link>,
    },
    { id: 'may', ten: 'Máy', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (s) => s.may },
    // Điện thoại: tên khách dài xuống dòng dưới (cột 1fr, cắt …); máy ngắn lên góc phải (cột auto).
    { id: 'khach', ten: 'Khách', rong: 'minmax(0,1.4fr)', dienThoai: 'duoi', o: (s) => <span className="min-w-0 truncate">{s.ten_khach}</span> },
    { id: 'tt', ten: 'Trạng thái', rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai', o: (s) => nhanTT(s.trang_thai) },
  ]
  return (
    <BangDanhSachF
      tieuDe="Kho serial"
      nhan="serial"
      timKiem={{ placeholder: 'Serial, mã nội bộ, model, mã quốc tế…', nhan: 'Tìm serial và mã máy' }}
      rows={rows}
      khoa={(s) => s.serial}
      moTa={(s) => `serial ${s.serial}`}
      cot={cot}
      cotDs={cotDs}
      hrefDong={href}
      maDong={(s) => s.serial}
      tenMa="serial"
      tong={tong}
      trang={trang}
      soTrang={soTrang}
      sapXep={sapXep}
      choChon={choChon}
      tab={{
        bang: 'serial_tab', coDinh: tabSerial(dsTrangThai), rieng: tabRieng, quyenChung: quyenTabChung,
        khu: 'CSKH', viDuTen: 'VD: Hàng lỗi chờ trả hãng',
      }}
      truong={TRUONG_SERIAL}
      locCot={{ trang_thai: 'tt', may: 'sp' }}
      tuyChonLoc={{ tt: dsTrangThai.map((t) => ({ giaTri: t.code, nhan: t.nhan })), sp: dsMay }}
      nutChinh={nutChinh}
      congCu={congCu}
      thanhDaChon={thanhDaChon}
      rong={{ tieuDe: 'Kho chưa có serial nào', moTa: 'Nhập kho để bắt đầu theo dõi serial.' }}
    />
  )
}

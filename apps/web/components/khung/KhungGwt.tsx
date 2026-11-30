'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import {
  AddressBook, ArrowsClockwise, ArrowsDownUp, BookOpen, Bug, CalendarCheck, ChartBar, ChartLineUp, CheckCircle,
  CheckSquare, ClipboardText, ClockCounterClockwise, Cube, CurrencyCircleDollar, GearSix, HardHat, Headset,
  HourglassMedium, House, IdentificationCard, Invoice, Repeat, Stack, ListChecks, Megaphone, Package, Receipt, ShieldCheck, ShoppingCart,
  SquaresFour, Tag, Ticket, UserList, Users, UsersThree, Wrench, type Icon,
} from '@phosphor-icons/react'
import { dangXuat } from '@/app/auth/actions'
import { DsRoot } from '@/components/ui/ds-root'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { KhungApp, type Khu } from '@/components/ui/sidebar'
import { danhDauDangO, khuCuaDuong, type IdKhu, type KhuBanDo } from '@/lib/khung/ban-do-menu'
import { useThemeMay } from './ManV2'
import { TheoDoiTrangTruoc } from './DuongVe'

const ICON: Record<IdKhu, Icon> = {
  viec: ListChecks,
  cskh: Headset,
  sales: ShoppingCart,
  kho: Package,
  wiki: BookOpen,
  'quan-tri': GearSix,
  'nhan-su': Users,
  'ke-toan': Receipt,
}

/**
 * Icon mục menu CẤP 1 theo id (= href, hoặc id nhóm). Mục con trong nhóm không có icon (CEO 30/11 "chỉ menu lớn").
 * Đồng bộ: cùng khái niệm = cùng icon ở mọi khu (Khách hàng = UserList, Báo cáo = ChartBar, Lịch sử / nhật ký =
 * ClockCounterClockwise); khác khái niệm không dùng chung icon, kể cả icon khu ở thanh trái (Receipt = Kế toán, Package = Kho, Users = Nhân sự).
 */
const ICON_MUC: Record<string, Icon> = {
  '/work': CheckSquare, '/work/team': UsersThree, '/work/tu-sinh': Repeat,
  '/ky-thuat/cua-toi': CalendarCheck,
  '/tong-quan': SquaresFour, '/ticket': Ticket, khach: UserList, may: ShieldCheck, 'bao-tri': Wrench, 'ky-thuat': HardHat,
  '/bao-cao-loi': ChartBar, '/danh-muc-loi': Bug, '/danh-sach-nguoi': AddressBook,
  '/sales': Invoice, '/sales/khach': UserList, '/sales/ctkm': Tag, '/sales/gia': CurrencyCircleDollar,
  '/kho': Stack, '/kho/nhat-ky': ArrowsDownUp, '/kho/cho-duyet': HourglassMedium, '/kho/bao-cao': ChartBar,
  '/kho/kiem-ke': ClipboardText, '/kho/lich-su-sua': ClockCounterClockwise,
  '/wiki': House, '/wiki/san-pham': Cube, '/wiki/marketing': Megaphone,
  '/duyet': CheckCircle, '/doanh-so': ChartLineUp, '/dong-bo-catalog': ArrowsClockwise, '/audit': ClockCounterClockwise,
  '/nhan-vien': IdentificationCard,
}

/**
 * Khung điều hướng v2 của cả app (phương án F, CEO duyệt 23/11): KhungApp DS trong DsRoot, theme theo máy.
 * - Khu đang chọn = khu chứa trang đang mở; bấm icon khu chỉ đổi panel menu (chưa đi trang), đi trang thì về khu của trang.
 * - Trang cũ nằm trong `[data-man-cu]` (app/globals.css): trả lại font, cỡ chữ, khoảng cách, bo góc, viền của app cũ mà
 *   vùng DS `[data-ds="v2"]` khai đè — bỏ lớp này là mọi màn cũ đổi giao diện.
 */
export function KhungGwt({ khu, ten, email, children }: { khu: KhuBanDo[]; ten: string; email: string | null; children: ReactNode }) {
  const pathname = usePathname()
  const [chon, setChon] = useState<IdKhu>(() => khuCuaDuong(pathname, khu))
  // Đi trang → panel về khu của trang (chỉnh state ngay lúc render theo đường dẫn trước, không qua effect).
  const [duongTruoc, setDuongTruoc] = useState(pathname)
  if (pathname !== duongTruoc) {
    setDuongTruoc(pathname)
    setChon(khuCuaDuong(pathname, khu))
  }
  const theme = useThemeMay()
  const [, chuyen] = useTransition()

  const dsKhu: Khu[] = khu.map((k) => ({ id: k.id, ten: k.ten, icon: ICON[k.id], mau: k.mau, sapCo: k.sapCo, day: k.day }))
  const k = khu.find((x) => x.id === chon)

  return (
    <DsRoot theme={theme} className="h-dvh">
      <KhungApp
        khu={dsKhu}
        khuDangChon={chon}
        onChonKhu={(id) => setChon(id as IdKhu)}
        menu={k ? danhDauDangO(k.menu, pathname).map((m) => ({ ...m, icon: ICON_MUC[m.id] })) : []}
        nguoiDung={{
          ten,
          phu: email ?? undefined,
          menu: <DropdownMenuItem onSelect={() => chuyen(() => dangXuat())}>Đăng xuất</DropdownMenuItem>,
        }}
      >
        <TheoDoiTrangTruoc khu={khu}>
          <div data-man-cu="">{children}</div>
        </TheoDoiTrangTruoc>
      </KhungApp>
    </DsRoot>
  )
}

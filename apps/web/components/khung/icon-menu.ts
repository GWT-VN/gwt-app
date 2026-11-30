// Icon khu + icon mục menu cấp 1 — dùng chung cho sidebar (KhungGwt) và đường dẫn đầu trang (DuongVe), để một chỗ thì
// hai nơi luôn cùng icon. Ở client vì component Phosphor không đi qua ranh giới server (ban-do-menu.ts không icon).
import {
  AddressBook, ArrowsClockwise, ArrowsDownUp, BookOpen, Bug, CalendarCheck, ChartBar, ChartLineUp, CheckCircle,
  CheckSquare, ClipboardText, ClockCounterClockwise, Cube, CurrencyCircleDollar, GearSix, HardHat, Headset,
  HourglassMedium, House, IdentificationCard, Invoice, ListChecks, Megaphone, Package, Receipt, Repeat, ShieldCheck,
  ShoppingCart, SquaresFour, Stack, Tag, Ticket, UserList, Users, UsersThree, Wrench, type Icon,
} from '@phosphor-icons/react'
import type { IdKhu } from '@/lib/khung/ban-do-menu'

export const ICON_KHU: Record<IdKhu, Icon> = {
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
 * ClockCounterClockwise); khác khái niệm không dùng chung icon, kể cả icon khu (Receipt = Kế toán, Package = Kho, Users = Nhân sự).
 */
export const ICON_MUC: Record<string, Icon> = {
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

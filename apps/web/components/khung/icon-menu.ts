// Icon khu + icon mục menu cấp 1 — dùng chung cho sidebar (KhungGwt) và đường dẫn đầu trang (DuongVe), để một chỗ thì
// hai nơi luôn cùng icon. Ở client vì component Phosphor không đi qua ranh giới server (ban-do-menu.ts không icon).
import {
  AddressBook, ArrowsClockwise, BookOpen, BugBeetle, CalendarCheck, ChartBar, ChartPieSlice, CheckCircle, CheckSquare,
  Briefcase, ChatsCircle, ClipboardText, ClockCountdown, FilmStrip, Lightbulb, Storefront, Wallet, Wrench, ClockCounterClockwise, Cube, CurrencyCircleDollar, GearSix, Headset, House,
  FolderSimple, IdentificationBadge, Kanban, Lifebuoy, ListChecks, Megaphone, Package, PresentationChart, Receipt, Repeat,
  ShoppingBag, ShoppingCart, Stack, Swap, Tag, User, Users, type Icon,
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
 * Cỡ NÉT đều (đo getBBox ở 16px, CEO 30/11 "icon to nhỏ khác nhau"): cạnh lớn ≤ 14, cạnh nhỏ ≥ 11 — loại UserList 15,5×9,
 * SquaresFour 11×11, Ticket 14×10, Invoice, ArrowsDownUp, HourglassMedium, UsersThree, Bug, ChartLineUp, IdentificationCard.
 * Đồng bộ: cùng khái niệm = cùng icon ở mọi khu (Khách hàng = User — một người, CEO 30/11, Báo cáo = ChartBar, Lịch sử / nhật ký =
 * ClockCounterClockwise); khác khái niệm không dùng chung icon, kể cả icon khu (Receipt = Kế toán, Package = Kho, Users = Nhân sự).
 */
export const ICON_MUC: Record<string, Icon> = {
  '/work': CheckSquare, '/work/team': Kanban, '/work/tu-sinh': Repeat, lich: CalendarCheck,
  '/ky-thuat/cua-toi': CalendarCheck,
  '/tong-quan': ChartPieSlice, '/ticket': Lifebuoy, '/khach-hang': User, 'danh-muc': FolderSimple,
  '/bao-cao-loi': ChartBar, '/danh-muc-loi': BugBeetle, '/danh-sach-nguoi': AddressBook,
  '/sales': ShoppingBag, '/sales/khach': User, '/sales/ctkm': Tag, '/sales/gia': CurrencyCircleDollar,
  '/kho': Stack, '/kho/nhat-ky': Swap, '/kho/cho-duyet': ClockCountdown, '/kho/bao-cao': ChartBar,
  '/kho/kiem-ke': ClipboardText, '/kho/lich-su-sua': ClockCounterClockwise,
  // Khu Wiki: mỗi khu wiki là một nhóm (id `wiki:<ma>`, lib/wiki/nav.ts menuWiki). Không dùng lại icon khu (Headset, ShoppingCart…).
  '/wiki': House, 'wiki:san-pham': Cube, 'wiki:marketing': Megaphone, 'wiki:kho-video': FilmStrip,
  'wiki:kien-thuc-nen': Lightbulb, 'wiki:cong-viec-chung': Briefcase, 'wiki:sales': Storefront, 'wiki:cskh': ChatsCircle,
  'wiki:van-hanh': Wrench, 'wiki:tai-chinh': Wallet,
  '/duyet': CheckCircle, '/doanh-so': PresentationChart, '/dong-bo-catalog': ArrowsClockwise, '/audit': ClockCounterClockwise,
  '/nhan-vien': IdentificationBadge,
}

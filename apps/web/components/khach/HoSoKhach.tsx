'use client'

/**
 * HỒ SƠ KHÁCH — màn "view full" của một khách (CEO 27/11: "view full ở đây là coi như view full một KH luôn… chuyển các tab
 * thành các dạng module"; chốt 2 cột). Khách là trục: ticket, máy, bảo trì đều nối qua khách.
 * - CEO 02/12 thêm tab Máy · Việc · Đơn hàng · Nhật ký (ghi chú) — `docs/rework/2026-12-02-thiet-ke-trang-kh-mot-cho.md`.
 * - CEO 03/12 chốt tab: Tổng quan (Ticket + Nhật ký) · Ticket · Máy (Sản phẩm đã mua + Bảo trì định kỳ + Lõi lọc) · Đơn
 *   hàng; bỏ Việc + Nhật ký (`?tab=viec|nhat-ky` → Tổng quan) và Bảo trì (`?tab=bao-tri` → Máy).
 * - Ba tab gốc (`?tab=`, Tabs line dưới PageHeader; CEO 30/11 tổng quan đầu, ticket cuối): Thông tin (Liên hệ · Địa
 *   chỉ · Kênh + Sản phẩm đã mua) · Bảo trì & lõi (Bảo trì + Lõi lọc) · Ticket (một thẻ mỗi máy). Không có `?tab=` → Thông tin.
 * - CEO 02/12: MỘT cột — dưới tên: dòng liên hệ (meta) + thuộc tính khách (`ThuocTinhKhach`), rồi tab, nội dung rộng hết khổ
 *   (trước 02/12: 2 cột, thẻ Khách bên phải).
 * - Tab "Máy & ticket" (M5, CEO 04/12 + 07/12 — tab Máy gộp vào Ticket): pill một máy → thẻ máy + thẻ từng ticket của máy +
 *   Lõi lọc · Bảo trì của máy đó. `?ticket=` → pill máy chứa ticket đó + ticket mở ở panel Xem nhanh (khuôn Xem nhanh /ticket).
 * - Chỉ đọc ở đợt này; sửa tại chỗ (qua hàng chờ duyệt) để đợt 2.
 * Ảnh sản phẩm: app chưa có nguồn ảnh → ô vuông icon (ponytail: thay bằng ảnh catalog khi có cột ảnh).
 */
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowSquareOut, Briefcase, Info, PencilSimple, DotsThree, LinkSimple, MapPin, Buildings, Copy, Globe, Phone, Plus, EnvelopeSimple, Receipt, Ticket as TicketIcon, UserCircle } from '@phosphor-icons/react/ssr'
import { maMayNgan } from '@/lib/may/ten-ngan'
import type { Ticket } from '@/app/actions'
import { ChipTT, OTrangThai } from '@/components/ticket/TrangThaiTicket'
import type { OptionTT } from '@/lib/tuy-bien/trang-thai'
import { mucLoai, type DuLieuTicket } from '@/app/ticket/_danh-sach/chung'
import { luuTicket } from '@/app/ticket/_danh-sach/luu-ticket'
import { theXemNhanhF, type TabXem } from '@/app/ticket/_danh-sach/xem-nhanh-f'
import { ChipKenh, logoNguon, tenNenTang, type KenhKhach } from './NguonKhach'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { BangThietBiHe, BH, baoTriCuaMay, ChoSerial, CotHeLocTong, CotLoiMay, laHeLocTong, loaiBh, sapLoi } from './TabMay'
import { ThuocTinhMay, useThaoTacMay, type QuyenMay } from './ThaoTacMay'
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Button } from '@/components/ui/button'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { DsVuaMo, DuongVe, MaBanGhi, MucGiua } from '@/components/khung/DuongVe'
import { useTheTaoTicket } from '@/components/ticket/TaoTicketPanel'
import { duongHoSoKhach } from '@/lib/khach/duong'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { Card } from '@/components/ui/card'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TheGap } from '@/components/ui/the-gap'
import { XemNhanh } from '@/components/ui/xem-nhanh'
import { saoChep } from '@/lib/sao-chep'
import { listStaff } from '@/lib/nen-tang/nhan-su'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { ComboboxPanel } from '@/components/ui/combobox'
import { menuContent } from '@/components/ui/menu-styles'
import type { MucChon } from '@/bang/OChonGoiY'
import { thongBao } from '@/components/ui/sonner'
import { OSuaChu, OSuaTieuDe } from '@/components/ui/inline-edit'
import { TAB_PHU, VAI_TRO, useTheSuaKhach } from './SuaKhach'
import { useTheSuaKhachSales, type DuLieuSuaSales } from './SuaKhachSales'
import { ChanDungKhach } from './ChanDungKhach'
import { TabDonHang } from './TabDonHang'
import type { DsDonKhach } from './don-hang'
import type { DonChiTiet } from '@/app/sales/actions'
import type { ChanDungThem, LoiCD } from './chan-dung'
import type { DoNuoc } from '@/lib/nuoc'
const CHAN_DUNG_RONG: ChanDungThem = { loi: null, sales: null, taoLuc: null }
import type { ThongTinKhac } from '@/app/khach/[id]/thong-tin-khac-actions'
import { suaDiaChiKhachAction, suaLienHe, ticketTypes } from '@/app/actions'
import { datDiaChiMacDinh, datSdtMacDinh, suaSdtChinh, suaTruongKhach } from '@/app/khach/[id]/sdt-actions'
import { NhanChoKichHoat, NhanChuaCskh, NhanCskh, useLuotBan } from './LoaiKhach'
import { NutTaoHoSoCskh } from './NutTaoHoSoCskh'
import { ChipThuocTinh, HangChipThuocTinh, coChipThuocTinh } from '@/components/ui/chip-thuoc-tinh'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

import { NhatKyKhach } from './NhatKyKhach'
import type { GhiChuTicket, HoSoNguon } from './ho-so-nguon'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { gomTicketTheoMay, type DongLoiMay, type NhomMay } from '@/lib/khach/thong-ke-loi'
import Link from 'next/link'
import { COT_F, SO_TRUONG_F } from '@/app/ticket/_danh-sach/truong-f'
import { useCotBang } from '@/components/ui/use-cot-bang'
import { Count } from '@/components/ui/count'
import { cn } from '@/lib/utils'

export type KhachHoSo = {
  id: string
  ten: string
  sdt: string | null
  tinh: string | null
  diaChi: string | null
  nguon: string | null
  /** Tên trang cụ thể khách đến từ (fanpage, shop…) — hiện cạnh logo `nguon`; nối từ Pancake sau (CEO 02/12). */
  trangNguon?: string | null
  maKh: string | null
  maSales: string | null
  /** Đơn có máy đã giao (`maDaNhanMay`); chưa có máy nào trong hệ thống → nhãn "Chờ kích hoạt". */
  daNhanMay?: boolean
  phuTrach: string | null
  /** Hồ sơ Sales (app cũ: form khách Sales) — cột cs chưa có, nối khi gộp khách. */
  email?: string | null
  ngaySinh?: string | null
  /** Doanh nghiệp xuất hoá đơn / hợp đồng — cột công ty của bảng khách (app cũ tab "Sửa thông tin" + hồ sơ Sales). */
  cty?: CtyKhach
}
export type CtyKhach = {
  ten: string | null
  mst: string | null
  daiDien: string | null
  chucVu: string | null
  sdt: string | null
  email: string | null
  diaChi: string | null
}

// Phân cấp chữ trang khách (CEO 03/12): hàng tab trang 13/semibold < tiêu đề thẻ 16/semibold (TheGap `coDinh`); tab con trong
// thẻ (Cá nhân · Doanh nghiệp) 12/medium — nhỏ nhất.
const TAB_TRANG = 'text-[13px]'
// Siết 03/12 (CEO "siết spacing lại"): dòng↔dòng 10 = khe chữ thấy (ô sửa đầu dòng toả dọc ra ngoài, dòng cao đúng 20 —
// xem DongIcon), icon→chữ 8, nhóm↔nhóm 20 (khe thấy ~22 ≈ 2× khe dòng — nhịp phân cấp).
const dsIcon = 'm-0 flex list-none flex-col gap-2.5 p-0'

/**
 * Một dòng hồ sơ: icon 16 mờ + giá trị (nhãn chỉ cho trình đọc màn hình). Trống → tên trường chữ tertiary (học Twenty:
 * trường trống hiện chính tên trường, mờ). Icon thẳng tâm dòng chữ đầu (dòng 20 → lùi 2).
 */
/**
 * "(Mặc định)" (CEO 02/12): SĐT / địa chỉ bảng khách tổng đang hiện, khi khách có nhiều số / nhiều địa chỉ. Chữ thường trong
 * ngoặc, cùng kiểu chữ mờ với nhãn "Chính" / tên liên hệ — không badge (CEO 02/12 "cho đơn giản").
 */
function TagMacDinh() {
  return <> (Mặc định)</>
}

/** Nhóm dòng có nhãn nhỏ 12/18 mờ (như nhãn nhóm của menu DS — `menuLabel`). */
function NhomNho({ nhan, children }: { nhan: string; children: ReactNode }) {
  return (
    <section aria-label={nhan} className="flex flex-col gap-2">
      <h3 className="m-0 text-[12px] leading-[18px] font-medium text-muted-foreground">{nhan}</h3>
      <ul className={dsIcon}>{children}</ul>
    </section>
  )
}

function DongIcon({ icon, nhan, children }: { icon: ReactNode; nhan: string; children?: ReactNode }) {
  const rong = children === null || children === undefined || children === false || children === ''
  return (
    <li className="flex min-w-0 items-start gap-2">
      <span aria-hidden="true" className="mt-0.5 flex shrink-0 text-muted-foreground [&_svg]:size-4">
        {icon}
      </span>
      {/* Giá trị (SĐT, email, địa chỉ…) đậm 500 = chữ "Lỗi · Máy" của thẻ ticket (CEO 03/12 "cho giống font mã lỗi để không bị
          thô quá" — trước 550, 02/12 600 "đậm quá"); nhãn mờ đi kèm (tên người, Chính / Lắp đặt, chức vụ) giữ 400. */}
      {/* Ô sửa (OSuaChu) ĐỨNG ĐẦU dòng toả dọc 2px ra ngoài như đã toả ngang (-mx) — không thì nó cao 24 (đệm 2·2), chữ tụt 2px
          dưới icon (CEO 03/12 khoanh dòng "Số điện thoại": icon cao hơn tâm chữ 1,5px). */}
      {/* Đang sửa: ô nhập (đệm trên 2) cũng kéo lên 2 như nút — không thì bấm vào chữ tụt 2px (CEO 03/12 "click vào bị lệch"). */}
      <span className="min-w-0 flex-1 break-words font-medium [&_.text-muted-foreground]:font-normal [&>.sr-only+span>button]:-my-0.5 [&>.sr-only+span>div>textarea]:-mt-0.5">
        <span className="sr-only">{nhan}: </span>
        {rong ? <span className="font-normal text-(--color-text-tertiary)">{nhan}</span> : children}
      </span>
    </li>
  )
}


export type MayHoSo = {
  serial: string
  product_name: string | null
  internal_code: string | null
  warranty_activated: boolean | null
  warranty_full_end: string | null
  install_date?: string | null
  /** Địa chỉ lắp (`v_installed_base.install_address` — machinesOfCustomer đọc `*`; kiểu Machine chưa khai). Chi tiết máy tab Máy. */
  install_address?: string | null
  /** Ảnh sản phẩm (chỉ khi CSKH_NGUON=md: product_master.image_url). Không có → ô icon. */
  image_url?: string | null
  /** Kích hoạt BH khi chưa có serial — `serial` đang là mã tạm TAM… (ST installed_base.cho_serial · MD machine_details). */
  cho_serial?: boolean
  // Thuộc tính phụ của thẻ máy ("N thuộc tính nữa" — CEO 08/12 gom trang máy cũ về trang khách). Có khi máy đọc từ
  // v_installed_base (machinesOfCustomer trả `Machine`); khách demo không có → "Chưa có".
  category_l2?: string | null
  status?: string
  warranty_start?: string | null
  warranty_core_end?: string | null
  ghi_chu?: string | null
  ngay_lap_do_chac?: string | null
  /** Thiết bị trong Hệ (bundle, WH15A/WH30A — GLOSSARY.md) trỏ về serial hệ — `v_installed_base.parent_serial`. */
  parent_serial?: string | null
  /** Thiết bị trong hệ (chỉ máy là Hệ) — tab "Máy & ticket" gắn vào để thẻ hệ liệt kê. */
  con?: { serial: string; internal_code: string | null; product_name: string | null }[]
}
export type BaoTriHoSo = {
  id: string; lan: number | null; ngay: string | null; xong: string | null; boMay: string | null
  /** Chỉ số nước trước/sau + ghi chú KTV của lượt (`maintenance_visit`) — đợt bảo trì mở ra ở hệ lọc tổng. */
  doNuoc?: DoNuoc | null
  /** Việc (khu Việc) của lượt — việc con của "Bảo trì định kỳ" theo gói; chỉ có khi lượt còn ≤ 7 ngày tới hạn trở đi. */
  viec?: { task_id: number; ref: string; status: string } | null
}
export type LienHeHoSo = { id: string; sdt: string | null; ten: string | null; vaiTro: string | null; chinh: boolean; zalo?: boolean; ghiChu?: string | null }
export type DiaChiHoSo = { id: string; diaChi: string; loai: string; tinh: string | null; ghiChu?: string | null }

/**
 * Ghi chú của khách (CEO 02/12 — "làm sẵn UI phần note" trước khi có dữ liệu). `nguon`: `tay` nhân viên gõ · `ai` trợ lý
 * tóm tắt hội thoại Pancake · `pancake` mốc từ Pancake/CRM (lead mới, để lại SĐT…). `luc` = ISO có múi giờ.
 */
export type SuaTicketKhach = { ttDs?: OptionTT[]; dsLoi?: DuLieuTicket['dsLoi'] }
export type GhiChuKH = { id: string; nguon: 'tay' | 'ai' | 'pancake'; ai: string; luc: string; noiDung: string; tuDau?: string }

const TAB = [
  // CEO 03/12 chốt: Tổng quan (Ticket + Nhật ký) · Ticket · Máy · Đơn hàng — bỏ tab Việc, Bảo trì, Nhật ký. CEO 07/12: tab Máy
  // gộp vào Ticket thành "Máy & ticket" (M5 — pill theo mã máy; lõi lọc + bảo trì định kỳ đi theo máy đang chọn).
  { gt: 'thong-tin', nhan: 'Tổng quan' }, // CEO 03/12 "cho tab đầu thành tổng quan" (giữ ?tab=thong-tin cho link cũ)
  { gt: 'ticket', nhan: 'Máy & ticket' },
  { gt: 'don-hang', nhan: 'Đơn hàng' },
  { gt: 'insight', nhan: 'Insight' }, // CEO 03/12 "thêm tab insight ở cuối cùng" — chân dung khách dạng bento (ChanDungKhach)
] as const
export type TabHoSo = (typeof TAB)[number]['gt']
/**
 * Khách CHỈ có hồ sơ Sales (bảng `customers`, đồng bộ Google Sheet) hoặc người xem không vào được CSKH — cùng trang này, chỉ đọc (CEO 23/12
 * "màn KH lại bị bịa ra một cái mới": một trang khách, không trang rời). Ô của khách Sales sửa ở form riêng (`SuaKhachSales`).
 */
export type HoSoSales = {
  /** Dữ liệu cho panel Chỉnh sửa. */
  sua: DuLieuSuaSales
  /** Đã có hồ sơ CSKH nhưng người xem không có quyền CSKH → ẩn ticket/máy, nói rõ lý do. */
  coCskh: boolean
  /** Chưa có hồ sơ CSKH + người xem vào được CSKH → có nút "Tạo hồ sơ CSKH". */
  taoCskh?: boolean
  kenh: string | null
}
const laTab = (v: string | null): v is TabHoSo => TAB.some((t) => t.gt === v)

export function HoSoKhach({
  khach,
  may,
  tickets,
  dongLoi = [],
  baoTri,
  lienHe = [],
  diaChiPhu = [],
  thongTinKhac = [],
  kenh = null,
  demo,
  tab: tabDau,
  ghiChu = [],
  ghiChuTicket = [],
  chanDung = CHAN_DUNG_RONG,
  donHang = { kieu: 'chua-ma' },
  donMo = null,
  suaTicket = null,
  quyenMay = null,
  sales = null,
}: {
  sales?: HoSoSales | null
  /** Quyền thao tác máy (menu ⋯ thẻ máy, thay lõi) — page hỏi `hoiQuyen`; null = thẻ máy chỉ đọc. */
  quyenMay?: QuyenMay | null
  /** Sửa nhanh TRẠNG THÁI ở thẻ Ticket gần đây: có quyền cs.ticket.tao_sua → {} (+ option trạng thái khi md); null = chip chỉ đọc. */
  suaTicket?: SuaTicketKhach | null
  /** Tab Đơn hàng: đơn Sales của khách (`donHangCuaKhach`) + chi tiết đơn đang mở `?don=` (server dựng). */
  donHang?: DsDonKhach
  donMo?: DonChiTiet | null
  /** Ghi chú của khách (tab Nhật ký) — chưa có nơi lưu, chỉ khách demo có mẫu. */
  ghiChu?: GhiChuKH[]
  /** Ghi chú của các ticket (bảng `ticket_note`) — gộp vào nhật ký khách, gắn mã ticket (CEO 07/12). */
  ghiChuTicket?: GhiChuTicket[]
  /** Tab Insight: lõi lọc + đơn Sales + ngày tạo khách — page truy vấn thêm (trang chưa tải). */
  chanDung?: ChanDungThem
  khach: KhachHoSo
  may: MayHoSo[]
  tickets: Ticket[]
  /** Dòng máy báo lỗi của các ticket (gom ticket theo máy + chip lỗi). */
  dongLoi?: DongLoiMay[]
  baoTri: BaoTriHoSo[]
  lienHe?: LienHeHoSo[]
  diaChiPhu?: DiaChiHoSo[]
  /** Thông tin khác: cặp nhãn + nội dung tự đặt (bảng `customer_thong_tin_khac`, CEO 03/12). */
  thongTinKhac?: ThongTinKhac[]
  /** Kênh bán hàng (dim_channel) — dropdown sửa tại chỗ; null = demo / không nạp được. */
  kenh?: KenhKhach | null
  demo: boolean
  tab?: TabHoSo
}) {
  const sp = useSearchParams()
  const router = useRouter()
  const duong = usePathname()
  const [tab, setTab] = useState<TabHoSo>(() => {
    // Link cũ: ?tab=may / bao-tri → "Máy & ticket" (tab Máy đã gộp vào); ?tab=nhat-ky / viec → Tổng quan (Nhật ký ở đó).
    // ?tab=don = tab "Đơn đã mua" của trang khách Sales cũ.
    const g = sp.get('tab') ?? ''
    const q = ['may', 'bao-tri'].includes(g) ? 'ticket' : g === 'don' ? 'don-hang' : g
    return tabDau ?? (laTab(q) && !(sales && q === 'insight') ? q : 'thong-tin')
  })
  const [donChon, setDonChon] = useState<string | null>(null)
  /** Thẻ đơn ở Tổng quan (khách Sales) → tab Đơn hàng, đơn đó mở sẵn. */
  const moDon = (ma: string) => {
    setDonChon(ma)
    setTab('don-hang')
    router.replace(`${duong}?tab=don-hang&don=${encodeURIComponent(ma)}`, { scroll: false })
  }
  const doiTab = (v: string) => {
    if (!laTab(v)) return
    setTab(v)
    setDonChon(null)
    const q = new URLSearchParams(sp.toString())
    q.set('tab', v)
    q.delete('view') // tham số cũ (ô chọn thứ tự xem) — bỏ khi đổi tab
    router.replace(`${duong}?${q}`, { scroll: false })
  }

  // Ticket đang xem (panel Xem nhanh): `?ticket=` nếu là của khách này. Giữ ở state: bấm ticket → panel mở ngay (URL cập
  // nhật sau); '' = đóng panel.
  const [q, setQ] = useState(() => sp.get('ticket'))
  // Đổi `?ticket=` bằng history (Next đồng bộ useSearchParams), KHÔNG router.replace: đổi search params = Next dựng lại cả trang →
  // panel mất trạng thái toàn màn khi chuyển ticket (↑ ↓, cột "Ticket khác" — CEO 09/12). Ticket đã nạp sẵn, không cần server.
  const doiUrl = (u: URLSearchParams) => window.history.replaceState(null, '', `${duong}?${u}`)
  const moTicket = (ma?: string) => {
    setQ(ma ?? null)
    setTab('ticket')
    const u = new URLSearchParams(sp.toString())
    u.set('tab', 'ticket')
    if (ma) u.set('ticket', ma)
    else u.delete('ticket')
    u.delete('view')
    doiUrl(u)
  }
  // Mở ticket ở panel Xem nhanh mà GIỮ tab đang đứng (thẻ ticket tab Tổng quan — CEO 04/12 "hành vi giống bấm Chỉnh sửa":
  // panel phủ + ⤢ mở toàn trang).
  const moXem = (ma: string) => {
    setQ(ma)
    const u = new URLSearchParams(sp.toString())
    if (ma) u.set('ticket', ma)
    else u.delete('ticket')
    doiUrl(u)
  }
  const xem = q && tickets.some((t) => t.ticket_code === q) ? q : null
  const nhom = gomTicketTheoMay(tickets, dongLoi, may, xem)
  // Ticket mở ở panel Xem nhanh (CEO 04/12 "click vào thì ra chi tiết") — chỉ khi URL chọn; không tự mở ticket mặc định.
  const ticketMo = xem
  const thuTu = nhom.flatMap((n) => n.tickets)
  // Cột "Ticket khác" (panel toàn trang): thứ tự ĐỨNG YÊN khi chuyển ticket (nhóm không ưu tiên máy đang xem), mỗi mã một lần.
  const dsKhac = [...new Map(gomTicketTheoMay(tickets, dongLoi, may, null).flatMap((n) => n.tickets).map((x) => [x.ticket_code, x])).values()]
  const iMo = thuTu.findIndex((t) => t.ticket_code === ticketMo)
  const tMo = iMo >= 0 ? thuTu[iMo] : null
  // Panel ticket PHỦ (khuôn panel Chỉnh sửa): tab Tổng quan (chỉ khi bấm thẻ — `xem`) · tab "Máy & ticket".
  const thePhu = (tab === 'thong-tin' && !!xem) || tab === 'ticket'
  // Thẻ panel ticket. Tiêu đề = "Lỗi · máy" như thẻ ticket; mở toàn trang (⤢) → thanh trên "← Khách hàng / tên khách / mã" (khuôn
  // panel Chỉnh sửa — CEO 04/12 "không có nút back, không có tiêu đề"); bấm tên khách = đóng về hồ sơ.
  // Tab của panel ticket — cùng bộ tab Xem nhanh /ticket (Tổng quan · Lần lỗi · Nhật ký · Vật tư · Ticket khác).
  // Panel trong hồ sơ khách không có tab Tổng quan → mở mặc định ở Lần lỗi.
  const [tabXem, setTabXem] = useState<TabXem>('lan')
  const [hienDsTk, setHienDsTk] = useState(true)
  // Danh sách nhân viên cho ô Phụ trách / Kỹ thuật của panel — nạp một lần khi có quyền sửa (như /ticket: gt = staff.id).
  const [nhanVien, setNhanVien] = useState<{ gt: string; nhan: string; anMa: boolean }[] | null>(null)
  // Loại ticket cho ô Loại sửa tại chỗ (CEO 18/12) — nạp cùng lúc với nhân viên.
  const [loaiTk, setLoaiTk] = useState<string[]>([])
  // Thuộc tính panel ticket: trang khách không có bảng ticket → bộ cột riêng của trang (mất khi tải lại).
  // ponytail: chưa đồng bộ với bảng /ticket — cần lưu view (bang_view, thiết kế trường tuỳ biến) mới chung được.
  const cotTk = useCotBang(COT_F)
  useEffect(() => {
    if (!suaTicket || nhanVien) return
    void listStaff()
      .then((nv) => setNhanVien(nv.map((x) => ({ gt: x.id, nhan: x.ten, anMa: true }))))
      .catch(() => setNhanVien([]))
    void ticketTypes().then(setLoaiTk).catch(() => setLoaiTk([]))
  }, [suaTicket, nhanVien])
  // Hồ sơ = nguồn của các tab ticket (CEO 07/12): đưa sẵn cho panel, khỏi đọc lại.
  const hoSo: HoSoNguon = { demo, khach, lienHe, diaChiPhu, thongTinKhac, may, baoTri, ghiChu, ghiChuTicket, tickets }
  const theTicket = (t: Ticket) => {
    return {
      // Panel = ĐÚNG thẻ Xem nhanh ticket của /ticket (CEO 07/12 "hiển thị tab giống phần ở ticket vì 2 cái này vẫn nên liên
      // kết với nhau"): cùng thuộc tính, cùng tab, cùng nguồn. Có quyền sửa ticket → sửa Trạng thái · Phụ trách · Kỹ thuật như
      // /ticket (CEO 07/12 khoanh "Kỹ thuật — ko add được"), cùng đường lưu `luuTicket`; Loại sửa được (CEO 18/12).
      ...theXemNhanhF({
        t,
        rows: tickets,
        nhanVien: nhanVien ?? [],
        loai: mucLoai(loaiTk),
        luu: suaTicket
          ? async (patch) => {
              await luuTicket(t.ticket_code, patch)
              router.refresh()
            }
          : null,
        tab: tabXem === 'tong' ? 'lan' : tabXem,
        onTab: setTabXem,
        trongKhach: true,
        moDuoc: (ma) => tickets.some((x) => x.ticket_code === ma),
        onMo: (ma) => moTicketPanel(ma),
        ttDs: suaTicket?.ttDs,
        dsLoi: suaTicket?.dsLoi,
        hoSo,
        suaTT: !!suaTicket,
        thuTuCot: cotTk.thuTu,
        anCot: cotTk.an,
        quanLyCot: { onAn: (an) => COT_F.forEach((x) => cotTk.anHien(x.id, !an.includes(x.id))), onDoiCho: cotTk.doiCho },
      }),
      // Tiêu đề (tên lỗi): như /ticket (theXemNhanhF, CEO 08/12). Riêng trang khách: mở toàn trang (⤢) → thanh trên "← Khách hàng / tên khách / mã"
      // (khuôn panel Chỉnh sửa — CEO 04/12); bấm tên khách = đóng về hồ sơ. Không `moTrang` (đang ở chính hồ sơ khách).
      phu: t.ticket_type ?? 'Ticket',
      // Thanh "Gắn việc" của /ticket chưa nối ở trang khách → không hiện.
      chan: undefined,
      moTrang: undefined,
      // Toàn trang: cột trái "Ticket khác" = mọi ticket của khách (cùng thứ tự ↑ ↓), chỉ tên lỗi cho gọn (chưa phân loại → mã); bấm = chuyển panel (CEO 09/12).
      cotTrai: (
        <DsVuaMo
          tieuDe="Ticket khác"
          mo={hienDsTk}
          onDoi={setHienDsTk}
          ds={dsKhac.map((x) => ({ href: duongHoSoKhach(khach.id, x.ticket_code), ten: (truongBang('loi')(x) as string | null) || x.ticket_code }))}
          dangXem={duongHoSoKhach(khach.id, t.ticket_code)}
          onChon={(b) => moTicketPanel(new URL(b.href, 'http://x').searchParams.get('ticket') ?? '')}
          className="min-h-0 w-full"
        />
      ),
      dauTrang: (
        <DuongVe phang macDinh={{ nhan: 'Khách hàng', href: '/khach-hang' }} hienTai={t.ticket_code}>
          <MucGiua href={`/khach/${khach.id}`} onClick={() => moTicketPanel('')}>
            {khach.ten}
          </MucGiua>
        </DuongVe>
      ),
    }
  }
  const [moTao, setMoTao] = useState(false)
  const moTicketPanel = (ma: string) => (tab === 'thong-tin' ? moXem(ma) : moTicket(ma))

  const noiDung: Record<TabHoSo, ReactNode> = {
    ticket: sales ? (
      <MayTicketSales maSales={khach.maSales} sales={sales} />
    ) : (
      <MayVaTicket
        khachId={khach.id}
        tickets={tickets}
        dongLoi={dongLoi}
        may={may}
        baoTri={baoTri}
        loi={chanDung.loi}
        ticketMo={ticketMo}
        // Bấm thẻ ticket dưới thẻ máy → panel mở ở tab LẦN LỖI (CEO 07/12 "phải sang đúng tab ticket"): thông tin máy đã nằm
        // ngay thẻ trên, Tổng quan của panel chỉ lặp lại.
        moTicket={(ma) => {
          setTabXem('lan')
          moTicket(ma)
        }}
        sua={suaTicket}
        quyenMay={quyenMay}
        pillDau={sp.get('may')}
      />
    ),
    // CEO 30/11: tổng quan đọc nhanh (học hành vi CRM — điểm nhanh, sắp tới, liên kết gọn, hoạt động); thuộc tính ở cột phải.
    'thong-tin': sales ? (
      <TabDonHang don={donHang} chiTiet={null} demo={demo} moDon={moDon} />
    ) : (
      <>
        <TongQuan tickets={tickets} moTicket={moXem} sua={suaTicket} xem={tab === 'thong-tin' ? xem : null} onTao={suaTicket ? () => setMoTao(true) : undefined} />
        <NhatKyKhach tickets={tickets} may={may} baoTri={baoTri} ghiChu={ghiChu} ghiChuTicket={ghiChuTicket} demo={demo} />
      </>
    ),
    'don-hang': <TabDonHang don={donHang} chiTiet={donMo} demo={demo} donDau={donChon} />,
    insight: (
      <ChanDungKhach demo={demo} khach={khach} kenh={kenh} may={may} tickets={tickets} dongLoi={dongLoi} baoTri={baoTri} lienHe={lienHe} ghiChu={ghiChu} them={chanDung} />
    ),
  }

  const coTheKH = tab === 'thong-tin'
  // Panel Chỉnh sửa thông tin khách mở bằng chính khung Xem nhanh của trang (như xem nhanh ticket — CEO 03/12).
  const [moSua, setMoSua] = useState(false)
  const theSuaCs = useTheSuaKhach({ mo: moSua && !sales, dong: () => setMoSua(false), khach, lienHe, diaChiPhu, thongTinKhac, demo })
  const theSuaSales = useTheSuaKhachSales({ mo: moSua, dong: () => setMoSua(false), ma: khach.id, ten: khach.ten, maKh: khach.maKh, sua: sales?.sua ?? null })
  const theSua = theSuaCs ?? theSuaSales
  // Panel Tạo ticket (CEO 09/12): cùng khuôn panel Chỉnh sửa (phủ, ⤢ toàn trang); ô khách điền sẵn khách đang xem.
  const theTao = useTheTaoTicket({
    mo: moTao,
    dong: () => setMoTao(false),
    nguCanh: { khach: { id: khach.id, ten: khach.ten } },
    ve: { nhan: 'Khách hàng', href: '/khach-hang' },
    giua: (
      <MucGiua href={`/khach/${khach.id}`} onClick={() => setMoTao(false)}>
        {khach.ten}
      </MucGiua>
    ),
    onTao: (ma) => {
      setMoTao(false)
      thongBao.xong(`Đã tạo ${ma}`)
      router.refresh()
      moXem(ma)
    },
  })
  const theMo = theSua ?? theTao
  const duongDanKhach = () => `${location.origin}${duong}`
  // Khách Sales: bỏ Insight — các ô đó tính từ ticket/máy/liên hệ CSKH (sẽ ghi "Khách CSKH", "chưa liên hệ" sai sự thật).
  const cacTab = TAB.filter((t) => !(sales && t.gt === 'insight'))
  return (
    // Khung trang chi tiết dùng chung (thanh trên + cột danh sách vừa mở + cột nội dung) — trang ticket cũng dùng (CEO 09/12).
    <KhungTrangChiTiet
      ve={{ nhan: 'Khách hàng', href: sales ? '/sales/khach' : '/khach-hang' }}
      nhanDs="khách"
      hienTai={khach.ten}
      thaoTac={
        <>
          <TooltipNhanh content="Sao chép đường dẫn">
            <Button variant="chip" size="icon-sm" aria-label="Sao chép đường dẫn" onClick={() => void saoChep(duongDanKhach())}>
              <LinkSimple aria-hidden="true" />
            </Button>
          </TooltipNhanh>
          <DropdownMenu>
            <TooltipNhanh content="Thêm thao tác">
              <DropdownMenuTrigger asChild>
                <Button variant="chip" size="icon-sm" aria-label="Thêm thao tác">
                  <DotsThree aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
            </TooltipNhanh>
            <DropdownMenuContent align="end">
              {khach.maKh && (
                <DropdownMenuItem onSelect={() => void saoChep(khach.maKh!)}>
                  <Copy aria-hidden="true" />
                  Sao chép mã khách
                </DropdownMenuItem>
              )}
              {khach.maSales && (
                <DropdownMenuItem onSelect={() => void saoChep(khach.maSales!)}>
                  <Copy aria-hidden="true" />
                  Sao chép mã Sales
                </DropdownMenuItem>
              )}
              {!sales && !demo && khach.maSales && donHang.kieu === 'co' && (
                <DropdownMenuItem asChild>
                  <Link href={`/sales/khach/${encodeURIComponent(khach.maSales)}/sua`}>
                    <PencilSimple aria-hidden="true" />
                    Sửa hồ sơ Sales
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => void saoChep(duongDanKhach())}>
                <LinkSimple aria-hidden="true" />
                Sao chép đường dẫn
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>
      }
    >
      {/* Mã KH nằm trên tên khách (CEO 02/12), vẫn là viên mở menu chuyển khách cùng danh sách. Mã → tên cách 12, tên → hàng
          chip cách 16 (CEO 02/12): hàng mã bỏ cao tối thiểu 32 của PageHeader (chỉ trang này) để đo chữ-tới-chữ. */}
      <div className="contents [&_[data-slot=page-header-top]]:min-h-0">
      <PageHeader
        duongDan={
          khach.maKh ? (
            <MaBanGhi
              hienTai={<span className="font-medium normal-nums">{khach.maKh}</span>}
            />
          ) : undefined
        }
        // CEO 03/12: bấm tên là sửa ngay tại chỗ (DS OSuaTieuDe), đi hàng chờ duyệt như các trường khác.
        tieuDe={sales ? khach.ten : (
          <OSuaTieuDe
            ma={khach.ten}
            truong="Tên khách"
            value={khach.ten}
            onLuu={async (v) => {
              if (demo) return
              const r = (await suaTruongKhach(khach.id, 'full_name', v)) as { ok: true; applied?: boolean } | { ok: false; error: string }
              if (!r.ok) throw new Error(r.error)
              if (r.applied === false) {
                thongBao.xong('Đã gửi sửa tên khách — chờ quản lý duyệt')
                throw new DOMException('cho-duyet', 'AbortError')
              }
              router.refresh()
            }}
          />
        )}
      />
      </div>
      {/* CEO 02/12 "cho hết phần nội dung bên phải xếp ngay dưới tên KH": thuộc tính khách kiểu thuộc tính trang Notion. */}
      {/* Đầu trang chỉ mã KH + tên (CEO 02/12 "tiêu đề chỉ cần mã KH + tên KH" — địa chỉ đã ở thẻ Cá nhân cột phải). */}
      {sales ? <ThuocTinhSales khach={khach} sales={sales} /> : <ThuocTinhKhach khach={khach} kenh={kenh} may={may} demo={demo} />}
      <Tabs value={tab} onValueChange={doiTab} className="mt-4">
        <TabsList variant="line" thuGon aria-label="Phần hồ sơ khách">
          {cacTab.map((t) => (
            <TabsTrigger key={t.gt} value={t.gt} className={TAB_TRANG}>
              {t.nhan}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* CEO 01/12 "add 1 đường line mờ" dưới dải tab: cùng màu viền thẻ (token `--border`, ds/be-mat.css) chạy hết bề ngang, đáy trùng đáy vạch tab đang chọn
            (vạch nằm −5px dưới nút tab, cao 2; hàng tab đệm dưới 2) → mt-0.5; vạch tab là phần tử định vị nên vẽ đè lên kẻ. */}
        <Separator className="mt-0.5" />
        {/* CEO 01/12 "spacing giữa các thẻ… 12px": mọi khoảng giữa thẻ (lưới 2 cột, cột khách, cột tab) = 12, bằng hàng ô số liệu. */}
        {/* Panel Xem nhanh bọc CẢ lưới (ticket đang mở / Chỉnh sửa thông tin khách). */}
        <XemNhanh
          coDinh
          // Chi tiết ticket PHỦ lên trang (không nhường chỗ) — khung nội dung 832 mà nhường 576 thì trang còn 224.
          phu={!!theMo || (thePhu && !!tMo)}
          the={theMo ?? (thePhu && tMo ? theTicket(tMo) : null)}
          onDong={() => (theSua ? setMoSua(false) : theTao ? setMoTao(false) : moTicketPanel(''))}
          onTruoc={!theMo && iMo > 0 ? () => moTicketPanel(thuTu[iMo - 1].ticket_code) : undefined}
          onSau={!theMo && iMo >= 0 && iMo < thuTu.length - 1 ? () => moTicketPanel(thuTu[iMo + 1].ticket_code) : undefined}
        >
        {/* Tab Tổng quan chia 3 phần: 2 phần trái = nội dung; 1 phần phải = thẻ thông tin KH, dính khi cuộn. Tab khác rộng hết
            khổ, không thẻ KH (CEO 03/12 "thông tin KH chỉ cho ở màn tổng quan" — đè "hiện ở mọi tab" trước đó). Hẹp hơn 680 → xếp
            dọc (thẻ KH xuống dưới). Khoảng giữa thẻ 12. */}
        <div className={cn('mt-4 grid grid-cols-1 items-start gap-3', coTheKH && '@[680px]:grid-cols-3')}>
        <div className={cn('flex min-w-0 flex-col gap-3 border-none border-current', coTheKH && '@[680px]:col-span-2')}>
          {cacTab.map((t) => (
            <TabsContent key={t.gt} value={t.gt} className="flex min-w-0 flex-col gap-3 pt-0">
              {noiDung[t.gt]}
            </TabsContent>
          ))}
        </div>
        {/* Dính dưới thanh đầu trang (nút ← Khách hàng, dính top-0, cao 50 — đo 03/12) + 16 → 66. ponytail: số cứng — đổi cao
            thanh đầu trang thì sửa theo. */}
        {coTheKH && (
          <div className="min-w-0 border-none border-current @[680px]:sticky @[680px]:top-[66px]">
            <TheThongTinKH khach={khach} lienHe={lienHe} diaChiPhu={diaChiPhu} thongTinKhac={thongTinKhac} demo={demo} chiXem={!!sales} onSua={() => setMoSua(true)} />
          </div>
        )}
        </div>
        </XemNhanh>
      </Tabs>
    </KhungTrangChiTiet>
  )
}

/**
 * Tab "MÁY & TICKET" (M5, tab Máy gộp vào Ticket): hàng pill DS (một pill một máy, số = ticket của máy) → thẻ máy + thẻ từng
 * ticket + thẻ Lõi lọc · Bảo trì của máy đó. DÙNG CHUNG trang khách và panel Xem nhanh khách (CEO 08/12 "sideview phải chứa đủ
 * hết nội dung của trang chi tiết").
 */
export function MayVaTicket({
  khachId,
  tickets,
  dongLoi,
  may,
  baoTri,
  loi,
  ticketMo,
  moTicket,
  sua,
  quyenMay,
  pillDau,
  chiMay,
}: {
  khachId: string
  tickets: Ticket[]
  dongLoi: DongLoiMay[]
  may: MayHoSo[]
  baoTri: BaoTriHoSo[]
  /** Lõi lọc của khách (chanDung.loi) — null = chưa nạp. */
  loi: LoiCD[] | null
  ticketMo: string | null
  moTicket: (ma?: string) => void
  sua: SuaTicketKhach | null
  quyenMay: QuyenMay | null
  /** Pill chọn sẵn (`?may=<serial>`, bấm thẻ máy ở panel Xem nhanh khách — CEO 08/12). */
  pillDau?: string | null
  /** Chỉ MỘT máy (serial), không hàng pill — panel Xem nhanh của bảng máy / lịch thay lõi (CEO 08/12 "áp hết"). */
  chiMay?: string
}) {
  const theoSerial = new Map(may.map((m) => [m.serial, m]))
  const nhomGoc = gomTicketTheoMay(tickets, dongLoi, may, ticketMo)
  // Hệ (bundle — GLOSSARY.md; WH30A = 3 thiết bị, CEO 15/12 "không tách ra", "bán theo hệ"): thiết bị trong hệ không thành pill
  // riêng — ticket + lỗi gộp vào pill của hệ; thẻ hệ liệt kê thiết bị (ThuocTinhMay). Hệ không thuộc khách này → thiết bị đứng riêng.
  const boCua = (s: string | null) => {
    const cha = s ? theoSerial.get(s)?.parent_serial : null
    return cha && theoSerial.has(cha) ? cha : null
  }
  const nhom = nhomGoc
    .filter((n) => !boCua(n.serial))
    .map((n) => {
      const con = n.serial === null ? [] : nhomGoc.filter((c) => boCua(c.serial) === n.serial)
      if (!con.length) return n
      const da = new Set(n.tickets.map((t) => t.ticket_code))
      const them = con.flatMap((c) => c.tickets).filter((t) => !da.has(t.ticket_code) && !!da.add(t.ticket_code))
      return { ...n, tickets: [...n.tickets, ...them], loi: [...n.loi, ...con.flatMap((c) => c.loi)] }
    })
  const conCua = (s: string) =>
    may.filter((m) => boCua(m.serial) === s).map((m) => ({ serial: m.serial, internal_code: m.internal_code, product_name: m.product_name }))
  const theMo = Math.max(0, nhom.findIndex((n) => n.tickets.some((t) => t.ticket_code === ticketMo)))
  // Pill = một máy (mặc định máy chứa ticket đang mở). Khoá pill = serial; nhóm ticket chưa rõ máy = 'chua-ro'.
  const khoaMay = (n: NhomMay<Ticket>) => n.serial ?? 'chua-ro'
  const [pillMay, setPillMay] = useState<string | null>(pillDau ?? null)
  const pillChon = pillMay ?? (nhom[theMo] ? khoaMay(nhom[theMo]) : '')
  const maNgan = (n: NhomMay<Ticket>) =>
    n.serial === null ? 'Chưa rõ máy' : n.ten ? maMayNgan({ product_name: n.ten, internal_code: theoSerial.get(n.serial)?.internal_code ?? null }) : 'Máy'
  // Hai máy cùng mã (2 × CTS20) → thêm 4 số cuối serial cho khỏi nhầm.
  const nhanPill = (n: NhomMay<Ticket>) =>
    nhom.filter((x) => maNgan(x) === maNgan(n)).length > 1 && n.serial ? `${maNgan(n)} · ${n.serial.slice(-4)}` : maNgan(n)

  // Một máy: lưới thẻ máy + lõi (như khi chọn pill), bỏ hàng pill. Bảo trì vẫn chia theo TẤT CẢ máy của khách.
  const oMay = (n: NhomMay<Ticket>) => {
    const m0 = n.serial ? theoSerial.get(n.serial) : undefined
    const con = m0 ? conCua(m0.serial) : []
    const m = m0 && con.length ? { ...m0, con } : m0
    const serialsLoi = new Set([m?.serial, ...con.map((c) => c.serial)])
    const loiMay = loi === null ? null : sapLoi(loi).filter((l) => serialsLoi.has(l.serial))
    // Hệ lọc tổng có thiết bị con → bố cục A (CEO 15/12): bảng thiết bị trong thẻ hệ + cột phải "Sắp tới" · Bảo trì gập.
    const he = !!m && con.length > 0 && laHeLocTong(m)
    return (
      <div className="grid grid-cols-1 items-start gap-3 border-none border-current @[680px]:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-3 border-none border-current @[680px]:col-span-2">
          <TheMay
            n={n}
            may={m}
            ticketMo={ticketMo}
            moTicket={moTicket}
            sua={sua}
            thao={quyenMay && { khachId, quyen: quyenMay }}
            thietBi={he ? <BangThietBiHe con={con} loi={loiMay} thayLoi={!!quyenMay?.thayLoi} /> : undefined}
          />
        </div>
        {m && he && <CotHeLocTong m={m} loi={loiMay} baoTri={baoTriCuaMay(baoTri, m, may.length)} />}
        {m && !he && (
          // CEO 08/12: mỗi lõi một thẻ (máy ít lõi) — cột 1/3 phải; hệ lọc tổng thêm thẻ Bảo trì.
          <CotLoiMay
            m={m}
            loi={loiMay}
            baoTri={baoTriCuaMay(baoTri, m, may.length)}
            thayLoi={!!quyenMay?.thayLoi}
          />
        )}
      </div>
    )
  }
  if (chiMay !== undefined) {
    const n = nhomGoc.find((x) => x.serial === chiMay)
    return n ? (
      <div className="@container min-w-0 border-none border-current">{oMay(n)}</div>
    ) : (
      <EmptyState size="sm" tieuDe="Không thấy máy trong hồ sơ khách" moTa="Mở trang khách để xem." />
    )
  }
  if (nhom.length === 0)
    return (
      <TheGap coDinh tieuDe="Máy" data-module="may-ticket">
        <EmptyState size="sm" tieuDe="Chưa có máy nào" />
      </TheGap>
    )
  // CEO 04/12: hàng pill máy ở NGOÀI thẻ; dưới là lưới 3 phần — 2 phần trái = thẻ máy + thẻ Ticket, 1 phần phải = Lõi lọc ·
  // Bảo trì của máy đang chọn (hẹp hơn 680 → xếp dọc, như lưới tab Tổng quan).
  return (
    <Tabs value={pillChon} onValueChange={setPillMay} className="flex min-w-0 flex-col gap-3">
      <TabsList variant="pill" aria-label="Máy của khách">
        {nhom.map((n) => (
          <TabsTrigger key={khoaMay(n)} value={khoaMay(n)} title={n.ten ?? undefined}>
            {nhanPill(n)}
            {n.tickets.length > 0 && <> <TabsCount>{n.tickets.length}</TabsCount></>}
          </TabsTrigger>
        ))}
      </TabsList>
      {nhom.map((n) => (
        <TabsContent key={khoaMay(n)} value={khoaMay(n)} className="@container min-w-0 pt-0">
          {oMay(n)}
        </TabsContent>
      ))}
    </Tabs>
  )
}

/**
 * Một máy ở tab "Máy & ticket" (M5, CEO 04/12): thẻ thông tin máy (TheThongTinMay) + mỗi ticket của máy = MỘT THẺ RIÊNG
 * (khuôn thẻ "Ticket gần đây" ở Tổng quan), bấm → chi tiết ở panel Xem nhanh. Bỏ "Lỗi đã báo" (mã lỗi đã nằm ở từng ticket).
 */
function TheMay({
  n,
  may,
  ticketMo,
  moTicket,
  sua,
  thao,
  thietBi,
}: {
  n: NhomMay<Ticket>
  may: MayHoSo | undefined
  ticketMo: string | null
  moTicket: (ma?: string) => void
  /** Quyền sửa trạng thái trên thẻ ticket (null = chip chỉ đọc). */
  sua?: SuaTicketKhach | null
  /** Thao tác máy (menu ⋯) + thuộc tính phụ — chỉ trang khách (CEO 08/12 gom trang máy cũ); null = thẻ chỉ đọc. */
  thao?: { khachId: string; quyen: QuyenMay } | null
  /** Bảng thiết bị trong hệ (hệ lọc tổng — `BangThietBiHe`), thay dòng mã thiết bị của thẻ. */
  thietBi?: ReactNode
}) {
  return (
    <>
      {may && thao ? (
        <TheMayThaoTac n={n} may={may} khachId={thao.khachId} quyen={thao.quyen} thietBi={thietBi} />
      ) : (
        <TheThongTinMay data-module="may-ticket" data-may={n.serial ?? ''} ten={n.ten} serial={n.serial} may={may} soTicket={n.tickets.length} phu={thietBi} />
      )}
      {n.tickets.length > 0 && (
        // Thẻ ticket xếp NGAY DƯỚI thẻ máy, cùng mép trái phải → bo bằng thẻ máy (radius-xl 12; CEO 08/12 "check radius").
        <ItemGroup aria-label={`Ticket của ${n.serial ?? 'máy chưa rõ'}`} data-module="ticket-may" className="flex flex-col gap-3 [&>[data-slot=item]]:rounded-(--radius-xl)">
          {n.tickets.map((t) => (
            <TheTicket key={t.ticket_code} t={t} mo={() => moTicket(t.ticket_code)} sua={sua ?? null} dangMo={t.ticket_code === ticketMo} />
          ))}
        </ItemGroup>
      )}
    </>
  )
}

/** Thẻ máy của trang khách: lưới thuộc tính đủ + hàng chip thao tác + ⋯ (huỷ máy) — `useThaoTacMay` giữ hộp thoại. */
function TheMayThaoTac({ n, may, khachId, quyen, thietBi }: { n: NhomMay<Ticket>; may: MayHoSo; khachId: string; quyen: QuyenMay; thietBi?: ReactNode }) {
  const t = useThaoTacMay(may, khachId, quyen)
  return (
    <>
      <TheThongTinMay
        data-module="may-ticket"
        data-may={n.serial ?? ''}
        ten={n.ten}
        serial={n.serial}
        may={may}
        soTicket={n.tickets.length}
        thaoTac={t.menu}
        phu={<ThuocTinhMay may={may} duoi={t.chips} thietBi={thietBi} />}
      />
      {t.hop}
    </>
  )
}

/**
 * Thẻ THÔNG TIN MÁY (M5, CEO 04/12): mã máy + serial nhỏ dưới · còn BH + số ticket; thân Ngày lắp | Bảo hành 2 cột (nhãn
 * trên giá trị). DÙNG CHUNG thẻ máy tab "Máy & ticket" và tab Tổng quan của chi tiết ticket (hồ sơ khách là nguồn — CEO 07/12).
 */
export function TheThongTinMay({
  ten,
  serial,
  may,
  soTicket,
  href,
  thaoTac,
  phu,
  ...props
}: {
  ten: string | null
  serial: string | null
  may: MayHoSo | undefined
  soTicket: number
  /** Nút ⋯ cuối hàng đầu thẻ (thao tác máy) — chỉ trang khách. */
  thaoTac?: ReactNode
  /** Ô thêm CÙNG LƯỚI 2 cột Ngày lắp | Bảo hành + hàng chip thao tác — chỉ trang khách. */
  phu?: ReactNode
  /** Có → bấm cả thẻ đi tới `href` (khuôn thẻ ticket: link ở tên phủ thẻ qua ::after, rê có nền) — panel Xem nhanh khách, CEO 08/12. */
  href?: string
} & Omit<ComponentProps<'div'>, 'children'>) {
  const ttBh = may && (
    <span className="flex shrink-0 items-center gap-2 border-none border-current">
      <Badge variant="soft" color={BH[loaiBh(may)].color}>
        {BH[loaiBh(may)].nhan}
      </Badge>
      <span className="whitespace-nowrap tabular-nums text-muted-foreground">{soTicket} ticket</span>
    </span>
  )
  return (
    <Card {...props} className={cn('overflow-hidden p-0', href && 'relative has-[[data-mo]:hover]:bg-(--alpha-05)')}>
      <div className={cn('flex min-h-12 items-center gap-2 border-none border-current px-4 pt-4', may ? 'pb-2' : 'pb-4')}>
        <div className="flex min-w-0 flex-col border-none border-current">
          {(() => {
            const nhan = serial === null ? 'Chưa rõ máy' : ten ? maMayNgan({ product_name: ten, internal_code: may?.internal_code ?? null }) : 'Chưa rõ tên máy'
            const lop = 'truncate text-[16px] leading-6 font-semibold'
            return href ? (
              <Link
                href={href}
                prefetch={false}
                data-mo=""
                title={ten ?? undefined}
                className={cn(lop, "outline-none after:absolute after:inset-0 after:rounded-(--radius-xl) after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring")}
              >
                {nhan}
              </Link>
            ) : (
              <span className={lop} title={ten ?? undefined}>{nhan}</span>
            )
          })()}
          {serial !== null && (
            <span className="flex min-w-0 items-center gap-1.5 border-none border-current text-[12px] leading-[18px] tabular-nums text-muted-foreground">
              {may?.cho_serial ? (
                <>
                  <ChoSerial />
                  <span className="truncate">mã tạm {serial}</span>
                </>
              ) : (
                <span className="truncate">{serial}</span>
              )}
            </span>
          )}
        </div>
        {ttBh && <span className="ml-auto flex shrink-0 items-center self-start pt-0.5 border-none border-current">{ttBh}</span>}
        {thaoTac && <span className="flex shrink-0 self-start border-none border-current">{thaoTac}</span>}
      </div>
      {may && (
        <div className={cn('grid grid-cols-2 gap-x-3 border-none border-current px-4 pt-1', phu ? 'gap-y-3 pb-4' : 'pb-3')}>
          <PropertyList layout="stack">
            <PropertyRow nhan="Ngày lắp">{may.install_date && <span className="tabular-nums">{hienNgay(may.install_date)}</span>}</PropertyRow>
          </PropertyList>
          <PropertyList layout="stack">
            <PropertyRow nhan="Bảo hành">
              {may.warranty_full_end && <span className="tabular-nums">{hienNgay(may.warranty_full_end)}</span>}
            </PropertyRow>
          </PropertyList>
          {phu}
        </div>
      )}
    </Card>
  )
}

const GHI_CHU_NGUON = 'Trang khách nhắn tới (fanpage, shop…) — tự điền khi nối Pancake.'

/**
 * Chip "Sales phụ trách" gắn tên được (CEO 02/12): bấm → pop `ComboboxPanel` DS (gõ để tìm — danh sách nhân viên > 10,
 * CHUAN-FILTER) — chọn từ danh sách nhân viên đang hoạt động, ưu tiên người có vai Sales (không gõ tay tên — CEO 22/08).
 * Danh sách tải khi mở pop lần đầu.
 * ponytail: chưa có cột "phụ trách" ở mức khách → chỉ giữ trên trang (như Trạng thái bán); nối cột khi gộp bảng khách tổng.
 */
/** Avatar chữ cái đầu cỡ sm (20) — người đã chọn hiện avatar, không icon chung (CEO 02/12 "chọn thì phải là avatar"). */
const avatarNguoi = (ten: string) => (
  <Avatar aria-hidden="true" size="sm">
    <AvatarFallback>{chuCaiDau(ten)}</AvatarFallback>
  </Avatar>
)

function ChipPhuTrach({ value }: { value: string | null }) {
  const [mo, setMo] = useState(false)
  const [ten, setTen] = useState(value)
  const [ds, setDs] = useState<MucChon[] | null>(null)
  const doiMo = (m: boolean) => {
    setMo(m)
    if (m && !ds)
      void listStaff()
        .then((nv) => {
          const sales = nv.filter((x) => x.vai_tro.some((v) => /sales/i.test(v)))
          setDs((sales.length ? sales : nv).map((x) => ({ gt: x.email || x.id, nhan: x.ten, anMa: true, icon: avatarNguoi(x.ten) })))
        })
        .catch(() => setDs([]))
  }
  return (
    <Popover open={mo} onOpenChange={doiMo}>
      <PopoverTrigger asChild>
        <ChipThuocTinh icon={ten ? avatarNguoi(ten) : <Plus aria-hidden="true" />} nhan="Sales phụ trách" giaTri={ten} />
      </PopoverTrigger>
      <PopoverContent aria-label="Chọn Sales phụ trách" align="start" collisionPadding={16} className={cn(menuContent, 'w-auto min-w-[240px]')}>
        {ds ? (
          <ComboboxPanel
            value={ds.find((m) => m.nhan === ten)?.gt ?? null}
            options={ds}
            searchPlaceholder="Gõ tên nhân viên…"
            onSelect={(m) => {
              setMo(false)
              setTen(m.nhan)
            }}
          />
        ) : (
          // Đang tải: không để ComboboxPanel rỗng báo "Không có mục nào" sai.
          <p role="status" className="m-0 px-3 py-2 ds-text-sm text-muted-foreground">
            Đang tải danh sách…
          </p>
        )}
      </PopoverContent>
    </Popover>
  )
}

/** Chip thuộc tính chưa có nguồn dữ liệu để sửa: bấm → pop nói rõ lấy từ đâu / chưa nối (không giả vờ sửa được). */
function ChipChuaNoi({ icon, nhan, giaTri, ghiChu, goiY }: { icon?: ReactNode; nhan: string; giaTri?: ReactNode; ghiChu: string; goiY?: string | null }) {
  const trigger = (
    <PopoverTrigger asChild>
      <ChipThuocTinh icon={icon} nhan={nhan} giaTri={giaTri} />
    </PopoverTrigger>
  )
  return (
    <Popover>
      {goiY ? <TooltipNhanh content={goiY}>{trigger}</TooltipNhanh> : trigger}
      <PopoverContent align="start" collisionPadding={16} className="w-auto max-w-[280px] ds-text-sm text-muted-foreground">
        {ghiChu}
      </PopoverContent>
    </Popover>
  )
}

/**
 * Thuộc tính khách dưới tên = HÀNG CHIP (CEO 02/12 "bỏ label mờ… hiển thị hết lên… hành vi giống Linear"): không cột nhãn,
 * mọi thuộc tính luôn hiện; trống → tên thuộc tính chữ mờ; bấm chip → chọn / xem. Kênh = logo + TÊN TRANG (không ghi tên
 * nền tảng — logo đã nói; chưa có tên trang thì tên nguồn đang có). Địa chỉ ở thẻ Cá nhân (đầu trang chỉ mã + tên). SĐT không lặp ở hàng chip (CEO 02/12 "bỏ luôn phần SĐT") — đã ở thẻ Cá nhân cột phải tab Thông tin.
 * Bỏ: nhóm Doanh nghiệp (CEO 30/11), Cá nhân (CEO 02/12 — mã KH đã ở đường dẫn).
 */
/** Hàng chip của khách Sales: chỉ xem — bấm chip nói sửa ở đâu. */
/** Tab "Máy & ticket" của khách Sales chưa xem được bên CSKH — trang khách + panel Xem nhanh. */
export function MayTicketSales({ maSales, sales }: { maSales: string | null; sales: Pick<HoSoSales, 'coCskh' | 'taoCskh'> }) {
  return (
    <TheGap coDinh tieuDe="Máy & ticket" data-module="may-ticket">
      {sales.coCskh ? (
        <EmptyState size="sm" kieu="quyen" tieuDe="Không có quyền xem máy và ticket" moTa="Khách này đã có hồ sơ CSKH. Cần vai CSKH để xem." />
      ) : (
        <EmptyState size="sm" tieuDe="Chưa có máy và ticket" moTa="Khách này mới có bên Sales. Giao máy xong khách tự có hồ sơ CSKH.">
          {sales.taoCskh && maSales && <NutTaoHoSoCskh maSales={maSales} moHoSo />}
        </EmptyState>
      )}
    </TheGap>
  )
}

function ThuocTinhSales({ khach, sales }: { khach: KhachHoSo; sales: HoSoSales }) {
  const ghiChu = 'Thông tin bên Sales, sửa ở nút "Chỉnh sửa" của thẻ Thông tin.'
  return (
    <HangChipThuocTinh aria-label="Thông tin khách" className="mt-4">
      {!sales.coCskh && (
        <NhanChuaCskh className={coChipThuocTinh} />
      )}
      <ChipChuaNoi icon={khach.phuTrach ? avatarNguoi(khach.phuTrach) : undefined} nhan="Sales phụ trách" giaTri={khach.phuTrach} ghiChu={ghiChu} />
      <ChipChuaNoi nhan="Kênh bán hàng" giaTri={sales.kenh} ghiChu={ghiChu} />
      <ChipChuaNoi
        nhan="Mã Sales"
        giaTri={<span className="tabular-nums">{khach.maSales}</span>}
        ghiChu="Mã khách bên Sheet Sales (khác mã KH bên CSKH)."
      />
    </HangChipThuocTinh>
  )
}

function ThuocTinhKhach({
  khach,
  kenh,
  may,
  demo,
}: {
  khach: KhachHoSo
  kenh: KenhKhach | null
  may: MayHoSo[]
  demo: boolean
}) {
  const nguon = khach.trangNguon ?? khach.nguon
  // Loại khách + lượt bán: luật chung với cột Trạng thái của bảng khách (`useLuotBan`, LoaiKhach.tsx).
  const { daMua, choKichHoat, luot: luotHien, chip } = useLuotBan(khach.id, may.length, demo, khach.daNhanMay)
  const chipKenh = kenh && <ChipKenh khachId={khach.id} ma={khach.maKh ?? khach.ten} k={kenh} />
  const chipPhuTrach = <ChipPhuTrach value={khach.phuTrach} />
  const chipLuot = chip(coChipThuocTinh)
  // Mã Sales cuối hàng chip (CEO 02/12 "cho mã sale xuống cuối cùng") — chỉ xem: mã đồng bộ từ Sheet Sales, không sửa ở trang này.
  const chipMaSales = (
    <ChipChuaNoi
      nhan="Mã Sales"
      giaTri={khach.maSales && <span className="tabular-nums">{khach.maSales}</span>}
      ghiChu="Mã khách bên Sheet Sales (khác mã KH bên CSKH) — đồng bộ từ Sales, không sửa ở đây."
    />
  )
  return (
    <HangChipThuocTinh data-module="khach" data-loai={daMua ? 'cskh' : 'sales'} aria-label="Thông tin khách" className="mt-4">
      {daMua ? (
        <>
          {/* CSKH (đã mua): [CSKH] [lượt bán đang mở | ＋ Bán thêm] · liên lạc · nguồn · kênh (bảo hành ở tab Máy, số đơn ở tab Đơn hàng — CEO 02/12 bỏ). */}
          {choKichHoat ? <NhanChoKichHoat className={coChipThuocTinh} /> : <NhanCskh className={coChipThuocTinh} />}
          {chipLuot}
          {luotHien && chipPhuTrach}
          <ChipChuaNoi
            icon={nguon ? logoNguon(khach.nguon ?? nguon) || <Globe aria-hidden="true" /> : <Plus aria-hidden="true" />}
            nhan="Nguồn khách"
            // Tên page có thể rất dài → chip ghi ngắn tên nền tảng ("Facebook"), rê chuột hiện tên page (CEO 02/12).
            giaTri={nguon && (tenNenTang(khach.nguon ?? nguon) ?? nguon)}
            goiY={nguon && tenNenTang(khach.nguon ?? nguon) && nguon !== tenNenTang(khach.nguon ?? nguon) ? nguon : null}
            ghiChu={GHI_CHU_NGUON}
          />
          {chipKenh}
          {chipMaSales}
        </>
      ) : (
        <>
          {/* Chưa mua lần nào: chip lượt bán "Sales: <trạng thái>" đứng đầu · liên lạc · ai phụ trách · kênh · công ty xuất HĐ. */}
          {chipLuot}
          {chipPhuTrach}
          {chipKenh}
          <ChipChuaNoi icon={<Buildings aria-hidden="true" />} nhan="Công ty (HĐ)" ghiChu="Tên công ty · MST xuất hoá đơn — lấy từ hồ sơ khách Sales khi gộp khách." />
          {chipMaSales}
        </>
      )}
    </HangChipThuocTinh>
  )
}

/**
 * Tab TỔNG QUAN (CEO 03/12): khối Ticket (bấm thẻ → mở thẳng chi tiết ticket ở tab Ticket) rồi Nhật ký (`NhatKyKhach`, ghép ở
 * `noiDung`). Bỏ Sắp tới + Máy — bảo trì/máy ở tab Máy. Thông tin KH ở thẻ cột phải, chỉ tab này.
 */
// Thẻ ticket đọc CÙNG trường với bảng /ticket (CEO 03/12 "logic 2 cái phải dùng chung 1 dữ liệu"): Máy · Loại lỗi (cặp dòng máy
// đầu) · Phụ trách · trạng thái (ChipTT = mucCuaTicket như ô bảng) · ngày tạo.
/** Khe ô sửa trên thẻ ticket: nổi trên vùng mở (z-1 — KHÔNG z-10: bằng thanh trên sticky z-10 mà đứng sau trong DOM → chip đè thanh khi cuộn), CAO ĐÚNG dòng chữ 20 + căn giữa → ô sửa có đệm (cao 24–30) TOẢ RA NGOÀI
 *  dòng, không làm thẻ cao lên / lệch tâm (luật "ô sửa toả ra ngoài cả dọc"). */
const O_SUA_THE = 'relative z-1 flex h-5 shrink-0 items-center border-none border-current'
const truongBang = (id: string) => SO_TRUONG_F.find((x) => x.id === id)!.hien
/**
 * Thẻ MỘT ticket (DS Item outline, nền trắng + bóng nhẹ): icon tròn · "Lỗi · máy" + chip trạng thái sửa được · "mã · CS · ngày".
 * Bấm thẻ → `mo` (Tổng quan / "Máy & ticket": mở panel Xem nhanh). `dangMo` = ticket đang xem ở panel.
 */
export function TheTicket({ t, mo, sua, dangMo }: { t: Ticket; mo: () => void; sua: SuaTicketKhach | null; dangMo?: boolean }) {
  const loi = truongBang('loi')(t)
  const may = truongBang('may')(t)
  return (
    <Item
      size="sm"
      variant="outline"
      data-ticket={t.ticket_code}
      data-xem={dangMo || undefined}
      // Nền TRẮNG viền + bóng nhẹ dưới (token --shadow-100, nhẹ nhất DS) — CEO 04/12 "nền trắng có shadow nhẹ ở dưới" → "nhẹ hơn nữa". Thẻ là
      // KHUNG (div): vùng mở ticket = nút ở tiêu đề phủ cả thẻ (::after); TRẠNG THÁI là ô sửa riêng nổi trên (z-1) — CEO 04/12
      // "chỉ cho chỉnh trạng thái". Rê vùng mở mới có nền (một lớp: rê ô trạng thái chỉ ô đó có nền).
      className="relative flex-nowrap items-center gap-3 bg-(--card) px-3 py-3 [box-shadow:var(--shadow-100)] has-[[data-mo]:hover]:bg-(--alpha-05) data-xem:bg-(--alpha-06)"
    >
      {/* Ô icon đầu thẻ = DS ItemMedia `icon` nới 48 (--control-size-3xl), tròn, nền muted (thẻ trắng), căn giữa dọc; ticket KHẨN =
          nền đỏ nhạt + icon đỏ (token danger-soft như Badge soft danger) — CEO 04/12. */}
      <ItemMedia
        variant="icon"
        data-khan={t.khan || undefined}
        className={cn('size-(--control-size-3xl) rounded-full', t.khan && 'bg-(--color-background-danger-soft) text-(--color-text-danger-soft)')}
      >
        <TicketIcon aria-hidden="true" className="size-5" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <span className="flex min-w-0 items-center justify-between gap-2 border-none border-current">
          <ItemTitle className="min-w-0 text-[15px] leading-5 text-[color-mix(in_srgb,var(--foreground)_98%,transparent)]">
            <button
              type="button"
              data-mo=""
              onClick={mo}
              className="flex min-w-0 cursor-pointer items-center gap-1.5 bg-transparent p-0 text-left outline-none after:absolute after:inset-0 after:rounded-(--radius-md) after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {loi && (
                <>
                  <span className="min-w-0 truncate" title={SO_TRUONG_F.find((x) => x.id === 'loi')!.du?.(t) ?? undefined}>{loi}</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="shrink-0" title={SO_TRUONG_F.find((x) => x.id === 'may')!.du?.(t) ?? undefined}>{may || 'Chưa rõ máy'}</span>
            </button>
          </ItemTitle>
          {/* Ô sửa trạng thái DÙNG CHUNG bảng F / Xem nhanh (TrangThaiTicket); không quyền sửa → chip chỉ đọc. */}
          <span className={O_SUA_THE}>{sua ? <OTrangThai t={t} ds={sua.ttDs} /> : <ChipTT t={t} />}</span>
        </span>
        <DongPhuTicket t={t} />
      </ItemContent>
    </Item>
  )
}

/**
 * Dòng phụ "mã · [avatar] CS · ngày tạo" — DÙNG CHUNG thẻ ticket và panel chi tiết (CEO 07/12 "data trong detail chính là data
 * hiện ra ngoài bảng, 2 cái phải liên kết chặt chẽ"): cùng một `Ticket`, cùng hàm lấy trường → không lệch.
 */
function DongPhuTicket({ t, className }: { t: Ticket; className?: string }) {
  const nguoi = truongBang('cs')(t)
  return (
    <span
      className={cn(
        'flex min-w-0 items-center gap-1.5 border-none border-current text-[12px] leading-5 text-[color-mix(in_srgb,var(--muted-foreground)_97%,var(--foreground))]',
        className,
      )}
    >
      {/* Avatar trước tên CS (CEO 04/12 "giữ avatar của phần CS"). */}
      <span className="shrink-0 tabular-nums">{t.ticket_code}</span>
      {nguoi && (
        <>
          <span aria-hidden="true">·</span>
          {avatarNguoi(String(nguoi))}
          <span className="min-w-0 truncate">{nguoi}</span>
        </>
      )}
      {/* Ngày tạo dd/mm/yyyy, KHÔNG giờ (CEO 04/12 "date ghi ngày/tháng/năm" · "bỏ giờ cụ thể cho gọn"). */}
      <span aria-hidden="true">·</span>
      <time dateTime={t.created_at} className="shrink-0 tabular-nums">
        {hienNgay(t.created_at, 'day-du')}
      </time>
    </span>
  )
}

export function TongQuan({
  tickets,
  moTicket,
  sua,
  xem,
  onTao,
}: {
  tickets: Ticket[]
  moTicket: (ma: string) => void
  sua: SuaTicketKhach | null
  xem: string | null
  /** Mở panel Tạo ticket (điền sẵn khách — CEO 09/12). Không có → nút sang trang /tao-ticket. */
  onTao?: () => void
}) {
  const moiTruoc = [...tickets].sort((a, b) => b.created_at.localeCompare(a.created_at))
  return (
    <>
        {/* Thẻ ticket RỘNG HẾT KHUNG, một thẻ một hàng. HAI dòng (CEO 04/12 "thử làm theo dạng"): "Lỗi · máy" (15) ── chip trạng
            thái (chip DUY NHẤT) · "mã ticket · CS · ngày · giờ" (12, mờ). Bỏ nút "Xem tất cả" (CEO 04/12 gạch) — đủ danh
            sách ở tab Ticket. Bấm thẻ → mở thẳng chi tiết ticket. */}
        <TheGap
          coDinh
          tieuDe={<>Ticket gần đây <Dem n={tickets.length} /></>}
          data-module="ticket-gan-day"
          thaoTac={
            // Nút góc phải (CEO 03/12) — CÙNG khuôn nút "Thêm nhật ký": outline, bo 8, cao 32 (không primary: "không phù hợp").
            onTao ? (
              <Button variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)" onClick={onTao}>
                <Plus aria-hidden="true" />
                Ticket mới
              </Button>
            ) : (
              <Button asChild variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)">
                <Link href="/tao-ticket">
                  <Plus aria-hidden="true" />
                  Ticket mới
                </Link>
              </Button>
            )
          }
        >
          {tickets.length === 0 ? (
            <p className="m-0 text-muted-foreground">Chưa có ticket</p>
          ) : (
            <div className="flex flex-col items-start gap-2 border-none border-current">
              <ItemGroup aria-label="Ticket gần đây" className="flex flex-col gap-2 self-stretch">
                {moiTruoc.slice(0, 3).map((t) => (
                  <TheTicket key={t.ticket_code} t={t} mo={() => moTicket(t.ticket_code)} sua={sua} dangMo={t.ticket_code === xem} />
                ))}
              </ItemGroup>
            </div>
          )}
        </TheGap>
    </>
  )
}

/**
 * Thẻ THÔNG TIN KH (Cá nhân · Doanh nghiệp) — cột phải 1/3 ở MỌI tab, dính khi cuộn (CEO 03/12 "giữ cố định phần thông tin KH"
 * → "hiện ở mọi tab"). Trước chỉ nằm trong tab Thông tin.
 */
export function TheThongTinKH({ khach, lienHe, diaChiPhu, thongTinKhac, demo, onSua, chiXem, moHoSo, segDau }: {
  khach: KhachHoSo; lienHe: LienHeHoSo[]; diaChiPhu: DiaChiHoSo[]; thongTinKhac: ThongTinKhac[]; demo: boolean
  /** Nút "Chỉnh sửa" mở panel sửa (trang khách). */
  onSua?: () => void
  /** Khách Sales: các ô CHỈ XEM (sửa ở panel Chỉnh sửa của khách Sales). */
  chiXem?: boolean
  /** Không có `onSua` (tab Tổng quan của chi tiết ticket — CEO 07/12): nút "Mở hồ sơ" về trang khách. */
  moHoSo?: string
  /** Segment Cá nhân · Công ty CO THEO CHỮ, cạnh tiêu đề — chỉ ở panel bên (CEO 07/12 "chỉ trong side bar mới để ở trên để đỡ
   *  bị dài"); trang khách giữ segment dưới kẻ, chạy hết bề ngang (CEO 03/12). */
  segDau?: boolean
}) {
  const cty = khach.cty
  // `lienHe` = SĐT PHỤ (customer_contacts); số chính nằm ở hồ sơ khách (primary_phone) và thường KHÔNG có dòng liên hệ →
  // thêm dòng số chính lên đầu khi không trùng số phụ nào, để khách có số phụ vẫn thấy số chính (+ tag Mặc định).
  // Khách demo: đặt mặc định chỉ giữ trên trang (số / địa chỉ mặc định + địa chỉ cũ thành phụ).
  const [demoMd, setDemoMd] = useState<{ sdt?: string; diaChi?: string; dcThem: DiaChiHoSo[] }>({ dcThem: [] })
  const sdtMd = (demo && demoMd.sdt) || khach.sdt
  const dcMd = (demo && demoMd.diaChi) || khach.diaChi
  const dsSdt: LienHeHoSo[] =
    sdtMd && lienHe.length && !lienHe.some((c) => c.sdt === sdtMd)
      ? [{ id: 'chinh', sdt: sdtMd, ten: null, vaiTro: null, chinh: true }, ...lienHe]
      : lienHe
  // Địa chỉ: CÙNG khuôn với SĐT (CEO 02/12 ô tick "Mặc định") — mặc định = `address` của khách; địa chỉ phụ ở
  // customer_addresses. Dòng "Chính" chỉ thêm khi địa chỉ mặc định không trùng chữ một địa chỉ phụ nào (sau khi đặt một địa chỉ
  // phụ làm mặc định, chính dòng đó mang tag "(Mặc định)" + giữ loại của nó, vd "Lắp đặt (Mặc định)").
  const phuDc = [...diaChiPhu, ...demoMd.dcThem]
  const dsDiaChi: DiaChiHoSo[] =
    !phuDc.some((d) => d.diaChi === dcMd) ? [{ id: 'chinh', diaChi: dcMd ?? '', loai: 'chinh', tinh: khach.tinh }, ...phuDc] : phuDc
  const nutThe =
    // Thêm mới / sửa nhãn / sửa sâu → panel "Chỉnh sửa" (CEO 03/12, Sheet phải). Cùng khuôn nút "Ticket mới" (outline xs bo 8).
    onSua ? (
      <Button type="button" variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)" onClick={onSua}>
        <PencilSimple aria-hidden="true" />
        Chỉnh sửa
      </Button>
    ) : moHoSo ? (
      <Button asChild variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)">
        <Link href={moHoSo}>
          <ArrowSquareOut aria-hidden="true" />
          Mở hồ sơ
        </Link>
      </Button>
    ) : null
  const segment = (lop: string) => (
    <TabsList variant="rect" aria-label="Thông tin khách" className={cn('flex h-(--control-size-2xs)', lop)}>
      <TabsTrigger value="lien-he" className={TAB_PHU}>
        Cá nhân
      </TabsTrigger>
      <TabsTrigger value="doanh-nghiep" className={TAB_PHU}>
        Công ty
      </TabsTrigger>
    </TabsList>
  )
  const router = useRouter()
  // Lưu một trường sửa tại dòng: lỗi → ném Error (OSuaChu hoàn giá trị + báo lỗi); vào hàng chờ duyệt → báo + AbortError (hoàn
  // về giá trị cũ, không báo lỗi); áp ngay → refresh. Khách demo: chỉ giữ trên trang.
  const xuLy = async (truong: string, p: Promise<unknown>) => {
    const r = (await p) as { ok: true; applied?: boolean } | { ok: false; error: string }
    if (!r.ok) throw new Error(r.error)
    if (r.applied === false) {
      thongBao.xong(`Đã gửi sửa ${truong.toLocaleLowerCase('vi')} — chờ quản lý duyệt`)
      throw new DOMException('cho-duyet', 'AbortError')
    }
  }
  // `md` (dòng phụ SĐT / địa chỉ): ô tick "Mặc định" — `goi` lưu chữ + đặt mặc định; `demo` = bản chỉ giữ trên trang.
  const o = (
    truong: string,
    value: string | null | undefined,
    goi: (v: string) => Promise<unknown>,
    md?: { goi: (v: string) => Promise<unknown>; demo: (v: string) => void },
  ) => chiXem ? (value || <span className="font-normal text-(--color-text-tertiary)">{truong}</span>) : (
    <OSuaChu
      xuongDong
      ma={khach.ten}
      truong={truong}
      value={value ?? ''}
      placeholder={truong}
      onLuu={async (v) => {
        if (demo) return
        await xuLy(truong, goi(v))
        router.refresh()
      }}
      onMacDinh={
        md &&
        (async (v) => {
          if (demo) return md.demo(v)
          await xuLy(truong, md.goi(v))
          thongBao.xong(`Đã đặt ${truong.toLocaleLowerCase('vi')} mặc định`)
          router.refresh()
        })
      }
    />
  )
  // Sửa hai nơi liền nhau (dòng phụ rồi hồ sơ khách): nơi đầu hỏng → dừng, trả đúng lỗi của nó.
  const noi = async (...buoc: (() => Promise<unknown>)[]) => {
    let r: unknown = { ok: true }
    for (const b of buoc) {
      r = await b()
      if (!(r as { ok: boolean }).ok) return r
    }
    return r
  }
  return (
    <>
      {/* Chia 3 phần (CEO 02/12 "chia column thành 3 phần, cho contact thành 1 phần bên phải"): 2 phần trái = việc / ticket /
          máy; 1 phần phải = Hồ sơ (liên hệ · cá nhân · doanh nghiệp), nhãn trên giá trị vì cột hẹp. Hẹp hơn 680 → xếp dọc. */}
      {/* Đã thử thẻ ngang đầu tab (CEO 02/12) → về lại cột phải 1/3: 2 phần trái = việc / ticket / máy; phải = hồ sơ. */}
        {/* Đơn hàng + Hoạt động đã có tab riêng (Đơn hàng · Nhật ký) → không lặp ở tổng quan. Dưới là HỒ SƠ: trường ít dùng của
            khách, gom từ hai trang khách cũ (CSKH "Sửa thông tin" + Sales "Hồ sơ") — một chỗ, không hai bản lệch nhau. */}
        {/* Doanh nghiệp (CEO 02/12 "vẫn cần nhóm doanh nghiệp, lấy lại từ gwt-app cũ"): Sales cần MST + người đại diện để xuất
            hoá đơn / hợp đồng. HỒ SƠ = một thẻ, ba nhóm chuyển bằng tab pill (CEO 02/12 "có cá nhân, doanh nghiệp thì nên làm tab
            pill") — DS Tabs `pill` như dòng hoạt động của chi tiết ticket. */}
        {/* Không tiêu đề "Hồ sơ" (CEO 02/12): thẻ DS Card chỉ có hàng tab; Liên hệ + Cá nhân gộp một tab (cùng là thông tin của
            chính người khách) — còn 2 tab: Cá nhân · Công ty. */}
        {/* Tiêu đề "Thông tin" (CEO 02/12 "cho thêm label là thông tin") — cùng khuôn TheGap với Sắp tới / Ticket / Máy. */}
        {/* Một thẻ cột phải (CEO 02/12: thử 2 thẻ dọc + cột trái "trông không ổn" → về lại). Đầu thẻ CHỈ có tab Cá nhân ·
            Doanh nghiệp dạng SEGMENTED CỠ NHỎ (CEO 02/12: nhãn "Thông tin" + segmented "trông không ổn" → bỏ nhãn, giữ cột 1/3;
            nhãn còn cho trình đọc màn hình) — qua `thaoTac` của TheGap (tab là nút, không lồng trong nút gập). Cỡ nhỏ: rãnh 26,
            chữ 12 (DS segmented mặc định 32/14). `-ml-2` bù gap 8 sau nút gập rỗng → mép rãnh thẳng mép chữ thân thẻ (16). */}
        <Tabs defaultValue="lien-he">
          {/* CEO 03/12: tab Cá nhân · Doanh nghiệp CHIA ĐỀU hết bề ngang thẻ (mỗi tab nửa thẻ, chữ căn giữa) — hai mép tab thẳng
              nội dung cách hàng tab xa hơn (đệm trên 24). Hàng tab cách mép thẻ ĐỀU 12 bên trái/phải và bên trên (CEO 03/12 "chỉnh visual
              balance" → "cho tab chip dài ra hơn chút đều bên trái và bên trên") — chip toả ra ngoài mép chữ nội dung (16) 4px. */}
          {/* Tiêu đề thẻ "Thông tin" + kẻ ngăn y thẻ "Ticket gần đây" (CEO 03/12 "thêm tiêu đề thẻ (giống ticket gần đây)" →
              "segment tab đi xuống dưới"): DS TheGap `coDinh ke khit`, hàng segment nằm dưới kẻ, cách mép đều 12. */}
          {/* Segment Cá nhân · Doanh nghiệp đứng ĐẦU THẺ, bên phải tiêu đề, co theo chữ, không icon (CEO 03/12 "cho segment lên vị
              trí này cho hug content, bỏ icon cho gọn") — qua `thaoTac` của TheGap. Nhãn "Cá nhân · Công ty" (CEO 03/12; trước
              "Doanh nghiệp" — tràn đầu thẻ hẹp 269). */}
          <TheGap
            coDinh
            ke
            khit
            tieuDe="Thông tin"
            data-module="ho-so"
            thaoTac={
              // Panel bên: segment CO THEO CHỮ ở GÓC PHẢI đầu thẻ (CEO 07/12 "đẩy lên cạnh tiêu đề" → "căn ra ngoài cùng"), trước nút.
              segDau ? (
                <span className="flex items-center gap-2 border-none border-current">
                  {segment('shrink-0')}
                  {nutThe}
                </span>
              ) : (
                nutThe
              )
            }
          >
            <div className="border-none border-current px-4 pt-4 pb-4">
              {/* Trang khách: segment ở đầu thân thẻ, dưới kẻ, chạy hết bề ngang, 2 tab chia đều (CEO 03/12 "segment xuống dưới này" →
                  "chạy full"); cao 24 = nút đầu thẻ. */}
              {!segDau && segment('mb-4 w-full')}
            {/* Mỗi dòng = icon + giá trị, KHÔNG nhãn (CEO 02/12 "thêm icon vào, ko cần label"); trống → tên trường mờ. */}
            {/* Chia nhóm có nhãn nhỏ (CEO 02/12 "chia label nhỏ": Liên hệ · SĐT - Anh An (Chủ nhà)). */}
            {/* Sửa tại dòng (CEO 02/12): bấm giá trị → ô nhập ngay đó (DS OSuaChu `xuongDong`), Enter lưu, Esc huỷ; trống → tên
                trường mờ. Lưu đi hàng chờ duyệt như mọi lần sửa khách (quản lý = áp ngay). Email cá nhân, ngày sinh: chỉ xem
                (chưa có cột). Mã Sales ở hàng chip dưới tên. Nhiều SĐT / địa chỉ → tag "Mặc định" ở cái bảng khách tổng đang hiện
                (customers.primary_phone / address — CEO 02/12). */}
            {/* Nhịp khoảng cách thẻ thông tin (CEO 03/12 "review lại spacing các cụm"): nhãn nhóm → mục 8 · giữa mục 12 · giữa NHÓM 24
                (trước 16 — gần bằng 12 nên các nhóm dính nhau) · hàng tab → nhãn đầu 24. */}
            <TabsContent value="lien-he" className="flex flex-col gap-5 pt-0">
              <NhomNho nhan="Liên hệ">
                {dsSdt.length === 0 && (
                  <DongIcon icon={<Phone />} nhan="Số điện thoại">
                    {o('Số điện thoại', khach.sdt, (v) => suaSdtChinh(khach.id, v))}
                  </DongIcon>
                )}
                {dsSdt.map((c) => {
                  const laMd = !!sdtMd && c.sdt === sdtMd
                  const macDinh = dsSdt.length > 1 && (sdtMd ? laMd : c.chinh)
                  // Số phụ (dòng customer_contacts) — sửa qua `suaLienHe` gửi lại ĐỦ tên / vai trò / Zalo / ghi chú (hàm ghi chung
                  // đặt null mọi trường không truyền).
                  const suaDong = (v: string) =>
                    suaLienHe(c.id, khach.id, { phone: v, contact_name: c.ten ?? '', role: c.vaiTro ?? '', zalo_ok: c.zalo ?? false, ghi_chu: c.ghiChu ?? '' })
                  return (
                    <DongIcon key={c.id} icon={<Phone />} nhan="Số điện thoại">
                      {/* "Tên (Vai trò)" chữ mờ trên, SĐT dưới. */}
                      {(c.ten || c.vaiTro || macDinh) && (
                        <span className="block text-muted-foreground">
                          {[c.ten, c.vaiTro && `(${VAI_TRO[c.vaiTro] ?? c.vaiTro})`].filter(Boolean).join(' ')}
                          {macDinh && <TagMacDinh />}
                        </span>
                      )}
                      {o(
                        'Số điện thoại',
                        c.sdt,
                        // Số mặc định = primary_phone (chặn trùng 9 số cuối, hàng chờ duyệt); mặc định mà có dòng liên hệ → sửa CẢ dòng
                        // đó, kẻo dòng giữ số cũ.
                        (v) => (c.id === 'chinh' ? suaSdtChinh(khach.id, v) : laMd ? noi(() => suaDong(v), () => suaSdtChinh(khach.id, v)) : suaDong(v)),
                        laMd || c.id === 'chinh'
                          ? undefined
                          : {
                              goi: (v) => noi(() => (v === c.sdt ? Promise.resolve({ ok: true }) : suaDong(v)), () => datSdtMacDinh(khach.id, v)),
                              demo: (v) => setDemoMd((d) => ({ ...d, sdt: v })),
                            },
                      )}
                    </DongIcon>
                  )
                })}
                {/* Email: hồ sơ khách chưa có cột email cá nhân — dòng này hiện + sửa `email_cty` (cùng ô "Email công ty" ở tab
                    Doanh nghiệp). ponytail: tách cột email cá nhân khi gộp bảng khách tổng. */}
                <DongIcon icon={<EnvelopeSimple />} nhan="Email">
                  {o('Email', khach.email, (v) => suaTruongKhach(khach.id, 'email_cty', v))}
                </DongIcon>
              </NhomNho>
              {/* "Địa chỉ nhà" (CEO 02/12): mặc định đứng đầu nếu là dòng "Chính", rồi các địa chỉ phụ (lắp đặt, giao hàng…). */}
              <NhomNho nhan="Địa chỉ nhà">
                {dsDiaChi.map((d) => {
                  const laMd = !!dcMd && d.diaChi === dcMd
                  const suaDong = (v: string) =>
                    suaDiaChiKhachAction(d.id, khach.id, { dia_chi: v, loai: d.loai, tinh: d.tinh ?? '', ghi_chu: d.ghiChu ?? '' })
                  return (
                    <DongIcon key={d.id} icon={<MapPin />} nhan="Địa chỉ">
                      {/* Nhãn mờ (Chính / Lắp đặt…) ĐỨNG TRÊN giá trị — CEO 02/12. */}
                      {/* Nhãn Chính / Phụ CHỈ XEM (CEO 03/12: sửa nhanh chỉ cho giá trị đang có; đổi nhãn / thêm mới → nút "Chỉnh sửa"). */}
                      <span className="block text-muted-foreground">{laMd || d.id === 'chinh' ? 'Chính' : 'Phụ'}</span>
                      {o(
                        'Địa chỉ',
                        d.diaChi,
                        (v) =>
                          d.id === 'chinh'
                            ? suaTruongKhach(khach.id, 'address', v)
                            : laMd
                              ? noi(() => suaDong(v), () => suaTruongKhach(khach.id, 'address', v))
                              : suaDong(v),
                        laMd || d.id === 'chinh'
                          ? undefined
                          : {
                              goi: (v) => noi(() => (v === d.diaChi ? Promise.resolve({ ok: true }) : suaDong(v)), () => datDiaChiMacDinh(khach.id, v)),
                              demo: (v) =>
                                setDemoMd((x) => ({
                                  ...x,
                                  diaChi: v,
                                  dcThem:
                                    dcMd && !phuDc.some((p) => p.diaChi === dcMd)
                                      ? [...x.dcThem, { id: `demo-cu-${x.dcThem.length}`, diaChi: dcMd, loai: 'nha', tinh: khach.tinh }]
                                      : x.dcThem,
                                })),
                            },
                      )}
                    </DongIcon>
                  )
                })}
              </NhomNho>
              {/* Thông tin khác (CEO 02/12): nhãn mờ trên · giá trị dưới ("Ngày sinh / 15/06/1985"), MỘT icon chung chung cho mọi
                  dòng — không icon riêng từng trường. Dòng = cặp nhãn + nội dung tự đặt ở panel Chỉnh sửa (CEO 03/12, bảng
                  `customer_thong_tin_khac`); chưa có dòng nào → ẩn cả nhóm (thêm qua "Chỉnh sửa"). */}
              {thongTinKhac.length > 0 && (
                <NhomNho nhan="Thông tin khác">
                  {thongTinKhac.map((x) => (
                    <DongIcon key={x.id} icon={<Info />} nhan={x.nhan}>
                      <span className="block text-muted-foreground">{x.nhan}</span>
                      <span className="[overflow-wrap:anywhere] whitespace-pre-line">{x.noiDung}</span>
                    </DongIcon>
                  ))}
                </NhomNho>
              )}
            </TabsContent>
            {/* Nhóm có nhãn nhỏ như tab Cá nhân (CEO 03/12): Công ty · Người đại diện · Liên hệ công ty. */}
            <TabsContent value="doanh-nghiep" className="flex flex-col gap-5 pt-0">
              <NhomNho nhan="Công ty">
                <DongIcon icon={<Buildings />} nhan="Tên công ty">{o('Tên công ty', cty?.ten, (v) => suaTruongKhach(khach.id, 'ten_cty', v))}</DongIcon>
                <DongIcon icon={<Receipt />} nhan="Mã số thuế">{o('Mã số thuế', cty?.mst, (v) => suaTruongKhach(khach.id, 'mst', v))}</DongIcon>
                <DongIcon icon={<MapPin />} nhan="Địa chỉ công ty">
                  {o('Địa chỉ công ty', cty?.diaChi, (v) => suaTruongKhach(khach.id, 'dia_chi_cty', v))}
                </DongIcon>
              </NhomNho>
              <NhomNho nhan="Người đại diện">
                <DongIcon icon={<UserCircle />} nhan="Người đại diện">
                  {o('Người đại diện', cty?.daiDien, (v) => suaTruongKhach(khach.id, 'nguoi_dai_dien', v))}
                </DongIcon>
                <DongIcon icon={<Briefcase />} nhan="Chức vụ">{o('Chức vụ', cty?.chucVu, (v) => suaTruongKhach(khach.id, 'chuc_vu_dai_dien', v))}</DongIcon>
              </NhomNho>
              <NhomNho nhan="Liên hệ công ty">
                <DongIcon icon={<Phone />} nhan="SĐT công ty">{o('SĐT công ty', cty?.sdt, (v) => suaTruongKhach(khach.id, 'sdt_cty', v))}</DongIcon>
                <DongIcon icon={<EnvelopeSimple />} nhan="Email công ty">{o('Email công ty', cty?.email, (v) => suaTruongKhach(khach.id, 'email_cty', v))}</DongIcon>
              </NhomNho>
            </TabsContent>
            </div>
          </TheGap>
        </Tabs>
    </>
  )
}


// Số đếm tiêu đề thẻ = DS Count `dong` (viên tròn có số, CEO 03/12); có chữ đi kèm (Bảo trì "1/3 đã làm") thì giữ dòng chữ mờ.
const Dem = ({ n, chu }: { n: number; chu?: string }) =>
  chu ? <span className="font-normal tabular-nums text-muted-foreground">· {chu}</span> : <Count so={n} kieu="dong" />

export { duongHoSoKhach } from '@/lib/khach/duong'

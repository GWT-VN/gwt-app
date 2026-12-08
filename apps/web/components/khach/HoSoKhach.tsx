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
 * - Tab Ticket (CEO 27/11 "tên máy KH mua → mở detail ra có ticket riêng cho máy đó, trạng thái bảo hành luôn"): mỗi máy
 *   một `TheGap` — đầu thẻ tên · serial · BH · chip `Mã ×n` · số ticket; thân = bảo hành + ticket CỦA máy đó.
 * - `?ticket=`: thẻ máy chứa ticket đó mở (máy khác gập), ticket mở sẵn tới các lần lỗi. Không có → thẻ đầu + ticket mới nhất.
 * - Chỉ đọc ở đợt này; sửa tại chỗ (qua hàng chờ duyệt) để đợt 2.
 * Ảnh sản phẩm: app chưa có nguồn ảnh → ô vuông icon (ponytail: thay bằng ảnh catalog khi có cột ảnh).
 */
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowSquareOut, Briefcase, Info, PencilSimple, DotsThree, LinkSimple, MapPin, CaretDown, CaretLeft, Buildings, Copy, Globe, ListDashes, Phone, Plus, EnvelopeSimple, Receipt, Ticket as TicketIcon, UserCircle } from '@phosphor-icons/react/ssr'
import { maMayNgan } from '@/lib/may/ten-ngan'
import type { Ticket } from '@/app/actions'
import { ChipTT, OTrangThai } from '@/components/ticket/TrangThaiTicket'
import type { OptionTT } from '@/lib/tuy-bien/trang-thai'
import { DsTheLan } from '@/app/ticket/_danh-sach/the-lan'
import { luuTicket } from '@/app/ticket/_danh-sach/luu-ticket'
import { theXemNhanhF, type TabXem } from '@/app/ticket/_danh-sach/xem-nhanh-f'
import { ChipKenh, logoNguon, tenNenTang, type KenhKhach } from './NguonKhach'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { BH, baoTriCuaMay, ChoSerial, laHeLocTong, loaiBh, LoiBaoTriMay, sapLoi, TabMay } from './TabMay'
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Button } from '@/components/ui/button'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { DsVuaMo, DuongVe, MaBanGhi, MucGiua, useSoDsVuaMo } from '@/components/khung/DuongVe'
import { Card } from '@/components/ui/card'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TheGap } from '@/components/ui/the-gap'
import { XemNhanh } from '@/components/ui/xem-nhanh'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { saoChep } from '@/lib/sao-chep'
import { listStaff } from '@/lib/nen-tang/nhan-su'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { ComboboxPanel } from '@/components/ui/combobox'
import { menuContent } from '@/components/ui/menu-styles'
import type { MucChon } from '@/bang/OChonGoiY'
import { thongBao } from '@/components/ui/sonner'
import { OSuaChu, OSuaTieuDe } from '@/components/ui/inline-edit'
import { TAB_PHU, VAI_TRO, useTheSuaKhach } from './SuaKhach'
import { ChanDungKhach } from './ChanDungKhach'
import { TabDonHang } from './TabDonHang'
import type { DsDonKhach } from './don-hang'
import type { DonChiTiet } from '@/app/sales/actions'
import type { ChanDungThem } from './chan-dung'
const CHAN_DUNG_RONG: ChanDungThem = { loi: null, sales: null, taoLuc: null }
import type { ThongTinKhac } from '@/app/khach/[id]/thong-tin-khac-actions'
import { suaDiaChiKhachAction, suaLienHe } from '@/app/actions'
import { datDiaChiMacDinh, datSdtMacDinh, suaSdtChinh, suaTruongKhach } from '@/app/khach/[id]/sdt-actions'
import { NhanCskh, useLuotBan } from './LoaiKhach'
import { ChipThuocTinh, HangChipThuocTinh, coChipThuocTinh } from '@/components/ui/chip-thuoc-tinh'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ThanhPhuongAn } from '@/app/prototype/_chung/ThanhPhuongAn'

// PROTOTYPE vứt đi (01/12) — các bản chi tiết ticket trong tab Ticket (`?variant=`).
const PA_CHI_TIET = [
  { ma: 'hien-tai', ten: 'Cũ · tab Ticket + tab Máy riêng, mở tại chỗ' },
  { ma: 'tab', ten: 'Mở tại chỗ · tab con' },
  { ma: 'vao', ten: 'Vào hẳn ticket' },
  { ma: 'ben', ten: 'Panel bên phải' },
  { ma: 'toi-gian', ten: 'Tối giản · chỉ các lần lỗi' },
  // Lần 2 (CEO 01/12 "thêm option khác, check Mobbin"):
  { ma: 'hop-thu', ten: 'Hộp thư 3 khung (Plain/Zendesk)' },
  { ma: 'cot-phai', ten: 'Cột phải theo ticket (Intercom)' },
  { ma: 'dong', ten: 'Một dòng hoạt động (Attio/HubSpot)' },
  { ma: 'tom-tat', ten: 'Thẻ tóm tắt + hộp thoại (Salesforce)' },
  // Lần 4 (CEO 01/12 "thêm vài option tối giản"):
  { ma: 'moi-nhat', ten: 'Tối giản · chỉ lần mới nhất' },
  { ma: 'viec-tiep', ten: 'Tối giản · chỉ việc phải làm tiếp' },
  { ma: 'van-ban', ten: 'Tối giản · các lần viết thành chữ' },
  // Lần 5 (CEO 03/12 "chi tiết nhiều chữ" — nghiên cứu 2026-12-03)
  ...PA_TICKET_LAN5,
  // CEO 04/12 "tab máy & ticket gộp vào nhau, máy dạng tab pill theo mã":
  { ma: 'gop-may', ten: 'M5 · Gộp Máy & Ticket · pill theo mã máy' },
]
import { laPaLan5, PA_TICKET_LAN5, TicketPhuongAn } from './TicketPhuongAn'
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
}
export type BaoTriHoSo = { id: string; lan: number | null; ngay: string | null; xong: string | null; boMay: string | null }
export type LienHeHoSo = { id: string; sdt: string | null; ten: string | null; vaiTro: string | null; chinh: boolean; zalo?: boolean; ghiChu?: string | null }
export type DiaChiHoSo = { id: string; diaChi: string; loai: string; tinh: string | null; ghiChu?: string | null }

/**
 * Ghi chú của khách (CEO 02/12 — "làm sẵn UI phần note" trước khi có dữ liệu). `nguon`: `tay` nhân viên gõ · `ai` trợ lý
 * tóm tắt hội thoại Pancake · `pancake` mốc từ Pancake/CRM (lead mới, để lại SĐT…). `luc` = ISO có múi giờ.
 */
export type SuaTicketKhach = { ttDs?: OptionTT[] }
export type GhiChuKH = { id: string; nguon: 'tay' | 'ai' | 'pancake'; ai: string; luc: string; noiDung: string; tuDau?: string }

const TAB = [
  // CEO 03/12 chốt: Tổng quan (Ticket + Nhật ký) · Ticket · Máy · Đơn hàng — bỏ tab Việc, Bảo trì, Nhật ký. Bảo trì định kỳ + lõi
  // lọc đi theo MÁY (tab Máy); sửa chữa đi theo ticket.
  { gt: 'thong-tin', nhan: 'Tổng quan' }, // CEO 03/12 "cho tab đầu thành tổng quan" (giữ ?tab=thong-tin cho link cũ)
  { gt: 'ticket', nhan: 'Ticket' },
  { gt: 'may', nhan: 'Máy' },
  { gt: 'don-hang', nhan: 'Đơn hàng' },
  { gt: 'insight', nhan: 'Insight' }, // CEO 03/12 "thêm tab insight ở cuối cùng" — chân dung khách dạng bento (ChanDungKhach)
] as const
export type TabHoSo = (typeof TAB)[number]['gt']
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
  chiTiet = null,
  chiTietPhu = null,
  ghiChu = [],
  ghiChuTicket = [],
  chanDung = CHAN_DUNG_RONG,
  donHang = { kieu: 'chua-ma' },
  donMo = null,
  suaTicket = null,
}: {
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
  /** PROTOTYPE F (cot-phai): thuộc tính ticket đang mở — đặt đầu cột phải. */
  chiTietPhu?: ReactNode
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
  /** Chi tiết ĐỦ của ticket đang mở (server dựng — ChiTietTicket `trongKhach`); ticket khác mở ra → URL đổi → server dựng lại. */
  chiTiet?: { ma: string; node: ReactNode } | null
}) {
  const sp = useSearchParams()
  const router = useRouter()
  const duong = usePathname()
  // M5 "Máy & ticket" là bản MẶC ĐỊNH (CEO 07/12); `?variant=hien-tai` … = phương án cũ (thanh phương án, chỉ dev).
  const pa = sp.get('variant') ?? 'gop-may'
  const [tab, setTab] = useState<TabHoSo>(() => {
    // Link cũ: ?tab=bao-tri → Máy (bảo trì ở đó); ?tab=nhat-ky / viec → rơi về Tổng quan (Nhật ký nằm ở Tổng quan).
    const q0 = sp.get('tab') === 'bao-tri' ? 'may' : sp.get('tab')
    // M5 gop-may: tab Máy gộp vào Ticket → link ?tab=may / bao-tri rơi về tab "Máy & ticket".
    const gop = (t: string | null | undefined) => (pa === 'gop-may' && t === 'may' ? 'ticket' : t)
    const q = gop(q0) ?? null
    return (gop(tabDau) as TabHoSo | undefined) ?? (laTab(q) ? q : 'thong-tin')
  })
  const doiTab = (v: string) => {
    if (!laTab(v)) return
    setTab(v)
    const q = new URLSearchParams(sp.toString())
    q.set('tab', v)
    q.delete('view') // tham số cũ (ô chọn thứ tự xem) — bỏ khi đổi tab
    router.replace(`${duong}?${q}`, { scroll: false })
  }

  // Ticket đang xem: `?ticket=` nếu là của khách này → thẻ máy chứa nó mở; không thì ticket mặc định (dưới).
  // Giữ ở state: bấm ticket ở Tổng quan → tab Ticket mở ngay đúng ticket (URL cập nhật sau).
  // '' = người dùng gập hết (không mở ticket mặc định).
  const [q, setQ] = useState(() => sp.get('ticket'))
  const moTicket = (ma?: string) => {
    setQ(ma ?? null)
    setTab('ticket')
    const u = new URLSearchParams(sp.toString())
    u.set('tab', 'ticket')
    if (ma) u.set('ticket', ma)
    else u.delete('ticket')
    u.delete('view')
    router.replace(`${duong}?${u}`, { scroll: false })
  }
  // Mở ticket ở panel Xem nhanh mà GIỮ tab đang đứng (thẻ ticket tab Tổng quan — CEO 04/12 "hành vi giống bấm Chỉnh sửa":
  // panel phủ + ⤢ mở toàn trang).
  const moXem = (ma: string) => {
    setQ(ma)
    const u = new URLSearchParams(sp.toString())
    if (ma) u.set('ticket', ma)
    else u.delete('ticket')
    router.replace(`${duong}?${u}`, { scroll: false })
  }
  const xem = q && tickets.some((t) => t.ticket_code === q) ? q : null
  const nhom = gomTicketTheoMay(tickets, dongLoi, may, xem)
  // PROTOTYPE vứt đi (01/12): `?variant=` vao = vào hẳn ticket (thay danh sách máy) · ben = panel Xem nhanh bên phải.
  // Hai bản này không tự mở ticket mặc định — hiện danh sách trước, bấm mới vào.
  // M5 gop-may: ticket mở ở panel Xem nhanh như `ben` (CEO 04/12 "click vào thì ra chi tiết").
  const tuMo = pa !== 'vao' && pa !== 'ben' && pa !== 'tom-tat' && pa !== 'gop-may'
  const goi = pa === 'ben' || pa === 'tom-tat' || pa === 'gop-may' // ticket KHÔNG mở tại chỗ trong thẻ máy
  // Mặc định = ticket mới nhất của thẻ máy ĐẦU TIÊN CÓ ticket (thẻ đầu có thể là máy chưa có ticket nào).
  const ticketMo = q === '' ? null : (xem ?? (tuMo ? nhom.find((n) => n.tickets.length)?.tickets[0]?.ticket_code ?? null : null))
  const theMo = Math.max(0, nhom.findIndex((n) => n.tickets.some((t) => t.ticket_code === ticketMo)))
  const theoSerial = new Map(may.map((m) => [m.serial, m]))
  const thuTu = nhom.flatMap((n) => n.tickets)
  const iMo = thuTu.findIndex((t) => t.ticket_code === ticketMo)
  const tMo = iMo >= 0 ? thuTu[iMo] : null
  // Panel ticket PHỦ (khuôn panel Chỉnh sửa): tab Tổng quan (chỉ khi bấm thẻ — `xem`) · tab Ticket bản M5 gop-may.
  const thePhu = (tab === 'thong-tin' && !!xem) || (tab === 'ticket' && pa === 'gop-may')
  // Thẻ panel ticket. Tiêu đề = "Lỗi · máy" như thẻ ticket; mở toàn trang (⤢) → thanh trên "← Khách hàng / tên khách / mã" (khuôn
  // panel Chỉnh sửa — CEO 04/12 "không có nút back, không có tiêu đề"); bấm tên khách = đóng về hồ sơ.
  // Tab của panel ticket — cùng bộ tab Xem nhanh /ticket (Tổng quan · Lần lỗi · Nhật ký · Vật tư · Ticket khác).
  // Panel trong hồ sơ khách không có tab Tổng quan → mở mặc định ở Lần lỗi.
  const [tabXem, setTabXem] = useState<TabXem>('lan')
  // Danh sách nhân viên cho ô Phụ trách / Kỹ thuật của panel — nạp một lần khi có quyền sửa (như /ticket: gt = staff.id).
  const [nhanVien, setNhanVien] = useState<{ gt: string; nhan: string; anMa: boolean }[] | null>(null)
  // Thuộc tính panel ticket: trang khách không có bảng ticket → bộ cột riêng của trang (mất khi tải lại).
  // ponytail: chưa đồng bộ với bảng /ticket — cần lưu view (bang_view, thiết kế trường tuỳ biến) mới chung được.
  const cotTk = useCotBang(COT_F)
  useEffect(() => {
    if (!suaTicket || nhanVien) return
    void listStaff()
      .then((nv) => setNhanVien(nv.map((x) => ({ gt: x.id, nhan: x.ten, anMa: true }))))
      .catch(() => setNhanVien([]))
  }, [suaTicket, nhanVien])
  // Hồ sơ = nguồn của các tab ticket (CEO 07/12): đưa sẵn cho panel, khỏi đọc lại.
  const hoSo: HoSoNguon = { demo, khach, lienHe, diaChiPhu, thongTinKhac, may, baoTri, ghiChu, ghiChuTicket, tickets }
  const theTicket = (t: Ticket) => {
    return {
      // Panel = ĐÚNG thẻ Xem nhanh ticket của /ticket (CEO 07/12 "hiển thị tab giống phần ở ticket vì 2 cái này vẫn nên liên
      // kết với nhau"): cùng thuộc tính, cùng tab, cùng nguồn. Có quyền sửa ticket → sửa Trạng thái · Phụ trách · Kỹ thuật như
      // /ticket (CEO 07/12 khoanh "Kỹ thuật — ko add được"), cùng đường lưu `luuTicket`; Loại chỉ đọc (chưa nạp danh mục loại).
      ...theXemNhanhF({
        t,
        rows: tickets,
        nhanVien: nhanVien ?? [],
        loai: [],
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
      dauTrang: (
        <DuongVe phang macDinh={{ nhan: 'Khách hàng', href: '/khach-hang' }} hienTai={t.ticket_code}>
          <MucGiua href={`/khach/${khach.id}`} onClick={() => moTicketPanel('')}>
            {khach.ten}
          </MucGiua>
        </DuongVe>
      ),
    }
  }
  const moTicketPanel = (ma: string) => (tab === 'thong-tin' ? moXem(ma) : moTicket(ma))
  // M5 `gop-may`: pill = một máy (mặc định máy chứa ticket đang mở). Khoá pill = serial; nhóm ticket chưa rõ máy = 'chua-ro'.
  const khoaMay = (n: NhomMay<Ticket>) => n.serial ?? 'chua-ro'
  const [pillMay, setPillMay] = useState<string | null>(null)
  const pillChon = pillMay ?? (nhom[theMo] ? khoaMay(nhom[theMo]) : '')
  const maNgan = (n: NhomMay<Ticket>) =>
    n.serial === null ? 'Chưa rõ máy' : n.ten ? maMayNgan({ product_name: n.ten, internal_code: theoSerial.get(n.serial)?.internal_code ?? null }) : 'Máy'
  // Hai máy cùng mã (2 × CTS20) → thêm 4 số cuối serial cho khỏi nhầm.
  const nhanPill = (n: NhomMay<Ticket>) =>
    nhom.filter((x) => maNgan(x) === maNgan(n)).length > 1 && n.serial ? `${maNgan(n)} · ${n.serial.slice(-4)}` : maNgan(n)
  const tDemo = (ma: string) => (demo ? tickets.find((t) => t.ticket_code === ma) : undefined)
  const choChiTiet = (ma: string) => (chiTiet?.ma === ma ? chiTiet.node : tDemo(ma) ? (
    // Khách demo không có chi tiết từ server → thẻ lần lỗi mẫu như DongTicket.
    <DsTheLan
      ds={[{ so: 1, ngay: tDemo(ma)!.created_at.slice(0, 10), khach: tDemo(ma)!.description, xuLy: tDemo(ma)!.last_note, vatTu: [] }]}
      nguoi={tDemo(ma)!.ky_thuat_ten ?? tDemo(ma)!.cs_ten ?? 'CSKH'}
    />
  ) : (
    <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label={`Đang tải ${ma}`}>
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-24 w-full" />
    </div>
  ))

  const dsMay = (
    <>
      {nhom.map((n, i) => (
        <TheMay
          key={n.serial ?? ''}
          n={n}
          may={n.serial ? theoSerial.get(n.serial) : undefined}
          moSan={goi || i === theMo}
          ticketMo={goi ? null : ticketMo}
          chiTiet={!goi && i === theMo ? chiTiet : null}
          moTicket={moTicket}
          demo={demo}
          tomTat={pa === 'tom-tat'}
        />
      ))}
      {nhom.length === 0 && (
        <TheGap coDinh tieuDe="Máy" data-module="may-ticket">
          <EmptyState size="sm" tieuDe="Chưa có máy nào" />
        </TheGap>
      )}
    </>
  )


  const noiDung: Record<TabHoSo, ReactNode> = {
    ticket:
      laPaLan5(pa) ? (
        <TicketPhuongAn pa={pa} tickets={tickets} dongLoi={dongLoi} may={may} baoTri={baoTri} demo={demo} mo={q} moTicket={moTicket} />
      ) : pa === 'vao' && tMo ? (
        // C · Vào hẳn ticket: thay cả danh sách máy, nút ← về danh sách.
        <div className="flex min-w-0 flex-col gap-3 border-none border-current" data-pa="vao">
          <Button variant="ghost" size="sm" className="-ml-[calc(var(--control-gutter-sm)*1.33)] self-start" onClick={() => moTicket('')}>
            <CaretLeft aria-hidden="true" />
            Tất cả máy &amp; ticket
          </Button>
          <TheGap coDinh
            tieuDe={
              <span>
                {tMo.ticket_code}
                <span className="font-normal text-muted-foreground"> · {tMo.ticket_type ?? 'Ticket'}{tMo.product_name ? ` · ${maMayNgan(tMo)}` : ''}</span>
              </span>
            }
            khit
          >
            <div className="border-none border-current px-4 pt-3 pb-4">{choChiTiet(tMo.ticket_code)}</div>
          </TheGap>
        </div>
      ) : pa === 'gop-may' ? (
        // M5 · Gộp tab Máy vào Ticket: hàng pill DS (một pill một máy, số = ticket của máy) → thẻ máy cố định (thuộc tính +
        // ticket mở tại chỗ) + thẻ Lõi lọc · Bảo trì của máy đó (khối của tab Máy).
        nhom.length === 0 ? (
          dsMay
        ) : (
          // CEO 04/12: hàng pill máy ở NGOÀI thẻ; dưới là lưới 3 phần — 2 phần trái = thẻ máy + thẻ Ticket, 1 phần phải = Lõi lọc ·
          // Bảo trì của máy đang chọn (hẹp hơn 680 → xếp dọc, như lưới tab Tổng quan).
          <Tabs value={pillChon} onValueChange={setPillMay} className="flex min-w-0 flex-col gap-3" data-pa="gop-may">
            <TabsList variant="pill" aria-label="Máy của khách">
              {nhom.map((n) => (
                <TabsTrigger key={khoaMay(n)} value={khoaMay(n)} title={n.ten ?? undefined}>
                  {nhanPill(n)}
                  {n.tickets.length > 0 && <> <TabsCount>{n.tickets.length}</TabsCount></>}
                </TabsTrigger>
              ))}
            </TabsList>
            {nhom.map((n) => {
              const m = n.serial ? theoSerial.get(n.serial) : undefined
              return (
                <TabsContent key={khoaMay(n)} value={khoaMay(n)} className="@container min-w-0 pt-0">
                  <div className="grid grid-cols-1 items-start gap-3 border-none border-current @[680px]:grid-cols-3">
                    <div className="flex min-w-0 flex-col gap-3 border-none border-current @[680px]:col-span-2">
                      {/* Bấm thẻ ticket dưới thẻ máy → panel mở ở tab LẦN LỖI (CEO 07/12 "phải sang đúng tab ticket"): thông tin máy
                          đã nằm ngay thẻ trên, Tổng quan của panel chỉ lặp lại. */}
                      <TheMay
                        coDinh
                        n={n}
                        may={m}
                        moSan
                        ticketMo={ticketMo}
                        chiTiet={chiTiet}
                        moTicket={(ma) => {
                          setTabXem('lan')
                          moTicket(ma)
                        }}
                        demo={demo}
                        sua={suaTicket}
                      />
                    </div>
                    {m && (
                      <TheGap coDinh tieuDe={laHeLocTong(m) ? 'Lõi lọc · Bảo trì' : 'Lõi lọc'} data-module="loi-bao-tri-may" className="min-w-0">
                        {/* @container: cột phụ của bảng (Lần thay, Bộ máy) tự ẩn khi thẻ hẹp (AN_HEP) — cột 1/3 chỉ ~270px. */}
                        <div className="@container flex flex-col gap-5 border-none border-current">
                          <LoiBaoTriMay
                            m={m}
                            loi={chanDung.loi === null ? null : sapLoi(chanDung.loi).filter((l) => l.serial === m.serial)}
                            baoTri={baoTriCuaMay(baoTri, m, may.length)}
                            danhSach
                          />
                        </div>
                      </TheGap>
                    )}
                  </div>
                </TabsContent>
              )
            })}
          </Tabs>
        )
      ) : pa === 'hop-thu' ? (
        // E · Hộp thư (Plain / Zendesk / Gorgias): danh sách ticket | ticket đang chọn (nội dung | thuộc tính). Cột khách ẩn.
        <div className="grid min-w-0 items-start gap-3 border-none border-current md:grid-cols-[260px_minmax(0,1fr)]" data-pa="hop-thu">
          <TheGap coDinh tieuDe={`Ticket · ${thuTu.length}`} khit>
            <nav aria-label="Ticket của khách" className="flex flex-col border-none border-current pb-2">
              {nhom.filter((n) => n.tickets.length).map((n) => (
                <div key={n.serial ?? ''} className="flex flex-col border-none border-current">
                  <span className="truncate px-4 pt-3 pb-1 ds-text-sm text-muted-foreground" title={n.ten ?? undefined}>
                    {n.serial === null ? 'Chưa rõ máy' : `${n.ten ? maMayNgan({ product_name: n.ten, internal_code: theoSerial.get(n.serial)?.internal_code ?? null }) : 'Máy'} · ${n.serial}`}
                  </span>
                  {n.tickets.map((t) => (
                    <button
                      key={t.ticket_code}
                      type="button"
                      aria-current={t.ticket_code === ticketMo || undefined}
                      onClick={() => moTicket(t.ticket_code)}
                      className={cn(
                        'mx-2 flex cursor-pointer flex-col gap-1 rounded-(--radius-md) border-none bg-transparent px-2 py-2 text-left [font:inherit] text-inherit',
                        'hover:bg-(--alpha-04) aria-[current]:bg-(--alpha-06) [outline:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring)',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2 border-none border-current">
                        <span className="font-semibold tabular-nums">{t.ticket_code}</span>
                        <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{hienNgay(t.created_at)}</span>
                      </span>
                      <span className="flex min-w-0 items-center gap-2 border-none border-current">
                        <span className="min-w-0 truncate text-muted-foreground">{t.ticket_type ?? 'Ticket'}</span>
                        <ChipTT t={t} className="ml-auto shrink-0" />
                      </span>
                    </button>
                  ))}
                </div>
              ))}
            </nav>
          </TheGap>
          {tMo ? (
            <TheGap coDinh tieuDe={<span>{tMo.ticket_code}<span className="font-normal text-muted-foreground"> · {tMo.ticket_type ?? 'Ticket'}</span></span>} khit>
              <div className="border-none border-current px-4 pt-3 pb-4">{choChiTiet(tMo.ticket_code)}</div>
            </TheGap>
          ) : (
            <TheGap coDinh tieuDe="Ticket"><EmptyState size="sm" tieuDe="Chọn một ticket bên trái" /></TheGap>
          )}
        </div>
      ) : (
        dsMay
      ),
    // CEO 30/11: tổng quan đọc nhanh (học hành vi CRM — điểm nhanh, sắp tới, liên kết gọn, hoạt động); thuộc tính ở cột phải.
    'thong-tin': (
      <>
        <TongQuan tickets={tickets} moTicket={moXem} sua={suaTicket} xem={tab === 'thong-tin' ? xem : null} />
        <NhatKyKhach tickets={tickets} may={may} baoTri={baoTri} ghiChu={ghiChu} ghiChuTicket={ghiChuTicket} demo={demo} />
      </>
    ),
    // Sản phẩm đã mua (bấm máy → chi tiết tại chỗ, `?may=`) · Bảo trì · Lõi lọc (dữ liệu lõi của tab Insight) — TabMay.tsx.
    may: <TabMay may={may} baoTri={baoTri} tickets={tickets} dongLoi={dongLoi} loi={chanDung.loi} demo={demo} moTicket={moTicket} />,
    'don-hang': <TabDonHang don={donHang} chiTiet={donMo} demo={demo} />,
    insight: (
      <ChanDungKhach demo={demo} khach={khach} kenh={kenh} may={may} tickets={tickets} dongLoi={dongLoi} baoTri={baoTri} lienHe={lienHe} ghiChu={ghiChu} them={chanDung} />
    ),
  }

  const coTheKH = tab === 'thong-tin'
  // Panel Chỉnh sửa thông tin khách mở bằng chính khung Xem nhanh của trang (như xem nhanh ticket — CEO 03/12).
  const [moSua, setMoSua] = useState(false)
  const theSua = useTheSuaKhach({ mo: moSua, dong: () => setMoSua(false), khach, lienHe, diaChiPhu, thongTinKhac, demo })
  const duongDanKhach = () => `${location.origin}/khach/${khach.id}`
  const soDs = useSoDsVuaMo()
  // Cột danh sách khách: nhớ lựa chọn bật/tắt (localStorage); chưa chọn → bật khi màn đủ rộng cho lề (≥ 1680).
  const [hienDs, setHienDs] = useState(false)
  useEffect(() => {
    let v: string | null = null
    try { v = localStorage.getItem('gwt:hien-ds-khach') } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc lựa chọn sau hydrate (server không biết localStorage)
    setHienDs(v ? v === '1' : typeof matchMedia === 'function' && matchMedia('(min-width: 1680px)').matches)
  }, [])
  const doiHienDs = (v: boolean) => {
    setHienDs(v)
    try { localStorage.setItem('gwt:hien-ds-khach', v ? '1' : '0') } catch {}
  }
  return (
    <>
      {/* Thanh trên của trang (CEO 02/12, tham chiếu ChatGPT "các action ở trên góc trái phải"): rộng hết vùng nội dung, dính
          đỉnh khi cuộn. Trái = đường dẫn (chip), phải = thao tác. Đệm ĐỀU 11 bốn phía (CEO 02/12 "đều spacing trái và bên
          trên") + hàng cao 28 → cao 50 → tâm 9 (đỉnh tấm nội dung 8 + viền 1) + 25 = 34 = tâm tiêu đề khu "CSKH" của panel
          trái (luật căn hàng ngang). */}
      <div
        data-slot="thanh-tren"
        className="sticky top-0 z-10 flex items-center justify-between gap-3 border-none border-current bg-(--nen-mat) p-2.75"
      >
        {/* Chỉ viên "← Khách hàng"; mã KH lên trên tiêu đề (CEO 02/12). */}
        <div className="flex min-w-0 items-center gap-2 border-none border-current">
          <DuongVe macDinh={{ nhan: 'Khách hàng', href: '/khach-hang' }} />
          {/* Bật / tắt cột danh sách khách bên lề (CEO 02/12 "bật tắt được"). */}
          {/* Màn đủ rộng: nút thu gọn nằm ở dòng đầu cột danh sách; chỉ màn hẹp (cột không vừa lề) mới về đây (CEO 02/12). */}
          {soDs > 1 && (
            <TooltipNhanh content={hienDs ? 'Ẩn danh sách khách' : 'Hiện danh sách khách'}>
              <Button
                variant="chip"
                size="icon-sm"
                aria-label="Danh sách khách"
                aria-pressed={hienDs}
                onClick={() => doiHienDs(!hienDs)}
                className="min-[1680px]:hidden"
              >
                <ListDashes aria-hidden="true" />
              </Button>
            </TooltipNhanh>
          )}
        </div>
        {/* Nút tròn viền (outline pill) như các nút góc phải của tham chiếu ChatGPT, cách nhau 8. */}
        <div className="flex items-center gap-2 border-none border-current">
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
              <DropdownMenuItem onSelect={() => void saoChep(duongDanKhach())}>
                <LinkSimple aria-hidden="true" />
                Sao chép đường dẫn
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    {/* Container nội dung (CEO 02/12 "container cho content"): cột giữa rộng tối đa 896 (max-w-4xl), đệm ngang 32 → chữ rộng 832, như trang tài liệu
        thay vì giãn hết 1584 của trang danh sách. Đỉnh 24 (thanh trên đã chiếm phần đầu). */}
    {/* CEO 02/12 (tham chiếu danh sách tab Claude Docs): cột nhỏ liệt kê khách của danh sách vừa mở, nằm ở LỀ TRÁI của
        cột nội dung — nội dung vẫn căn giữa, cột bám theo nó: mép phải cột cách mép chữ nội dung 48 (50% − 416 − 48 − 208 =
        50% − 672), đỉnh ngang đỉnh nội dung (pt-12). Màn hẹp không đủ lề → cột đè lên nội dung, nền mặt trang che. */}
    <div className="relative border-none border-current">
    {/* ≥ 1680 cột luôn có (dòng đầu thu gọn / mở rộng); hẹp hơn chỉ hiện khi bật bằng nút ở thanh trên. */}
    <div
      className={cn(
        'absolute inset-y-0 left-[max(11px,round(down,calc(50%-672px),1px))] z-[5] w-52 border-none border-current pt-11', // tâm dòng đầu (nút 28) = tâm hàng mã KH (cao 20, đỉnh 48): 44 + 14 = 48 + 10
        !hienDs && 'hidden min-[1680px]:block',
      )}
    >
      <DsVuaMo
        tieuDe="Khách hàng"
        mo={hienDs}
        onDoi={doiHienDs}
        className="sticky top-15.5 max-h-[calc(100dvh-80px)] bg-(--nen-mat)"
      />
    </div>
    <TrangDuLieu className="max-w-4xl px-8 pt-12">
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
        tieuDe={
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
        }
      />
      </div>
      {/* CEO 02/12 "cho hết phần nội dung bên phải xếp ngay dưới tên KH": thuộc tính khách kiểu thuộc tính trang Notion. */}
      {/* Đầu trang chỉ mã KH + tên (CEO 02/12 "tiêu đề chỉ cần mã KH + tên KH" — địa chỉ đã ở thẻ Cá nhân cột phải). */}
      <ThuocTinhKhach khach={khach} kenh={kenh} may={may} demo={demo} />
      <Tabs value={tab} onValueChange={doiTab} className="mt-4">
        <TabsList variant="line" thuGon aria-label="Phần hồ sơ khách">
          {/* M5 gop-may: tab Máy gộp vào Ticket → ẩn tab Máy, Ticket đổi tên. */}
          {TAB.filter((t) => pa !== 'gop-may' || t.gt !== 'may').map((t) => (
            <TabsTrigger key={t.gt} value={t.gt} className={TAB_TRANG}>
              {pa === 'gop-may' && t.gt === 'ticket' ? 'Máy & ticket' : t.nhan}
            </TabsTrigger>
          ))}
        </TabsList>
        {/* CEO 01/12 "add 1 đường line mờ" dưới dải tab: cùng màu viền thẻ (token `--border`, ds/be-mat.css) chạy hết bề ngang, đáy trùng đáy vạch tab đang chọn
            (vạch nằm −5px dưới nút tab, cao 2; hàng tab đệm dưới 2) → mt-0.5; vạch tab là phần tử định vị nên vẽ đè lên kẻ. */}
        <Separator className="mt-0.5" />
        {/* CEO 01/12 "spacing giữa các thẻ… 12px": mọi khoảng giữa thẻ (lưới 2 cột, cột khách, cột tab) = 12, bằng hàng ô số liệu. */}
        {/* PROTOTYPE D (01/12): panel Xem nhanh bọc CẢ lưới — trang nhường chỗ cho panel; panel mở thì ẩn cột khách. */}
        <XemNhanh
          coDinh
          // M5 gop-may: chi tiết ticket PHỦ lên trang (không nhường chỗ) — khung nội dung 832 mà nhường 576 thì trang còn 224.
          phu={!!theSua || (thePhu && !!tMo)}
          the={theSua ?? (((tab === 'ticket' && pa === 'ben') || thePhu) && tMo ? theTicket(tMo) : null)}
          onDong={() => (theSua ? setMoSua(false) : moTicketPanel(''))}
          onTruoc={!theSua && iMo > 0 ? () => moTicketPanel(thuTu[iMo - 1].ticket_code) : undefined}
          onSau={!theSua && iMo >= 0 && iMo < thuTu.length - 1 ? () => moTicketPanel(thuTu[iMo + 1].ticket_code) : undefined}
        >
        {/* Tab Tổng quan chia 3 phần: 2 phần trái = nội dung; 1 phần phải = thẻ thông tin KH, dính khi cuộn. Tab khác rộng hết
            khổ, không thẻ KH (CEO 03/12 "thông tin KH chỉ cho ở màn tổng quan" — đè "hiện ở mọi tab" trước đó). Hẹp hơn 680 → xếp
            dọc (thẻ KH xuống dưới). Khoảng giữa thẻ 12. */}
        <div className={cn('mt-4 grid grid-cols-1 items-start gap-3', coTheKH && '@[680px]:grid-cols-3')}>
        <div className={cn('flex min-w-0 flex-col gap-3 border-none border-current', coTheKH && '@[680px]:col-span-2')}>
          {tab === 'ticket' && pa === 'cot-phai' && tMo && (
            // F · thuộc tính ticket đang mở (Intercom "Details") — trước nằm đầu cột phải, nay đứng đầu nội dung tab.
            <TheGap coDinh tieuDe={`Ticket ${tMo.ticket_code}`} khit data-pa="cot-phai">
              <div className="border-none border-current px-4 pt-3 pb-4">{chiTietPhu ?? <Skeleton className="h-24 w-full" />}</div>
            </TheGap>
          )}
          {TAB.map((t) => (
            <TabsContent key={t.gt} value={t.gt} className="flex min-w-0 flex-col gap-3 pt-0">
              {noiDung[t.gt]}
            </TabsContent>
          ))}
        </div>
        {/* Dính dưới thanh đầu trang (nút ← Khách hàng, dính top-0, cao 50 — đo 03/12) + 16 → 66. ponytail: số cứng — đổi cao
            thanh đầu trang thì sửa theo. */}
        {coTheKH && (
          <div className="min-w-0 border-none border-current @[680px]:sticky @[680px]:top-[66px]">
            <TheThongTinKH khach={khach} lienHe={lienHe} diaChiPhu={diaChiPhu} thongTinKhac={thongTinKhac} demo={demo} onSua={() => setMoSua(true)} />
          </div>
        )}
        </div>
        </XemNhanh>
      </Tabs>
      {pa === 'tom-tat' && (
        // H · Thẻ tóm tắt + hộp thoại (Salesforce related list): bấm "Mở" ở thẻ → chi tiết trong hộp thoại lớn.
        <Dialog open={tab === 'ticket' && !!tMo} onOpenChange={(v) => { if (!v) moTicket('') }}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[880px]">
            <DialogHeader>
              <DialogTitle>{tMo ? `${tMo.ticket_code} · ${tMo.ticket_type ?? 'Ticket'}` : 'Ticket'}</DialogTitle>
            </DialogHeader>
            <DialogBody>{tMo && choChiTiet(tMo.ticket_code)}</DialogBody>
          </DialogContent>
        </Dialog>
      )}
      {process.env.NODE_ENV === 'development' && tab === 'ticket' && <ThanhPhuongAn ds={PA_CHI_TIET} hienTai={pa ?? 'hien-tai'} />}
    </TrangDuLieu>
    </div>
    </>
  )
}

/**
 * Một máy của khách: đầu thẻ tên + serial mờ (khổ hẹp cắt "…") · `thaoTac` chip BH + số ticket (không cắt); thân = Bảo hành
 * đến · Ngày lắp (máy của khách) · Lỗi đã báo (chip `Mã ×n`) + ticket của máy, mới → cũ (dòng ticket không lặp tên máy).
 */
function TheMay({
  n,
  may,
  moSan,
  ticketMo,
  chiTiet,
  moTicket,
  demo,
  tomTat = false,
  coDinh,
  sua,
}: {
  /** M5 gop-may: quyền sửa trạng thái trên thẻ ticket (null = chip chỉ đọc). */
  sua?: SuaTicketKhach | null
  /** M5 gop-may: thẻ cố định (không gập) — pill đã chọn máy. */
  coDinh?: boolean
  n: NhomMay<Ticket>
  may: MayHoSo | undefined
  moSan: boolean
  ticketMo: string | null
  chiTiet: { ma: string; node: ReactNode } | null
  moTicket: (ma?: string) => void
  demo: boolean
  /** PROTOTYPE H: mỗi ticket = thẻ tóm tắt + nút Mở (hộp thoại), không gập/mở tại chỗ. */
  tomTat?: boolean
}) {
  // Mã máy NGẮN "CTS20" như bảng / thẻ ticket (CEO 30/11 "Tên ngắn") — tên đủ ở title.
  const ten = n.ten && (
    <span className="truncate" title={n.ten}>
      {maMayNgan({ product_name: n.ten, internal_code: may?.internal_code ?? null })}
    </span>
  )
  const dsTicket =
    n.tickets.length === 0 ? (
      <div className="border-none border-current px-4 pt-3 pb-4">
        <EmptyState size="sm" tieuDe="Chưa có ticket" />
      </div>
    ) : tomTat ? (
      n.tickets.map((t, i) => <TheTomTat key={t.ticket_code} t={t} cuoi={i === n.tickets.length - 1} mo={() => moTicket(t.ticket_code)} />)
    ) : (
      n.tickets.map((t, i) => (
        <DongTicket
          key={t.ticket_code}
          t={t}
          mo={t.ticket_code === ticketMo}
          doiMo={(v) => moTicket(v ? t.ticket_code : '')}
          chiTiet={chiTiet?.ma === t.ticket_code ? chiTiet.node : null}
          cuoi={i === n.tickets.length - 1}
          anMay={n.serial !== null}
          demo={demo}
        />
      ))
    )
  // M5 gop-may (CEO 04/12): thẻ máy = mã máy + serial nhỏ dưới · còn BH + số ticket; thân Ngày lắp | Bảo hành 2 cột (nhãn trên
  // giá trị). Ticket thành THẺ RIÊNG ngay dưới. Bỏ "Lỗi đã báo" (mã lỗi đã nằm ở từng ticket).
  if (coDinh)
    return (
      <>
        <TheThongTinMay data-module="may-ticket" data-may={n.serial ?? ''} ten={n.ten} serial={n.serial} may={may} soTicket={n.tickets.length} />
        {/* CEO 04/12: mỗi ticket = MỘT THẺ RIÊNG (khuôn thẻ "Ticket gần đây" ở Tổng quan), bấm → chi tiết ở panel Xem nhanh. */}
        {n.tickets.length > 0 && (
          <ItemGroup aria-label={`Ticket của ${n.serial ?? 'máy chưa rõ'}`} data-module="ticket-may" className="flex flex-col gap-3">
            {n.tickets.map((t) => (
              <TheTicket key={t.ticket_code} t={t} mo={() => moTicket(t.ticket_code)} sua={sua ?? null} dangMo={t.ticket_code === ticketMo} />
            ))}
          </ItemGroup>
        )}
      </>
    )
  // Thẻ máy tab Ticket GIỮ gập (mở máy có ticket đang xem, các máy khác đóng) — khác thẻ cố định ở Thông tin (CEO 02/12).
  return (
    <TheGap
      data-module="may-ticket"
      data-may={n.serial ?? ''}
      moSan={moSan}
      khit
      tieuDe={
        may?.cho_serial ? (
          // Máy chờ serial: nhãn thay mã tạm (mã tạm ở thân, dòng Serial). Tên cắt "…", nhãn giữ nguyên.
          <span className="flex min-w-0 items-center gap-2 border-none border-current">
            {ten || <span className="truncate">Chưa rõ tên máy</span>}
            <ChoSerial />
          </span>
        ) : (
          <span>
            {n.serial === null ? 'Chưa rõ máy' : (ten || 'Chưa rõ tên máy')}
            {n.serial && <span className="font-normal tabular-nums text-muted-foreground"> {n.serial}</span>}
          </span>
        )
      }
      thaoTac={
        <span className="flex items-center gap-2 border-none border-current">
          {may && (
            <Badge variant="soft" color={BH[loaiBh(may)].color}>
              {BH[loaiBh(may)].nhan}
            </Badge>
          )}
          <span className="whitespace-nowrap tabular-nums text-muted-foreground">{n.tickets.length} ticket</span>
        </span>
      }
    >
      <div className="mx-4 border-0 border-b border-solid border-(--border) py-3">
        <PropertyList>
          {may?.cho_serial && (
            <PropertyRow nhan="Serial">
              <span>
                Chưa có <span className="tabular-nums text-muted-foreground">· mã tạm {may.serial}</span>
              </span>
            </PropertyRow>
          )}
          {may && (
            <>
              <PropertyRow nhan="Bảo hành đến">
                {may.warranty_full_end && <span className="tabular-nums">{hienNgay(may.warranty_full_end)}</span>}
              </PropertyRow>
              <PropertyRow nhan="Ngày lắp">{may.install_date && <span className="tabular-nums">{hienNgay(may.install_date)}</span>}</PropertyRow>
            </>
          )}
          <PropertyRow nhan="Lỗi đã báo">
            {n.loi.length > 0 && (
              <span className="flex min-w-0 flex-wrap gap-1 border-none border-current">
                {n.loi.map((l) => (
                  <Badge key={l.code} variant="soft" color="secondary" title={l.ten} className="tabular-nums">
                    {`${l.ten === 'Chưa phân loại' ? l.ten : l.code} ×${l.so_lan}`}
                  </Badge>
                ))}
              </span>
            )}
          </PropertyRow>
        </PropertyList>
      </div>
      {dsTicket}
    </TheGap>
  )
}

/**
 * Thẻ THÔNG TIN MÁY (M5 gop-may, CEO 04/12): mã máy + serial nhỏ dưới · còn BH + số ticket; thân Ngày lắp | Bảo hành 2 cột (nhãn
 * trên giá trị). DÙNG CHUNG thẻ máy tab "Máy & ticket" và tab Tổng quan của chi tiết ticket (hồ sơ khách là nguồn — CEO 07/12).
 */
export function TheThongTinMay({
  ten,
  serial,
  may,
  soTicket,
  ...props
}: { ten: string | null; serial: string | null; may: MayHoSo | undefined; soTicket: number } & Omit<ComponentProps<'div'>, 'children'>) {
  const ttBh = may && (
    <span className="flex shrink-0 items-center gap-2 border-none border-current">
      <Badge variant="soft" color={BH[loaiBh(may)].color}>
        {BH[loaiBh(may)].nhan}
      </Badge>
      <span className="whitespace-nowrap tabular-nums text-muted-foreground">{soTicket} ticket</span>
    </span>
  )
  return (
    <Card {...props} className="overflow-hidden p-0">
      <div className={cn('flex min-h-12 items-center gap-2 border-none border-current px-4 pt-4', may ? 'pb-2' : 'pb-4')}>
        <div className="flex min-w-0 flex-col border-none border-current">
          <span className="truncate text-[16px] leading-6 font-semibold" title={ten ?? undefined}>
            {serial === null ? 'Chưa rõ máy' : ten ? maMayNgan({ product_name: ten, internal_code: may?.internal_code ?? null }) : 'Chưa rõ tên máy'}
          </span>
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
      </div>
      {may && (
        <div className="grid grid-cols-2 gap-x-3 border-none border-current px-4 pt-1 pb-3">
          <PropertyList layout="stack">
            <PropertyRow nhan="Ngày lắp">{may.install_date && <span className="tabular-nums">{hienNgay(may.install_date)}</span>}</PropertyRow>
          </PropertyList>
          <PropertyList layout="stack">
            <PropertyRow nhan="Bảo hành">
              {may.warranty_full_end && <span className="tabular-nums">{hienNgay(may.warranty_full_end)}</span>}
            </PropertyRow>
          </PropertyList>
        </div>
      )}
    </Card>
  )
}

/**
 * Một ticket gập/mở. Mở = ticket đang xem (một ticket một lúc, theo URL `?ticket=`) → chi tiết ĐỦ (`chiTiet`, server dựng);
 * đang chờ server (vừa bấm) → khung chờ; Demo → thẻ lần lỗi mẫu. `anMay` = đang nằm trong thẻ máy → không lặp tên máy.
 */
function DongTicket({ t, mo, doiMo, chiTiet, cuoi, anMay, demo }: {
  t: Ticket; mo: boolean; doiMo: (mo: boolean) => void; chiTiet: ReactNode; cuoi: boolean; anMay: boolean; demo: boolean
}) {
  return (
    <Collapsible open={mo} onOpenChange={doiMo} data-ticket={t.ticket_code}>
      <div className={cn('border-none border-current', !cuoi && 'border-0 border-b border-solid border-(--border)')}>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className={cn(
              'flex min-h-12 w-full cursor-pointer items-center gap-2 border-none bg-transparent px-4 py-2 text-left [font:inherit] text-inherit',
              'hover:bg-(--alpha-05) [outline:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-(--ring)',
            )}
          >
            <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums">{t.ticket_code}</span>
            <span className="min-w-0 truncate text-muted-foreground">
              · {t.ticket_type ?? 'Ticket'}
              {/* Mã máy NGẮN (CTS20) như mọi bảng / thẻ — tên đủ ở title (Ruling T1.5-b). */}
              {!anMay && (
                <>
                  {' · '}
                  {t.product_name ? <span title={t.product_name}>{maMayNgan(t)}</span> : 'chưa có máy'}
                </>
              )}
            </span>
            {/* md: option kiểu Notion (ticketsOfCustomer gắn trang_thai); st: 3 trạng thái cũ. */}
            <ChipTT t={t} className="shrink-0" />
            <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{hienNgay(t.created_at)}</span>
            <CaretDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted-foreground transition-transform', mo && 'rotate-180')} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="border-none border-current px-4 pb-4">
            {chiTiet ?? (demo ? (
              <DsTheLan
                ds={[{ so: 1, ngay: t.created_at.slice(0, 10), khach: t.description, xuLy: t.last_note, vatTu: [] }]}
                nguoi={t.ky_thuat_ten ?? t.cs_ten ?? 'CSKH'}
              />
            ) : (
              // Chờ server dựng chi tiết (URL vừa đổi). KHÔNG dựng phần tạm gọi server action (LanLoiThat): action đang bay làm Next
              // bỏ lượt chuyển trang (router.replace) → tab Ticket treo, chi tiết không bao giờ tới.
              <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label={`Đang tải ${t.ticket_code}`}>
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-24 w-full" />
              </div>
            ))}
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

/** PROTOTYPE H (Salesforce related list): thẻ tóm tắt một ticket — đọc được việc chính không cần mở. */
function TheTomTat({ t, cuoi, mo }: { t: Ticket; cuoi: boolean; mo: () => void }) {
  return (
    <div data-ticket={t.ticket_code} className={cn('flex flex-col gap-2 border-none border-current px-4 py-3', !cuoi && 'border-0 border-b border-solid border-(--border)')}>
      <div className="flex min-w-0 items-center gap-2 border-none border-current">
        <span className="font-semibold tabular-nums">{t.ticket_code}</span>
        <span className="min-w-0 truncate text-muted-foreground">· {t.ticket_type ?? 'Ticket'}</span>
        <ChipTT t={t} className="shrink-0" />
        <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{hienNgay(t.created_at)}</span>
      </div>
      <PropertyList>
        <PropertyRow nhan="Khách báo">{t.description && <span className="line-clamp-2">{t.description}</span>}</PropertyRow>
        <PropertyRow nhan="Xử lý gần nhất">{t.last_note && <span className="line-clamp-2">{t.last_note}</span>}</PropertyRow>
        <PropertyRow nhan="Người làm">{[t.cs_ten, t.ky_thuat_ten].filter(Boolean).join(' · ') || null}</PropertyRow>
      </PropertyList>
      <Button variant="outline" size="sm" className="self-start" onClick={mo}>
        Mở chi tiết
      </Button>
    </div>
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
  const { daMua, luot: luotHien, chip } = useLuotBan(khach.id, may.length, demo)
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
          <NhanCskh className={coChipThuocTinh} />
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
 * Bấm thẻ → `mo` (Tổng quan: sang tab Ticket mở ticket · M5 gop-may: mở panel Xem nhanh). `dangMo` = ticket đang xem ở panel.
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

function TongQuan({ tickets, moTicket, sua, xem }: { tickets: Ticket[]; moTicket: (ma: string) => void; sua: SuaTicketKhach | null; xem: string | null }) {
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
            // ponytail: /tao-ticket chưa nhận khách sẵn — chọn khách trong form; truyền ?khach= khi form đọc được.
            <Button asChild variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)">
              <Link href="/tao-ticket">
                <Plus aria-hidden="true" />
                Ticket mới
              </Link>
            </Button>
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
export function TheThongTinKH({ khach, lienHe, diaChiPhu, thongTinKhac, demo, onSua, moHoSo, segDau }: {
  khach: KhachHoSo; lienHe: LienHeHoSo[]; diaChiPhu: DiaChiHoSo[]; thongTinKhac: ThongTinKhac[]; demo: boolean
  /** Nút "Chỉnh sửa" mở panel sửa (trang khách). */
  onSua?: () => void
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
  ) => (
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

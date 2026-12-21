// SỔ TRƯỜNG + tab của danh sách ticket F (bộ lọc theo trường, docs/rework/2026-11-26-f-hoc-hanh-vi-twenty.md mục D).
// File THƯỜNG (không 'use client', chỉ JSX thuần): page.tsx (server) dùng cùng định nghĩa — DB lọc qua loc-db.ts, ticket
// Demo (dev) lọc trong bộ nhớ bằng `lay`; ds-f.tsx dựng Bảng · ListView · Kanban, xem-nhanh-f.tsx dựng Xem nhanh.
import {
  AddressBook,
  CalendarBlank,
  CircleHalf,
  Cube,
  Hash,
  MapPin,
  ShieldCheck,
  Tag,
  User,
  Warning,
  Wrench,
} from '@phosphor-icons/react/ssr'
import type { Ticket } from '@/app/actions'
import { cotBangTu, truongLocTu, type TruongMan } from '@/components/ui/truong-man'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { locCua as locCuaChung, queryTab as queryTabChung } from '@/bang/tabView'
import { CHUA_PHAN_LOAI } from '@/lib/loi/dongMay'
import { TEN_NHOM } from '@/lib/tuy-bien/trang-thai'
import { maMayNgan, tenLoiNgan } from '@/lib/may/ten-ngan'

/** Giá trị của trường Khẩn. */
export const KHAN_CO = 'co'
export const KHAN_KHONG = 'khong'

/** Giá trị "Chưa giao" của Phụ trách (tên người không bao giờ là "-"). */
export const CHUA_GIAO = '-'
// Ngày của danh sách ticket F — CEO 26/11 "ngày tháng format 14/08/24": dd/MM/yy (cần giờ: dd/MM/yy HH:mm), giờ VN.
/** Ngày mặc định toàn app (dd/MM, khác năm dd/MM/yy — lib/dinh-dang-ngay); trống → "—". */
export const ngayNgan = (iso: string | null | undefined) => hienNgay(iso)
/** dd/MM/yy HH:mm (giờ VN); trống → null. */
export const ngayGioNgan = (iso: string | null | undefined) => (iso ? hienNgay(iso, 'gio') : null)

/** "Máy · lỗi": dòng máy đầu tiên (ticket_may), không có thì tên máy. */
export const mayLoi = (t: Ticket) => t.dong_may?.[0]?.nhan ?? t.product_name ?? '—'
/** Mã máy ngắn — helper chung ở lib/may/ten-ngan (component dùng thẳng từ lib, không import route này). */
export { maMayNgan } from '@/lib/may/ten-ngan'

/**
 * Máy · Loại lỗi là MỘT CẶP của cùng dòng máy đầu (CEO 26/11 "tách loại lỗi ra khỏi mã máy" · "cột mã máy sẽ liên kết
 * với mã lỗi"). Mã ngắn của dòng: dòng cùng máy với ticket (cùng serial / internal_code) → tên máy của ticket
 * (maMayNgan); dòng máy khác → internal_code của dòng (DB dòng máy không kèm tên máy). Chưa có dòng → máy của ticket.
 */
export const dongDau = (t: Ticket) => t.dong_may?.[0]
export function maMayDong(t: Ticket): string {
  const d = dongDau(t)
  const cungMay = !d?.internal_code || d.internal_code === t.internal_code || (!!d.serial && d.serial === t.serial)
  return cungMay ? maMayNgan(t) : maMayNgan({ product_name: null, internal_code: d.internal_code })
}
/** Một mẫu ILIKE của Postgres (`%`, `_`, `\` thoát) có khớp chuỗi không — không phân biệt hoa thường. */
const thoat = (c: string) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
function ilike(mau: string, s: string): boolean {
  let re = ''
  for (let i = 0; i < mau.length; i++) {
    const c = mau[i]
    if (c === '\\' && i + 1 < mau.length) re += thoat(mau[++i])
    else if (c === '%') re += '.*'
    else if (c === '_') re += '.'
    else re += thoat(c)
  }
  return new RegExp(`^${re}$`, 'is').test(s)
}

/**
 * Lỗi có dùng được cho máy này không — cùng luật DB (`loi_danh_muc.ma_may` = mẫu ILIKE trên internal_code, rỗng = mọi
 * model; migration 20261109120000). Pop Loại lỗi chỉ liệt kê lỗi của máy cùng hàng. "Chưa phân loại" luôn được.
 */
export function loiHopVoiMay(loi: { code: string; ma_may?: string[] }, internalCode: string | null | undefined): boolean {
  if (loi.code === CHUA_PHAN_LOAI || !loi.ma_may?.length) return true
  return loi.ma_may.some((m) => ilike(m, internalCode ?? ''))
}
/** internal_code của máy ở cột Máy cùng hàng (dòng máy đầu, không có → máy của ticket). */
export const maCuaMay = (t: Ticket) => dongDau(t)?.internal_code ?? t.internal_code

/** Số dòng máy khác ngoài dòng đầu ("+N" ở cả hai cột Máy và Loại lỗi). */
export const soDongThem = (t: Ticket) => Math.max(0, (t.dong_may?.length ?? 0) - 1)

/** Bảo hành của ticket (cột + trường lọc "Bảo hành"); cùng nghĩa với ChuBaoHanh và điều kiện DB ở loc-db.ts. */
export const BH_F = [
  { gt: 'con', nhan: 'Còn BH' },
  { gt: 'het', nhan: 'Hết BH' },
  { gt: 'chua', nhan: 'Chưa kích hoạt' },
  { gt: 'khong', nhan: 'Chưa có serial' },
] as const
export const bhCua = (t: Pick<Ticket, 'serial' | 'warranty_activated' | 'con_han_may'>) =>
  !t.serial ? 'khong' : !t.warranty_activated ? 'chua' : t.con_han_may ? 'con' : 'het'

export const tenKhach = (t: Ticket) => t.customer_name ?? 'Chưa gắn khách'

// Bảng/danh sách: MỘT nhãn màu mỗi hàng (Trạng thái) — CEO 26/11 "quá nhiều dạng label rối mắt". Bảo hành = chữ;
// màu chữ chỉ cho ngoại lệ (hết BH, khẩn). Xem nhanh cũng vậy (xem-nhanh-f.tsx).
export const CHU_DO = 'text-(--color-text-danger)'

/** Bảo hành dạng chữ cho bảng/danh sách; `ngan` (ô bảng hẹp): "Còn BH" / "Hết BH". */
export function ChuBaoHanh({ t, ngan, dam }: { t: Ticket; ngan?: boolean; dam?: boolean }) {
  if (!t.serial) return ngan ? null : <span className="text-muted-foreground">—</span>
  // `dam`: chữ thường (không mờ) — Xem nhanh, CEO 08/12 "chữ đậm giống chỗ DN810 vì nó là trạng thái ko sửa được" (chữ mờ ở
  // dòng thuộc tính = ô trống).
  const mo = dam ? undefined : 'text-muted-foreground'
  if (!t.warranty_activated) return <span className={mo}>Chưa kích hoạt</span>
  return t.con_han_may ? (
    <span className={mo}>{ngan ? 'Còn BH' : 'Còn bảo hành'}</span>
  ) : (
    <span className={CHU_DO}>{ngan ? 'Hết BH' : 'Hết bảo hành'}</span>
  )
}

/** Title khi ticket có > 1 dòng máy: mọi dòng "MÃ · lỗi" (ô chỉ hiện dòng đầu — CEO 30/11). */
export const dsDong = (t: Ticket) => (soDongThem(t) ? t.dong_may!.map((d) => d.nhan).join(' · ') : undefined)
const khongGach = (s: string) => (s === '—' || s === '' ? null : s)

/**
 * SỔ TRƯỜNG ticket (CEO 30/11 "phải gom"): mỗi trường khai MỘT lần; Bảng (`COT_F`), ListView (`COT_DS`), thẻ Kanban, lọc
 * (`TRUONG_F`), Xem nhanh đều sinh từ đây (components/ui/truong-man). Thứ tự = thứ tự cột Bảng. Ô sửa tại chỗ / nút mở của
 * từng dạng xem vẽ ở ds-f.tsx (theo id), chữ hiện vẫn lấy `hien` / `du` ở đây.
 */
export const SO_TRUONG_F: TruongMan<Ticket>[] = [
  // Bảng (CEO 08/12 "Mã ticket cho ở đầu… cột tên lỗi sau đó đến tên KH", rồi "cho cột mã máy lên trước cột lỗi" — thay
  // 30/11 Khách cột đầu), 08/12 "mã máy lên trước" (như nhãn trên tiêu đề Xem nhanh): Máy (khoá, ghim) · Mã (khoá) · Loại lỗi =
  // cột CHÍNH (tên ticket = tiêu đề Xem nhanh) · Khách.
  // 18/12 CEO "Cho mã ticket ở đầu, rồi đến mã máy, mã lỗi": Mã (khoá, ghim) · Máy (khoá) · Loại lỗi · Khách.
  // ListView giữ dòng tên "MÃ · Tên khách" (vai chính của sổ = Khách) — NGOẠI LỆ của riêng ticket (CEO 26/11, 30/11).
  // Máy · Loại lỗi = MỘT CẶP của dòng máy đầu (CEO 26/11). Máy = mã NGẮN "CTS20" ở MỌI dạng xem (CEO 30/11 "Tên ngắn");
  // tên đủ + serial (hoặc mọi dòng máy) ở title. Lọc: chọn NHIỀU mã máy có sẵn trong dữ liệu (CEO 27/11).
  {
    id: 'ma', ten: 'Mã ticket', icon: Hash, hien: (t) => t.ticket_code,
    bang: { kieu: 'thuong', khoa: true },
    loc: { kieu: 'chu', lay: (t) => t.ticket_code },
  },
  {
    id: 'may', ten: 'Máy', icon: Cube, the: true,
    hien: (t) => khongGach(maMayDong(t)),
    du: (t) => dsDong(t) ?? ([t.product_name, t.source_serial].filter(Boolean).join(' · ') || undefined),
    bang: { kieu: 'thuong', khoa: true, rongToiDa: 240 },
    ds: { rong: 'minmax(0,1.2fr)', anKhiHep: true, dienThoai: 'duoi', gop: ['may', 'loi'], noi: ' · ' },
    loc: { kieu: 'chon', lay: (t) => maMayNgan(t) },
  },
  // Chỉ TÊN lỗi, bỏ tiền tố máy (cột Máy đã có — CEO 30/11); lọc theo MÃ lỗi (DB: v_tickets_loi.loi_codes), `lay` chỉ cho Demo.
  {
    id: 'loi', ten: 'Loại lỗi', icon: Wrench, the: true,
    hien: (t) => (dongDau(t) ? tenLoiNgan(dongDau(t)!.loi_ten) : null),
    du: (t) => dsDong(t) ?? dongDau(t)?.loi_ten,
    bang: { kieu: 'thuong', chinh: true, rongToiDa: 320 },
    loc: { kieu: 'chon', lay: (t) => t.dong_may?.[0]?.loi_code },
  },
  {
    id: 'khach', ten: 'Khách', icon: AddressBook, vai: 'chinh', hien: tenKhach,
    bang: { kieu: 'thuong', chinh: false, rongToiDa: 400 },
    ds: { rong: 'minmax(0,2fr)', dienThoai: 'tren', gop: ['ma', 'khach'] },
    loc: { kieu: 'chu', lay: (t) => t.customer_name },
  },
  {
    id: 'bh', ten: 'Bảo hành', icon: ShieldCheck, the: true,
    hien: (t) => (t.serial ? <ChuBaoHanh t={t} /> : null),
    bang: { kieu: 'thuong' },
    ds: { rong: '132px', dienThoai: 'trenPhai' },
    loc: { kieu: 'chon', lay: bhCua },
  },
  // Trạng thái: giá trị lọc là NHÓM (Open|Done|Cancel — tab, URL cũ) hoặc id option (md, kiểu Notion) → dòng mang cả hai.
  {
    id: 'tt', ten: 'Trạng thái', icon: CircleHalf, hien: (t) => t.trang_thai?.nhan ?? t.state,
    bang: { kieu: 'loc' },
    loc: { kieu: 'chon', lay: (t) => (t.trang_thai ? [t.state, t.trang_thai.id] : t.state) },
  },
  {
    id: 'cs', ten: 'Phụ trách', icon: User, the: true, hien: (t) => t.cs_ten,
    bang: { kieu: 'loc' },
    ds: { rong: '72px', anKhiHep: true },
    loc: { kieu: 'nguoi', lay: (t) => t.cs_ten ?? CHUA_GIAO },
  },
  {
    id: 'loai', ten: 'Loại', icon: Tag, hien: (t) => t.ticket_type,
    bang: { kieu: 'thuong', anMacDinh: true, rongToiDa: 240 },
    loc: { kieu: 'chon', lay: (t) => t.ticket_type },
  },
  {
    id: 'tinh', ten: 'Tỉnh/TP', icon: MapPin, hien: (t) => t.province,
    bang: { kieu: 'thuong', anMacDinh: true, rongToiDa: 240 },
    loc: { kieu: 'chon', lay: (t) => t.province },
  },
  {
    id: 'tao', ten: 'Ngày tạo', icon: CalendarBlank, hien: (t) => ngayNgan(t.created_at),
    bang: { kieu: 'sap', anMacDinh: true, ngay: true, nghia: { tang: 'Cũ nhất trước', giam: 'Mới tạo trước' } },
    loc: { kieu: 'ngay', lay: (t) => t.created_at },
  },
  // Khẩn: chỉ lọc (Có / Không — DB cột boolean `khan`, loc-db.ts); tab "Khẩn" = tt=Open & khan=co.
  { id: 'khan', ten: 'Khẩn', icon: Warning, hien: (t) => (t.khan ? 'Khẩn' : null), loc: { kieu: 'chon', lay: (t) => (t.khan ? KHAN_CO : KHAN_KHONG) } },
]

/** Cột Bảng ticket (useCotBang) — sinh từ sổ. */
export const COT_F = cotBangTu(SO_TRUONG_F)

/** Trường lọc. Thứ tự = danh sách "Tìm trường"; `id` = tham số URL (CHUAN-FILTER: `tt`, `cs`, `loai`, `tinh` dùng lại). */
export const TRUONG_F = truongLocTu(SO_TRUONG_F, ['tt', 'khan', 'cs', 'loi', 'bh', 'loai', 'tinh', 'tao', 'khach', 'ma', 'may'])

/**
 * Tab = BỘ LỌC CHỌN SẴN (CEO 26/11: "Các tab ở đây là tab được chọn sẵn filter ấy. mặc định sẽ là 4 cái kia cố định. view
 * thứ 5 thì tùy customize"; trước đó: "Chỉ cần tab tất cả/khẩn/đã xong/đã hủy thế thôi"). `loc` = query của các tham số lọc
 * (cùng cơ chế lọc theo trường): bấm tab → URL = `view` + `loc`, chip lọc hiện như lọc thường, sửa/thêm được. URL `view`
 * chỉ đánh dấu tab đang chọn (mặc định `tat-ca` không ghi). Của tôi / Chưa giao: lọc trường Phụ trách ("Tôi" / "Chưa giao").
 */
export const VIEW_F = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'khan', ten: 'Khẩn', loc: `tt=Open&khan=${KHAN_CO}` },
  // Tab giữ nghĩa NHÓM (kể cả md có option): tt=Done = mọi option nhóm Done.
  { v: 'xong', ten: TEN_NHOM.Done, loc: 'tt=Done' },
  { v: 'huy', ten: TEN_NHOM.Cancel, loc: 'tt=Cancel' },
] as const
export type ViewF = (typeof VIEW_F)[number]['v']
export const docViewF = (v: string | null | undefined): ViewF => VIEW_F.find((x) => x.v === v)?.v ?? 'tat-ca'

/** Giá trị có trong dữ liệu (CHƯA lọc) cho trường chọn — danh sách giá trị không co lại theo chính bộ lọc đang bật. */
export function tuyChonF(
  rows: Pick<Ticket, 'state' | 'cs_ten' | 'ticket_type' | 'province' | 'product_name' | 'internal_code'>[],
): Record<string, string[]> {
  return Object.fromEntries(
    TRUONG_F.filter((x) => (x.kieu === 'chon' || x.kieu === 'nguoi') && !['loi', 'khan', 'bh'].includes(x.id)).map((x) => [
      x.id,
      // "Chưa giao" cuối danh sách (sau tên người).
      [...new Set(rows.flatMap((r) => [x.lay(r as Ticket)].flat()).filter((v): v is string => !!v && v !== '—'))].sort(
        (a, b) => Number(a === CHUA_GIAO) - Number(b === CHUA_GIAO) || a.localeCompare(b, 'vi'),
      ),
    ]),
  )
}

/** Tham số URL thuộc "bộ lọc" của một tab: lọc trường + tìm + sắp. */
export const KHOA_LOC: string[] = [...TRUONG_F.map((x) => x.id), 'q', 'cot', 'chieu']
export { KHOA_COT } from '@/bang/tabView'
/** `locCua` / `queryTab` chung (bang/tabView.ts) với khoá mặc định = bộ lọc ticket F. */
export const locCua = (sp: URLSearchParams, khoa: string[] = KHOA_LOC) => locCuaChung(sp, khoa)
export const queryTab = (sp: URLSearchParams, loc: string, view: string | null, bo: string[] = KHOA_LOC) =>
  queryTabChung(sp, loc, view, bo)

/**
 * CHÂN DUNG KHÁCH — tính 9 ô P1 của tab Insight từ dữ liệu trang khách đã tải (+ lõi lọc, đơn Sales). HÀM THUẦN, không gọi DB.
 * Nguồn sự thật cho trường + cách tính: docs/rework/2026-12-03-nghien-cuu-chan-dung-khach.md (mục 2 bảng trường, mục 5 Bento P1).
 * Ô không có dữ liệu → MỘT câu trống ngắn (`trong`), không in số 0 giả.
 */
import {
  Buildings,
  CalendarBlank,
  CalendarCheck,
  ChatCircleDots,
  CheckCircle,
  Clock,
  Drop,
  MapPin,
  NotePencil,
  Phone,
  ShieldCheck,
  ShieldWarning,
  Storefront,
  UserCircle,
  Users,
  Warning,
  Wrench,
} from '@phosphor-icons/react/ssr'
import type { Icon } from '@phosphor-icons/react'
import { homNayVN } from '@/bang/locDb'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import type { DongLoiMay } from '@/lib/khach/thong-ke-loi'
import { maMayNgan } from '@/lib/may/ten-ngan'
import { dinhDangSo } from '@/lib/dinh-dang-so'
import { coDoNuoc, type DoNuoc } from '@/lib/nuoc'

/** Nguồn của một giá trị — chỉ 'ai' hiện nhãn (03/12: nhãn nguồn trên mọi dòng rối mắt). */
export type NguonCD = 'ticket' | 'may' | 'bao-tri' | 'sales' | 'cs' | 'ai'
export type MauCD = 'success' | 'warning' | 'danger' | 'info' | 'discovery' | 'secondary'

export type DongCD = {
  icon: Icon
  chu: string
  nguon?: NguonCD
  /** Cờ đỏ / vàng — tô icon. */
  muc?: 'danger' | 'warning'
  /** Chữ mờ (giá trị chưa có dữ liệu, vd "Tổng chi: chưa có dữ liệu"). */
  mo?: true
}
export type OCD = {
  id: string
  tieuDe: string
  /** Số cột chiếm khi lưới ≥ 2 cột. */
  rong?: 2
  /** Số chính (khuôn kpi của DS StatCard). */
  so?: { nhan: string; giaTri: number; donVi?: string; nguon?: NguonCD }
  /** Chip (Badge DS) — ô Giai đoạn. */
  chip?: { nhan: string; color: MauCD }
  dong?: DongCD[]
  /** Câu trống ngắn khi ô không có dữ liệu. */
  trong?: string
  /** Ô danh sách insight sửa được (thêm / sửa / xoá tại chỗ). */
  insight?: true
}

/** Một lõi của máy khách — dòng `v_core_forecast`. */
export type LoiCD = {
  serial: string
  product_name: string | null
  internal_code: string | null
  filter_code: string
  filter_name: string | null
  han_som: string | null
  han_muon: string | null
  tinh_trang: string
  /** Lần thay gần nhất (`filter_replacement`); null = chưa thay, hạn tính từ ngày lắp. Tab Máy hiện. */
  lan_thay_gan_nhat?: string | null
  /** Chu kỳ thay ghi ở danh mục lõi ("5 năm", "3-6 tháng"). */
  chu_ky_raw?: string | null
}
/** Bảng khách Sales `customers` (theo `customer_code`). */
export type SalesCD = { soDon: number | null; soDonQua: number | null; donDau: string | null; donCuoi: string | null }
/** Dữ liệu truy vấn THÊM cho tab Insight (trang khách chưa tải). `null` = không đọc được (thiếu quyền / lỗi) ≠ rỗng. */
export type ChanDungThem = { loi: LoiCD[] | null; sales: SalesCD | null; taoLuc: string | null }

export type MayCD = {
  serial: string
  product_name: string | null
  internal_code: string | null
  warranty_activated: boolean | null
  warranty_full_end: string | null
  install_date?: string | null
  cho_serial?: boolean
  /** Có ở machinesOfCustomer (v_installed_base), demo không có. */
  category_l2?: string | null
  status?: string
}
export type TicketCD = {
  ticket_code: string
  state: 'Open' | 'Done' | 'Cancel'
  created_at: string
  hoat_dong_cuoi?: string | null
  updated_at?: string | null
}
export type DauVaoCD = {
  khach: {
    sdt: string | null
    tinh: string | null
    maSales: string | null
    cty?: { ten: string | null; mst: string | null; daiDien: string | null; chucVu: string | null }
  }
  /** Tên kênh bán (dim_channel) — null = chưa gán / không đọc được danh mục. */
  kenh: { ten: string | null; tuDong: boolean } | null
  may: MayCD[]
  tickets: TicketCD[]
  dongLoi: DongLoiMay[]
  baoTri: { lan: number | null; ngay: string | null; xong: string | null; boMay: string | null; doNuoc?: DoNuoc | null }[]
  /** `vaiTro` đã đổi sang nhãn (Chủ nhà…). */
  lienHe: { ten: string | null; vaiTro: string | null; chinh: boolean; zalo?: boolean; ghiChu?: string | null }[]
  ghiChu?: { luc: string }[]
  them: ChanDungThem
}

// TẠM — chờ CEO chốt (câu hỏi mở #1 trong nghiên cứu): "Ngủ" = không tương tác quá 12 tháng.
export const NGU_SAU_NGAY = 365
// TẠM — chờ CEO chốt (câu hỏi mở #1 trong nghiên cứu): "Mới mua" = máy đầu (hoặc đơn đầu) trong 90 ngày.
export const MOI_MUA_NGAY = 90
/** BH "sắp hết" = hết trong 60 ngày tới (nghiên cứu 2d · 2f). */
export const BH_SAP_HET_NGAY = 60
/** Lõi đã tới hạn = 2 tình trạng của v_core_forecast (app/loi/truong-loi.ts). */
const LOI_QUA_HAN = 'QUÁ HẠN'
const LOI_SAP = 'sắp đến hạn (≤30 ngày)'
/** Ô Lõi lọc / Cần chú ý: liệt kê tối đa N dòng, còn lại gộp "và N … khác". */
const TOI_DA_DONG = 3

/** Ngày lịch VN 'YYYY-MM-DD' của chuỗi ngày thuần hoặc thời điểm ISO. */
const ngayVN = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? s : homNayVN(Date.parse(s)))
const utc = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)))
/** Số ngày từ a tới b (b − a), cả hai 'YYYY-MM-DD'. */
const cach = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86_400_000)
const nhoNhat = (ds: (string | null | undefined)[]) => ds.filter((x): x is string => !!x).map(ngayVN).sort()[0] ?? null
const lonNhat = (ds: (string | null | undefined)[]) => ds.filter((x): x is string => !!x).map(ngayVN).sort().at(-1) ?? null
const thangNam = (d: string) => `${d.slice(5, 7)}/${d.slice(0, 4)}`
const ngay = (d: string) => hienNgay(d, 'ngan')

/** "3 năm 2 tháng" — tuổi từ ngày `tu` tới `den`. */
export function tuoi(tu: string, den: string): string {
  const t = Number(den.slice(0, 4)) * 12 + Number(den.slice(5, 7)) - (Number(tu.slice(0, 4)) * 12 + Number(tu.slice(5, 7))) - (den.slice(8) < tu.slice(8) ? 1 : 0)
  if (t < 1) return 'dưới 1 tháng'
  const nam = Math.floor(t / 12)
  return [nam && `${nam} năm`, t % 12 && `${t % 12} tháng`].filter(Boolean).join(' ')
}

/** Cùng luật tab Máy (HoSoKhach `loaiBh`): chưa kích hoạt · hết (ngày hết < hôm nay) · còn. */
const loaiBh = (m: MayCD, homNay: string) =>
  !m.warranty_activated ? 'chua' : m.warranty_full_end && ngayVN(m.warranty_full_end) < homNay ? 'het' : 'con'
const tenMay = (m: { product_name: string | null; internal_code: string | null; serial?: string }) => maMayNgan(m) || m.serial || 'Máy'
const loiToiHan = (l: LoiCD) => l.tinh_trang === LOI_QUA_HAN || l.tinh_trang === LOI_SAP

/** 9 ô P1 + ô "Về khách" — thứ tự = thứ tự lưới (Khách là ai rộng 2 · Cần chú ý · … · Cơ hội · Về khách rộng 2: kín 3 và 2 cột). */
export function tinhChanDung(dv: DauVaoCD, homNay = homNayVN()): OCD[] {
  const { khach, may, tickets, baoTri, lienHe, them } = dv
  const dangDung = may.filter((m) => !m.status || m.status === 'active')
  const daMua = may.length > 0 || (them.sales?.soDon ?? 0) > 0
  const lapDau = nhoNhat(may.map((m) => m.install_date))
  const cty = khach.cty
  const laDN = !!(cty?.mst || cty?.ten)

  // ── 1. Khách là ai
  const khachTu = nhoNhat([them.sales?.donDau, lapDau, them.taoLuc])
  const ai: DongCD[] = [
    { icon: laDN ? Buildings : UserCircle, chu: `Khách ${daMua ? 'CSKH' : 'Sales'} · ${laDN ? `Doanh nghiệp${cty?.ten ? ` · ${cty.ten}` : ''}` : 'Cá nhân'}` },
    ...(khach.tinh ? [{ icon: MapPin, chu: khach.tinh }] : []),
    ...(dv.kenh?.ten ? [{ icon: Storefront, chu: `Kênh ${dv.kenh.ten}${dv.kenh.tuDong ? ' · tự nhận' : ''}` }] : []),
    ...(khachTu ? [{ icon: CalendarBlank, chu: `Khách từ ${thangNam(khachTu)}` }] : []),
  ]

  // ── 2. Giai đoạn (5 nấc nghiên cứu 2b) + ngày tương tác cuối (2d: ticket, bảo trì, ghi chú; thêm lắp máy / đơn Sales)
  const tuongTac = lonNhat([
    ...tickets.flatMap((t) => [t.created_at, t.hoat_dong_cuoi, t.updated_at]),
    ...baoTri.map((v) => v.xong),
    ...(dv.ghiChu ?? []).map((g) => g.luc),
    ...may.map((m) => m.install_date),
    them.sales?.donCuoi,
  ])
  const imLang = tuongTac ? cach(tuongTac, homNay) : null
  const muaDau = nhoNhat([lapDau, them.sales?.donDau])
  const chip: OCD['chip'] = !daMua
    ? { nhan: 'Đang sales', color: 'discovery' }
    : imLang !== null && imLang > NGU_SAU_NGAY
      ? { nhan: 'Ngủ', color: 'secondary' }
      : muaDau && cach(muaDau, homNay) <= MOI_MUA_NGAY
        ? { nhan: 'Mới mua', color: 'info' }
        : may.some((m) => loaiBh(m, homNay) === 'con')
          ? { nhan: 'Còn BH', color: 'success' }
          : may.length
            ? { nhan: 'Hết BH', color: 'warning' }
            : // Có đơn Sales mà chưa máy nào vào hệ thống → không xét được BH.
              { nhan: 'Đã mua', color: 'secondary' }
  const giaiDoan: DongCD[] =
    imLang === null ? [] : [{ icon: Clock, chu: imLang <= 0 ? 'Liên hệ hôm nay' : `${imLang} ngày chưa liên hệ`, muc: imLang > NGU_SAU_NGAY ? 'warning' : undefined }]

  // ── 3. Máy
  const danhMuc = [...new Set(dangDung.map((m) => m.category_l2).filter(Boolean))].join(' · ')
  const cuNhat = [...dangDung].filter((m) => m.install_date).sort((a, b) => ngayVN(a.install_date!).localeCompare(ngayVN(b.install_date!)))[0]
  const chuaKichHoat = dangDung.filter((m) => !m.warranty_activated).length
  const choSerial = dangDung.filter((m) => m.cho_serial).length
  const dongMay: DongCD[] = [
    ...(danhMuc ? [{ icon: Drop, chu: danhMuc }] : []),
    ...(cuNhat ? [{ icon: Clock, chu: `Cũ nhất ${tenMay(cuNhat)} · ${tuoi(ngayVN(cuNhat.install_date!), homNay)}` }] : []),
    ...(chuaKichHoat ? [{ icon: ShieldWarning, chu: `${chuaKichHoat} máy chưa kích hoạt BH`, muc: 'warning' as const }] : []),
    ...(choSerial ? [{ icon: Warning, chu: `${choSerial} máy chờ serial`, muc: 'warning' as const }] : []),
  ]

  // ── 5. Lõi lọc (v_core_forecast)
  const loi = them.loi
  const loiHan = (loi ?? []).filter(loiToiHan).sort((a, b) => (a.han_som ?? '9').localeCompare(b.han_som ?? '9'))
  const dongLoiLoc: DongCD[] = [
    ...loiHan.slice(0, TOI_DA_DONG).map((l) => ({
      icon: Drop,
      chu: `${l.filter_name || l.filter_code} · ${tenMay(l)} · ${l.tinh_trang === LOI_QUA_HAN ? `quá hạn${l.han_som ? ` từ ${ngay(l.han_som)}` : ''}` : `hạn ${l.han_som ? ngay(l.han_som) : '?'}${l.han_muon && l.han_muon !== l.han_som ? `–${ngay(l.han_muon)}` : ''}`}`,
      muc: l.tinh_trang === LOI_QUA_HAN ? ('danger' as const) : ('warning' as const),
    })),
    ...(loiHan.length > TOI_DA_DONG ? [{ icon: Drop, chu: `và ${loiHan.length - TOI_DA_DONG} lõi khác tới hạn` }] : []),
    ...(loi?.length && !loiHan.length ? [{ icon: CheckCircle, chu: `Mọi lõi còn hạn (${loi.length} lõi)` }] : []),
  ]

  // ── 4. Cần chú ý
  const mo = tickets.filter((t) => t.state === 'Open')
  const moCuNhat = nhoNhat(mo.map((t) => t.created_at))
  const lap = new Map<string, { ten: string; may: string; ve: Set<string> }>()
  for (const d of dv.dongLoi) {
    if (d.state === 'Cancel' || !d.serial) continue
    const k = `${d.serial}|${d.loi_code}`
    const x = lap.get(k) ?? { ten: d.loi_ten || d.loi_code, may: tenMay({ ...d, serial: d.serial }), ve: new Set<string>() }
    x.ve.add(d.ticket_code)
    lap.set(k, x)
  }
  const loiLap = [...lap.values()].filter((x) => x.ve.size >= 2)
  const quaHan = baoTri.filter((v) => !v.xong && v.ngay && ngayVN(v.ngay) < homNay).length
  const sapHetBh = may
    .filter((m) => m.warranty_activated && m.warranty_full_end)
    .map((m) => ({ m, con: cach(homNay, ngayVN(m.warranty_full_end!)) }))
    .filter((x) => x.con >= 0 && x.con <= BH_SAP_HET_NGAY)
  const chuY: DongCD[] = [
    ...(mo.length ? [{ icon: Wrench, chu: `${mo.length} ticket đang mở${moCuNhat ? ` · cũ nhất ${cach(moCuNhat, homNay)} ngày` : ''}`, muc: 'warning' as const }] : []),
    ...loiLap.map((x) => ({ icon: Warning, chu: `Lỗi lặp: ${x.ten} · ${x.may} (${x.ve.size} lần)`, muc: 'danger' as const })),
    ...(quaHan ? [{ icon: CalendarCheck, chu: `${quaHan} lượt bảo trì quá hạn`, muc: 'danger' as const }] : []),
    ...sapHetBh.map(({ m, con }) => ({ icon: ShieldWarning, chu: `BH ${tenMay(m)} hết ${con === 0 ? 'hôm nay' : `sau ${con} ngày`}`, muc: 'warning' as const })),
    ...(!khach.sdt ? [{ icon: Phone, chu: 'Thiếu số điện thoại', muc: 'warning' as const }] : []),
  ]

  // ── 6. Mua hàng (khách Sales)
  const s = them.sales
  const dongMua: DongCD[] = s
    ? [
        ...(s.donDau ? [{ icon: CalendarBlank, chu: `Đơn đầu ${ngay(s.donDau)}` }] : []),
        ...(s.donCuoi ? [{ icon: CalendarCheck, chu: `Đơn gần nhất ${ngay(s.donCuoi)}` }] : []),
        ...(s.soDonQua ? [{ icon: Storefront, chu: `${s.soDonQua} đơn quà tặng` }] : []),
        // TẠM — chờ CEO chốt (câu hỏi mở #5 trong nghiên cứu): tổng chi cần gắn mã khách vào dòng đơn Sheet.
        { icon: Storefront, chu: 'Tổng chi: chưa có dữ liệu', mo: true },
      ]
    : []

  // ── 7. Bảo trì
  const daLam = baoTri.filter((v) => v.xong).length
  const keTiep = baoTri
    .filter((v) => !v.xong && v.ngay && ngayVN(v.ngay) >= homNay)
    .sort((a, b) => ngayVN(a.ngay!).localeCompare(ngayVN(b.ngay!)))[0]
  const goi = [...new Set(baoTri.map((v) => v.boMay).filter(Boolean))].join(' · ')
  // Nước của khách = lần đo gần nhất (đo lúc bảo trì). Lát 4 menu (CEO 17/12): hồ sơ nước của MỘT khách nằm ở Insight;
  // để trong ô Bảo trì (không thêm ô) vì số đo lấy từ lượt bảo trì, và lưới bento giữ kín hàng. Ghi chú KTV (có khi cả đoạn) ở
  // đợt bảo trì tab Máy & ticket, không chép vào đây.
  const doGanNhat = baoTri
    .filter((v) => v.xong && coDoNuoc(v.doNuoc))
    .sort((a, b) => ngayVN(b.xong!).localeCompare(ngayVN(a.xong!)))[0]
  const d = doGanNhat?.doNuoc
  const chiSoNuoc = d
    ? (
        [
          ['TDS', d.tds_truoc, d.tds_sau],
          ['pH', d.ph_truoc, d.ph_sau],
          ['Độ cứng', d.do_cung_truoc, d.do_cung_sau],
          ['Clo', d.clo_truoc, d.clo_sau],
        ] as const
      )
        .filter(([, t, s]) => t != null || s != null)
        .map(([n, t, s]) => `${n} ${t == null ? '—' : dinhDangSo(t)} → ${s == null ? '—' : dinhDangSo(s)}`)
    : []
  const dongBaoTri: DongCD[] = baoTri.length
    ? [
        { icon: CheckCircle, chu: `Đã làm ${daLam}/${baoTri.length} lượt` },
        ...(keTiep ? [{ icon: CalendarCheck, chu: `Kỳ tới ${ngay(ngayVN(keTiep.ngay!))} · còn ${cach(homNay, ngayVN(keTiep.ngay!))} ngày` }] : []),
        ...(goi ? [{ icon: Wrench, chu: `Gói: ${goi}` }] : []),
        ...(doGanNhat
          ? [{ icon: Drop, chu: [`Nước đo ${ngay(ngayVN(doGanNhat.xong!))}`, ...chiSoNuoc].join(' · ') }]
          : []),
      ]
    : []

  // ── 8. Liên hệ
  const chinh = lienHe.find((l) => l.chinh) ?? lienHe[0]
  const dongLienHe: DongCD[] = [
    ...(chinh && (chinh.ten || chinh.vaiTro)
      ? [{ icon: UserCircle, chu: [chinh.ten, chinh.vaiTro].filter(Boolean).join(' · ') + (chinh.chinh ? ' · liên hệ chính' : '') }]
      : []),
    ...(chinh?.zalo ? [{ icon: ChatCircleDots, chu: 'Dùng Zalo' }] : []),
    ...(chinh?.ghiChu?.trim() ? [{ icon: NotePencil, chu: chinh.ghiChu.trim() }] : []),
    ...(lienHe.length > 1 ? [{ icon: Users, chu: `${lienHe.length - 1} người liên hệ khác` }] : []),
    ...(cty?.daiDien ? [{ icon: Buildings, chu: `Đại diện DN: ${[cty.daiDien, cty.chucVu].filter(Boolean).join(' · ')}` }] : []),
  ]

  // ── 9. Cơ hội — thay lõi tới hạn · gia hạn / bán gói bảo trì (máy hết BH hoặc hết trong 60 ngày, chưa có lượt bảo trì sắp tới)
  const coLichToi = baoTri.some((v) => !v.xong && v.ngay && ngayVN(v.ngay) >= homNay)
  const ganHetBh = coLichToi
    ? []
    : may.filter((m) => m.warranty_activated && m.warranty_full_end && cach(homNay, ngayVN(m.warranty_full_end)) <= BH_SAP_HET_NGAY)
  const coHoi: DongCD[] = [
    ...(loiHan.length ? [{ icon: Drop, chu: `Thay ${loiHan.length} lõi tới hạn` }] : []),
    ...ganHetBh.map((m) => {
      const con = cach(homNay, ngayVN(m.warranty_full_end!))
      return { icon: ShieldCheck, chu: `Bán gói bảo trì ${tenMay(m)} · BH ${con < 0 ? `đã hết ${ngay(ngayVN(m.warranty_full_end!))}` : `hết sau ${con} ngày`}` }
    }),
  ]

  return [
    { id: 'khach-la-ai', tieuDe: 'Khách là ai', rong: 2, dong: ai },
    { id: 'can-chu-y', tieuDe: 'Cần chú ý', dong: chuY, trong: 'Không có gì cần chú ý' },
    { id: 'giai-doan', tieuDe: 'Giai đoạn', chip, dong: giaiDoan },
    {
      id: 'may',
      tieuDe: 'Máy',
      so: dangDung.length ? { nhan: 'Đang dùng', giaTri: dangDung.length, donVi: 'máy' } : undefined,
      dong: dongMay,
      trong: 'Chưa có máy',
    },
    {
      id: 'loi-loc',
      tieuDe: 'Lõi lọc',
      so: loiHan.length ? { nhan: 'Tới hạn thay', giaTri: loiHan.length, donVi: 'lõi' } : undefined,
      dong: dongLoiLoc,
      trong: loi === null ? 'Chưa đọc được lịch lõi' : 'Chưa có lịch thay lõi',
    },
    {
      id: 'mua-hang',
      tieuDe: 'Mua hàng',
      so: s?.soDon ? { nhan: 'Số đơn', giaTri: s.soDon, donVi: 'đơn' } : undefined,
      dong: dongMua,
      trong: khach.maSales ? 'Chưa có đơn Sales' : 'Chưa nối mã Sales',
    },
    { id: 'bao-tri', tieuDe: 'Bảo trì', dong: dongBaoTri, trong: 'Chưa có lịch bảo trì' },
    { id: 'lien-he', tieuDe: 'Liên hệ', dong: dongLienHe, trong: 'Chưa có người liên hệ' },
    { id: 'co-hoi', tieuDe: 'Cơ hội', dong: coHoi, trong: 'Chưa thấy cơ hội' },
    { id: 've-khach', tieuDe: 'Về khách', rong: 2, insight: true },
  ]
}

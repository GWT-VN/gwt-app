/**
 * Đọc SỔ KHO (sổ số lượng kho v2 `wh_master`, DB GWT-Masterdata) cho khu Kho (/kho). Bot Bắp đọc kênh Discord kho Nguyễn
 * Xiển và ghi sổ này mỗi 5 phút; Google Sheet theo dõi + Portal "Duyệt kho" cùng đọc một sổ.
 * Gọi hàm `public.wh_*` bằng khoá Masterdata dùng chung với CSKH (`mdClient`) — CEO chốt 24/12/2026, thay kết nối Postgres
 * riêng (KHO_DB_URL): Cloudflare Workers không giữ được pool TCP giữa các lượt gọi. Lớp GHI ở `ghi.ts`, cùng đường `rpcKho`.
 *
 * `taoKho(rpc)` thuần (test bằng lời gọi giả); `kho()` nối DB thật (chỉ server).
 */
import { mdClient } from '@/lib/nen-tang/db'
import type { DongBaoCaoVtp, GhepMa } from './tep'

/** Gọi một hàm DB `fn(p jsonb)`; `p` undefined = hàm không tham số. Lỗi ném ra giữ `code` của DB. */
export type GoiHam = (fn: string, p?: Record<string, unknown>) => Promise<unknown>

/** Hàm ĐỌC app được gọi. Gọi hàm ngoài danh sách = lỗi ngay ở đây, không tới DB. */
export const HAM_DOC = new Set(['wh_app_ton', 'wh_app_nhat_ky', 'wh_app_cho_duyet', 'wh_app_bao_cao', 'wh_app_the_kho',
  'wh_app_lich_su_sua', 'wh_app_danh_muc', 'wh_app_bao_cao_kho', 'wh_app_ghep_ma'] as const)
type HamDoc = typeof HAM_DOC extends Set<infer T> ? T : never

export const MOI_TRANG = 100

// ---------------------------------------------------------------- kiểu dữ liệu (Postgres numeric về dạng chuỗi → đổi sang number)
export type DongTon = {
  internal_code: string; ten: string | null; danh_muc: string | null; don_vi: string | null
  tong_nhap: number; tong_xuat: number; dieu_chinh: number; ton: number; ton_toi_thieu: number | null; cap_nhat: string | null
  canh_bao: 'sap_het' | 'am' | null
}
export type DongSo = {
  id: number; ngay: string; loai: string; internal_code: string | null; ten: string | null; raw_name: string; qty: number
  purpose: string | null; note: string | null; keeper: string | null; trang_thai: string; discord_msg_id: string | null; ghi_luc: string
  /** Khác null = dòng đã SỬA TAY (app / Sheet) → bot không ghi đè khi tin Discord gốc bị sửa. */
  sua_tay_luc: string | null; sua_tay_boi: string | null
}
export type DongChoDuyet = {
  id: number; ngay: string; loai: string; raw_name: string; qty: number; purpose: string | null; keeper: string | null
  suggest_code: string | null; suggest_name: string | null; discord_msg_id: string | null; ghi_luc: string
}
export type DongBaoCao = { internal_code: string; ten: string | null; don_vi: string | null; dau_ky: number; nhap: number; xuat: number; dieu_chinh: number; cuoi_ky: number }
export type TheKho = {
  internal_code: string; ten: string | null; don_vi: string | null
  dong: { id: number; ngay: string; loai: string; raw_name: string; qty: number; so_du: number; purpose: string | null; note: string | null; keeper: string | null; discord_msg_id: string | null }[]
}
export type HanhDongSua = 'sua' | 'huy' | 'duyet' | 'bo_qua' | 'kiem_ke'
export type NguonSua = 'sheet' | 'app' | 'portal' | 'bot' | 'discord'
export type DongLichSu = {
  id: number; luc: string; dong_id: string | null; hanh_dong: HanhDongSua | string; nguon: NguonSua | string | null; nguoi: string | null
  ly_do: string | null; truoc: Record<string, unknown> | null; sau: Record<string, unknown> | null
  internal_code: string | null; raw_name: string | null; loai: string | null; ngay: string | null; discord_msg_id: string | null
}
export type LocLichSu = { nguon?: string; hanhDong?: string; tuNgay?: string; trang?: number }
export type MucDanhMuc = { ma: string; ten: string | null }
/** Báo cáo tồn Viettel Post mới nhất đã tải lên (chỉ kho KG). */
export type BaoCaoKho = { xuatLuc: string; tep: string; nguoi: string; dong: (DongBaoCaoVtp & { ma: string | null })[] }
export type LocNhatKy = { kho?: string; loai?: string; trangThai?: string; ma?: string; tuKhoa?: string; tuNgay?: string; denNgay?: string; trang?: number }

const boTrong = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''))
const so = (x: unknown) => (x === null || x === undefined || x === '' ? null : Number(x))
const soBat = (x: unknown) => so(x) ?? 0

export function taoKho(rpc: GoiHam) {
  /** arg === undefined → hàm không tham số (wh_app_danh_muc). */
  async function goi<T>(fn: HamDoc, arg?: Record<string, unknown>): Promise<T> {
    if (!HAM_DOC.has(fn)) throw new Error(`Hàm không được phép: ${fn}`)
    try {
      return (await rpc(fn, arg)) as T
    } catch (e) {
      throw new Error(`Chưa đọc được dữ liệu kho (${String((e as Error)?.message ?? e).slice(0, 160)})`)
    }
  }

  return {
    /** Tồn theo mã (chỉ dòng đã duyệt) + tóm tắt cho thẻ số. */
    async ton(kho = 'NX') {
      const r = await goi<{ kho: string; cho_duyet: number; ghi_gan_nhat: string | null; dong: Record<string, unknown>[] }>('wh_app_ton', { kho })
      const dong: DongTon[] = (r?.dong ?? []).map((d) => ({
        internal_code: String(d.internal_code), ten: (d.ten as string) ?? null, danh_muc: (d.danh_muc as string) ?? null, don_vi: (d.don_vi as string) ?? null,
        tong_nhap: soBat(d.tong_nhap), tong_xuat: soBat(d.tong_xuat), dieu_chinh: soBat(d.dieu_chinh), ton: soBat(d.ton),
        ton_toi_thieu: so(d.ton_toi_thieu), cap_nhat: (d.cap_nhat as string) ?? null, canh_bao: (d.canh_bao as DongTon['canh_bao']) ?? null,
      }))
      return {
        kho: r?.kho ?? kho, ghiGanNhat: r?.ghi_gan_nhat ?? null, dong,
      }
    },
    async nhatKy(loc: LocNhatKy = {}): Promise<{ tong: number; dong: DongSo[] }> {
      const trang = Math.max(1, loc.trang ?? 1)
      const r = await goi<{ tong: number; dong: Record<string, unknown>[] }>('wh_app_nhat_ky', boTrong({
        kho: loc.kho, loai: loc.loai, trang_thai: loc.trangThai, ma: loc.ma, tu_khoa: loc.tuKhoa, tu_ngay: loc.tuNgay, den_ngay: loc.denNgay,
        gioi_han: MOI_TRANG, bo_qua: trang > 1 ? (trang - 1) * MOI_TRANG : undefined,
      }))
      return { tong: Number(r?.tong ?? 0), dong: (r?.dong ?? []).map((d) => ({ ...(d as DongSo), qty: soBat(d.qty),
        sua_tay_luc: (d.sua_tay_luc as string) ?? null, sua_tay_boi: (d.sua_tay_boi as string) ?? null })) }
    },
    /** Lịch sử sửa sổ (app / Sheet / Portal / bot), mới nhất trước. */
    async lichSuSua(loc: LocLichSu = {}): Promise<{ tong: number; dong: DongLichSu[] }> {
      const trang = Math.max(1, loc.trang ?? 1)
      const r = await goi<{ tong: number; dong: Record<string, unknown>[] }>('wh_app_lich_su_sua', boTrong({
        nguon: loc.nguon, hanh_dong: loc.hanhDong, tu_ngay: loc.tuNgay,
        gioi_han: MOI_TRANG, bo_qua: trang > 1 ? (trang - 1) * MOI_TRANG : undefined,
      }))
      return { tong: Number(r?.tong ?? 0), dong: (r?.dong ?? []).map((d) => ({ ...(d as DongLichSu), id: Number(d.id),
        dong_id: d.dong_id == null ? null : String(d.dong_id),
        truoc: (d.truoc as Record<string, unknown>) ?? null, sau: (d.sau as Record<string, unknown>) ?? null })) }
    },
    /** Danh mục mã (catalog_item) cho ô chọn mã khi sửa / duyệt / kiểm kê. */
    async danhMuc(): Promise<MucDanhMuc[]> {
      const r = await goi<Record<string, unknown>[]>('wh_app_danh_muc')
      return (r ?? []).filter((d) => d.ma).map((d) => ({ ma: String(d.ma), ten: (d.ten as string) ?? null }))
    },
    async baoCaoKho(kho: string): Promise<BaoCaoKho | null> {
      const r = await goi<{ xuat_luc: string; tep: string; nguoi: string; dong: Record<string, unknown>[] } | null>('wh_app_bao_cao_kho', { kho })
      return r && { xuatLuc: r.xuat_luc, tep: r.tep, nguoi: r.nguoi, dong: (r.dong ?? []).map((d) => ({ ...(d as BaoCaoKho['dong'][number]), ton: soBat(d.ton) })) }
    },
    /** Mã của bên giữ kho → mã nội bộ (null = chưa có, không đoán). */
    async ghepMa(sp: string[]): Promise<GhepMa[]> {
      return (await goi<GhepMa[]>('wh_app_ghep_ma', { items: sp.map((x) => ({ sp: x })) })) ?? []
    },
    async choDuyet(kho = 'NX'): Promise<DongChoDuyet[]> {
      const r = await goi<Record<string, unknown>[]>('wh_app_cho_duyet', { kho })
      return (r ?? []).map((d) => ({ ...(d as DongChoDuyet), qty: soBat(d.qty) }))
    },
    async baoCao(thang: string, kho = 'NX'): Promise<DongBaoCao[]> {
      const r = await goi<Record<string, unknown>[]>('wh_app_bao_cao', boTrong({ kho, thang }))
      return (r ?? []).map((d) => ({ internal_code: String(d.internal_code), ten: (d.ten as string) ?? null, don_vi: (d.don_vi as string) ?? null,
        dau_ky: soBat(d.dau_ky), nhap: soBat(d.nhap), xuat: soBat(d.xuat), dieu_chinh: soBat(d.dieu_chinh), cuoi_ky: soBat(d.cuoi_ky) }))
    },
    async theKho(ma: string, kho = 'NX'): Promise<TheKho | null> {
      const m = ma.trim()
      if (!m) return null
      const r = await goi<TheKho>('wh_app_the_kho', { kho, ma: m })
      return r ? { ...r, dong: (r.dong ?? []).map((d) => ({ ...d, qty: soBat(d.qty), so_du: soBat(d.so_du) })) } : null
    },
  }
}
export type KhoDoc = ReturnType<typeof taoKho>

// ---------------------------------------------------------------- nối DB thật (chỉ server)
/** Có khoá Masterdata chưa — trang hiện lời nhắc thay vì lỗi trắng khi thiếu. */
export const daCauHinhKho = () => !!(process.env.MD_SUPABASE_URL && process.env.MD_SUPABASE_SERVICE_ROLE_KEY)

/** Đường gọi DUY NHẤT tới sổ kho — lớp đọc và lớp ghi dùng chung. Quyền người dùng do trang / Server Action kiểm trước. */
export const rpcKho: GoiHam = async (fn, p) => {
  const { data, error } = await mdClient().rpc(fn, p && { p })
  if (error) throw Object.assign(new Error(error.message), { code: error.code })
  return data
}

export const kho = (): KhoDoc => taoKho(rpcKho)

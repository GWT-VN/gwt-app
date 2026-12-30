/**
 * GHI sổ kho từ app (Đợt 3 — 04/11/2026): sửa / huỷ dòng, duyệt / bỏ qua dòng chờ, kiểm kê, báo cáo Viettel Post. Chỉ gọi đúng 7 hàm DB
 * `wh_*` (GWT-Masterdata migration 20261104140000_wh_sua_hai_chieu) — hàm tự ghi lịch sử (wh_nhat_ky_sua) với nguồn 'app'
 * + email người sửa, Sheet tự dựng lại từ DB trong ~5 phút.
 *
 * Mỗi lần gọi hàm là MỘT giao dịch: hàm lỗi → DB tự huỷ hết. Quyền ('kho.so.sua') KHÔNG kiểm ở đây — Server Action kiểm trước.
 *
 * `taoKhoGhi(rpc, {nguoi})` thuần (test bằng lời gọi giả); `khoGhi(nguoi)` dùng chung `rpcKho` với lớp đọc (doc.ts).
 */
import { rpcKho, type GoiHam } from './doc'
import { chuanHoaKiemKe, chuanHoaSua, kiemId, type MucKiemKe } from './sua'
import type { BaoCaoVtp } from './tep'

/** Hàm GHI app được gọi. Gọi hàm ngoài danh sách = lỗi ngay ở đây, không tới DB. */
export const HAM_GHI = new Set(['wh_sua_dong', 'wh_huy_dong', 'wh_duyet_dong', 'wh_bo_qua_dong', 'wh_kiem_ke', 'wh_kiem_ke_kim_giang', 'wh_cap_nhat_bao_cao'] as const)
type HamGhi = typeof HAM_GHI extends Set<infer T> ? T : never

/** Mọi lần ghi từ app đều mang nguồn này (DB kiểm: sheet | app | portal | bot). */
export const NGUON_APP = 'app'

export type KetQuaKiemKe = { internal_code: string; ton_truoc: number; so_dem: number; chenh: number; id: number | null }

/** Cách xử lý từng mã đổi số — nghĩa đầy đủ ở hàm DB wh_cap_nhat_bao_cao. */
export type CachBaoCao = 'ghi' | 'da_dem' | 'chua_dau_ky' | 'chua_co_ma'
export type KetQuaBaoCao = {
  moc: boolean; truocLuc: string | null; soMa: number
  dong: { sp: string; ten: string; ma: string | null; truoc: number; sau: number; cach: CachBaoCao; demLuc: string | null }[]
}

/**
 * Lỗi DB → câu cho người dùng. `raise exception` của hàm (mã P0001) là lỗi NGHIỆP VỤ viết sẵn tiếng Việt → hiện nguyên văn.
 * Còn lại (mạng, quyền…) → câu chung.
 */
export function doiLoiGhi(e: unknown): Error {
  const ma = (e as { code?: string })?.code
  if (ma === 'P0001') return new Error(String((e as Error).message))
  if (ma === 'PGRST202') return new Error('DB kho chưa có hàm ghi (chưa áp migration Đợt 3 — wh_sua_hai_chieu)')
  if (ma === '42501') return new Error('Kết nối kho chưa được cấp quyền ghi (EXECUTE hàm wh_*)')
  const loi = String((e as Error)?.message ?? e)
  if (loi.includes('MD_SUPABASE_URL'))
    return new Error('Kho chưa được cấu hình kết nối (máy chủ thiếu MD_SUPABASE_URL) — chưa ghi gì. Báo quản trị đặt biến môi trường.')
  console.error('[kho] Ghi sổ kho thất bại', ma, loi.slice(0, 160))
  return new Error('Chưa ghi được sổ kho. Kiểm tra Lịch sử sửa trước khi thử lại.')
}

export function taoKhoGhi(rpc: GoiHam, { nguoi }: { nguoi: string }) {
  const ai = (nguoi ?? '').trim()

  async function chay<T>(fn: HamGhi, p: Record<string, unknown>): Promise<T> {
    if (!HAM_GHI.has(fn)) throw new Error(`Hàm không được phép: ${fn}`)
    if (!ai) throw new Error('Thiếu người sửa (chưa đăng nhập?)')
    try {
      return (await rpc(fn, { ...p, nguon: NGUON_APP, nguoi: ai })) as T
    } catch (e) { throw doiLoiGhi(e) }
  }

  return {
    /** Sửa một dòng sổ — chỉ gửi trường đổi. Gán mã cho dòng chờ duyệt = duyệt luôn. Dòng bị khoá khỏi bot ghi đè. */
    async suaDong(id: unknown, sua: Record<string, unknown>, lyDo?: string): Promise<{ doi: number; id: number }> {
      const r = await chay<{ doi: number; id: number }>('wh_sua_dong', { id: kiemId(id), sua: chuanHoaSua(sua), ly_do: (lyDo ?? '').trim() || undefined })
      return { doi: Number(r?.doi ?? 0), id: Number(r?.id) }
    },
    /** Huỷ một dòng (ghi sai / trùng) — không xoá, chỉ đánh dấu. Bắt buộc lý do. */
    async huyDong(id: unknown, lyDo: string): Promise<{ id: number }> {
      const ly = (lyDo ?? '').trim()
      if (!ly) throw new Error('Huỷ dòng cần ghi lý do')
      const r = await chay<{ id: number }>('wh_huy_dong', { id: kiemId(id), ly_do: ly })
      return { id: Number(r?.id) }
    },
    /** Duyệt dòng chờ: gán mã. `rawNorm` có → bot nhớ tên đó cho lần sau (wh_alias). */
    async duyetDong(id: unknown, ma: string, rawNorm?: string): Promise<{ id: number; ma: string }> {
      const m = (ma ?? '').trim().toUpperCase()
      if (!m) throw new Error('Chưa chọn mã')
      const r = await chay<{ id: number; ma: string }>('wh_duyet_dong', { id: kiemId(id), ma: m, raw_norm: (rawNorm ?? '').trim() || undefined })
      return { id: Number(r?.id), ma: String(r?.ma ?? m) }
    },
    /** Bỏ qua dòng chờ (không phải hàng kho). */
    async boQuaDong(id: unknown, lyDo?: string): Promise<{ id: number }> {
      const r = await chay<{ id: number }>('wh_bo_qua_dong', { id: kiemId(id), ly_do: (lyDo ?? '').trim() || undefined })
      return { id: Number(r?.id) }
    },
    /** Kiểm kê: số đếm thực tế → DB ghi dòng "Điều chỉnh" cho phần chênh, có hiệu lực ngay. Kim Giang: `luc` = giờ đếm xong (báo cáo VTP so theo giờ này). */
    async kiemKe(items: { internal_code: string; so_dem: unknown }[], kho = 'NX', luc?: string): Promise<KetQuaKiemKe[]> {
      const ds: MucKiemKe[] = chuanHoaKiemKe(items)
      if (kho === 'KG' && !luc?.includes('T')) throw new Error('Chọn cả ngày và giờ đếm xong')
      const r = await (kho === 'KG' ? chay<Record<string, unknown>[]>('wh_kiem_ke_kim_giang', { luc, items: ds }) : chay<Record<string, unknown>[]>('wh_kiem_ke', { kho, items: ds }))
      return (r ?? []).map((d) => ({ internal_code: String(d.internal_code), ton_truoc: Number(d.ton_truoc ?? 0), so_dem: Number(d.so_dem ?? 0),
        chenh: Number(d.chenh ?? 0), id: d.id == null ? null : Number(d.id) }))
    },
    /** Báo cáo tồn Viettel Post: phần chênh so với báo cáo trước → dòng Nhập / Xuất. `ghi` false = chỉ xem trước. */
    async capNhatBaoCao(kho: string, bc: BaoCaoVtp, ghi = false): Promise<KetQuaBaoCao> {
      const r = await chay<{ moc: boolean; truoc_luc: string | null; so_ma: number; dong: Record<string, unknown>[] }>('wh_cap_nhat_bao_cao', { kho, ...bc, ghi: ghi || undefined })
      return { moc: r.moc, truocLuc: r.truoc_luc, soMa: Number(r.so_ma), dong: (r.dong ?? []).map((d) => ({ sp: String(d.sp), ten: String(d.ten ?? ''), ma: (d.ma as string) ?? null,
        truoc: Number(d.truoc), sau: Number(d.sau), cach: d.cach as CachBaoCao, demLuc: (d.dem_luc as string) ?? null })) }
    },
  }
}
export type KhoGhi = ReturnType<typeof taoKhoGhi>

/** Nối DB thật (chỉ server) — cùng đường gọi với lớp đọc. */
export const khoGhi = (nguoi: string): KhoGhi => taoKhoGhi(rpcKho, { nguoi })

/**
 * Số liệu dashboard Tổng quan CSKH (thiết kế docs/rework/2026-12-17-thiet-ke-dashboard-tong-quan.md).
 *
 * Khối lỗi dùng ĐÚNG cách đếm của Báo cáo lỗi tab "Theo nhóm"/"Theo máy": đếm ticket, chỉ 4 nhóm chính, bỏ ticket
 * huỷ (người gọi lọc bằng `locBaoCao`). Bấm sang Báo cáo lỗi phải ra cùng số.
 */
import { laLoiChinh, NHOM_CHINH, theoMay, type CaBaoCao } from '@/lib/loi/baoCaoNhom'
import type { LoiDanhMuc } from '@/lib/loi/kieu'

/** Ca lỗi kèm trạng thái xử lý của dòng máy (`v_loi_ca.trang_thai`). */
export type CaDash = CaBaoCao & { trang_thai?: string | null }
export type GhiChuXuLy = { ticket_code: string; xu_ly: string | null; ngay: string | null }
export type LuotBaoTri = { due_date: string | null; completed_at: string | null; tinh_trang: string | null }

export const NHOM_DASH = NHOM_CHINH.map((n) => ({ code: n.code, ten: n.ten }))

const soTicket = (a: CaDash[]) => new Set(a.map((c) => c.ticket_code)).size
type Dong = { [k: string]: string | number }

/** Cột chồng "Lỗi theo mã máy": `top` máy nhiều ticket nhất, mỗi dòng { sku, <nhóm>: số ticket }. */
export function cotLoiTheoMay(ca: CaDash[], top = 10): Dong[] {
  return theoMay(ca, {}, NHOM_CHINH)
    .slice(0, top)
    .map((r) => ({ sku: r.sku, ...Object.fromEntries(NHOM_DASH.map((n) => [n.code, r.theoNhom[n.code] ?? 0])) }))
}

/** Cột chồng "Ticket lỗi mỗi tháng": mỗi tháng trong `thang`, số ticket theo nhóm chính. */
export function cotLoiTheoThang(ca: CaDash[], thang: string[]): Dong[] {
  const loi = ca.filter(laLoiChinh)
  return thang.map((t) => ({
    thang: t,
    ...Object.fromEntries(NHOM_DASH.map((n) => [n.code, soTicket(loi.filter((c) => c.thang === t && c.nhom === n.code))])),
  }))
}

export type DongMayHayLoi = {
  sku: string; tongTicket: number
  loiCode: string; loiTen: string; lan: number
  huong: string | null; huongDuyet: boolean
  daXuLy: number; ghiChu: string[]
}

/**
 * Bảng "Máy hay lỗi": mỗi máy một dòng = mã lỗi gặp nhiều nhất của máy đó, hướng xử lý chuẩn (danh mục lỗi, chính) và
 * số ca đã xử lý + ≤ 3 ghi chú xử lý gần nhất (số phụ). Nhiều ticket trước.
 */
export function mayHayLoi(
  ca: CaDash[], danhMuc: Pick<LoiDanhMuc, 'code' | 'huong_xu_ly' | 'huong_duyet'>[], ghiChu: GhiChuXuLy[],
): DongMayHayLoi[] {
  const dm = new Map(danhMuc.map((d) => [d.code, d]))
  const theoMayMa = new Map<string, CaDash[]>()
  for (const c of ca.filter(laLoiChinh)) theoMayMa.set(c.internal_code, [...(theoMayMa.get(c.internal_code) ?? []), c])
  return [...theoMayMa].map(([sku, r]) => {
    const theoLoi = new Map<string, CaDash[]>()
    for (const c of r) theoLoi.set(c.loi_code, [...(theoLoi.get(c.loi_code) ?? []), c])
    const [loiCode, nhom] = [...theoLoi].sort((a, b) => soTicket(b[1]) - soTicket(a[1]) || a[1][0].loi_ten.localeCompare(b[1][0].loi_ten))[0]
    const ve = new Set(nhom.map((c) => c.ticket_code))
    const d = dm.get(loiCode)
    const huong = d?.huong_xu_ly?.trim() || null
    return {
      sku, tongTicket: soTicket(r),
      loiCode, loiTen: nhom[0].loi_ten, lan: ve.size,
      huong, huongDuyet: !!huong && !!d?.huong_duyet,
      daXuLy: new Set(nhom.filter((c) => c.trang_thai === 'da_xu_ly').map((c) => c.ticket_code)).size,
      ghiChu: ghiChu
        .filter((g) => ve.has(g.ticket_code) && g.xu_ly?.trim())
        .sort((a, b) => (b.ngay ?? '').localeCompare(a.ngay ?? ''))
        .slice(0, 3)
        .map((g) => g.xu_ly!.trim()),
    }
  }).sort((a, b) => b.tongTicket - a.tongTicket || a.sku.localeCompare(b.sku))
}

/** Cột chồng "Bảo trì mỗi tháng" theo tháng HẸN: đã làm · quá hạn · chưa tới hạn. */
export function cotBaoTri(luot: LuotBaoTri[], thang: string[]): Dong[] {
  return thang.map((t) => {
    const r = luot.filter((l) => l.due_date?.slice(0, 7) === t)
    const daLam = r.filter((l) => l.completed_at).length
    const quaHan = r.filter((l) => !l.completed_at && l.tinh_trang === 'QUÁ HẠN').length
    return { thang: t, daLam, quaHan, chuaToi: r.length - daLam - quaHan }
  })
}

/** Cột "Máy lắp mới mỗi tháng" theo ngày lắp. */
export function cotLapMay(may: { install_date: string | null }[], thang: string[]): Dong[] {
  const dem = new Map<string, number>()
  for (const m of may) if (m.install_date) dem.set(m.install_date.slice(0, 7), (dem.get(m.install_date.slice(0, 7)) ?? 0) + 1)
  return thang.map((t) => ({ thang: t, so: dem.get(t) ?? 0 }))
}

/** "2026-03" → "T3/26" (nhãn trục). */
export const nhanThang = (t: string) => `T${Number(t.slice(5, 7))}/${t.slice(2, 4)}`

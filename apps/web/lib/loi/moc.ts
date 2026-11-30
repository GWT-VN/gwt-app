// Dòng thời gian lần lỗi (MD `customer_care.report_entries`, phương án A CEO duyệt 30/11): mỗi sự kiện của một lần lỗi là
// MỘT mốc "ai · làm gì · lúc nào". Luật thuần dùng chung server / client — chuyển từ prototype dong-thoi-gian-loi.
import type { TrangThaiLanMd } from '@/lib/loi/lanLoi'

export type VaiMoc = 'khach' | 'cskh' | 'kt'
/** `gop_*` = dữ liệu cũ (ô customer_said / handling của lần lỗi, chưa tách mốc) — không ghi vào report_entries. */
export type KieuMoc = 'khach_bao' | 'xu_ly' | 'viec' | 'gop_khach' | 'gop_xu_ly'
export type MocLoi = {
  id: string
  /** Số lần (report_no). */
  lan: number
  reportId: string
  kieu: KieuMoc
  vai: VaiMoc
  /** Tên người làm (staff); null = khách / chưa rõ người. */
  nguoi: string | null
  noiDung: string
  /** ISO có múi giờ; mốc gộp = ngày 'YYYY-MM-DD' (không có giờ). */
  luc: string
  /** Việc tiếp: lúc tick xong. */
  xongLuc: string | null
}
/** Một lần lỗi trên trục. `id` null = lần 1 của ticket chưa có dòng ở MD (tạo khi ghi mốc đầu). `status` (MD) chỉ dùng cho
 *  luật đóng — 'khong_loi' không cần xử lý; UI không hiện trạng thái từng lần. */
export type LanMoc = { id: string | null; so: number; status?: TrangThaiLanMd }

export const VAI_MOC: Record<VaiMoc, string> = { khach: 'Khách', cskh: 'CSKH', kt: 'KT' }
export const laGop = (x: Pick<MocLoi, 'kieu'>) => x.kieu === 'gop_khach' || x.kieu === 'gop_xu_ly'
/** Giờ đặt mốc lên dòng: Việc tiếp đã xong nằm ở lúc tick xong. */
export const lucMoc = (x: Pick<MocLoi, 'luc' | 'xongLuc'>) => x.xongLuc ?? x.luc

/** Lần mới → cũ (trục dọc: lần lớn nhất trên cùng). */
export const lanMoiTruoc = <T extends { so: number }>(lan: readonly T[]) => [...lan].sort((a, b) => b.so - a.so)

/** Mốc hiện trên dòng của một lần (Việc tiếp chỉ hiện khi đã xong), cũ → mới. Sort ổn định: cùng giờ giữ thứ tự vào. */
export const mocCuaLan = (moc: readonly MocLoi[], so: number) =>
  moc.filter((x) => x.lan === so && (x.kieu !== 'viec' || x.xongLuc)).sort((a, b) => Date.parse(lucMoc(a)) - Date.parse(lucMoc(b)))

export const viecMo = (moc: readonly MocLoi[]) => moc.filter((x) => x.kieu === 'viec' && !x.xongLuc)

/**
 * Luật đóng — khớp set_ticket_status MD (20261130115846): ticket phải có ≥ 1 lần; mỗi lần (trừ 'khong_loi') có ≥ 1 mốc của
 * CSKH/KT — handling cũ (mốc gộp), mốc xu_ly, hoặc Việc tiếp đã xong. null = đóng được.
 */
export function lyDoChuaDong(lan: readonly LanMoc[], moc: readonly MocLoi[]): string | null {
  if (!lan.length) return 'Chưa có lần lỗi nào ghi xử lý.'
  for (const l of [...lan].sort((a, b) => a.so - b.so)) {
    if (l.status === 'khong_loi') continue
    if (!mocCuaLan(moc, l.so).some((x) => x.vai !== 'khach')) return `Lần ${l.so} chưa có mốc xử lý của CSKH/KT.`
  }
  return null
}

type LanCu = { id: string; report_no: number; reported_on: string | null; created_at: string; customer_said: string | null; handling: string | null }
/** Dữ liệu cũ của một lần → tối đa 2 mốc gộp (khách báo · xử lý), cùng ngày khách báo (không có → ngày tạo lần). */
export function mocGop(r: LanCu): MocLoi[] {
  const luc = r.reported_on ?? r.created_at
  const ra: MocLoi[] = []
  const them = (kieu: 'gop_khach' | 'gop_xu_ly', chu: string | null) => {
    if (chu?.trim()) ra.push({ id: `${kieu}-${r.id}`, lan: r.report_no, reportId: r.id, kieu, vai: kieu === 'gop_khach' ? 'khach' : 'cskh', nguoi: null, noiDung: chu, luc, xongLuc: null })
  }
  them('gop_khach', r.customer_said)
  them('gop_xu_ly', r.handling)
  return ra
}

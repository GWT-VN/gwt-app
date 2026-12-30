// Báo cáo lỗi theo nhóm (18/11/2026, chị Trang + CEO): nhóm → máy (SKU) → ticket; máy → nhóm → serial.
// Hàm thuần trên các dòng v_loi_ca (mỗi dòng = 1 máy trong 1 ticket).
// Nhóm lấy từ issue_group (đang dùng, trừ "Không phải lỗi") — trưởng CS tự thêm / sửa ở Danh mục lỗi (03/12/2026; trước là 4 nhóm ghi cứng).
import type { DongCa } from './tanSuat'
import { NHOM_HE_THONG } from './nhomLoi'

export type CaBaoCao = DongCa & { state: string }
/** Một nhóm lỗi chính hiện trên báo cáo, theo thứ tự hiển thị. */
export type NhomBaoCao = { code: string; ten: string; mo: string }

export const KHONG_PHAI_LOI = NHOM_HE_THONG
/** Dòng máy chưa ghi mã (view v_loi_ca). */
export const CHUA_RO_MA = '(chưa rõ)'
// ponytail: Tổng quan (lib/tong-quan) còn 4 nhóm ghi cứng vì dashboard đang hoãn. Nhóm trưởng CS tự thêm chưa hiện ở đó; khi làm lại
// dashboard thì truyền nhóm từ nhomLoiChon() như Báo cáo lỗi rồi xoá hai hằng này.
export const NHOM_CHINH: readonly NhomBaoCao[] = [
  { code: 'MAIN', ten: 'Main', mo: '' }, { code: 'RO-RI-NUOC', ten: 'Rò rỉ nước', mo: '' },
  { code: 'CHAT-LUONG-NUOC', ten: 'Chất lượng nước', mo: '' }, { code: 'APP', ten: 'App', mo: '' },
]
export const laLoiChinh = (c: Pick<CaBaoCao, 'nhom'>) => NHOM_CHINH.some((n) => n.code === c.nhom)

const tapChinh = (nhom: readonly NhomBaoCao[]) => new Set(nhom.map((n) => n.code))
export const tenNhom = (code: string, nhom: readonly NhomBaoCao[]) => nhom.find((n) => n.code === code)?.ten ?? code

/** Khoảng tháng (YYYY-MM, gồm 2 đầu); ticket đã huỷ bỏ trừ khi gomHuy. */
export function locBaoCao<T extends CaBaoCao>(ca: T[], f: { tu: string; den: string; gomHuy?: boolean }): T[] {
  return ca.filter((c) => c.thang >= f.tu && c.thang <= f.den && (f.gomHuy || c.state !== 'Cancel'))
}

const soMay = (a: CaBaoCao[]) => new Set(a.filter((c) => c.may).map((c) => c.may)).size
const soTicket = (a: CaBaoCao[]) => new Set(a.map((c) => c.ticket_code)).size
const soMo = (a: CaBaoCao[]) => new Set(a.filter((c) => c.state === 'Open').map((c) => c.ticket_code)).size
function gom<T>(a: T[], k: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>()
  for (const x of a) m.set(k(x), [...(m.get(k(x)) ?? []), x])
  return m
}
const conCua = (a: CaBaoCao[]) => [...gom(a, (c) => c.loi_ten)].map(([ten, r]) => ({ ten, so: soTicket(r) })).sort((x, y) => y.so - x.so)

export type TomTatNhom = { code: string; ten: string; mo: string; ticket: number; may: number; dangMo: number; con: { ten: string; so: number }[] }

/** Mỗi nhóm chính một ô (luôn đủ, theo thứ tự `nhom`) + số ticket "không phải lỗi" / chưa phân loại. */
export function tomTatNhom(ca: CaBaoCao[], nhom: readonly NhomBaoCao[]): { nhom: TomTatNhom[]; khongPhaiLoi: number; chuaPhanLoai: number } {
  const chinh = tapChinh(nhom)
  return {
    nhom: nhom.map((n) => {
      const a = ca.filter((c) => c.nhom === n.code)
      return { code: n.code, ten: n.ten, mo: n.mo, ticket: soTicket(a), may: soMay(a), dangMo: soMo(a), con: conCua(a) }
    }),
    khongPhaiLoi: soTicket(ca.filter((c) => c.nhom === KHONG_PHAI_LOI)),
    chuaPhanLoai: soTicket(ca.filter((c) => !c.nhom || (!chinh.has(c.nhom) && c.nhom !== KHONG_PHAI_LOI))),
  }
}

/** Số ticket thuộc một nhóm chính (dòng phụ đề báo cáo). */
export const soTicketLoi = (ca: CaBaoCao[], nhom: readonly NhomBaoCao[]) => {
  const chinh = tapChinh(nhom)
  return soTicket(ca.filter((c) => c.nhom != null && chinh.has(c.nhom)))
}

/** Các máy (SKU) trong một nhóm, nhiều ticket trước. */
export function theoSku(ca: CaBaoCao[]) {
  return [...gom(ca, (c) => c.internal_code)]
    .map(([sku, r]) => ({ sku, ticket: soTicket(r), may: soMay(r), dangMo: soMo(r), con: conCua(r) }))
    .sort((x, y) => y.ticket - x.ticket || x.sku.localeCompare(y.sku))
}

/** Máy nhiều ticket nhất cho câu tiêu đề; đồng hạng (hoặc nhất là dòng chưa rõ mã) → null, tiêu đề không kết luận. `rows` đã sắp giảm dần. */
export function mayDungDau<T extends { sku: string; ticket: number }>(rows: T[]): T | null {
  const r = rows.filter((x) => x.sku !== CHUA_RO_MA)
  return r[0] && r[0].ticket > (r[1]?.ticket ?? 0) ? r[0] : null
}

/** Bảng máy: máy đang chạy, máy từng lỗi, tỷ lệ, ticket, theo nhóm — chỉ lỗi thuộc các nhóm chính. */
export function theoMay(ca: CaBaoCao[], dangChay: Record<string, number>, nhom: readonly NhomBaoCao[]) {
  const chinh = tapChinh(nhom)
  const loi = ca.filter((c) => c.nhom != null && chinh.has(c.nhom))
  return [...gom(loi, (c) => c.internal_code)]
    .map(([sku, r]) => {
      const chay = dangChay[sku] ?? 0
      const mayLoi = soMay(r)
      const theoNhom: Record<string, number> = {}
      for (const [n, x] of gom(r, (c) => c.nhom!)) theoNhom[n] = soTicket(x)
      return { sku, dangChay: chay, mayLoi, tyLe: chay ? mayLoi / chay : null, ticket: soTicket(r), dangMo: soMo(r), theoNhom }
    })
    .sort((x, y) => y.ticket - x.ticket || x.sku.localeCompare(y.sku))
}

/** Serial trong (máy × nhóm): số lần báo, các ticket (mới nhất trước), trạng thái lần mới nhất. */
export function theoSerial(ca: CaBaoCao[]) {
  return [...gom(ca, (c) => c.may ?? '')]
    .map(([serial, r]) => {
      const s = [...r].sort((x, y) => y.ngay_bao.localeCompare(x.ngay_bao))
      return {
        serial: serial || null, lan: soTicket(r), ticket: [...new Set(s.map((c) => c.ticket_code))],
        loi: [...new Set(s.map((c) => c.loi_ten))], moiNhat: { state: s[0].state, ngay: s[0].ngay_bao },
      }
    })
    .sort((x, y) => y.lan - x.lan || y.moiNhat.ngay.localeCompare(x.moiNhat.ngay))
}

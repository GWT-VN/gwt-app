// Nhóm lỗi lớn (issue_group: Main, Rò rỉ nước…) — trưởng CS tự thêm / sửa / ngừng / xoá (yêu cầu CSKH 03/12/2026).
// Hàm thuần, dùng được ở client. Rào quyền + đếm chỗ dùng ở server (app/ticket/loi-actions.ts).
import { boDau } from '../../bang/timkiem'

/** Nhóm "Không phải lỗi": báo cáo lỗi tách riêng nó ra → không xoá / ngừng dùng được. */
export const NHOM_HE_THONG = 'KHONG-PHAI-LOI'

/**
 * issue_group.mau_mo_ta bắt buộc (regex của cách nhận diện cũ, view v_ticket_issue). Nhóm tạo từ app không nhận diện
 * bằng regex → dùng mẫu không khớp văn bản nào: '$^' chỉ khớp chuỗi rỗng, còn văn bản ticket luôn có ít nhất một dấu cách.
 */
export const MAU_KHONG_KHOP = '$^'

const MA = /^[A-Z0-9][A-Z0-9-]{1,39}$/
const TEN_TOI_DA = 120, MO_TA_TOI_DA = 500

export function maNhomTuTen(ten: string): string {
  return boDau(ten).toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+/, '').slice(0, 40).replace(/-+$/, '')
}

export type NhomInput = { code?: string | null; ten: string; mo_ta?: string | null; thu_tu?: number | string | null }
export type NhomSach = { code: string; ten: string; mo_ta: string | null; thu_tu: number }

/** Có code = sửa nhóm đang có (giữ mã); không có = nhóm mới, mã sinh từ tên. */
export function lamSachNhom(x: NhomInput): { ok: true; row: NhomSach } | { ok: false; error: string } {
  const ten = String(x?.ten ?? '').trim().replace(/\s+/g, ' ')
  if (!ten) return { ok: false, error: 'Thiếu tên nhóm.' }
  if (ten.length > TEN_TOI_DA) return { ok: false, error: `Tên nhóm tối đa ${TEN_TOI_DA} ký tự.` }
  const moTa = String(x?.mo_ta ?? '').trim()
  if (moTa.length > MO_TA_TOI_DA) return { ok: false, error: `Mô tả tối đa ${MO_TA_TOI_DA} ký tự.` }
  const code = x?.code ? String(x.code) : maNhomTuTen(ten)
  if (!MA.test(code)) return { ok: false, error: x?.code ? 'Mã nhóm không hợp lệ.' : 'Tên nhóm cần có chữ hoặc số.' }
  const thuTuGoc = x?.thu_tu ?? ''
  const thuTu = thuTuGoc === '' ? 100 : Number(thuTuGoc)
  if (!Number.isInteger(thuTu) || thuTu < 0 || thuTu > 9999) return { ok: false, error: 'Thứ tự là số nguyên 0–9999.' }
  return { ok: true, row: { code, ten, mo_ta: moTa || null, thu_tu: thuTu } }
}

/** Lý do KHÔNG được xoá / ngừng dùng nhóm (null = được). CSKH chốt 03/12: còn thứ trỏ tới thì bắt chuyển trước. */
export function lyDoChanBo(code: string, soMaLoi: number, soGanTay: number): string | null {
  if (code === NHOM_HE_THONG) return 'Nhóm "Không phải lỗi" là nhóm hệ thống, không xoá / ngừng dùng được.'
  if (soMaLoi > 0) return `Còn ${soMaLoi} mã lỗi thuộc nhóm này — chuyển các mã đó sang nhóm khác (bảng Danh mục lỗi bên dưới) trước.`
  if (soGanTay > 0) return `Còn ${soGanTay} ticket được gán tay vào nhóm này (cách cũ) — chưa xoá / ngừng được, báo IT xử lý.`
  return null
}

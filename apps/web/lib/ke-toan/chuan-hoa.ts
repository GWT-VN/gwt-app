/**
 * Chuẩn hoá chuỗi cho khu Kế toán (giữ đúng kết quả của tool Python cũ).
 * Giữ đúng hai biến thể vì luật & lịch sử được chuẩn hoá bằng hai hàm khác nhau:
 *   norm() → luật NCC/từ khoá (đ→d)      sd() → tên hàng/catalog (giữ đ)
 */
function boDauNFD(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '')
}

function gop(s: string): string {
  return s.replace(/\s+/g, ' ').trim()
}

export function norm(s: unknown): string {
  const t = boDauNFD(String(s ?? '').toLowerCase()).replace(/đ/g, 'd').replace(/Đ/g, 'D')
  return gop(t)
}

/** Mẫu của luật đặt trên app: cả tên bên bán, hoặc 3 từ đầu của tên hàng. Màn hỏi lại và server lưu cùng gọi hàm này. */
export type LoaiLuatApp = 'supplier' | 'keyword'
export const mauLuat = (kind: LoaiLuatApp, d: { ten_ban: string | null; ten_hang: string | null }) =>
  kind === 'supplier' ? norm(d.ten_ban) : norm(d.ten_hang).split(' ').slice(0, 3).join(' ')

export function sd(s: unknown): string {
  return gop(boDauNFD(String(s ?? '')).toLowerCase())
}

export function hard(s: unknown): string {
  return sd(s).replace(/[^a-z0-9]/g, '')
}

export function boNgoac(s: string): string {
  return s.replace(/\(.*?\)/g, '').trim()
}

export function boTuNgoac(s: string): string {
  return s.replace(/\([\s\S]*$/, '').trim()
}

import { sd } from './chuan-hoa'
import type { DongTho } from './nexia'

export type Huong = 'vao' | 'ra'

const khoaTuNhien = (huong: Huong, kyHieu: string, soHd: string, tenHang: string, thanhTien: number) =>
  [huong, kyHieu.trim(), soHd.trim(), sd(tenHang), String(Math.round(thanhTien))].join('|')

/** line_key = sha1(khoá tự nhiên | lần xuất hiện). KHÔNG đổi công thức: dòng đã nằm trong DB mang khoá này. */
export async function khoaDong(huong: Huong, kyHieu: string, soHd: string, tenHang: string, thanhTien: number, lan = 0): Promise<string> {
  const chuoi = `${khoaTuNhien(huong, kyHieu, soHd, tenHang, thanhTien)}|${lan}`
  const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(chuoi))
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Khoá cho mọi dòng của một tab, theo thứ tự trong tệp. Hoá đơn nhà hàng có thể ghi cùng một món nhiều dòng giống hệt nhau
 * → đếm lần xuất hiện để mỗi dòng một khoá; nhập lại đúng tệp đó thì ra đúng các khoá cũ.
 */
export function ganKhoaDong(dong: DongTho[], huong: Huong): Promise<string[]> {
  const dem = new Map<string, number>()
  return Promise.all(dong.map(({ truong: t }) => {
    const k = khoaTuNhien(huong, t.kyHieu, t.soHd, t.tenHang, t.thanhTien), lan = dem.get(k) ?? 0
    dem.set(k, lan + 1)
    return khoaDong(huong, t.kyHieu, t.soHd, t.tenHang, t.thanhTien, lan)
  }))
}

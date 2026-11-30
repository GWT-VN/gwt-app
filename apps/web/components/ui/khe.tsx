import type { ReactNode } from 'react'

/**
 * Khe — bọc một phần tử JSX nhận qua PROP (thường do Server Component tạo: nút xuất Excel, thanh đã chọn, nút chính…) khi
 * nó đứng CẠNH con khác trong JSX của component client. React 19.2 (dev) kiểm key cả phần tử RSC nằm trong mảng con tĩnh
 * và báo "Each child in a list should have a unique key prop … It was passed a child from <Trang>" (đo 30/11: BangMay,
 * BangKhach, BangKhachDon, BangSerial, DataViewToolbar). Bọc vào Khe → phần tử RSC là con DUY NHẤT của Khe, không còn
 * nằm trong mảng; không thêm DOM.
 */
export function Khe({ children }: { children?: ReactNode }) {
  return <>{children}</>
}

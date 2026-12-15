import { redirect } from 'next/navigation'
import { URL_TAB_KHACH } from '@/app/khach-hang/truong-khach'

/** "Khách cần dọn" đã gom thành một tab của bảng Khách hàng (CEO 15/12 — docs/rework/2026-12-15-de-xuat-menu-cskh-quy-ve-khach.md). */
export default function Page() {
  redirect(URL_TAB_KHACH.canDon)
}

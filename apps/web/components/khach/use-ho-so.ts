'use client'

// Hồ sơ khách đọc phía client — một lần mỗi khách, dùng chung giữa các panel/tab (ticket, danh sách khách).
// - `useHoSoKhach` (docHoSoKhach): phần lõi cho các tab của chi tiết ticket.
// - `useHoSoDayDu` (docHoSoDayDu): ĐỦ như trang khách (đơn hàng, insight, dòng lỗi, quyền) cho panel Xem nhanh khách.
// ponytail: bộ đệm cả phiên trang (không hết hạn) — ghi ở panel gọi `quenHoSo` / `lamMoiHoSo`; sửa khách ở nơi khác thì F5.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { docHoSoDayDu, docHoSoKhach } from '@/app/khach/ho-so-actions'
import type { HoSoDayDu } from '@/app/khach/[id]/ho-so-day-du'
import { docHoSoSales } from '@/app/sales/khach/ho-so-actions'
import type { HoSoKhachSales } from '@/app/sales/khach/ho-so-sales'
import type { HoSoNguon } from './ho-so-nguon'

const dem = new Map<string, Promise<HoSoNguon | null>>()
const demDu = new Map<string, Promise<HoSoDayDu | null>>()
const demSales = new Map<string, Promise<HoSoKhachSales | null>>()
export const quenHoSo = (id: string) => dem.delete(id)

// Phiên bản bộ đệm: thao tác ghi (huỷ máy, thay lõi…) gọi `lamMoiHoSo` → mọi panel đang mở đọc lại.
let phienBan = 0
const nghe = new Set<() => void>()
export function lamMoiHoSo() {
  dem.clear()
  demDu.clear()
  demSales.clear()
  phienBan++
  nghe.forEach((f) => f())
}
const dangKy = (f: () => void) => {
  nghe.add(f)
  return () => void nghe.delete(f)
}

function useDoc<T>(id: string | null, kho: Map<string, Promise<T | null>>, doc: (id: string) => Promise<T | null>): T | null | undefined {
  const pb = useSyncExternalStore(dangKy, () => phienBan, () => 0)
  const [kq, setKq] = useState<{ id: string; hs: T | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let huy = false
    let p = kho.get(id)
    if (!p) {
      p = doc(id)
      kho.set(id, p)
      p.catch(() => kho.delete(id))
    }
    p.then(
      (hs) => !huy && setKq({ id, hs }),
      () => !huy && setKq({ id, hs: null }),
    )
    return () => {
      huy = true
    }
  }, [id, pb, kho, doc])
  if (!id) return null
  // Đang đọc lại sau `lamMoiHoSo` → giữ bản cũ tới khi bản mới về (không nháy khung chờ).
  return kq?.id === id ? kq.hs : undefined
}

/** `undefined` = đang tải · `null` = không có / không đọc được (thiếu quyền). `id` null → null. */
export const useHoSoKhach = (id: string | null) => useDoc(id, dem, docHoSoKhach)
export const useHoSoDayDu = (id: string | null) => useDoc(id, demDu, docHoSoDayDu)
/** Khách khu Sales, theo mã Sales. */
export const useHoSoSales = (code: string | null) => useDoc(code, demSales, docHoSoSales)

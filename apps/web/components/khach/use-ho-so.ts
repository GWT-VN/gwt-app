'use client'

// Hồ sơ khách đọc phía client (`docHoSoKhach`) — một lần mỗi khách, dùng chung giữa các panel/tab (ticket, danh sách khách).
// ponytail: bộ đệm cả phiên trang (không hết hạn) — ghi chú gõ ở panel gọi `quenHoSo`; sửa khách ở nơi khác thì F5.
import { useEffect, useState } from 'react'
import { docHoSoKhach } from '@/app/khach/ho-so-actions'
import type { HoSoNguon } from './ho-so-nguon'

const dem = new Map<string, Promise<HoSoNguon | null>>()
export const quenHoSo = (id: string) => dem.delete(id)

/** `undefined` = đang tải · `null` = không có / không đọc được (thiếu quyền). `id` null → null. */
export function useHoSoKhach(id: string | null): HoSoNguon | null | undefined {
  const [kq, setKq] = useState<{ id: string; hs: HoSoNguon | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let huy = false
    let p = dem.get(id)
    if (!p) {
      p = docHoSoKhach(id)
      dem.set(id, p)
      p.catch(() => quenHoSo(id))
    }
    p.then(
      (hs) => !huy && setKq({ id, hs }),
      () => !huy && setKq({ id, hs: null }),
    )
    return () => {
      huy = true
    }
  }, [id])
  if (!id) return null
  return kq?.id === id ? kq.hs : undefined
}

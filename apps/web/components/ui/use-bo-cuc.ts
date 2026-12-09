'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import type { DangXem } from './data-view-styles'
import type { CotDanhSach } from './list-view'
import type { CotBang } from './use-cot-bang'

/**
 * Dạng xem chung cho MỌI bảng danh sách (CEO 09/12 "mặc định có các chế độ view để chọn"): Danh sách · Danh sách trơn
 * (ListView) · Bảng. Kanban chỉ ở màn có trường nhóm (trạng thái) — /ticket, Việc tự khai. Mặc định Bảng (như trước).
 * Ghi ở `?bo_cuc=` như /ticket (link chia sẻ giữ dạng xem).
 */
export const XEM_BANG = ['danh-sach', 'tron', 'bang'] as const satisfies readonly DangXem[]

export function useBoCuc() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const dangXem: DangXem = XEM_BANG.find((x) => x === sp.get('bo_cuc')) ?? 'bang'
  const onDoiXem = (v: DangXem) => {
    const p = new URLSearchParams(sp.toString())
    if (v === 'bang') p.delete('bo_cuc')
    else p.set('bo_cuc', v)
    router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
  }
  /** Rải vào `DataViewToolbar` + `CaiDatHienThi`. */
  return { dangXem, xem: { dangXem, onDoiXem, dangXemCo: XEM_BANG } }
}

/**
 * Cột của dạng Danh sách / Trơn = ĐÚNG các cột bảng đang hiện, cùng thứ tự (CEO 09/12: đổi dạng xem không được rơi cột
 * nào, vd Trạng thái). Bộ cột rút gọn `cotDs` của màn chỉ dùng khi khung hẹp (< 640, điện thoại).
 */
export function cotDsTuBang<T>(hien: CotBang[], o: (r: T, id: string) => ReactNode): CotDanhSach<T>[] {
  return hien.map((c) => ({
    id: c.id,
    ten: c.ten,
    rong: c.chinh ? 'minmax(0,2fr)' : 'minmax(0,1fr)',
    phai: c.phai,
    chinh: c.chinh,
    o: (r: T) => o(r, c.id),
  }))
}

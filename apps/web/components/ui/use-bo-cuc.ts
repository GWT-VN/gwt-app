'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import type { DangXem } from './data-view-styles'
import type { CotDanhSach } from './list-view'
import type { CotBang } from './use-cot-bang'

/**
 * Dạng xem chung cho MỌI bảng danh sách — ĐÚNG như Ticket (CEO 09/12 "các phần khác phải theo những phần đã chốt ở ticket
 * với KH"): Danh sách (mặc định) = bảng kẻ ngang · Gọn / Trơn = ListView với bộ cột gọn của màn (`cotDs`) · Bảng = bảng kẻ
 * đủ ô (`TableWrap luoi`). Kanban chỉ ở màn có trường nhóm (Ticket, Việc). Ghi ở `?bo_cuc=` như /ticket.
 */
export const XEM_BANG = ['danh-sach', 'gon', 'tron', 'bang'] as const satisfies readonly DangXem[]

export function useBoCuc() {
  const sp = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const dangXem: DangXem = XEM_BANG.find((x) => x === sp.get('bo_cuc')) ?? 'danh-sach'
  const onDoiXem = (v: DangXem) => {
    const p = new URLSearchParams(sp.toString())
    if (v === 'danh-sach') p.delete('bo_cuc')
    else p.set('bo_cuc', v)
    router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
  }
  /** `laBang` = Danh sách / Bảng vẽ bằng Table; `luoi` = Bảng (kẻ đủ ô); còn lại (Gọn / Trơn) = ListView. `xem` rải vào
   *  `DataViewToolbar` + `CaiDatHienThi`. */
  return {
    dangXem,
    laBang: dangXem === 'danh-sach' || dangXem === 'bang',
    luoi: dangXem === 'bang',
    xem: { dangXem, onDoiXem, dangXemCo: XEM_BANG },
  }
}

/**
 * Cột ListView suy từ cột bảng đang hiện — chỉ cho màn CHƯA khai bộ cột gọn `cotDs` (Gọn / Trơn / khung hẹp).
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

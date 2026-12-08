'use client'

// Bản ghi đang mở ở panel Xem nhanh của một bảng (khuôn 08/12 A3, docs/rework/2026-12-08-khuon-bang-panel.md): URL `?xem=<khoá>`
// (chép link mở lại đúng bản ghi) + tab của thẻ `?xem_tab=`. Bản tạm trên màn có hiệu lực ngay, URL ghi chạy nền
// (router.replace chậm ở dev — như panel ticket). Đóng thẻ → bỏ tab; lật / mở bản ghi khác → giữ tab. Không đụng `trang`.
import { useRef, useState, useSyncExternalStore, type MouseEvent } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ghiDsVuaMo } from '@/components/khung/DuongVe'

export type XemNhanhState<T> = ReturnType<typeof useXemNhanh<T>>

// CÔNG TẮC chế độ Xem nhanh (CEO 08/12 "mặc định sẽ ko hiện thẻ xem nhanh, khi active thì nó sẽ hiện" — chọn cách công tắc): tắt
// (mặc định) → bấm tên bản ghi sang trang chi tiết; bật (nút ⊟ của thanh công cụ) → bấm tên mở panel. Nhớ lựa chọn
// (localStorage, chung mọi bảng). Bảng không có trang chi tiết → bấm tên vẫn mở panel (chỉ còn cách đó để xem).
const KHOA_CHE_DO = 'gwt:xem-nhanh'
const ngheCheDo = new Set<() => void>()
const docCheDo = () => {
  try {
    return localStorage.getItem(KHOA_CHE_DO) === '1'
  } catch {
    return false
  }
}
const dangKyCheDo = (f: () => void) => {
  ngheCheDo.add(f)
  window.addEventListener('storage', f)
  return () => {
    ngheCheDo.delete(f)
    window.removeEventListener('storage', f)
  }
}
export function useCheDoXemNhanh() {
  const bat = useSyncExternalStore(dangKyCheDo, docCheDo, () => false)
  const dat = (v: boolean) => {
    try {
      localStorage.setItem(KHOA_CHE_DO, v ? '1' : '0')
    } catch {}
    ngheCheDo.forEach((f) => f())
  }
  return [bat, dat] as const
}

/** Trang chi tiết + tên của một dòng (khung bảng đăng ký — `KhungXemNhanh`); undefined = bảng không có trang chi tiết. */
export type TrangDong<T> = (r: T) => { href: string; ten: string } | undefined

export function useXemNhanh<T>(dong: readonly T[], khoa: (r: T) => string, tabMacDinh = '') {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const [tam, setTam] = useState<{ xem: string | null; tab: string | null } | null>(null)
  const xemUrl = sp.get('xem')
  const tabUrl = sp.get('xem_tab')
  // Bản tạm hết hạn khi URL đã bắt kịp.
  const daKip = tam && tam.xem === xemUrl && (tam.tab ?? null) === tabUrl
  const xem = tam && !daKip ? tam.xem : xemUrl
  const tab = (tam && !daKip ? tam.tab : tabUrl) ?? tabMacDinh
  const ghi = (xemMoi: string | null, tabMoi: string | null) => {
    setTam({ xem: xemMoi, tab: tabMoi })
    const p = new URLSearchParams(sp.toString())
    for (const [k, v] of [['xem', xemMoi], ['xem_tab', tabMoi]] as const) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    const q = p.toString()
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false })
  }
  const i = xem ? dong.findIndex((r) => khoa(r) === xem) : -1
  const [cheDo, datCheDo] = useCheDoXemNhanh()
  const trangDong = useRef<TrangDong<T> | null>(null)
  const mo = (k: string | null) => {
    // Công tắc tắt → sang trang chi tiết (ghi các dòng làm "danh sách vừa mở" cho cột mục lục bên lề trang).
    const r = k && !cheDo ? dong.find((x) => khoa(x) === k) : undefined
    const trang = r && trangDong.current?.(r)
    if (trang) {
      ghiDsVuaMo(dong.flatMap((x) => trangDong.current?.(x) ?? []))
      router.push(trang.href)
      return
    }
    ghi(k, k ? (tab === tabMacDinh ? null : tab) : null)
  }
  return {
    /** Công tắc chế độ Xem nhanh — nút ⊟ của thanh công cụ (`xemNhanh` / `onXemNhanh`). */
    cheDo,
    /** Bật → mở dòng đầu ở panel; tắt → đóng panel. */
    doiCheDo: (bat: boolean) => {
      datCheDo(bat)
      ghi(bat && dong[0] ? khoa(dong[0]) : null, null)
    },
    /** Khung bảng gán: trang chi tiết của dòng (để `mo` sang trang khi công tắc tắt). */
    datTrangDong: (f: TrangDong<T>) => {
      trangDong.current = f
    },
    /** Các dòng của bảng (thứ tự đang hiện). */
    dong,
    /** Bản ghi đang mở (null = thẻ đóng / bản ghi không còn trong trang). */
    ban: i >= 0 ? dong[i] : null,
    xem,
    mo,
    tab,
    doiTab: (v: string) => ghi(xem, v === tabMacDinh ? null : v),
    truoc: i > 0 ? () => mo(khoa(dong[i - 1])) : undefined,
    sau: i >= 0 && i < dong.length - 1 ? () => mo(khoa(dong[i + 1])) : undefined,
  }
}

/**
 * Ô CHÍNH của bảng có link sang trang chi tiết (khung dùng chung — màn tự vẽ `<Link>`): bấm thường → mở panel thay vì sang
 * trang; Ctrl/⌘/Shift/chuột giữa vẫn mở trang như link (học Notion). Gắn `onClickCapture` ở ô: chặn trước Link của màn.
 * ponytail: link trong ô chính vẫn là `<a>` (đọc màn hình nghe "liên kết") dù bấm mở panel — đổi khi màn chuyển sang nút.
 */
export const bamMoPanel = (mo: () => void) => (e: MouseEvent) => {
  if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  if (!(e.target as Element).closest('a')) return
  e.preventDefault()
  e.stopPropagation()
  mo()
}

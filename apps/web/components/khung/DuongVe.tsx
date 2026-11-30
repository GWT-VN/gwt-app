'use client'

import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import type { Icon } from '@phosphor-icons/react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbPageButton,
} from '@/components/ui/breadcrumb'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { KhuBanDo } from '@/lib/khung/ban-do-menu'
import { buocDi, capCua, docDauVet, dsCungDanhSach, type BanGhi, type Trang } from './duong-ve'
import { ICON_MUC } from './icon-menu'

type Ngu = { khu: KhuBanDo[]; truoc: Trang | null; path: string; ds: BanGhi[] }
const Ctx = createContext<Ngu>({ khu: [], truoc: null, path: '', ds: [] })
const KHOA = 'gwt:dau-vet'
const KHOA_DS = 'gwt:ds-mo'

const doc = (k: string) => {
  try {
    return sessionStorage.getItem(k)
  } catch {
    return null
  }
}
const ghi = (k: string, v: unknown) => {
  try {
    sessionStorage.setItem(k, JSON.stringify(v))
  } catch {}
}

/** Ghi dấu vết mỗi lần đổi url (cả ?lọc). Tách riêng + Suspense fallback null: useSearchParams không kéo cả trang về client. */
function GhiDauVet({ onDoi }: { onDoi: (v: { truoc: Trang | null; ds: BanGhi[] }) => void }) {
  const path = usePathname()
  const q = useSearchParams().toString()
  useEffect(() => {
    const moi = buocDi(docDauVet(doc(KHOA)), { path, url: q ? `${path}?${q}` : path })
    ghi(KHOA, moi)
    let ds: BanGhi[] = []
    try {
      const v = JSON.parse(doc(KHOA_DS) ?? '[]') as BanGhi[]
      if (Array.isArray(v) && v.some((x) => x.href === path)) ds = v
    } catch {}
    onDoi({ truoc: moi.truoc, ds })
  }, [path, q, onDoi])
  return null
}

/**
 * Theo dõi trang vừa đến + danh sách vừa mở (sessionStorage — riêng từng tab, F5 vẫn còn); đặt trong KhungGwt.
 * Bấm một liên kết bản ghi trong vùng trang (không phải sidebar) → ghi các bản ghi CÙNG KIỂU đang hiện trong cùng bảng /
 * danh sách (`dsCungDanhSach`) để mục cuối của đường dẫn mở menu chuyển bản ghi như Notion. Không cần sửa từng danh sách.
 */
export function TheoDoiTrangTruoc({ khu, children }: { khu: KhuBanDo[]; children: ReactNode }) {
  const path = usePathname()
  const [{ truoc, ds }, setVet] = useState<{ truoc: Trang | null; ds: BanGhi[] }>({ truoc: null, ds: [] })
  useEffect(() => {
    const bat = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('[data-man-cu] a[href^="/"]')
      if (!a) return
      const vung = a.closest('table, [role="table"], [role="list"], [role="grid"], ul, ol')
      if (!vung) return
      const cac = [...vung.querySelectorAll('a[href^="/"]')].map((x) => ({
        href: x.getAttribute('href') ?? '',
        ten: (x.textContent ?? '').trim(),
      }))
      ghi(KHOA_DS, dsCungDanhSach(a.getAttribute('href') ?? '', cac))
    }
    document.addEventListener('click', bat, true)
    return () => document.removeEventListener('click', bat, true)
  }, [])
  return (
    <Ctx.Provider value={{ khu, truoc, path, ds }}>
      <Suspense fallback={null}>
        <GhiDauVet onDoi={setVet} />
      </Suspense>
      {children}
    </Ctx.Provider>
  )
}

function Muc({ href, icon: I, slot, children }: { href: string; icon?: Icon; slot?: string; children: ReactNode }) {
  return (
    <BreadcrumbItem>
      <BreadcrumbLink asChild>
        <Link href={href} {...(slot ? { 'data-slot': slot } : {})}>
          {I && <I aria-hidden="true" />}
          {children}
        </Link>
      </BreadcrumbLink>
    </BreadcrumbItem>
  )
}

/**
 * Đường dẫn đầu trang chi tiết kiểu Notion (DS `Breadcrumb`, đặt vào `PageHeader duongDan`): "Nơi vừa đến / Bản ghi".
 * KHÔNG có cấp khu — menu đã là trang gốc (CEO 30/11 "thừa"). Icon chỉ ở mục menu cấp 1 (cùng nguồn với sidebar), mục
 * bản ghi không icon. "Nơi vừa đến" = danh sách vừa rời, bấm về đúng url cũ (giữ lọc / sắp); mở thẳng link → `macDinh`.
 * Mục cuối: vừa mở từ một danh sách → nút mở menu "View: <danh sách>" liệt kê bản ghi cùng danh sách (Notion).
 */
/**
 * Menu vừa gắn vào DOM → tô sáng + cuộn tới bản ghi đang xem (như Notion), dùng đúng trạng thái focus của DS. Chạy sau
 * focus mặc định của Radix (mục đầu) nên đợi 1 khung hình. focusVisible:false — mở bằng chuột thì chỉ tô nền, không vòng.
 */
function toSangDangO(el: HTMLDivElement | null) {
  if (!el) return
  requestAnimationFrame(() => {
    const dangO = el.querySelector<HTMLElement>('[aria-current="page"]')
    dangO?.focus({ focusVisible: false } as FocusOptions)
    dangO?.scrollIntoView({ block: 'nearest' })
  })
}

export function DuongVe({ macDinh, hienTai }: { macDinh: { nhan: string; href: string }; hienTai: ReactNode }) {
  const { khu, truoc, path, ds } = useContext(Ctx)
  // Trang trước không thuộc menu nào → coi như chưa có trang trước (về macDinh).
  const capTruoc = truoc && truoc.path !== path ? capCua(truoc.path, khu) : null
  const goc = capTruoc ?? capCua(macDinh.href, khu)
  const url = capTruoc && truoc ? truoc.url : macDinh.href
  const tenDs = goc?.muc.ten ?? macDinh.nhan
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <Muc href={url} icon={goc ? ICON_MUC[goc.muc.iconId] : undefined} slot="duong-ve">
          {tenDs}
        </Muc>
        <BreadcrumbItem>
          {ds.length > 1 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <BreadcrumbPageButton>{hienTai}</BreadcrumbPageButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="max-h-80 min-w-56" ref={toSangDangO}>
                <DropdownMenuLabel>View: {tenDs}</DropdownMenuLabel>
                {ds.map((b) => (
                  <DropdownMenuItem key={b.href} asChild>
                    <Link href={b.href} aria-current={b.href === path ? 'page' : undefined}>
                      {b.ten}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <BreadcrumbPage>{hienTai}</BreadcrumbPage>
          )}
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

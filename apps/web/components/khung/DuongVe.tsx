'use client'

import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import type { Icon } from '@phosphor-icons/react'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage } from '@/components/ui/breadcrumb'
import type { KhuBanDo } from '@/lib/khung/ban-do-menu'
import { buocDi, capCua, docDauVet, type Trang } from './duong-ve'
import { ICON_KHU, ICON_MUC } from './icon-menu'

type Ngu = { khu: KhuBanDo[]; truoc: Trang | null; path: string }
const Ctx = createContext<Ngu>({ khu: [], truoc: null, path: '' })
const KHOA = 'gwt:dau-vet'

/** Ghi dấu vết mỗi lần đổi url (cả ?lọc). Tách riêng + Suspense fallback null: useSearchParams không kéo cả trang về client. */
function GhiDauVet({ onDoi }: { onDoi: (t: Trang | null) => void }) {
  const path = usePathname()
  const q = useSearchParams().toString()
  useEffect(() => {
    let cu = null
    try {
      cu = docDauVet(sessionStorage.getItem(KHOA))
    } catch {}
    const moi = buocDi(cu, { path, url: q ? `${path}?${q}` : path })
    try {
      sessionStorage.setItem(KHOA, JSON.stringify(moi))
    } catch {}
    onDoi(moi.truoc)
  }, [path, q, onDoi])
  return null
}

/** Theo dõi trang vừa đến (sessionStorage — riêng từng tab, F5 vẫn còn); đặt trong KhungGwt, giữ menu để dựng đường dẫn. */
export function TheoDoiTrangTruoc({ khu, children }: { khu: KhuBanDo[]; children: ReactNode }) {
  const path = usePathname()
  const [truoc, setTruoc] = useState<Trang | null>(null)
  return (
    <Ctx.Provider value={{ khu, truoc, path }}>
      <Suspense fallback={null}>
        <GhiDauVet onDoi={setTruoc} />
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
 * Đường dẫn đầu trang chi tiết kiểu Notion (DS `Breadcrumb`, đặt vào `PageHeader duongDan`): "Khu / Nơi vừa đến / Bản ghi",
 * mỗi cấp một icon (icon khu + icon menu, cùng nguồn với sidebar). "Nơi vừa đến" = danh sách vừa rời, bấm về đúng url cũ
 * (giữ lọc / sắp); mở thẳng link, chưa có trang trước → `macDinh`. Trang không thuộc menu → bỏ cấp khu.
 */
export function DuongVe({ macDinh, hienTai, icon: I }: { macDinh: { nhan: string; href: string }; hienTai: ReactNode; icon?: Icon }) {
  const { khu, truoc, path } = useContext(Ctx)
  // Trang trước không thuộc menu nào → coi như chưa có trang trước (về macDinh).
  const capTruoc = truoc && truoc.path !== path ? capCua(truoc.path, khu) : null
  const goc = capTruoc ?? capCua(macDinh.href, khu)
  const url = capTruoc && truoc ? truoc.url : macDinh.href
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {goc && (
          <Muc href={goc.khu.href} icon={ICON_KHU[goc.khu.id]}>
            {goc.khu.ten}
          </Muc>
        )}
        <Muc href={url} icon={goc ? ICON_MUC[goc.muc.iconId] : undefined} slot="duong-ve">
          {goc?.muc.ten ?? macDinh.nhan}
        </Muc>
        <BreadcrumbItem>
          <BreadcrumbPage>
            {I && <I aria-hidden="true" />}
            {hienTai}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

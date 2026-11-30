'use client'

import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage } from '@/components/ui/breadcrumb'
import { mucCuaDuong, type KhuBanDo } from '@/lib/khung/ban-do-menu'
import { buocDi, docDauVet, type Trang } from './duong-ve'

type TrangTruoc = { url: string; nhan: string } | null
const Ctx = createContext<TrangTruoc>(null)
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

/** Theo dõi trang vừa đến (sessionStorage — riêng từng tab, F5 vẫn còn); đặt trong KhungGwt. Nhãn = tên mục menu của trang đó. */
export function TheoDoiTrangTruoc({ khu, children }: { khu: KhuBanDo[]; children: ReactNode }) {
  const path = usePathname()
  const [truoc, setTruoc] = useState<Trang | null>(null)
  const muc = truoc && truoc.path !== path ? khu.map((k) => mucCuaDuong(truoc.path, k.menu)).find(Boolean) : undefined
  return (
    <Ctx.Provider value={muc && truoc ? { url: truoc.url, nhan: muc.ten } : null}>
      <Suspense fallback={null}>
        <GhiDauVet onDoi={setTruoc} />
      </Suspense>
      {children}
    </Ctx.Provider>
  )
}

/**
 * Đường dẫn đầu trang chi tiết (DS `Breadcrumb`, đặt vào `PageHeader duongDan`): "Nơi vừa đến / Bản ghi" — bấm mục đầu
 * về đúng danh sách vừa rời, giữ lọc / sắp (url cũ). Mở thẳng link, chưa có trang trước → `macDinh` (chỗ cha mặc định).
 */
export function DuongVe({ macDinh, hienTai }: { macDinh: { nhan: string; href: string }; hienTai: ReactNode }) {
  const truoc = useContext(Ctx)
  const ve = truoc ?? { url: macDinh.href, nhan: macDinh.nhan }
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href={ve.url} data-slot="duong-ve">
              {ve.nhan}
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbItem>
          <BreadcrumbPage>{hienTai}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

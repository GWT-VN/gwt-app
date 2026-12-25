'use client'

import { createContext, Suspense, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { ListDashes } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'
import { ArrowLeft, CaretLeft } from '@phosphor-icons/react/ssr'
import { usePathname, useSearchParams } from 'next/navigation'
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
import { TooltipNhanh } from '@/components/ui/tooltip'
import { mucLuc } from '@/components/ui/detail-styles'
import { cn } from '@/lib/utils'
import type { KhuBanDo } from '@/lib/khung/ban-do-menu'
import { buocDi, capCua, docDauVet, dsCungDanhSach, noiVe, type BanGhi, type Trang } from './duong-ve'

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
/** Ghi "danh sách vừa mở" trực tiếp (bảng mở trang qua ⤢ của panel Xem nhanh — dòng không còn `<a>` để bắt, CEO 08/12). */
export const ghiDsVuaMo = (ds: BanGhi[]) => ghi(KHOA_DS, ds.slice(0, 100))

/** Ghi dấu vết mỗi lần đổi url (cả ?lọc). Tách riêng + Suspense fallback null: useSearchParams không kéo cả trang về client. */
function GhiDauVet({ khu, onDoi }: { khu: KhuBanDo[]; onDoi: (v: { truoc: Trang | null; ds: BanGhi[] }) => void }) {
  const path = usePathname()
  const q = useSearchParams().toString()
  useEffect(() => {
    const moi = buocDi(docDauVet(doc(KHOA)), { path, url: q ? `${path}?${q}` : path }, (p) => capCua(p, khu)?.muc.href === p)
    ghi(KHOA, moi)
    let ds: BanGhi[] = []
    try {
      const v = JSON.parse(doc(KHOA_DS) ?? '[]') as BanGhi[]
      if (Array.isArray(v) && v.some((x) => x.href.split('?')[0] === path)) ds = v
    } catch {}
    onDoi({ truoc: moi.truoc, ds })
  }, [path, q, onDoi, khu])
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
        <GhiDauVet khu={khu} onDoi={setVet} />
      </Suspense>
      {children}
    </Ctx.Provider>
  )
}

function Muc({ href, slot, phang, children }: { href: string; slot?: string; phang?: boolean; children: ReactNode }) {
  return (
    <BreadcrumbItem>
      {/* CEO 02/12 "breadcrumb cùng một màu chữ đậm": mục về cùng màu foreground với mục cuối (DS mặc định chữ mờ). */}
      {/* Tooltip tối bên dưới khi rê (CEO 02/12, hiệu ứng Notion "Untitled page"). */}
      <TooltipNhanh content={<>Về {children}</>}>
        <BreadcrumbLink asChild className="text-foreground">
          <Link href={href} {...(slot ? { 'data-slot': slot } : {})}>
            {/* CEO 02/12: mũi tên "về" trước tên danh sách, bỏ dấu "/" giữa hai chip. */}
            {/* Kiểu chữ trơn: chỉ "<" (CEO 03/12). */}
            {phang ? <CaretLeft aria-hidden /> : <ArrowLeft aria-hidden />}
            {children}
          </Link>
        </BreadcrumbLink>
      </TooltipNhanh>
    </BreadcrumbItem>
  )
}

/**
 * Đường dẫn đầu trang chi tiết kiểu Notion (DS `Breadcrumb`, đặt vào `PageHeader duongDan`): "Nơi vừa đến / Bản ghi".
 * KHÔNG có cấp khu — menu đã là trang gốc (CEO 30/11 "thừa"). Không icon ở mục nào (CEO 02/12 bỏ icon trước
 * "Khách hàng"). "Nơi vừa đến" = danh sách vừa rời, bấm về đúng url cũ (giữ lọc / sắp); mở thẳng link → `macDinh`.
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

/** Mục bản ghi đang xem: vừa mở từ một danh sách → nút mở menu "View: <danh sách>" (Notion), không thì chữ trơn. */
function MucHienTai({ hienTai, tenDs, phang }: { hienTai: ReactNode; tenDs: string; phang?: boolean }) {
  const { path, ds } = useContext(Ctx)
  return (
    <BreadcrumbItem>
      {/* Kiểu chữ trơn (trang Chỉnh sửa): mục cuối không phải bản ghi → không mở menu chuyển bản ghi. */}
      {ds.length > 1 && !phang ? (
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
        // Kiểu chữ trơn: trang đang ở chữ mờ, các mục bấm được chữ đậm (CEO 03/12).
        <BreadcrumbPage className={phang ? 'text-muted-foreground' : undefined}>{hienTai}</BreadcrumbPage>
      )}
    </BreadcrumbItem>
  )
}

/** Tên + url mục "‹ Về" — luật ở `noiVe` (về nơi vừa đến nếu là danh sách, CEO 14/12). */
const khongDoi = () => () => {}
function useNoiVe(macDinh: { nhan: string; href: string }) {
  const { khu, truoc, path } = useContext(Ctx)
  // Lúc HYDRATE dùng đúng thứ server đã dựng (không vết): khung hydrate trước, GhiDauVet kịp đặt `truoc` trước khi phần trang
  // (Suspense riêng) hydrate → href lệch server ("tree hydrated but some attributes… didn't match", đo 15/12). Xong hydrate
  // mới đổi sang nơi vừa đến.
  const daHydrate = useSyncExternalStore(khongDoi, () => true, () => false)
  return noiVe(macDinh, daHydrate ? truoc : null, path, khu)
}

/**
 * `hienTai` bỏ trống → chỉ viên "← Danh sách" (CEO 02/12: mã bản ghi lên trên tiêu đề, dùng `MaBanGhi` ở đó).
 */
export function DuongVe({
  macDinh,
  hienTai,
  phang,
  children,
}: {
  macDinh: { nhan: string; href: string }
  hienTai?: ReactNode
  /** Chữ trơn + "/" giữa các mục (Notion, CEO 03/12 — thử ở trang Chỉnh sửa khách) thay viên chip. */
  phang?: boolean
  /** Mục giữa (`MucGiua`), đứng sau "← Danh sách", trước mục cuối. */
  children?: ReactNode
}) {
  const { url, tenDs } = useNoiVe(macDinh)
  return (
    // Viên chip viền (CEO 02/12, tham chiếu Notion) — mọi trang chi tiết dùng DuongVe cùng một kiểu.
    // min-w-0: màn hẹp thì mục cuối dài (serial) cắt …, không chui dưới nút thao tác bên phải.
    <Breadcrumb variant={phang ? undefined : 'chip'} className="min-w-0">
      <BreadcrumbList>
        <Muc href={url} slot="duong-ve" phang={phang}>
          {tenDs}
        </Muc>
        {children}
        {hienTai != null && <MucHienTai hienTai={hienTai} tenDs={tenDs} phang={phang} />}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/**
 * Mục giữa bấm được của `DuongVe` (vd tên khách trên trang Chỉnh sửa → về hồ sơ). Tên dài cắt … ở 240px (điện thoại 112px), rê hiện đủ tên
 * (Notion cắt mục giữa; Kumo chỉ cắt mục cuối — chỗ hẹp mục giữa không co nên phải có trần). `onClick` chặn điều hướng
 * (vd đóng panel cùng url); Ctrl/⌘-bấm vẫn mở tab mới theo `href`.
 */
export function MucGiua({ href, onClick, children }: { href: string; onClick?: () => void; children: string }) {
  return (
    <BreadcrumbItem>
      <TooltipNhanh content={children}>
        <BreadcrumbLink asChild className="max-w-60 truncate text-foreground [@media(max-width:640px)]:max-w-28">
          <Link
            href={href}
            onClick={(e) => {
              if (!onClick || e.metaKey || e.ctrlKey || e.shiftKey) return
              e.preventDefault()
              onClick()
            }}
          >
            {children}
          </Link>
        </BreadcrumbLink>
      </TooltipNhanh>
    </BreadcrumbItem>
  )
}

/** Mã bản ghi đang xem, chữ trơn trên tiêu đề trang (`PageHeader duongDan`). CEO 02/12: bỏ viên chip + bỏ menu — chuyển bản
 * ghi đã có cột `DsVuaMo` bên trái và nút chọn ở thanh trên. */
export function MaBanGhi({ hienTai }: { hienTai: ReactNode }) {
  return (
    <Breadcrumb aria-label="Bản ghi">
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbPage>{hienTai}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** Số bản ghi của danh sách vừa mở (≥ 2 thì trang có cột `DsVuaMo` + nút bật/tắt). */
export const useSoDsVuaMo = () => useContext(Ctx).ds.length

/**
 * Cột "danh sách vừa mở" (CEO 02/12, tham chiếu danh sách tab Claude Docs — "thô quá, cho subtle"): dòng đầu = tên danh
 * sách + mũi tên thu gọn / mở rộng (như "› TASK" của Docs); dưới là các bản ghi cùng danh sách, chữ nhỏ mờ (`mucLuc`), bản
 * ghi đang xem đậm màu + vạch dọc bên trái. Mở thẳng link (không từ danh sách) → không vẽ gì.
 */
export function DsVuaMo({
  tieuDe,
  mo,
  onDoi,
  ds: dsRieng,
  dangXem,
  onChon,
  className,
}: {
  tieuDe: string
  mo: boolean
  onDoi(mo: boolean): void
  /** Danh sách truyền thẳng thay "danh sách vừa mở" (vd ticket của khách ở panel toàn trang — CEO 09/12). */
  ds?: BanGhi[]
  /** href mục đang xem khi không phải trang hiện tại (panel đổi `?ticket=`). */
  dangXem?: string
  /** Bấm mục → bên gọi tự chuyển (panel giữ bản ghi ở state, không đổi trang). */
  onChon?(b: BanGhi): void
  className?: string
}) {
  const ctx = useContext(Ctx)
  const ds = dsRieng ?? ctx.ds
  const path = dangXem ?? ctx.path
  const navRef = useRef<HTMLElement>(null)
  // Cuộn RIÊNG cột tới bản ghi đang xem (không scrollIntoView — nó kéo cả cửa sổ).
  useEffect(() => {
    const nav = navRef.current
    const el = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (nav && el)
      nav.scrollTop += el.getBoundingClientRect().top - nav.getBoundingClientRect().top - (nav.clientHeight - el.offsetHeight) / 2
  }, [path, ds, mo])
  if (ds.length < 2) return null
  return (
    <div className={cn('flex flex-col', className)}>
      {/* Dòng đầu = nút PHẲNG (ghost) icon mục lục + tên (CEO 02/12: màn rộng phẳng; chỉ nút ở thanh trên cạnh "← Khách hàng" mới là chip). Bấm thu gọn / mở rộng; mở rộng không giữ nền (ghost mặc định tô nền khi aria-expanded). */}
      <Button
        variant="ghost"
        size="sm"
        data-slot="ds-vua-mo-dau"
        aria-expanded={mo}
        onClick={() => onDoi(!mo)}
        className="shrink-0 self-start aria-expanded:bg-transparent"
      >
        <ListDashes aria-hidden="true" />
        {/* `truncate` cắt theo hộp dòng; nút để leading-none (14px) → cụt đuôi g/y. Dòng 20 chừa chỗ phần dưới chữ. */}
        <span className="min-w-0 truncate leading-5">{tieuDe}</span>
      </Button>
      {/* Đường dọc mảnh suốt danh sách (như Docs), thẳng tâm icon của viên chip; đường 1px màu `--border` như vạch ngăn sidebar (CEO 02/12); vạch mục đang xem 3px đậm (CEO 02/12 "line active đậm hơn") — bề rộng LẺ để tâm vạch trùng tâm đường 1px, không lệch nửa điểm ảnh. */}
      {mo && (
        <nav
          ref={navRef}
          aria-label={dsRieng ? tieuDe : 'Danh sách vừa mở'}
          className="mt-1 ml-(--ray) min-h-0 overflow-y-auto overscroll-contain border-l border-solid border-(--border) [--ray:round(calc(var(--control-gutter-sm)*1.33+var(--control-icon-size-md)/2-0.5px),1px)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ds.map((b) => (
            <Link
              key={b.href}
              href={b.href}
              aria-current={b.href === path ? 'page' : undefined}
              onClick={onChon && ((e) => { e.preventDefault(); onChon(b) })}
              className={cn(mucLuc, '-ml-[2px] aria-[current=page]:before:w-[3px]')}
            >
              <span className="min-w-0 truncate">{b.ten}</span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}

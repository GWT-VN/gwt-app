'use client'

import { Children, createContext, isValidElement, useContext, type ReactNode } from 'react'
import { Check, Circle } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'

/**
 * Flow — sơ đồ quy trình có hướng (học HÀNH VI Flow của Cloudflare Kumo, không chép giao diện): các bước nối nhau,
 * rẽ nhánh song song. Khác `Timeline` (nhật ký hoạt động dọc theo thời gian): Flow vẽ QUY TRÌNH, không có giờ.
 *
 *   <Flow aria-label="Quy trình ticket">
 *     <FlowNode trangThai="xong">Mới</FlowNode>
 *     <FlowNode trangThai="dang" moTa="KTV đang kiểm">Đang xử lý</FlowNode>
 *     <FlowParallel>                                ≥ 2 nhánh; mỗi con = một nhánh (FlowNode hoặc FlowList)
 *       <FlowNode>Kích hoạt BH</FlowNode>
 *       <FlowList><FlowNode>Hẹn bảo trì</FlowNode><FlowNode>Bảo trì</FlowNode></FlowList>
 *     </FlowParallel>
 *   </Flow>
 *
 * - `huong`: `ngang` (mặc định — bước trái → phải, nhánh xếp chồng) · `doc` (trên → dưới, nhánh đứng cạnh nhau).
 * - Khung cuộn khi sơ đồ lớn hơn chỗ: vùng `role="region"` có tên, `tabIndex 0` → cuộn được bằng phím mũi tên.
 * - Ngữ nghĩa: `ol role="list"` lồng nhau (role tường minh vì `list-none` làm Safari bỏ vai danh sách) → trình đọc màn
 *   hình đọc đúng thứ tự bước; nhánh song song có câu ẩn "Song song, N nhánh". Bước hiện tại `aria-current="step"`,
 *   bước tắt `aria-disabled`, bước xong có câu ẩn ", đã xong".
 * - Đường nối vẽ bằng pseudo-element (`--border`), canh tâm dòng nhãn: ngang ở y 16 (đệm 6 + nửa dòng 20), dọc ở x 22
 *   (đệm 12 + nửa mốc 20). Bước `tat` → nút mờ, đường nối vào nó mờ 50%.
 */

type Huong = 'ngang' | 'doc'
/** `chuoi` = con của Flow/FlowList (nối tiếp nhau) · `nhanh` = con trực tiếp của FlowParallel (một nhánh). */
const Ctx = createContext<{ huong: Huong; vaiTro: 'chuoi' | 'nhanh' }>({ huong: 'ngang', vaiTro: 'chuoi' })

const nen = 'before:absolute before:bg-(--border) after:absolute after:bg-(--border)'

/** `ol` của một chuỗi bước. */
const OL_CHUOI: Record<Huong, string> = {
  ngang: 'm-0 flex list-none items-start p-0',
  doc: 'm-0 flex list-none flex-col items-start p-0',
}

/** Mục trong chuỗi: từ mục thứ hai có đoạn nối đứng trước (lề = độ dài đoạn nối) — ngang 16 (gọn, vừa cột chi tiết ticket
 *  517 — đo 03/12: 24 thì tràn 20px ra thanh cuộn), dọc 24. */
const MUC_CHUOI: Record<Huong, string> = {
  ngang: `${nen} relative shrink-0 not-first:pl-4 before:top-4 before:left-0 before:h-px before:w-4 first:before:hidden`,
  doc: `${nen} relative not-first:pt-6 before:top-0 before:left-5.5 before:h-6 before:w-px first:before:hidden`,
}

/**
 * Mục là một NHÁNH của FlowParallel: before = thanh rẽ (nối tâm nhánh đầu → tâm nhánh cuối, mỗi nhánh vẽ phần của mình,
 * phủ cả khe giữa hai nhánh) · after = đoạn vào nhánh. Nhánh tự là `group/nhanh` để phần nhập lại (span) biết đầu/cuối.
 */
const MUC_NHANH: Record<Huong, string> = {
  ngang: cn(
    nen,
    'group/nhanh relative flex items-start pl-6',
    'before:top-0 before:-bottom-2 before:left-0 before:w-px first:before:top-4 last:before:bottom-auto last:before:h-4.25 first:last:before:hidden',
    'after:top-4 after:left-0 after:h-px after:w-6',
  ),
  doc: cn(
    nen,
    'group/nhanh relative flex flex-col items-start pt-6',
    'before:top-0 before:-right-4 before:left-0 before:h-px first:before:left-5.5 last:before:right-auto last:before:w-5.75 first:last:before:hidden',
    'after:top-0 after:left-5.5 after:h-6 after:w-px',
  ),
}

/**
 * Nhập lại sau rẽ nhánh — chỉ khi FlowParallel còn bước đứng sau (`group/song` không phải mục cuối): đoạn kéo dài từ cuối
 * nhánh tới mép khối + thanh nhập (mỗi nhánh vẽ phần của mình như thanh rẽ).
 */
const NOI_DAI: Record<Huong, string> = {
  ngang: 'hidden min-w-6 flex-1 mt-4 h-px bg-(--border) group-[:not(:last-child)]/song:block',
  doc: 'hidden min-h-6 flex-1 ml-5.5 w-px bg-(--border) group-[:not(:last-child)]/song:block',
}
const THANH_NHAP: Record<Huong, string> = {
  ngang:
    'absolute top-0 -bottom-2 right-0 hidden w-px bg-(--border) group-first/nhanh:top-4 group-last/nhanh:bottom-auto group-last/nhanh:h-4.25 group-[:not(:last-child)]/song:block',
  doc: 'absolute bottom-0 left-0 -right-4 hidden h-px bg-(--border) group-first/nhanh:left-5.5 group-last/nhanh:right-auto group-last/nhanh:w-5.75 group-[:not(:last-child)]/song:block',
}

/** Bước tắt: đường nối vào nó (before/after của chính mục) mờ 50%. */
const MO_NOI = 'data-[trang-thai=tat]:before:opacity-50 data-[trang-thai=tat]:after:opacity-50'

/** Lớp + phần nhập lại cho một mục theo vai trò hiện tại (chuỗi hay nhánh). */
function useMuc() {
  const { huong, vaiTro } = useContext(Ctx)
  const nhanh = vaiTro === 'nhanh'
  return {
    huong,
    lop: nhanh ? MUC_NHANH[huong] : MUC_CHUOI[huong],
    nhapLai: nhanh && (
      <>
        <span aria-hidden="true" className={NOI_DAI[huong]} />
        <span aria-hidden="true" className={THANH_NHAP[huong]} />
      </>
    ),
  }
}

export function Flow({
  huong = 'ngang',
  'aria-label': nhan = 'Quy trình',
  className,
  children,
}: {
  huong?: Huong
  'aria-label'?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div
      role="region"
      aria-label={nhan}
      tabIndex={0}
      data-slot="flow"
      data-huong={huong}
      className={cn(
        'max-w-full overflow-auto rounded-(--radius-lg)',
        '[outline:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-ring',
        className,
      )}
    >
      <Ctx.Provider value={{ huong, vaiTro: 'chuoi' }}>
        <ol role="list" className={cn(OL_CHUOI[huong], 'w-max')}>
          {children}
        </ol>
      </Ctx.Provider>
    </div>
  )
}

type TrangThai = 'xong' | 'dang' | 'cho' | 'tat'

const KHUNG: Record<TrangThai, string> = {
  xong: '[box-shadow:inset_0_0_0_1px_var(--border)]',
  dang: '[box-shadow:inset_0_0_0_1px_var(--input)]',
  cho: '[box-shadow:inset_0_0_0_1px_var(--border)]',
  tat: '[box-shadow:inset_0_0_0_1px_var(--border)] opacity-50',
}
const MOC: Record<TrangThai, string> = {
  xong: 'bg-(--color-background-success-soft-alpha) text-(--color-text-success-soft)',
  dang: 'bg-(--color-background-info-soft-alpha) text-(--color-text-info-soft) [&_svg]:size-2',
  cho: 'bg-background [box-shadow:inset_0_0_0_1px_var(--input)]',
  tat: 'bg-(--alpha-08)',
}

/**
 * Một bước: mốc tròn 20 (xong = ✓ xanh lá · đang = chấm xanh dương · chờ = vòng rỗng · tắt = xám) + nhãn + `moTa` (12/18
 * muted, xuống dòng trong khung rộng tối đa 240). `icon` thay mốc mặc định (Phosphor, tự `aria-hidden` qua span bọc).
 */
export function FlowNode({
  trangThai = 'cho',
  moTa,
  icon,
  className,
  children,
}: {
  trangThai?: TrangThai
  moTa?: ReactNode
  icon?: ReactNode
  className?: string
  children: ReactNode
}) {
  const { lop, nhapLai } = useMuc()
  return (
    <li
      data-slot="flow-node"
      data-trang-thai={trangThai}
      aria-current={trangThai === 'dang' ? 'step' : undefined}
      aria-disabled={trangThai === 'tat' || undefined}
      className={cn(lop, MO_NOI)}
    >
      <div
        className={cn(
          'flex max-w-60 shrink-0 items-start gap-2 rounded-(--radius-lg) bg-background px-3 py-1.5',
          KHUNG[trangThai],
          className,
        )}
      >
        <span
          aria-hidden="true"
          className={cn('grid size-5 shrink-0 place-content-center rounded-(--radius-full) [&_svg]:size-3', MOC[trangThai])}
        >
          {icon ?? (trangThai === 'xong' ? <Check weight="bold" /> : trangThai === 'dang' ? <Circle weight="fill" /> : null)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              'ds-text-sm [overflow-wrap:anywhere]',
              trangThai === 'dang' ? 'font-medium text-foreground' : trangThai === 'tat' ? 'text-muted-foreground' : 'text-foreground',
            )}
          >
            {children}
            {trangThai === 'xong' && <span className="sr-only">, đã xong</span>}
            {/* aria-disabled trên <li> trình đọc bỏ qua → nói bằng chữ ẩn. */}
            {trangThai === 'tat' && <span className="sr-only">, bỏ qua</span>}
          </span>
          {moTa && <span className="ds-text-xs text-muted-foreground">{moTa}</span>}
        </span>
      </div>
      {nhapLai}
    </li>
  )
}

/** Chuỗi bước nối tiếp NẰM TRONG một nhánh của FlowParallel (hoặc lồng trong chuỗi khác). */
export function FlowList({ children }: { children: ReactNode }) {
  const { huong, lop, nhapLai } = useMuc()
  return (
    <li data-slot="flow-list" className={lop}>
      <Ctx.Provider value={{ huong, vaiTro: 'chuoi' }}>
        <ol role="list" className={OL_CHUOI[huong]}>
          {children}
        </ol>
      </Ctx.Provider>
      {nhapLai}
    </li>
  )
}

/**
 * Rẽ nhánh song song: mỗi con trực tiếp (FlowNode / FlowList) là một nhánh — cần ≥ 2 nhánh (một nhánh thì dùng
 * FlowList). Nhánh nhập lại khi còn bước đứng sau; là mục cuối thì các nhánh để mở.
 */
export function FlowParallel({ children }: { children: ReactNode }) {
  const { huong, lop, nhapLai } = useMuc()
  const so = Children.toArray(children).filter(isValidElement).length
  return (
    <li data-slot="flow-parallel" className={cn(lop, 'group/song')}>
      <span className="sr-only">Song song, {so} nhánh</span>
      <Ctx.Provider value={{ huong, vaiTro: 'nhanh' }}>
        <ol role="list" className={huong === 'ngang' ? 'm-0 flex list-none flex-col gap-2 p-0' : 'm-0 flex list-none gap-4 p-0'}>
          {children}
        </ol>
      </Ctx.Provider>
      {nhapLai}
    </li>
  )
}

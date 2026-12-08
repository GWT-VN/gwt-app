'use client'

/**
 * Bảng MỞ CHI TIẾT NGAY DƯỚI DÒNG của hồ sơ khách — một khuôn cho tab Đơn hàng + tab Máy (CEO 03/12: cùng trang, cùng kiểu).
 * - `BangMoRong` = DS Table vẻ `thuong` trong vỏ `@container` (cột ẩn theo khổ thẻ; chi tiết rộng đúng vùng thẻ `100cqw`).
 * - `DongMoRong` = một dòng: bấm cả dòng hoặc nút ở ô đầu → mở/gập; nút thật mang `aria-expanded` + `aria-controls`; chevron ô
 *   cuối; dòng đang mở bỏ kẻ dưới → chi tiết liền dòng của nó. Chi tiết đệm mép 16 (= đệm đầu thẻ TheGap), cách dòng 4, đáy 16.
 * - `DAU` / `CUOI` = cột đầu / cuối đệm 16 → chữ cột đầu thẳng chữ tiêu đề thẻ + nhãn chi tiết (Table thường đệm 12).
 * Mỗi lúc mở mấy dòng, giữ ở URL nào — bên gọi quyết (`mo` / `doi`).
 */
import { useId, type ReactNode } from 'react'
import { CaretDown } from '@phosphor-icons/react/ssr'
import { nutMoTen } from '@/components/ui/list-view-styles'
import { Table, TableCell, TableHead, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

export const DAU = 'pl-4'
export const CUOI = 'pr-4'
/** Cột ẩn khi vùng thẻ hẹp (container query trên vỏ bảng). */
export const AN_HEP = '@max-[560px]:hidden'
export const AN_RAT_HEP = '@max-[420px]:hidden'

type DataAttr = Record<`data-${string}`, string>

export function BangMoRong({ 'aria-label': nhan, children }: { 'aria-label': string; children: ReactNode }) {
  return (
    <div className="@container border-none border-current">
      <Table variant="thuong" aria-label={nhan}>
        {children}
      </Table>
    </div>
  )
}

/** Đầu cột cuối (cột chevron) — chỉ có chữ cho trình đọc màn hình. */
export function DauCotMo() {
  return (
    <TableHead className={cn('w-0 pl-0', CUOI)}>
      <span className="sr-only">Mở chi tiết</span>
    </TableHead>
  )
}

export function DongMoRong({
  mo,
  doi,
  soCot,
  nut,
  lopNut,
  o,
  dong,
  chiTiet,
  children,
}: {
  mo: boolean
  doi: () => void
  /** Số cột cả bảng (kể cả cột chevron) — colSpan của dòng chi tiết. */
  soCot: number
  /** Nội dung nút mở ở ô đầu (mã đơn, tên máy). */
  nut: ReactNode
  lopNut?: string
  /** Các ô giữa; `ke` = lớp bỏ kẻ dưới khi dòng đang mở — gắn vào mọi ô. */
  o: (ke: string | undefined) => ReactNode
  /** `data-*` của dòng / dòng chi tiết (test + soi). */
  dong?: DataAttr
  chiTiet?: DataAttr
  children: ReactNode
}) {
  // useId: hồ sơ có thể dựng nội dung tab hai lần (bố cục ẩn/hiện) → id phải riêng mỗi bản.
  const idCt = useId()
  const ke = mo ? 'border-b-0' : undefined
  return (
    <>
      <TableRow {...dong} className="cursor-pointer" onClick={doi}>
        <TableCell className={cn(DAU, ke)}>
          {/* Nút thật cho bàn phím + trình đọc màn hình; bấm nổi lên dòng → `doi`. Kiểu chữ = NutMoTen của DS. */}
          <button type="button" className={cn(nutMoTen, 'font-semibold', lopNut)} aria-expanded={mo} aria-controls={mo ? idCt : undefined}>
            {nut}
          </button>
        </TableCell>
        {o(ke)}
        <TableCell className={cn('pl-0', CUOI, ke)}>
          <CaretDown aria-hidden="true" className={cn('block size-4 text-muted-foreground transition-transform', mo && 'rotate-180')} />
        </TableCell>
      </TableRow>
      {mo && (
        <tr data-slot="table-row" {...chiTiet}>
          <TableCell id={idCt} colSpan={soCot} className="h-auto whitespace-normal p-0">
            <div className="flex w-[100cqw] flex-col gap-4 border-none border-current px-4 pt-1 pb-4">{children}</div>
          </TableCell>
        </tr>
      )}
    </>
  )
}

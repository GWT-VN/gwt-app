'use client'

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Check, Copy } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { TooltipNhanh } from './tooltip'

/**
 * InlineCopy — chép nhanh mã/SĐT ngắn ngay trong ô bảng, dòng danh sách (học HÀNH VI "Inline Copy Text" của Cloudflare
 * Kumo, không chép vẻ). Chữ giữ nguyên định dạng của ô (`children`, có thể là Link); sau chữ là nút ghost `icon-xs`
 * (Phosphor `Copy`, chép xong đổi `Check` 1,5s).
 * - Nút ẩn (opacity 0) tới khi rê / focus trong DÒNG chứa nó: `tr` của Table hoặc `[role=row]` của ListView (biến thể
 *   `in-[…]` như mũi tên tiêu đề cột `thSort`); tự rê hoặc focus phím vào nút cũng hiện.
 * - Chỗ nút luôn giữ sẵn (chỉ đổi opacity) → không giật bố cục; nút đứng SAU chữ nên mép trái chữ vẫn thẳng chữ tiêu đề cột.
 * - Khung cao đúng 1 dòng chữ của ô (`1lh`, `align-top`): nút 24 tràn đều trên dưới, không đẩy cao dòng, chữ giữ vị trí
 *   như chữ trần (tâm dọc không lệch).
 * - Bấm nút `stopPropagation` → không mở bản ghi / Xem nhanh của dòng. Chép `value ?? children` (khi children là chuỗi).
 * - "Đã chép" / "Không chép được" (clipboard bị chặn — vd mở qua http IP LAN) đọc qua `aria-live` polite + chữ tooltip.
 * - Màn cảm ứng (`pointer-coarse`) không có rê → nút luôn hiện.
 */
export function InlineCopy({
  children,
  value,
  nhan,
  className,
}: {
  children: ReactNode
  /** Giá trị chép; bỏ trống = chép `children` khi nó là chuỗi. */
  value?: string
  /** Tên thứ được chép, cho nhãn đọc "Chép <nhan>" — vd "SĐT", "serial". */
  nhan?: string
  className?: string
}) {
  const [kq, setKq] = useState<'chep' | 'loi' | null>(null)
  const hen = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(hen.current), [])
  const chu = value ?? (typeof children === 'string' ? children : '')
  const daChep = kq === 'chep'

  async function chep(e: MouseEvent) {
    e.stopPropagation()
    let ok = true
    try {
      await navigator.clipboard.writeText(chu)
    } catch {
      ok = false
    }
    // Bấm lại trong 1,5s → huỷ hẹn cũ để dấu ✓ không tắt sớm.
    clearTimeout(hen.current)
    setKq(ok ? 'chep' : 'loi')
    hen.current = setTimeout(() => setKq(null), 1500)
  }

  return (
    <span data-slot="inline-copy" className={cn('inline-flex h-[1lh] max-w-full min-w-0 items-center gap-1 align-top', className)}>
      <span className="min-w-0 truncate">{children}</span>
      <TooltipNhanh content={daChep ? 'Đã chép' : kq === 'loi' ? 'Không chép được' : 'Vào bộ nhớ tạm'}>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={`Chép ${nhan ?? 'giá trị'}`}
          onClick={chep}
          className={cn(
            'shrink-0 text-(--color-text-tertiary) opacity-0 hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100',
            'in-[tr:hover]:opacity-100 in-[tr:focus-within]:opacity-100',
            'in-[[role=row]:hover]:opacity-100 in-[[role=row]:focus-within]:opacity-100',
            kq && 'opacity-100',
          )}
        >
          {daChep ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        </Button>
      </TooltipNhanh>
      <span className="sr-only" aria-live="polite">
        {daChep ? 'Đã chép' : kq === 'loi' ? 'Không chép được' : ''}
      </span>
    </span>
  )
}

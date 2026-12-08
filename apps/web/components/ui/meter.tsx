import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { khongVien, progressIndicator, progressTrack } from './feedback-styles'

/**
 * Meter — một GIÁ TRỊ nằm trong khoảng đã biết (thời hạn bảo hành đã dùng, hạn mức, dung lượng). Học hành vi Kumo Meter
 * (Cloudflare): nhãn trái + giá trị phải, thanh bên dưới; mặc định hiện %, `giaTri` thay chữ (vd "8/12 tháng"),
 * `anGiaTri` ẩn chữ. Khác `Progress` (tiến độ một VIỆC đang chạy → `role="progressbar"`): Meter là số đo tĩnh → `role="meter"`.
 * - Rãnh + thanh dùng chung class Progress (`feedback-styles.ts`). `color` (tên màu như Badge): mặc định primary-solid;
 *   success · warning · danger · info đổi màu thanh — bên gọi chọn (vd warning khi sắp hết).
 * - `value` kẹp trong [min, max]. aria: `aria-valuemin/max/now` + `aria-valuetext` = `giaTri` nếu là chuỗi, không thì "N%"
 *   (vẫn đọc khi `anGiaTri`). Tên = nhãn nhìn thấy (`aria-labelledby`).
 * - File thường (không 'use client'): server component dùng được.
 */
const MAU_THANH = {
  success: 'bg-(--color-background-success-solid)',
  warning: 'bg-(--color-background-warning-solid)',
  danger: 'bg-(--color-background-danger-solid)',
  info: 'bg-(--color-background-info-solid)',
} as const

export function Meter({
  nhan,
  value,
  min = 0,
  max = 100,
  giaTri,
  anGiaTri = false,
  color,
  className,
  ...props
}: Omit<ComponentProps<'div'>, 'color' | 'children'> & {
  nhan: ReactNode
  value: number
  min?: number
  max?: number
  giaTri?: ReactNode
  anGiaTri?: boolean
  color?: keyof typeof MAU_THANH
}) {
  const idNhan = useId()
  const now = Math.min(max, Math.max(min, value))
  const phanTram = max > min ? Math.round(((now - min) / (max - min)) * 100) : 0
  const chu = giaTri ?? `${phanTram}%`
  return (
    <div data-slot="meter" className={cn(khongVien, 'flex min-w-0 flex-col gap-2', className)} {...props}>
      <div className={`${khongVien} flex items-baseline justify-between gap-3 [font:var(--text-text-sm)]`}>
        <span id={idNhan} className="min-w-0 text-foreground">
          {nhan}
        </span>
        {!anGiaTri && (
          <span data-slot="meter-value" className="shrink-0 text-muted-foreground tabular-nums">
            {chu}
          </span>
        )}
      </div>
      <div
        role="meter"
        aria-labelledby={idNhan}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={now}
        aria-valuetext={typeof chu === 'string' ? chu : `${phanTram}%`}
        className={progressTrack}
      >
        <div
          data-slot="meter-indicator"
          className={cn(progressIndicator, color && MAU_THANH[color])}
          style={{ transform: `translateX(-${100 - phanTram}%)` }}
        />
      </div>
    </div>
  )
}

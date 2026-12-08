// Nguồn: shadcn/ui new-york-v4 @45bbf9b (MIT) — xem THIRD-PARTY-NOTICES.md
'use client'

import * as React from 'react'
import { Progress as ProgressPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'
import { progressIndicator, progressTrack } from './feedback-styles'

/**
 * Progress — thanh tiến độ (Radix Progress: `role="progressbar"`, `aria-valuenow/min/max`, `data-state`
 * loading/complete/indeterminate). Token `.ui-progress` của ds/nguon/bundle.css (thanh tải tệp FileUpload): cao 4, bo
 * tròn, rãnh alpha-08, thanh color-background-primary-solid, chuyển 200ms ease. shadcn cao 8 / rãnh primary 20% → DS
 * theo artifact. Thanh trượt bằng translateX như shadcn (đầu phải vẫn bo nhờ `rounded-[inherit]`).
 * GWT sửa: shadcn nuốt `value` (không chuyền cho Root → thiếu `aria-valuenow`, `data-state` luôn indeterminate) → chuyền lại.
 * Class rãnh/thanh ở `feedback-styles.ts` (Meter dùng chung).
 * Luôn đặt tên: `aria-label` (vd "Đang tải bao-gia.pdf") hoặc `aria-labelledby`; không `value` = chưa biết tiến độ.
 */
function Progress({ className, value, ...props }: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value}
      className={cn(progressTrack, className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={progressIndicator}
        style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
      />
    </ProgressPrimitive.Root>
  )
}

export { Progress }

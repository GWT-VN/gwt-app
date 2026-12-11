// 10 màu option kiểu Notion (customization.field_options.color ở MD) → màu Badge DS. Chỗ DUY NHẤT ánh xạ màu option.
import type { VariantProps } from 'class-variance-authority'
import type { badgeVariants } from '@/components/ui/badge'

export const MAU_OPTION = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const
export type MauOption = (typeof MAU_OPTION)[number]
export type BadgeColor = NonNullable<VariantProps<typeof badgeVariants>['color']>

/** Màu Badge DS của một màu option: 1:1 với 10 màu nhãn kiểu Notion của Badge (token ds/mau-nhan.css, commit 55d2b4a).
 *  Giá trị lạ (DB mới thêm màu) → `default`. */
export const mauBadge = (m: MauOption): BadgeColor => (MAU_OPTION.includes(m) ? m : 'default')

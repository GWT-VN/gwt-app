// 10 màu option kiểu Notion (customization.field_options.color ở MD) → màu Badge DS. Chỗ DUY NHẤT ánh xạ màu option.
import type { VariantProps } from 'class-variance-authority'
import type { badgeVariants } from '@/components/ui/badge'

export const MAU_OPTION = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const
export type MauOption = (typeof MAU_OPTION)[number]
export type BadgeColor = NonNullable<VariantProps<typeof badgeVariants>['color']>

// ponytail: Badge DS hôm nay có 6 màu (secondary info success warning danger discovery) → 10 màu Notion gộp vào 6
// (orange/yellow cùng warning, purple/pink cùng discovery, default/gray/brown cùng secondary). Thêm màu vào Badge DS
// (token caution, brown…) thì sửa đúng bảng này.
const BANG: Record<MauOption, BadgeColor> = {
  default: 'secondary',
  gray: 'secondary',
  brown: 'secondary',
  orange: 'warning',
  yellow: 'warning',
  green: 'success',
  blue: 'info',
  purple: 'discovery',
  pink: 'discovery',
  red: 'danger',
}

/** Màu Badge DS của một màu option; giá trị lạ (DB mới thêm màu) → xám. */
export const mauBadge = (m: MauOption): BadgeColor => BANG[m] ?? 'secondary'

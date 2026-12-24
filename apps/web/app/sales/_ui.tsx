import type { ComponentProps, ReactNode } from 'react'
import { ManV2 } from '@/components/khung/ManV2'
import { Badge } from '@/components/ui/badge'
import { PropertyRow } from '@/components/ui/property-list'
import { cn } from '@/lib/utils'
// Helper hiển thị + badge dùng chung cho khu Sales. Thuần trình bày (render ở server).
import { dinhDangSo } from '@/lib/dinh-dang-so'

export function SalesScreen({ className, ...props }: ComponentProps<'main'>) {
  return (
    <ManV2>
      <main className={cn('mx-auto w-full p-4 sm:p-6', className)} {...props} />
    </ManV2>
  )
}

export function fmtVnd(n: number | null | undefined): string {
  if (n == null || Number.isNaN(Number(n))) return ''
  return dinhDangSo(Math.round(Number(n))) + ' ₫'
}

export function fmtQty(n: number | null | undefined): string {
  if (n == null || Number.isNaN(Number(n))) return ''
  return dinhDangSo(Number(n))
}


/** SĐT có thể mất số 0 đầu (lưu dạng số) → thêm lại khi thấy 9 chữ số. */
export function fmtPhone(raw: string | null | undefined): string {
  if (!raw) return '—'
  let s = String(raw).trim()
  if (/^\d{9}$/.test(s)) s = '0' + s
  return s
}

const TAB = {
  DON_POE: { nhan: 'POE', mau: 'success' },
  DON_POU: { nhan: 'POU', mau: 'info' },
  DON_OTHERS: { nhan: 'Khác', mau: 'secondary' },
  DON_TANG: { nhan: 'Tặng', mau: 'warning' },
} as const

export function TabBadge({ tab, className }: { tab: string | null; className?: string }) {
  if (!tab) return null
  const t = Object.hasOwn(TAB, tab) ? TAB[tab as keyof typeof TAB] : null
  return <Badge variant="soft" color={t?.mau ?? 'secondary'} className={className}>{t?.nhan ?? tab}</Badge>
}

/** Badge trạng thái chung: tô màu theo từ khoá, không cần bảng cứng. */
export function StatusBadge({ value, className }: { value: string | null; className?: string }) {
  if (!value) return null
  const v = value.toLowerCase()
  let mau: ComponentProps<typeof Badge>['color'] = 'secondary'
  if (/(đã thu|đủ|hoàn thành|xong|đã giao|done|active|kích hoạt)/.test(v)) mau = 'success'
  else if (/(chờ|đối soát|pending|xử lý|open|mới)/.test(v)) mau = 'warning'
  else if (/(huỷ|hủy|lỗi|cancel|từ chối)/.test(v)) mau = 'danger'
  return <Badge variant="soft" color={mau} className={className}>{value}</Badge>
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return <PropertyRow nhan={label}>{value}</PropertyRow>
}

'use client'

import { useRouter } from 'next/navigation'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DANG_LICH, type DangLich } from './truong-lich-kt'

/**
 * Bộ chuyển dạng xem của Lịch kỹ thuật — DS `Tabs` segmented (thay 3 `<Link buttonVariants>` tự vẽ). Mỗi dạng một URL
 * dựng sẵn ở server (giữ bộ lọc chung, cửa sổ thời gian riêng từng dạng).
 */
export function ChuyenDangLich({ dang, href }: { dang: DangLich; href: Record<DangLich, string> }) {
  const router = useRouter()
  return (
    <Tabs value={dang} onValueChange={(v) => router.push(href[v as DangLich])}>
      <TabsList variant="segmented" aria-label="Cách xem lịch kỹ thuật">
        {DANG_LICH.map((d) => (
          <TabsTrigger key={d.v} value={d.v}>{d.ten}</TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

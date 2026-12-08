'use client'

import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

/**
 * Hai danh sách của /danh-sach-nguoi (CS theo dõi · Kỹ thuật) — DS `Tabs` gắn URL `?tab=` (trang server chỉ đọc dữ liệu tab
 * đang mở). Đổi tab = sang bảng khác → bỏ tìm / lọc / thẻ đang mở của bảng cũ. Không số đếm trên tab (bộ đếm ở phân trang).
 */
export function TabNguoi({ tab, children }: { tab: 'cs' | 'kt'; children: ReactNode }) {
  const router = useRouter()
  return (
    <Tabs value={tab} onValueChange={(v) => router.push(`/danh-sach-nguoi?tab=${v}`, { scroll: false })}>
      <TabsList variant="line" aria-label="Danh sách người">
        <TabsTrigger value="cs">CS theo dõi</TabsTrigger>
        <TabsTrigger value="kt">Kỹ thuật</TabsTrigger>
      </TabsList>
      <TabsContent value={tab} className="pt-3">{children}</TabsContent>
    </Tabs>
  )
}

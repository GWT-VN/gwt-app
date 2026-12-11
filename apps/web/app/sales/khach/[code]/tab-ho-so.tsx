'use client'

import { useState, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger } from '@/components/ui/tabs'

/**
 * Hàng tab của trang chi tiết = đúng hàng tab trang khách CSKH (HoSoKhach): Tabs `line` thu gọn · kẻ mờ dưới · nội dung cách 16;
 * tab đang mở ghi `?tab=` (router.replace, không cuộn) để link cũ `?tab=don` vẫn mở đúng tab.
 */
export function TabHoSo({ dau, aria, tabs }: { dau: string; aria: string; tabs: { gt: string; nhan: string; dem?: number; noiDung: ReactNode }[] }) {
  const router = useRouter()
  const duong = usePathname()
  const sp = useSearchParams()
  const [tab, setTab] = useState(dau)
  const doi = (v: string) => {
    setTab(v)
    const q = new URLSearchParams(sp.toString())
    q.set('tab', v)
    router.replace(`${duong}?${q}`, { scroll: false })
  }
  return (
    <Tabs value={tab} onValueChange={doi}>
      <TabsList variant="line" thuGon aria-label={aria}>
        {tabs.map((t) => (
          <TabsTrigger key={t.gt} value={t.gt} className="text-[13px]">
            {t.nhan}
            {t.dem != null && <TabsCount>{t.dem}</TabsCount>}
          </TabsTrigger>
        ))}
      </TabsList>
      <Separator className="mt-0.5" />
      {tabs.map((t) => (
        <TabsContent key={t.gt} value={t.gt} className="pt-4">
          {t.noiDung}
        </TabsContent>
      ))}
    </Tabs>
  )
}

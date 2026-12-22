'use client'

import type { ChangeEvent } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

export const TAB_BAO_CAO = [
  { key: 'nhom', nhan: 'Theo nhóm lỗi' },
  { key: 'may', nhan: 'Theo máy' },
  { key: 'thang', nhan: 'Theo tháng' },
] as const
export type TabBaoCao = (typeof TAB_BAO_CAO)[number]['key']

export type LocThem = { param: string; nhan: string; options: { gt: string; nhan: string }[] }

/** Tab + khoảng tháng của Báo cáo lỗi, gắn URL; đổi là áp ngay (không nút "Xem"). Đổi tab = khoảng mặc định của tab đó. */
export function LocBaoCao({ tab, tu, den, gomHuy, them, an }: {
  tab: TabBaoCao; tu: string; den: string; gomHuy: boolean
  /** Ô lọc riêng của tab Theo tháng. */
  them: LocThem[]
  /** Nguồn lỗi: chỉ giữ hàng tab. */
  an?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const dat = (k: string, v: string | null) => {
    const q = new URLSearchParams(sp.toString())
    if (v) q.set(k, v)
    else q.delete(k)
    router.replace(`${pathname}?${q}`, { scroll: false })
  }
  // Gõ năm từng số ra "0002-05", "0020-05"… → chỉ áp khi năm đã đủ (≥ 2000).
  const datThang = (k: 'tu' | 'den') => (e: ChangeEvent<HTMLInputElement>) => e.target.value >= '2000' && dat(k, e.target.value)
  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => router.push(`${pathname}?tab=${v}`, { scroll: false })}>
        <TabsList variant="pill" aria-label="Cách xem báo cáo lỗi">
          {TAB_BAO_CAO.map((t) => <TabsTrigger key={t.key} value={t.key}>{t.nhan}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {!an && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex w-full items-center gap-2 text-sm sm:w-auto text-muted-foreground">
            <Input key={`tu-${tab}`} type="month" aria-label="Từ tháng" className="min-w-0 flex-1 sm:w-40 sm:flex-none" defaultValue={tu} max={den} onChange={datThang('tu')} />
            đến
            <Input key={`den-${tab}`} type="month" aria-label="Đến tháng" className="min-w-0 flex-1 sm:w-40 sm:flex-none" defaultValue={den} min={tu} onChange={datThang('den')} />
          </div>
          {them.map((x) => (
            <div key={x.param} className="w-full sm:w-44">
              <Combobox aria-label={`Lọc theo ${x.nhan}`} value={sp.get(x.param) || null} onValueChange={(v) => dat(x.param, v)}
                options={x.options} placeholder={`Mọi ${x.nhan}`} searchPlaceholder={`Tìm ${x.nhan}…`} />
            </div>
          ))}
          {tab !== 'thang' && (
            <ChoiceLabel>
              <Checkbox checked={gomHuy} onCheckedChange={(v) => dat('huy', v === true ? '1' : null)} /> Gồm ticket đã huỷ
            </ChoiceLabel>
          )}
        </div>
      )}
    </div>
  )
}

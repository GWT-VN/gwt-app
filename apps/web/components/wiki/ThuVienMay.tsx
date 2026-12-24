'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { Input } from '@/components/ui/input'
import { MediaCard } from '@/components/ui/media-card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { boDau } from '@/bang/timkiem'
import { LOAI_MAY, type TheMay } from '@/lib/wiki/may'

/** Lưới máy: lọc theo loại (nằm trên URL `?loai=` để bấm lùi còn nguyên) + gõ tên hoặc mã. */
export function ThuVienMay({ may }: { may: TheMay[] }) {
  const pathname = usePathname()
  const loai = useSearchParams().get('loai') ?? 'tat-ca'
  const [tim, datTim] = useState('')
  const co = LOAI_MAY.filter((l) => may.some((m) => m.loai === l.ma))
  const dang = co.some((l) => l.ma === loai) ? loai : 'tat-ca'
  const chu = boDau(tim.trim())
  const ds = may.filter((m) => (dang === 'tat-ca' || m.loai === dang) && boDau(`${m.ten} ${m.ma}`).includes(chu))
  // Máy chưa có cả ảnh lẫn hồ sơ: một dòng gọn ở dưới, không chiếm ô lưới trống trơn.
  const the = ds.filter((m) => m.anh || m.href)
  const cho = ds.filter((m) => !m.anh && !m.href)
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={dang} onValueChange={(v) => window.history.replaceState(null, '', v === 'tat-ca' ? pathname : `${pathname}?loai=${v}`)} className="min-w-0 flex-[1_1_20rem]">
          <TabsList variant="pill" thuGon aria-label="Loại máy">
            <TabsTrigger value="tat-ca">Tất cả</TabsTrigger>
            {co.map((l) => <TabsTrigger key={l.ma} value={l.ma}>{l.ten}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        <Input type="search" value={tim} onChange={(e) => datTim(e.target.value)} placeholder="Lọc theo tên hoặc mã máy" aria-label="Lọc theo tên hoặc mã máy" className="w-full @2xl:w-60" />
      </div>
      <p className="sr-only" role="status">{ds.length} máy</p>
      {ds.length === 0 ? (
        <EmptyState kieu="loc" tieuDe="Không có máy nào khớp" moTa="Thử tên ngắn hơn hoặc chọn Tất cả." />
      ) : the.length > 0 && (
        <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-3 p-0 @2xl:grid-cols-3 @4xl:grid-cols-4">
          {the.map((m) => (
            <li key={m.ma} className="grid">
              <MediaCard
                anh={m.anh} tiLe={1} href={m.href} tieuDe={m.ten}
                moTa={m.mau.length > 1 ? `Màu ${m.mau.toSorted().join(', ')}` : m.ma}
                phu={m.href ? <Badge variant="soft" color="success">Có hồ sơ</Badge> : <Badge variant="soft" color="secondary">Chưa có hồ sơ</Badge>}
              />
            </li>
          ))}
        </ul>
      )}
      {cho.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-[16px] leading-[24px] font-semibold">Chưa có ảnh và hồ sơ</h2>
          <ItemGroup className="grid grid-cols-1 gap-2 @2xl:grid-cols-2">
            {cho.map((m) => (
              <Item key={m.ma} variant="outline" size="sm">
                <ItemContent className="gap-0">
                  <ItemTitle>{m.ten}</ItemTitle>
                  <ItemDescription>{m.ma}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
        </>
      )}
    </>
  )
}

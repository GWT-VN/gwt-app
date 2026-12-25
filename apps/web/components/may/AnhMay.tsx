import Image from 'next/image'
import { anhCatLop, anhMay } from '@/lib/may/anh'
import { cn } from '@/lib/utils'

/** Ảnh máy (CEO 25/12 "máy để bàn cũng kèm hình ảnh"): ảnh chụp theo mã; thiết bị 15A chưa có ảnh chụp thì ảnh cắt lớp. Chưa có ảnh → không hiện gì. */
export function AnhMay({ ma, className }: { ma: string | null | undefined; className?: string }) {
  const anh = anhMay(ma) ?? anhCatLop(ma ?? null)
  if (!anh) return null
  return (
    <div data-slot="anh-may" className={cn('relative aspect-square shrink-0 overflow-hidden rounded-(--radius-lg) bg-muted', className)}>
      <Image src={anh} alt="" fill unoptimized className="object-contain" />
    </div>
  )
}

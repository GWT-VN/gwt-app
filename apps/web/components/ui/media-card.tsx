import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ImageSquare } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'
import { AspectRatio } from './aspect-ratio'
import { Card } from './card'

const NEN = {
  cover: 'bg-muted',
  contain: 'bg-(--color-background-info-soft)',
  net: 'border-0 border-b border-solid border-(--border) bg-(--white)',
}

/**
 * MediaCard — thẻ có ảnh ở trên, chữ ở dưới (thư viện sản phẩm, bài có tranh). Ghép `Card` + `AspectRatio` của DS.
 * - `vua="contain"`: ảnh cắt nền / hình vẽ nét, đặt trên nền xanh nhạt CỐ ĐỊNH ở cả hai theme (máy đen, nét đen vẫn rõ ở nền tối).
 * - `vua="net"`: hình vẽ nét đen nền trắng đặc (HDSD) → nền trắng cố định, có vạch ngăn với phần chữ.
 *   `vua="cover"` (mặc định): tranh, ảnh chụp phủ kín ô.
 * - Có `href` → cả thẻ bấm được, tên thẻ là link thật (một link cho trình đọc màn hình). Không `href` → thẻ tĩnh, không đổi khi rê.
 * - Thiếu ảnh → `bieuTuong` (icon to, màu info) trên cùng nền; không có cả hai thì ô giữ nguyên cỡ, ghi "Chưa có ảnh".
 */
export function MediaCard({ anh, bieuTuong, vua = 'cover', tiLe = 4 / 3, href, tieuDe, moTa, phu, className }: {
  anh?: string
  bieuTuong?: ReactNode
  vua?: 'cover' | 'contain' | 'net'
  tiLe?: number
  href?: string
  tieuDe: string
  moTa?: ReactNode
  /** Hàng nhãn dưới cùng (Badge). */
  phu?: ReactNode
  className?: string
}) {
  return (
    <Card
      data-slot="media-card"
      className={cn(
        'relative flex flex-col overflow-hidden p-0',
        href && 'transition-[border-color] duration-150 ease-[ease] hover:border-(--alpha-25)',
        className,
      )}
    >
      <AspectRatio ratio={tiLe} className={NEN[vua]}>
        {anh ? (
          <Image src={anh} alt="" fill unoptimized className={vua === 'cover' ? 'object-cover object-[50%_42%]' : 'object-contain p-4'} />
        ) : bieuTuong ? (
          <div className="flex size-full items-center justify-center text-(--blue-500)">{bieuTuong}</div>
        ) : (
          <div className={cn('flex size-full flex-col items-center justify-center gap-1 text-[12px] leading-[18px]', vua === 'cover' ? 'text-muted-foreground' : 'text-(--gray-500)')}>
            <ImageSquare aria-hidden="true" className="size-6" />
            Chưa có ảnh
          </div>
        )}
      </AspectRatio>
      <div className="flex flex-1 flex-col gap-1 border-none p-4">
        <div className="border-none text-[14px] leading-[20px] font-semibold">
          {href ? (
            <Link
              href={href}
              data-slot="media-card-link"
              className="text-foreground no-underline [outline:none] after:absolute after:inset-0 after:rounded-(--radius-xl) focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring focus-visible:after:outline-solid"
            >
              {tieuDe}
            </Link>
          ) : tieuDe}
        </div>
        {moTa && <div className="border-none text-[13px] leading-[18px] text-muted-foreground">{moTa}</div>}
        {phu && <div className="mt-auto flex flex-wrap gap-1 border-none pt-2">{phu}</div>}
      </div>
    </Card>
  )
}

import type { ReactNode } from 'react'
import Image from 'next/image'
import { ImageSquare } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'
import { Item, ItemContent, ItemMedia } from './item'

/**
 * FlowAnh — quy trình mà mỗi bước là một THẺ CÓ ẢNH (`Item` viền), đứng theo thứ tự (không mũi tên — CEO 25/12). Dùng ở hệ lọc tổng: nước đi qua
 * thiết bị nào, mỗi thiết bị thay gì (CEO 25/12). Khác `Flow` (bước là viên chữ): dùng khi hình của từng bước là thông tin.
 * - Rộng ≥ 440 (container): trái → phải, thẻ bằng nhau, ảnh trên chữ dưới. Hẹp hơn: trên → xuống, ảnh trái chữ phải.
 * - Ảnh nền trong, cùng khung cao và cùng tỉ lệ (vật thấp thì chừa trên dưới). Ảnh trang trí (`alt=""`): tên bước nằm trong nội dung.
 *   Thiếu `anh` → "Chưa có ảnh", thẻ giữ nguyên cỡ.
 */
export function FlowAnh({ 'aria-label': nhan, className, children }: { 'aria-label': string; className?: string; children: ReactNode }) {
  return (
    <div data-slot="flow-anh" className={cn('@container min-w-0 border-none border-current', className)}>
      <ol role="list" aria-label={nhan} className="m-0 flex list-none flex-col gap-3 p-0 @[440px]:flex-row">
        {children}
      </ol>
    </div>
  )
}

export function FlowAnhBuoc({ anh, className, children, ...props }: { anh?: string; className?: string; children: ReactNode; [k: `data-${string}`]: string | undefined }) {
  return (
    <li data-slot="flow-anh-buoc" className={cn('flex min-w-0 @[440px]:flex-1 @[440px]:basis-0', className)} {...props}>
      <Item variant="outline" className="w-full min-w-0 flex-nowrap items-center gap-3 p-3 @[440px]:flex-col @[440px]:items-stretch">
        <ItemMedia className="h-28 w-20 translate-y-0 self-center rounded-(--radius-md) bg-muted @[440px]:h-40 @[440px]:w-full">
          {anh ? (
            <Image src={anh} alt="" width={180} height={480} unoptimized className="h-24 w-auto @[440px]:h-36" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-center text-[12px] leading-[18px] text-muted-foreground">
              <ImageSquare aria-hidden="true" className="size-6" />
              Chưa có ảnh
            </span>
          )}
        </ItemMedia>
        <ItemContent className="min-w-0 gap-0">{children}</ItemContent>
      </Item>
    </li>
  )
}

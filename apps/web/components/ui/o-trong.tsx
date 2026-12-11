import type { ComponentProps } from 'react'
import { Plus } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'

/**
 * OTrong — ô TRỐNG của bảng (CEO 02/12 "không cho hiện dấu gạch… hover vào thì hiện text mờ 'thêm + loại nội dung'").
 * - Không "—". Cả ô là vùng bấm: nút phủ kín ô (`absolute inset-0`) → `TableCell` chứa nó phải có `relative`.
 * - Bình thường trong suốt; rê / focus phím / đang mở (`aria-expanded`) → "+ Thêm <nhan>" chữ tertiary + nền alpha-05 ôm nhãn. Đệm ngang 20 =
 *   đệm ô `td` (table-styles) → chữ thẳng chữ tiêu đề cột. Cột canh phải (`text-right`, vd Hạn) → nhãn dồn phải theo (đo 03/12: lệch 24px).
 * - `data-o-trong` (không dùng `data-slot`: trigger `asChild` của Popover ghi đè) — bảng kẻ lưới bám vào đây để về đệm 14/10.
 * - Trình đọc màn hình luôn nghe "Thêm <nhan>". Dùng làm trigger `asChild` của menu / pop, hoặc `onClick`.
 */
export function OTrong({ nhan, className, ...props }: ComponentProps<'button'> & { nhan: string }) {
  return (
    <button
      type="button"
      data-o-trong=""
      className={cn(
        'group/otrong absolute inset-0 flex cursor-pointer items-center in-[.text-right]:justify-end border-none bg-transparent px-5 text-left [font:inherit] text-(--color-text-tertiary)',
        'opacity-0 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100',
        'outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid focus-visible:outline-(--ring)',
        className,
      )}
      {...props}
    >
      {/* Nền rê chỉ ôm NHÃN (CEO 02/12 "hover xung quanh cái label thôi, không phải cả ô"); vùng bấm vẫn cả ô. Hình nền
          = `oSua` (CEO 03/12 "các hành vi vẫn chưa đồng bộ" — thay viên thuốc 02/12): cao 30, bo radius-md 8, toả ra ngoài 6
          (âm lề = đệm) → chữ "+" vẫn thẳng mép chữ tiêu đề cột. */}
      <span className="-mx-1.5 flex min-h-[30px] min-w-0 items-center gap-1 rounded-(--radius-md) px-1.5 transition-colors duration-150 group-hover/otrong:bg-(--alpha-05) group-aria-expanded/otrong:bg-(--alpha-05)">
        <Plus aria-hidden="true" className="size-(--control-icon-size-xs) shrink-0" />
        <span className="min-w-0 truncate">Thêm {nhan}</span>
      </span>
    </button>
  )
}

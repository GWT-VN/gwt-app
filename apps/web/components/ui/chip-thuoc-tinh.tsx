import { cloneElement, isValidElement, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './button'

/**
 * ChipThuocTinh — một thuộc tính của bản ghi dạng chip, học HÀNH VI hàng thuộc tính của Linear ("Backlog · Priority ·
 * Assignee · Labels" — CEO 02/12). Không cột nhãn: có giá trị → icon + giá trị; trống → icon + TÊN thuộc tính chữ mờ.
 * - Ghép từ DS `Button outline sm` (pill cao 28; chữ 12 — nhỏ hơn chữ tab 14: CEO 02/12 "to ra chút" rồi "nhỏ xuống 2px… vẫn phải nhỏ hơn tab") — không vẽ tay. Dùng làm trigger `asChild` của `DropdownMenu` / `Popover`: bấm →
 *   menu / pop của bên gọi.
 * - Trình đọc màn hình nghe "Tên: giá trị" (tên thuộc tính ở chữ ẩn trước giá trị); trống nghe "Tên: chưa có".
 * - `HangChipThuocTinh`: hàng chip, khoảng 8, xuống dòng khi hẹp.
 * - Icon nhỏ trong chip TỰ thành nét ĐẶC `weight="fill"` (CEO 02/12: icon cỡ nhỏ thế thì dùng dạng solid — nét
 *   mảnh 12px mờ, khó nhận). Chỉ áp icon Phosphor (component); logo thương hiệu là `<svg>` thô → giữ nguyên.
 */
export function ChipThuocTinh({
  icon,
  nhan,
  giaTri,
  className,
  ...props
}: ComponentProps<'button'> & { icon?: ReactNode; nhan: string; giaTri?: ReactNode }) {
  const trong = giaTri === null || giaTri === undefined || giaTri === false || giaTri === ''
  const dac = isValidElement<{ weight?: string }>(icon) && typeof icon.type !== 'string' ? cloneElement(icon, { weight: 'fill' }) : icon
  // Icon Phosphor có khoảng trống ~2px trong ô 16 → đệm trái trừ 2 để mép NÉT icon cách viền bằng đệm phải của chữ (CEO 02/12
  // "padding trái phải đều nhau"). Logo kênh (`data-logo`) vẽ kín ô → giữ nguyên.
  // Avatar 20 trong chip 28 → đệm trái 4 = khe trên/dưới, vòng tròn đồng tâm với đầu bo của chip.
  // Nền trắng `bg-card` như thẻ (CEO 03/12 "chip này cũng cho nền trắng"): nền khung FCFCFC, outline trong suốt thì chìm.
  return (
    <Button type="button" variant="outline" size="sm" className={cn('max-w-full bg-card disabled:not-data-loading:bg-card text-[12px] [&_svg]:size-(--control-icon-size-xs) has-[>svg:first-child:not([data-logo])]:pl-[calc(var(--control-gutter-sm)*1.33-2px)] has-[>[data-slot=avatar]:first-child]:pl-1', className)} {...props}>
      {dac}
      <span className="sr-only">{nhan}: </span>
      <span className={cn('min-w-0 truncate', trong && 'text-muted-foreground')}>
        {trong ? (
          <>
            <span aria-hidden="true">{nhan}</span>
            <span className="sr-only">chưa có</span>
          </>
        ) : (
          giaTri
        )}
      </span>
    </Button>
  )
}

/**
 * Cỡ chip của hàng (= Button sm pill: cao 28, đệm ngang 10×1.33, chữ 12) — ghép vào phần tử KHÁC chip đặt trong hàng (vd nhãn trạng
 * thái màu đã chọn) để mọi viên cùng cao + đệm (CEO 02/12: nhãn trạng thái thấp/hẹp hơn chip khác là "vô lý").
 */
export const coChipThuocTinh = 'h-(--control-size-sm) px-[calc(var(--control-gutter-sm)*1.33)] text-[12px]'

export function HangChipThuocTinh({ className, ...props }: ComponentProps<'div'>) {
  return <div role="group" className={cn('flex flex-wrap items-center gap-2 border-none border-current', className)} {...props} />
}

// Nguồn: shadcn/ui new-york-v4 @45bbf9b (MIT) — xem THIRD-PARTY-NOTICES.md
// File THƯỜNG (không 'use client'): server component gọi được `buttonVariants()` (vd `<Link className={buttonVariants()}>`).
import { cva } from 'class-variance-authority'

/**
 * Button — khung shadcn, giá trị chép từ khối `.ui-btn` trong ds/nguon/bundle.css (artifact bản 26).
 * - Thứ tự khoá variants có chủ ý: size → shape → variant, để class của variant (vd link `h-auto p-0`) đứng sau
 *   class của size và thắng qua tailwind-merge; compoundVariants (shape rounded) đứng sau cùng, khớp thứ tự cascade
 *   bundle.css (`[data-shape="rounded"]` khai sau `[data-variant="link"]`).
 * - Hover/active gắn `not-disabled:not-aria-disabled:` (khớp cả <a> khi asChild) → nút disabled/loading không đổi nền.
 * - Loading (spec §5.1) = `aria-disabled="true"` + `aria-busy="true"`, KHÔNG `disabled`: nút giữ focus suốt lúc chờ
 *   (disabled làm trình duyệt thả focus ra body), bấm/Enter/Space lần nữa bị chặn (`preventDefault` ở onClick → nút
 *   submit không gửi lại form, kể cả Enter trong ô của form; `<a>` asChild không điều hướng). Giữ màu biến thể như
 *   preview.html (nút "Đang lưu" không xám): kiểu disabled gắn `not-data-loading:`.
 * - Viền outline = box-shadow inset 1px (y bundle.css), không dùng border → không đổi kích thước hộp.
 * - Bo pill = --radius-full (9999px) như bundle.css, không dùng `rounded-full` (calc(infinity*1px)) để computed style
 *   khớp số artifact.
 * - `variant` + `size` đủ giá trị shadcn (R19). `xs`/`icon-xs`/`icon-lg` artifact chưa có → nối thang token một bậc
 *   (xs = control-size-2xs 24 như shadcn h-6 và InputGroupButton; icon-lg = control-size-lg 36). `shape` + `loading`
 *   là phần GWT thêm.
 */
export const buttonVariants = cva(
  [
    'relative inline-flex items-center justify-center gap-1.5 rounded-(--radius-full) cursor-pointer select-none',
    // border-none border-current = `.ui-btn { border: 0 }` (rộng 0 sẵn từ preflight; kiểu none, màu currentColor thay cho
    // `0 solid` + `border-color: var(--border)` chung của app — đo bằng ds/so-khop.mjs).
    // Muốn có viền thì thêm `border-solid` (base là border-none để khớp artifact `.ui-btn{border:0}`).
    'border-none border-current',
    // Không reset font-feature-settings: nút kế thừa cv11/ss03 của DsRoot (CEO chốt 19/11 "bật cho đồng bộ"); artifact
    // tắt chúng trên nút chỉ do shorthand `font:` của .ui-btn — lyDo ghi trong ds/so-khop/button.json.
    'font-medium text-[14px] leading-none whitespace-nowrap',
    'transition-[background-color,box-shadow,color,opacity] duration-150 ease-[ease]',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
    'disabled:not-data-loading:cursor-not-allowed disabled:not-data-loading:bg-(--color-background-disabled)',
    'disabled:not-data-loading:text-(--color-text-disabled) disabled:not-data-loading:[box-shadow:none]',
    'data-loading:cursor-progress [&_svg]:size-(--control-icon-size-md)',
  ],
  {
    variants: {
      size: {
        default: 'h-(--control-size-md) px-[calc(var(--control-gutter-md)*1.33)]',
        xs: 'h-(--control-size-2xs) px-[calc(var(--control-gutter-xs)*1.33)] gap-1 text-[12px] [&_svg]:size-(--control-icon-size-xs)',
        sm: 'h-(--control-size-sm) px-[calc(var(--control-gutter-sm)*1.33)] gap-1',
        lg: 'h-(--control-size-lg) px-[calc(var(--control-gutter-md)*1.33)]',
        icon: 'size-(--control-size-md) p-0',
        'icon-xs': 'size-(--control-size-2xs) p-0 [&_svg]:size-(--control-icon-size-xs)',
        'icon-sm': 'size-(--control-size-sm) p-0',
        'icon-lg': 'size-(--control-size-lg) p-0',
      },
      shape: { pill: '', rounded: '' },
      variant: {
        default: [
          'bg-primary text-primary-foreground',
          'not-disabled:not-aria-disabled:hover:bg-(--color-background-primary-solid-hover)',
          'not-disabled:not-aria-disabled:active:bg-(--color-background-primary-solid-active)',
        ],
        secondary: [
          'bg-secondary text-secondary-foreground',
          'not-disabled:not-aria-disabled:hover:bg-(--color-background-secondary-soft-hover)',
          'not-disabled:not-aria-disabled:active:bg-(--color-background-secondary-soft-active)',
        ],
        outline: [
          'bg-transparent text-foreground [box-shadow:inset_0_0_0_1px_var(--input)]',
          'not-disabled:not-aria-disabled:hover:bg-(--color-background-primary-outline-hover) not-disabled:not-aria-disabled:hover:text-accent-foreground',
          'not-disabled:not-aria-disabled:hover:[box-shadow:inset_0_0_0_1.5px_var(--foreground)]', // CEO 01/12: rê 1,5px màu chữ chính (Airbnb)
          'not-disabled:not-aria-disabled:active:bg-(--color-background-primary-outline-active)',
          'focus-visible:-outline-offset-1',
          'disabled:not-data-loading:bg-transparent',
          'disabled:not-data-loading:[box-shadow:inset_0_0_0_1px_var(--color-border-disabled)]',
        ],
        // GWT thêm (CEO 02/12, tham chiếu Notion): nút viên ở đầu trang cùng hàng với Breadcrumb `variant="chip"` — viền
        // inset 1px `--input` như outline; RÊ = tô cả viên nền alpha-05 và bỏ viền (không kẻ 1,5px như outline).
        chip: [
          'bg-background text-foreground [box-shadow:inset_0_0_0_1px_var(--input),var(--shadow-100)]', // viền + bóng nhẹ dưới (Notion)
          'not-disabled:not-aria-disabled:hover:bg-(--alpha-05) not-disabled:not-aria-disabled:hover:[box-shadow:inset_0_0_0_1px_transparent]',
          'not-disabled:not-aria-disabled:active:bg-(--alpha-08) aria-expanded:bg-(--alpha-05) aria-expanded:[box-shadow:inset_0_0_0_1px_transparent]',
          'focus-visible:-outline-offset-1',
        ],
        ghost: [
          'bg-transparent text-foreground',
          'not-disabled:not-aria-disabled:hover:bg-accent not-disabled:not-aria-disabled:hover:text-accent-foreground',
          // Đang bật (pressed/expanded/checked) thì nền accent thắng :active — bundle.css khai rule đó sau :active.
          // `data-state=on`: Toggle / ToggleGroupItem (toggle-group.tsx) — README DataViewToolbar "đang chọn/bật/mở: nền
          // accent". Bọc trong Tooltip thì Trigger asChild đè data-state ("closed") → aria-* mới là tín hiệu chắc chắn.
          'not-disabled:not-aria-disabled:not-aria-pressed:not-aria-expanded:not-aria-checked:not-data-[state=on]:active:bg-(--color-background-primary-ghost-active)',
          'aria-pressed:bg-accent aria-checked:bg-accent aria-expanded:bg-accent data-[state=on]:bg-accent',
          'focus-visible:-outline-offset-1 disabled:not-data-loading:bg-transparent',
        ],
        destructive: [
          'bg-destructive text-destructive-foreground',
          'not-disabled:not-aria-disabled:hover:bg-(--color-background-danger-solid-hover)',
          'not-disabled:not-aria-disabled:active:bg-(--color-background-danger-solid-hover)',
          'focus-visible:outline-(--color-ring-danger)',
        ],
        link: [
          'bg-transparent text-(--blue-500) in-data-[theme=dark]:text-(--blue-300) h-auto p-0 rounded-(--radius-sm)',
          'not-disabled:not-aria-disabled:hover:underline not-disabled:not-aria-disabled:hover:underline-offset-[0.1em]',
        ],
      },
    },
    compoundVariants: [
      { shape: 'rounded', size: ['default', 'lg'], class: 'rounded-(--radius-md) px-(--control-gutter-md)' },
      { shape: 'rounded', size: ['icon', 'icon-lg'], class: 'rounded-(--radius-md)' },
      { shape: 'rounded', size: ['xs', 'sm', 'icon-xs', 'icon-sm'], class: 'rounded-(--radius-sm)' },
      { shape: 'rounded', size: 'sm', class: 'px-(--control-gutter-sm)' },
      { shape: 'rounded', size: 'xs', class: 'px-(--control-gutter-xs)' },
    ],
    defaultVariants: { variant: 'default', size: 'default', shape: 'pill' },
  },
)

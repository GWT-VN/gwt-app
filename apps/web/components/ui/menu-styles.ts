import { cn } from '@/lib/utils'

/**
 * Kiểu menu dùng chung (DropdownMenu, ContextMenu, Menubar…) — chép từ khối `.ui-menu*` của ds/nguon/bundle.css
 * ("Popover / Menu (OpenAI Menu.module.css)"). Chỉ là chuỗi class (token ChatGPT thay class gốc của shadcn): mỗi họ menu
 * (dropdown-menu.tsx, context-menu.tsx, menubar.tsx — khung shadcn new-york-v4) tự gắn vào primitive Radix của nó.
 * `border-none border-current` ở mọi phần: div/span Radix ăn preflight `0 solid var(--border)` của app; artifact là
 * `border: 0` / không viền (cùng cách Tooltip).
 */

/**
 * `.ui-menu`: min 200, padding --menu-gutter (6), bo --radius-xl (12), nền popover, shadow + hairline, chữ 14/20.
 * z-90: menu nổi trên mọi lớp — bundle.css `.b-noi` (menu thả) và `.b-chuotphai` (menu chuột phải) đều `z-index: 90`
 * (trên tooltip 80). Radix Popper chép z-index của content lên lớp bọc `position: fixed` → z có tác dụng thật.
 * Trần cao: `.b-noi` (bundle.css ~729) `max-height: min(420px, calc(100vh - 16px)); overflow-y: auto` — menu dài ở khung
 * nhìn thấp cuộn bên trong thay vì tràn khỏi màn. ContextMenu chỉ đóng khi cuộn NGOÀI `[role=menu]` (context-menu.tsx).
 */
export const menuContent = [
  'z-90 min-w-[200px] p-(--menu-gutter) rounded-(--radius-xl) border-none border-current outline-none',
  'max-h-[min(420px,calc(100vh-16px))] overflow-y-auto',
  'bg-popover text-popover-foreground [box-shadow:var(--shadow),var(--shadow-hairline)] text-[14px] leading-[20px]',
].join(' ')

/**
 * `.ui-menu-item`: flex, gap 6 (--menu-item-gap), padding 6 8, bo 6 (= --menu-radius − --menu-gutter, bundle.css gõ
 * 6px), con trỏ pointer. Mục đang sáng = `data-highlighted` của Radix (chuột rê hoặc phím ↑/↓ — Radix chỉ cho MỘT mục
 * sáng) → nền alpha-08, tối alpha-10 (--menu-item-background-color). KHÔNG tô theo `:hover`: chuột nằm trên X rồi ↓
 * sang Y thì X vẫn :hover → hai mục sáng cùng lúc. Focus phím: viền 2px ring lùi vào −2 (trừ khi đang bị trỏ).
 * Chặn quyền (`aria-disabled`, xem `itemDisabled`): vẫn hiện, focus được, chữ color-text-disabled, not-allowed, nền
 * trong suốt kể cả khi đang sáng (y `.ui-menu-item[aria-disabled="true"]` khai sau `[data-highlighted]`). Icon 16 màu
 * muted-foreground (icon có class `text-*` riêng — vd ✓ của checkbox — giữ màu của nó, như `.ui-menu-item .ui-check`).
 */
export const menuItem = [
  'relative flex w-full items-center gap-1.5 px-2 py-1.5 rounded-[6px] border-none border-current',
  // [outline:none] (shorthand, không phải outline-none): reset cả width/màu của rule UA :focus-visible khi Radix focus item.
  'cursor-pointer select-none [outline:none] text-left',
  '[--menu-item-bg:var(--alpha-08)] in-data-[theme=dark]:[--menu-item-bg:var(--alpha-10)]',
  'data-highlighted:bg-(--menu-item-bg) aria-disabled:data-highlighted:bg-transparent',
  // Mục là NHÃN MÀU (Badge con trực tiếp — menu chọn trạng thái): nhãn tự viền khi sáng (`in-data-highlighted` của Badge)
  // → bỏ nền xám chồng lên (CEO 02/12 "ko cần lớp overlay xám ở đây").
  'has-[>[data-slot=badge]]:data-highlighted:bg-transparent',
  // Vòng focus: y `.ui-menu-item:focus-visible`, NHƯNG bỏ khi item đang bị trỏ — Radix gọi focus() lúc rê chuột, và
  // Chrome tính focus() đó là :focus-visible khi chưa có cú click nào đổi focus (trigger chặn mousedown) → rê chuột hiện
  // vòng (đo thật ở so-khop). Bàn phím + chuột nằm trên item khác vẫn thấy vòng.
  '[&:focus-visible:not(:hover)]:outline-2 [&:focus-visible:not(:hover)]:outline-solid',
  '[&:focus-visible:not(:hover)]:-outline-offset-2 [&:focus-visible:not(:hover)]:outline-ring',
  'aria-disabled:cursor-not-allowed aria-disabled:text-(--color-text-disabled)',
  '[&>svg]:size-4 [&>svg]:shrink-0 [&>svg:not([class*=text-])]:text-muted-foreground',
].join(' ')

/**
 * Mục mở menu con (thêm ở repo 20/11 — artifact không có menu con; nguồn là prototype menu thuộc tính CEO duyệt): như
 * menuItem + giữ nền sáng khi menu con đang mở (focus đã sang menu con → mục cha mất data-highlighted).
 */
export const menuSubTrigger = `${menuItem} data-[state=open]:bg-(--menu-item-bg)`

/**
 * Khung menu con = khung menu (menuContent) + R14 không tràn ngang khổ hẹp: rộng tối thiểu 200 nhưng không quá chỗ
 * trống Radix đo được (biến available-width của Popper) và không quá khung nhìn trừ 8 mỗi mép (= collisionPadding).
 * min-width thắng max-width trong CSS → min cũng phải kẹp theo chỗ trống. Kiểu "drill-in" cho điện thoại: đang mở.
 */
export const menuSubContent = cn(
  menuContent,
  'min-w-[min(200px,var(--radix-popper-available-width,200px))]',
  'max-w-[min(calc(100vw-16px),var(--radix-popper-available-width,100vw))]',
)

/**
 * Vị trí menu con: alignOffset −6 = −`--menu-gutter` → mục đầu menu con thẳng hàng mục cha (khung con có padding 6);
 * sideOffset 4 = như DropdownMenuContent. Số trần vì Radix nhận số px, không nhận biến CSS.
 */
export const MENU_SUB = { alignOffset: -6, sideOffset: 4 } as const

/** Ô tìm ở đầu menu con (MenuTimKiem): lề 2 2 6 — prototype menu thuộc tính. */
export const menuTimKiem = 'px-0.5 pt-0.5 pb-1.5 border-none border-current'

/**
 * Prop `inset` của shadcn (Item, Label, SubTrigger → `data-inset`): đẩy chữ thẳng cột chữ của mục có icon. shadcn `pl-8`
 * = đệm 8 + icon 16 + gap 8; DS: đệm 8 (px-2) + icon 16 + gap 6 (--menu-item-gap) = 30 → `pl-7.5` (--spacing 4).
 */
export const menuInset = 'data-inset:pl-7.5'

/**
 * Menubar (shadcn new-york-v4 — artifact CHƯA có): thanh `h-9 gap-1 p-1 rounded-md border bg-background shadow-xs` gán
 * token — cao 36 (--control-size-lg), bo 8 (--radius-md), viền 1 `--border`, bóng --shadow-100 (bậc nhỏ nhất ≈ shadow-xs).
 */
export const menubar = [
  'flex h-(--control-size-lg) items-center gap-1 p-1 rounded-(--radius-md)',
  'border border-solid border-(--border) bg-background [box-shadow:var(--shadow-100)]',
].join(' ')

/**
 * Nút của Menubar: shadcn `px-2 py-1 rounded-sm text-sm font-medium`, sáng khi focus / đang mở (`bg-accent`) → đệm 4 8,
 * bo 6 như mục menu, 14/20 medium, nền --menu-item-bg (cùng nền mục đang trỏ). Thêm: rê chuột cũng sáng (nút bấm được);
 * vòng focus phím 2px ring lùi vào −2 như mục menu ([outline:none] + focus-visible outline-solid — luật NGUON).
 */
export const menubarTrigger = [
  'flex items-center px-2 py-1 rounded-[6px] border-none border-current bg-transparent',
  'cursor-pointer select-none [outline:none] text-[14px] leading-[20px] font-medium text-foreground',
  '[--menu-item-bg:var(--alpha-08)] in-data-[theme=dark]:[--menu-item-bg:var(--alpha-10)]',
  'hover:bg-(--menu-item-bg) focus:bg-(--menu-item-bg) data-[state=open]:bg-(--menu-item-bg)',
  'focus-visible:outline-2 focus-visible:outline-solid focus-visible:-outline-offset-2 focus-visible:outline-ring',
].join(' ')

/**
 * Vị trí khung menu của Menubar (shadcn): căn đầu, alignOffset −4 = −đệm thanh (khung thẳng mép thanh), sideOffset 8
 * (= đệm 4 + 4 — cách mép dưới thanh 4 như DropdownMenu cách nút).
 */
export const MENUBAR_CONTENT = { align: 'start', alignOffset: -4, sideOffset: 8 } as const

/** `.ui-menu-item[data-variant="destructive"]`: chữ color-text-danger, icon theo màu chữ. Ghép SAU menuItem qua cn(). */
export const menuItemDestructive = 'text-(--color-text-danger) [&>svg:not([class*=text-])]:text-current'

/** `.ui-menu-label`: padding 6 8, 12/18, 600, muted-foreground. */
export const menuLabel =
  'px-2 py-1.5 border-none border-current text-[12px] leading-[18px] font-semibold text-muted-foreground'

/** `.ui-menu-sep`: cao 1, nền border, tràn mép menu (margin 6 −6). */
export const menuSeparator = 'h-px my-1.5 -mx-(--menu-gutter) border-none border-current bg-border'

/** `.ui-menu-shortcut`: căn phải, 12/18, muted-foreground. */
export const menuShortcut = 'ml-auto border-none border-current text-[12px] leading-[18px] text-muted-foreground'

/** `.ui-menu-item .ui-check`: ✓ căn phải, 16, màu foreground. Gắn lên chính <svg> (con trực tiếp của item). */
export const menuCheck = 'ml-auto size-4 shrink-0 text-foreground'

/**
 * Item disabled theo WAI-ARIA APG (menu pattern): VẪN focus được — ↑/↓ và gõ chữ đầu dừng ở nó, có vòng focus — nhưng
 * không kích hoạt; người dùng thấy (và trình đọc màn hình đọc) thao tác kèm lý do bị chặn. Vì thế KHÔNG truyền
 * `disabled` cho Radix (Radix loại item khỏi bàn phím): tự gắn `aria-disabled` + `data-disabled`, và `onSelect`
 * preventDefault (menu không đóng, onSelect của bên gọi không chạy). `onClick` cũng bị THAY (onClick của bên gọi không
 * chạy): Radix chạy props.onClick trước handleSelect, và item `asChild` bọc `<a>`/`<Link>` vẫn điều hướng khi bấm lẫn
 * Enter/Space (Radix gọi `.click()`) → preventDefault + stopPropagation. Rải SAU `{...props}` để đè onClick của props.
 * Checkbox: bên gọi còn phải bỏ onCheckedChange — Radix gọi nó bất kể preventDefault.
 */
export function itemDisabled(disabled: boolean | undefined, onSelect?: (e: Event) => void) {
  return disabled
    ? {
        'aria-disabled': true as const,
        'data-disabled': '',
        onSelect: (e: Event) => e.preventDefault(),
        onClick: (e: { preventDefault(): void; stopPropagation(): void }) => {
          e.preventDefault()
          e.stopPropagation()
        },
      }
    : { onSelect }
}

// File THƯỜNG (không 'use client'): chuỗi class — server component đọc được.
import { cn } from '@/lib/utils'

/**
 * Kiểu ListView — chép từ khối "A. danh sách nhẹ" (`.b-ds*`, `.b-ticket`, `.b-nhan-dau`, `.b-mo-ticket`, `.b-nhom-*`) và
 * hai `@container` (≤ 860 / ≤ 480) của ds/nguon/bundle.css (bản 40), đúng bảng Thông số README ListView.
 * Mốc container: Tailwind `@max-[860px]` = `width < 860px` (nguồn `max-width: 860px` = ≤ 860) — lệch đúng 1px ở 860.
 * Mọi phần tử tắt viền preflight của app (`0 solid var(--border)`) rồi mới khai viền cần có.
 */
const kv = 'border-none border-current'

/** Vỏ: container query trên vùng đặt danh sách (README "container query trên vùng trang"). */
export const vo = cn(kv, '@container min-w-0')

/**
 * `.b-ds`: KHÔNG lề âm (CEO 25/11, kiểu Notion) — nền rê/chọn của dòng thẳng mép nội dung trang (tiêu đề, nền tab, ô
 * thêm nhanh); chữ đầu cột / nhãn nhóm / nội dung dòng thụt 16 = thẳng chữ của tab. Trước: −8 → nền thò ra ngoài 8,
 * chữ lệch 8 so với mọi lớp khác.
 */
export const bang = kv

/**
 * `.b-ds-hang` (chung đầu cột + dòng): lưới theo cột (`--lv-cot`; ≤ 860 bỏ rãnh cột `anKhiHep` → `--lv-cot-hep` — nguồn
 * giữ rãnh 40 của Chủ đã ẩn, để trống cuối dòng), khoảng 12, cao ≥ 50, đệm 4/16, bo radius-xl, không outline.
 * Điện thoại: 2 dòng "tren trenPhai" / "duoi duoiPhai", cách dòng 4, đệm dọc 10.
 */
export const hang = cn(
  kv,
  'relative grid grid-cols-(--lv-cot) @max-[860px]:grid-cols-(--lv-cot-hep) items-center gap-3 min-h-[50px] px-4 py-1',
  'rounded-(--radius-xl) [outline:none]',
  "@max-[480px]:grid-cols-[minmax(0,1fr)_auto] @max-[480px]:[grid-template-areas:'tren_trenPhai'_'duoi_duoiPhai']",
  '@max-[480px]:gap-y-1 @max-[480px]:py-2.5',
)

/** `.b-ds-dau`: cao ≥ 36, chữ 12/18 muted; điện thoại ẩn hẳn. */
// Chữ đầu cột như tiêu đề Bảng khuôn F (CEO 27/11 áp mọi bảng): 12/18 600 VIẾT HOA giãn nhẹ, tertiary.
export const hangDau = cn(
  hang,
  'min-h-(--control-size-lg) text-[12px] leading-[18px] font-semibold uppercase **:uppercase tracking-wide text-(--color-text-tertiary) @max-[480px]:hidden',
)

/**
 * Dòng dữ liệu: con trỏ tay; kẻ dưới 1px alpha-05 cách mép 12 (`::after`), ẩn khi chính dòng hoặc dòng KẾ đang rê/focus;
 * rê / focus trong dòng → nền alpha-05 (một lớp); focus phím chính dòng → vòng trong 2px ring; đang xem (`data-xem`) →
 * alpha-06. Nhãn trong dòng cao 22 = avatar (`.b-ds-hang .ui-badge`).
 */
export const hangDong = cn(
  hang,
  'cursor-pointer hover:bg-(--alpha-05) focus-within:bg-(--alpha-05) data-xem:bg-(--alpha-06)!',
  "after:content-[''] after:absolute after:left-3 after:right-3 after:bottom-0 after:h-px after:bg-(--alpha-05)",
  'after:border-none after:border-current after:pointer-events-none',
  'hover:after:opacity-0 focus-within:after:opacity-0',
  '[&:has(+[data-slot=list-view-row]:hover)]:after:opacity-0 [&:has(+[data-slot=list-view-row]:focus-within)]:after:opacity-0',
  'focus-visible:[box-shadow:inset_0_0_0_2px_var(--ring)]',
  '[&_[data-slot=badge]]:h-(--control-size-3xs)',
)

/**
 * `tron` — danh sách TRƠN (CEO 03/12): dòng không kẻ dưới, cao ≥ 36 (= đầu cột) thay 50. Đầu cột VẪN hiện (CEO 03/12 "vẫn
 * cho hiện label luôn"). Rê / focus / đang xem giữ nguyên.
 */
export const hangTron = 'min-h-(--control-size-lg) after:hidden'

/**
 * `chon` — cột Ô CHỌN đầu dòng (CEO 03/12 "giữ hàng checkbox này cho mọi view… giữ đúng vị trí ở cột giống như view
 * đầu tiên"): ô tick ở mép 8 = ô tick cột chọn của Bảng khuôn F (`table-styles.cotChon` md:pl-2) → đổi dạng xem ô tick
 * không nhảy. Cột rộng 28 (= 36 của Bảng trừ đệm 8). Điện thoại: cột chọn đứng dọc hai dòng.
 */
export const COT_CHON = '1.75rem'
export const hangChon = cn(
  'pl-2',
  '@max-[480px]:grid-cols-[1.75rem_minmax(0,1fr)_auto]',
  "@max-[480px]:[grid-template-areas:'chon_tren_trenPhai'_'chon_duoi_duoiPhai']",
)
/** Ô chọn của dòng / ô "chọn tất cả" ở đầu cột: LUÔN HIỆN như cột ô chọn của Bảng (CEO 03/12 "cho hiện luôn checkbox"). */
export const oChon = cn(kv, 'flex items-center @max-[480px]:[grid-area:chon]')
export const dauChon = cn(kv, 'flex items-center')

/** `moKhi="ten"`: chỉ bấm tên / mã mới mở → dòng không con trỏ tay (bấm chỗ trống không làm gì). */
export const hangChiMoTen = 'cursor-default'
/**
 * Dòng chân bảng kiểu Notion (CEO 27/11 gửi ảnh bảng trống Notion): `dongCuoi` = dòng "+ Mới" NẰM TRONG bảng (đệm 16 như
 * chữ dòng, cao 50, kẻ dưới như dòng thật); `dongTrong` = dòng kẻ trống bên dưới khi bảng chưa có bản ghi (chỉ để nhìn).
 */
const keDuoi = "relative after:content-[''] after:absolute after:left-3 after:right-3 after:bottom-0 after:h-px after:bg-(--alpha-05) after:border-none after:border-current"
export const dongCuoi = cn(kv, keDuoi, 'flex min-h-[50px] items-center px-4')
export const dongTrong = cn(kv, keDuoi, 'h-[50px]')
/** Dòng nháp của `DongThem` (CEO 25/11 "ra hẳn một hàng trống"): cùng lưới cột, nền đang gõ alpha-05, không kẻ dưới. */
export const hangNhap = cn(hang, 'bg-(--alpha-05) [&_[data-slot=badge]]:h-(--control-size-3xs)') // nhãn cao 22 như dòng thật

/**
 * Ô: flex một dòng, khoảng 10 (`.b-ticket`). Ô sửa (InlineEdit) trong ô được co (cắt …); ô sửa KHÔNG đứng đầu ô (vd tên
 * khách sau mã) thì bỏ lề âm −6 + cắt tràn (`.b-ticket > .b-osua-wrap > .b-osua`).
 */
export const o = cn(
  kv,
  'flex min-w-0 items-center gap-2.5 [&>[data-slot=inline-edit]]:min-w-0',
  // Ô sửa một mình trong ô (việc, trạng thái, chủ) lấp ô; ô đứng đầu được rộng tới hết ô + 12 (lề âm −6 hai bên) —
  // `.b-viec-o .b-osua-chu { max-width: 100% }` (bỏ trần 280 của ô chữ trong Bảng).
  '[&>[data-slot=inline-edit]:only-child]:flex-1 [&>[data-slot=inline-edit]:first-child>button]:max-w-[calc(100%+12px)]',
  '[&>[data-slot=inline-edit]:not(:first-child)>button]:mx-0 [&>[data-slot=inline-edit]:not(:first-child)>button]:min-w-0',
  '[&>[data-slot=inline-edit]:not(:first-child)>button]:max-w-full [&>[data-slot=inline-edit]:not(:first-child)>button]:overflow-hidden',
)
/** `.b-phai`: căn phải, ô ôm nội dung dồn về cuối rãnh. */
export const oPhai = 'justify-self-end justify-end text-right'
/** ≤ 860 ẩn (cột `anKhiHep`, không có chỗ trên điện thoại). */
export const anHep = '@max-[860px]:hidden'
/** ≤ 860 ẩn nhưng điện thoại hiện lại (cột `anKhiHep` có `dienThoai`, vd Việc tiếp theo). */
export const anHepTruDienThoai = '@min-[480px]:@max-[860px]:hidden'
/** Điện thoại ẩn (cột không có `dienThoai`). */
export const anDienThoai = '@max-[480px]:hidden'
/**
 * Vị trí ô trên điện thoại (`.b-ds-hang > .b-ticket { grid-area: ten }`…). Dòng dưới trái (`.b-viec-o`) = chữ phụ;
 * hai ô phải dồn về cuối.
 */
export const VUNG_DIEN_THOAI = {
  tren: '@max-[480px]:[grid-area:tren]',
  trenPhai: '@max-[480px]:[grid-area:trenPhai] @max-[480px]:justify-self-end',
  // Chữ dòng dưới = chữ phụ của ListView (cột sau cột đầu — table-styles `chuPhu` 480 13/18 `--color-text-cot-phu`, CEO 30/11).
  duoi: '@max-[480px]:[grid-area:duoi]',
  duoiPhai: '@max-[480px]:[grid-area:duoiPhai] @max-[480px]:justify-self-end',
} as const

/** Ô đầu cột chữ trần (`span[role=columnheader]`). */
export const dau = cn(kv, 'flex min-w-0 items-center whitespace-nowrap')

/**
 * Ô đầu cột có menu trong lưới (ghép SAU `table-styles.th` qua cn): bỏ dính / cao 36 / đệm 10 / nền / kẻ dưới của ô
 * Bảng (`.b-ds-dau` không có); nút `.ui-th-sort` của Danh sách ôm chữ (không phủ kín ô), cao 28, bo radius-xs, con trỏ
 * tay, vòng focus ra ngoài +2 (không nằm trong khung cuộn như Bảng). `z-auto!` thắng z nội tuyến của `TieuDeCot` (thứ tự
 * chồng tay co dãn của Bảng — Danh sách không co dãn).
 */
export const dauMenu = cn(
  'static z-auto! h-auto px-0! bg-transparent border-b-0 [border-style:none] border-b-current flex min-w-0 items-center',
  '[&>button]:w-auto [&>button]:h-(--control-size-sm) [&>button]:rounded-(--radius-xs) [&>button]:cursor-pointer',
  '[&>button]:focus-visible:outline-offset-2',
)

/**
 * `.b-nhan-dau` trong ô Ticket: khung nhãn đầu rộng cố định 190 (bundle.css gõ 190 — tên khách thẳng cột; README ghi
 * 162/30 — bundle.css thắng) cách 6, nhãn cao bằng nhau; nhãn đầu (ưu tiên) rộng tối thiểu 60 canh giữa; nhãn cuối (loại
 * lỗi) ôm chữ, dài quá thì cắt …. ≤ 860: khung ôm chữ, chỉ giữ nhãn đầu.
 */
/** `.b-ticket > .b-nhan-dau[data-gon]`: danh sách chỉ một nhãn đầu → khung ôm chữ thay vì chừa 190 (CEO chốt 23/11). */
export const nhanDauGon = 'w-auto'

export const nhanDau = cn(
  kv,
  'inline-flex shrink-0 items-stretch gap-1.5 w-[190px] @max-[860px]:w-auto @max-[860px]:[&>:not(:first-child)]:hidden',
  '[&>:first-child_[data-slot=badge]]:min-w-[60px] [&>:first-child_[data-slot=badge]]:justify-center',
  '[&>:last-child]:min-w-0 [&>:last-child]:flex-[0_1_auto]',
  '[&>:last-child:not(:first-child)_[data-slot=badge]]:max-w-full [&>:last-child:not(:first-child)_[data-slot=badge]]:overflow-hidden',
)

/**
 * `.b-mo-ticket` + `.b-ma`: nút mở bản ghi bằng mã — cao 30, tràn lề −6, đệm 6, bo radius-md, rê nền alpha-05; mã 12/18
 * số thẳng cột màu tertiary. ≤ 860 ẩn (bấm dòng vẫn mở).
 */
/**
 * Nút TÊN mở bản ghi (CEO 25/11: "bấm vào tên việc thì mới hiện popup bên phải"): chữ thường của ô, cắt …, rê gạch chân
 * (dấu hiệu bấm được của link — không thêm nền); focus phím vòng 2px ring. Như nút mã: bấm nổi lên dòng (`onMo`).
 */
export const nutMoTen = cn(
  kv,
  'min-w-0 truncate rounded-(--radius-sm) bg-transparent p-0 text-left text-inherit [font:inherit] cursor-pointer',
  'hover:underline hover:underline-offset-2 hover:decoration-(--alpha-35)',
  '[outline:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring) focus-visible:outline-offset-2',
)

/** `MaCho`: như nút mã nhưng không bấm (không con trỏ tay, không nền rê). */
export const maCho = 'cursor-default hover:bg-transparent'

export const nutMoMa = cn(
  kv,
  'inline-flex shrink-0 items-center gap-2.5 min-w-0 max-w-full h-[30px] -mx-1.5 px-1.5 rounded-(--radius-md)',
  // Thẳng cột mã ↔ tên: bề rộng tối thiểu = chữ mã dài nhất của danh sách (`--lv-ma`, ListView đo) + đệm 2 bên.
  'min-w-[calc(var(--lv-ma,0px)+var(--spacing)*3)]',
  // Rê = GẠCH CHÂN chữ mã như `nutMoTen`, KHÔNG nền (CEO 03/12: nền rê chỉ dành cho ô sửa được — InlineEdit).
  'bg-transparent text-inherit [font:inherit] text-left cursor-pointer',
  'hover:[&>span]:underline hover:[&>span]:underline-offset-2 hover:[&>span]:decoration-(--alpha-35)',
  '[outline:none] focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring) focus-visible:outline-offset-0',
  '@max-[860px]:hidden',
)

/**
 * `.b-nhom-dau.b-nhom-ds`: tiêu đề nhóm — đệm 18 16 6; nhãn + số lượng cách 8, số màu tertiary thẳng cột.
 * Nhãn nhóm là CHỮ TRƠN đậm vừa, KHÔNG Badge (CEO 25/11): Badge dành cho thuộc tính của dòng — nhóm "Không có hạn"
 * vẽ bằng Badge trùng hệt nhãn ưu tiên "Thường" ngay dưới. Muốn nhấn (vd "Quá hạn") thì đổi màu chữ.
 */
export const nhomDau = cn(kv, 'px-4 pt-4.5 pb-1.5')
export const nhomO = cn(kv, 'flex items-center gap-2 font-medium')
export const nhomSo = cn(kv, 'font-normal tabular-nums text-(--color-text-tertiary)')

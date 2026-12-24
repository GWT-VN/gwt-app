// File THƯỜNG (không 'use client'): hằng + chuỗi class của DataViewToolbar, CaiDatHienThi, SavedView, XemNhanh — server
// component dùng lại được. Giá trị chép từ `.b-dau`, `.b-h1`, `.b-thanh*`, `.b-tim`, `.b-cong-cu`, `.b-bocuc`, `.b-ngan`,
// `.b-caidat`, `.b-cd-*`, `.ui-saveview*`, `.b-chitiet`, `.b-ct-*` của ds/nguon/bundle.css (bản 40). Mọi phần tử
// `border-none border-current`: div/span/header ăn preflight `0 solid var(--border)` của app; nguồn không viền.
import { cn } from '@/lib/utils'
import { menuContent, menuItem } from './menu-styles'

export type DangXem = 'danh-sach' | 'gon' | 'tron' | 'bang' | 'kanban'

/** Ba dạng xem (README: "Danh sách · Bảng · Kanban"). `tip` = mô tả thêm cho tooltip, KHÔNG lặp `ten` (aria-label). */
export const DANG_XEM: readonly { id: DangXem; ten: string; tip: string }[] = [
  { id: 'danh-sach', ten: 'Danh sách', tip: 'Mỗi bản ghi một dòng' },
  // Gọn = ListView (dòng thưa, nhãn + tên + mã trên một cụm) — CEO 27/11 "giữ dạng list thêm 1 view nữa vì kiểu đó rất
  // gọn" + "default 4 loại view luôn": mọi màn có đổi dạng xem đều có đủ 4.
  { id: 'gon', ten: 'Gọn', tip: 'Danh sách gọn, ít cột' },
  // Trơn = ListView `tron` kiểu Notion (CEO 03/12 "thêm một view list nữa chứ đừng xóa gì"): không tiêu đề cột, không kẻ dòng.
  { id: 'tron', ten: 'Danh sách trơn', tip: 'Không kẻ dòng, dòng thấp' },
  { id: 'bang', ten: 'Bảng', tip: 'Bảng kẻ viền, nhiều cột' },
  { id: 'kanban', ten: 'Kanban', tip: 'Thẻ theo cột trạng thái' },
]

const kv = 'border-none border-current'

/**
 * `.b-trang`: khung trang dữ liệu — container (inline-size), rộng tối đa 1584 căn giữa, đệm trên 36 · hai bên
 * clamp(24, 6vw, 112) · dưới 112 (chừa chỗ thanh hàng loạt / nút Bắp nổi).
 */
export const dvTrang = cn(kv, '@container mx-auto max-w-[1584px] pt-9 px-[clamp(24px,6vw,112px)] pb-28')

/** Gốc thanh: `.b-trang` là khung container (inline-size) — ô tìm ≤ 640 container xuống dòng riêng. */
export const dvGoc = cn(kv, '@container')

/** `.b-dau`: hàng, căn giữa, xuống dòng được, cách 12. Cao tối thiểu bằng một nút → màn không có nút / ô tìm vẫn thẳng tiêu đề với màn khác. */
export const dvDau = cn(kv, 'flex min-h-(--control-size-md) flex-wrap items-center gap-3')

/**
 * Cụm nút chính (vd "Đăng ký BH" + "Nhập kho"): một khối xuống dòng CÙNG nhau ở khổ hẹp (đo 17/12: 390 thì nút thứ hai rơi
 * một mình xuống hàng dưới, tách khỏi nút kia); cụm quá rộng (Lịch: chuyển dạng + ⋯ + nút) thì tự xuống dòng bên trong cụm.
 * Cách 12 = khoảng của `.b-dau` → khổ rộng không đổi.
 */
export const dvNutChinh = cn(kv, 'flex min-w-0 flex-wrap items-center gap-3')

/** `.b-h1`: 24/28 600, margin 0 (nguồn gõ 24px — tiêu đề màn dữ liệu). */
export const dvTieuDe = cn(kv, 'm-0 text-[24px] leading-[28px] font-semibold tracking-normal')

/**
 * `.b-tim` (240) + `.ui-input-wrap > .ui-icon`: icon 16 cách mép trái gutter 12, muted, không bắt chuột; ô đệm trái
 * gutter + 16 + 8. ≤ 640 container (`@container (max-width: 640px)`) và ≤ 767 khung nhìn (`@media (max-width: 767px)`):
 * rộng 100%, xuống cuối hàng (`order: 3`). Ô là của màn (vd `OTimKiem` của bang/) → đệm/rộng ép qua `[&_input]`.
 */
export const dvTim = cn(
  kv,
  'relative flex w-[240px] items-center',
  '[@container(max-width:640px)]:order-3 [@container(max-width:640px)]:w-full',
  '[@media(max-width:767px)]:order-3 [@media(max-width:767px)]:w-full',
  // Ô của màn có thể bọc thêm khung (OTimKiem: div > input) → con trực tiếp giãn hết chỗ, ô rộng 100% con đó.
  '*:min-w-0 *:flex-1 [&_input]:w-full [&_input]:pl-[calc(var(--control-gutter-md)+24px)]',
)
export const dvTimIcon = cn(
  kv,
  'pointer-events-none absolute left-(--control-gutter-md) z-1 size-4 shrink-0 text-muted-foreground',
)

/**
 * `.b-thanh`: hàng tab + công cụ, cách 12, lề trên 22 dưới 16 (nguồn 12 — CEO 23/11 giãn). `.b-tabs-cuon`: giãn, co được
 * nhưng giữ tối thiểu 272 (= tab dài nhất ~150 + nút "Thêm ▾" của `thuGon` ~92 + đệm) — hẹp hơn thì cụm công cụ (240)
 * xuống dòng riêng, canh phải (`flex-wrap` + `ml-auto`), thay vì bóp hàng tab còn 79px ở 375 (đo 26/11).
 * Cân mắt (CEO 26/11): hàng tab lùi ra ngoài 4px (`-ml-1`; thử 2px rồi CEO bảo "đẩy thêm 2px") — mép trái viên pill bo
 * tròn nên đứng đúng mép nhìn như thụt vào so với chữ tiêu đề / bảng.
 */
export const dvThanh = cn(kv, 'mt-[22px] mb-4 flex flex-wrap items-center gap-3')
export const dvTabs = cn(kv, '-ml-1 min-w-[min(100%,272px)] flex-1')

/** `.b-thanh-phai` (cách 8, không co; xuống dòng thì canh phải) > `.b-cong-cu` (cách 2; rộng hơn cả hàng → tự xuống dòng, không đẩy trang tràn ngang). `.b-bocuc`: cách 2. */
export const dvThanhPhai = cn(kv, 'ml-auto flex max-w-full shrink-0 items-center gap-2')
export const dvCongCu = cn(kv, 'flex flex-wrap items-center justify-end gap-0.5')
/** Dạng xem + xem nhanh đi liền một cụm: hẹp thì cả cụm xuống dòng, không rớt lẻ một nút. */
export const dvCumXem = cn(kv, 'flex items-center gap-0.5')
export const dvBoCuc = 'gap-0.5'

/** `.b-ngan`: vạch 1 × 18, lề ngang 8, nền gray-100. */
export const dvNgan = cn(kv, 'mx-2 h-[18px] w-px bg-(--gray-100)')

/**
 * `.ui-menu.b-noi.b-caidat`: menu 300 rộng, trần cao min(560px, 70vh) (thay trần 420 của menu thường) + cuộn trong.
 * ≤ 767 khung nhìn (`@media (max-width: 767px)` của nguồn): sheet đáy — bám mép trái/phải/đáy 8 (Popover neo vào dải
 * `PopoverAnchor` cố định ở đáy, rộng theo neo), trần 70vh, z 60 (thang z NGUON: "sheet đáy điện thoại 60").
 */
export const cdKhung = cn(
  menuContent,
  // Trần thêm theo chỗ trống Radix đo (luật NGUON: pop nổi lấy --radix-popover-content-available-height) → khung nhìn thấp
  // không đẩy đáy menu ra ngoài màn (đo thật: trang con 12 cột cao 462 tràn đáy khổ 1440 × 900).
  'w-[300px] max-h-[min(560px,70vh,var(--radix-popover-content-available-height,100vh))]',
  '[@media(max-width:767px)]:z-60 [@media(max-width:767px)]:w-(--radix-popper-anchor-width) [@media(max-width:767px)]:max-h-[70vh]',
)
/** Dải neo sheet đáy: cố định, cách mép 8, cao 0, không bắt chuột. */
export const cdNeoDay = 'pointer-events-none fixed inset-x-2 bottom-2 h-0 border-none border-current'

/** `.b-cd-tieude`: hàng tiêu đề trang gốc (chữ + ✕), đệm 4 4 6 8, 12/18 600. */
export const cdTieuDe = cn(kv, 'flex items-center justify-between pt-1 pr-1 pb-1.5 pl-2 text-[12px] leading-[18px] font-semibold')
/** `.b-cd-dau`: hàng đầu trang con (← + chữ), cách 4, đệm 2 4 6 0, 12/18 600. */
export const cdDau = cn(kv, 'flex items-center gap-1 pt-0.5 pr-1 pb-1.5 pl-0 text-[12px] leading-[18px] font-semibold')

/**
 * Mục trong ⚙ (`.ui-menu-item.b-cd-dong`): Popover không phải menu Radix → không có `data-highlighted`; nền sáng theo
 * `:hover` như `.ui-menu-item:hover` của nguồn (mỗi lúc chỉ một mục dưới chuột; phím dùng vòng focus của menuItem).
 */
export const cdMuc = cn(menuItem, 'hover:bg-(--menu-item-bg)')
/**
 * Dòng cột trong ⚙ → Cột hiển thị (`CotHienThi`, thêm 26/11 — artifact chưa có): khung mục menu nhưng chứa nút icon-sm
 * (tay kéo, mắt) → đệm dọc/ngang 2 để dòng vẫn cao 32 như mục menu; KHÔNG nền rê ở dòng (một lớp hover: nút tự sáng).
 * Đang kéo (`data-keo`): nổi trên dòng khác, nền như mục sáng.
 */
export const cdDongCot = cn(
  menuItem,
  'cursor-default py-0.5 px-0.5',
  'data-keo:z-1 data-keo:bg-(--menu-item-bg) data-keo:[box-shadow:var(--shadow-hairline),var(--shadow-300)]',
)
/** Chỗ trống bằng nút icon-sm (dòng không có tay kéo) — tên các dòng thẳng cột. */
export const cdKeChua = 'size-(--control-size-sm) shrink-0 border-none border-current'
/** `.b-cd-gt`: giá trị hiện tại dồn phải, 12/18 tertiary. `.b-cd-mui`: › 12 tertiary. `.b-tick`: ✓ 14 foreground. */
export const cdGiaTri = cn(kv, 'ml-auto text-[12px] leading-[18px] text-(--color-text-tertiary) tabular-nums')
export const cdMui = 'size-3! shrink-0 text-(--color-text-tertiary)!'
export const cdTick = 'ml-auto size-(--control-icon-size-xs)! shrink-0 text-foreground!'

/**
 * `.ui-menu.ui-saveview`: 320 (tối đa 100vw − 16), đệm 16, cột cách 12. Khung menu (nền, bóng, bo) từ menuContent.
 * `.ui-saveview-title` 16/24 600 · `.ui-saveview-sum` chip xuống dòng cách 4 · `.ui-saveview-foot` dồn phải cách 8.
 */
export const svKhung = cn(menuContent, 'flex w-[320px] max-w-[calc(100vw-16px)] flex-col gap-3 p-4')
export const svTieuDe = cn(kv, 'm-0 text-[16px] leading-[24px] font-semibold')
export const svTomTat = cn(kv, 'flex flex-wrap gap-1')
export const svChan = cn(kv, 'flex justify-end gap-2')
/** `.ui-chip` (không ×): cao sm 28, đệm 0 10, pill, nền alpha-05, 12/18; giá trị đậm 600. */
export const svChip = cn(
  kv,
  'inline-flex h-(--control-size-sm) max-w-full items-center gap-1 rounded-(--radius-full) bg-(--alpha-05) px-2.5',
  'text-[12px] leading-[18px] whitespace-nowrap text-foreground [&_strong]:font-semibold',
)

/**
 * `.b-chitiet`: thẻ nổi bên phải khung chứa (top/right/bottom 8), 576 (tối đa 100vw − 16 — CEO 27/11 "mở rộng để xem hết
 * tab": hàng 5 tab ticket đo 541 + đệm 24 = 565; artifact 440), bo 3xl, nền background,
 * bóng hairline + 300, z 44 (nguồn — dưới bulkbar 55), trượt vào 200ms cubic-bezier(0.19, 1, 0.22, 1) từ opacity 0 +
 * dịch phải 16 (`b-truot`; transition + @starting-style, tắt khi giảm chuyển động). < 768: phủ kín khung, không bo, không
 * bóng, z 50. Nội dung chính nhường chỗ (≥ 768: lề phải 592 = 576 + 8 + 8) — thẻ không che bảng.
 */
export const xnKhung = cn(kv, 'relative')
export const xnNoiDungNhuong = 'md:mr-[592px]'
export const xnThe = cn(
  kv,
  'absolute top-2 right-2 bottom-2 z-44 flex w-[min(576px,calc(100vw-16px))] flex-col overflow-hidden',
  // `--nen-mat` = nền thẻ (lớp dính bên trong tô theo); thẻ `phu` (xnThePhu, đứng sau) đặt lại = nền lùi.
  'rounded-(--radius-3xl) bg-background [--nen-mat:var(--background)] [box-shadow:var(--shadow-hairline),var(--shadow-300)]',
  'transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.19,1,0.22,1)] starting:translate-x-4 starting:opacity-0',
  'motion-reduce:transition-none',
  'max-md:inset-0 max-md:z-50 max-md:w-auto max-md:rounded-none max-md:[box-shadow:none]',
)
/**
 * `coDinh` (thẻ bám màn hình ở màn app): cách 16 trên · phải · dưới (CEO 25/11: 8 rồi 12 vẫn sát viền) → rộng tối đa
 * 100vw − 32, nội dung nhường 608 = 576 + 16 + 16 (CEO 25/11 lần 2: 12 vẫn kịch → 16). Bản trong khung chứa (artifact) giữ 8.
 * Cạnh TRÊN đo từ NỀN TRẮNG của vùng nội dung, không từ mép màn (CEO 27/11): `.pD-main` cách đỉnh 8 + kẻ trên 1px → nền
 * trắng bắt đầu ở 9 → thẻ ở 9 + 16 = 25 (trước 16 = chỉ cách nền trắng 7). Phải · dưới vùng nội dung sát mép màn → 16.
 */
export const xnTheCoDinh = 'fixed md:top-[25px] md:right-4 md:bottom-4 md:w-[min(576px,calc(100vw-32px))]'
export const xnNoiDungNhuongCoDinh = 'md:mr-[608px]'
/**
 * Mở toàn màn (thẻ `coDinh` không có trang riêng — CEO 27/11 "thiếu option mở full màn"): thẻ giãn trái tới mép vùng nội
 * dung + 16 (`--khung-trai-rong` của KhungApp), nội dung cột giữa tối đa 816 (768 chữ + đệm 24×2, kiểu trang Notion).
 */
export const xnTheRong = 'md:left-[calc(var(--khung-trai-rong,0px)+16px)] md:w-auto'
export const xnCuonRong = '[&>*]:mx-auto [&>*]:w-full [&>*]:max-w-[816px]'
/**
 * Toàn TRANG (thẻ `phu` mở rộng — CEO 03/12 "Full phải là toàn trang và bao gồm ← Khách hàng / tên khách"): thẻ trùng khít
 * tấm nội dung `.pD-main` (cách đỉnh 8, sát phải · dưới, trái = cột trái `--khung-trai-rong`), cùng nền lùi + viền trên-trái + bo
 * trên-trái đồng tâm (`main` của sidebar-styles) → nhìn như sang trang mới, không còn thẻ nổi + bóng.
 */
export const xnTheToanTrang = cn(
  'md:top-2 md:right-0 md:bottom-0 md:left-(--khung-trai-rong,0px) md:w-auto',
  'md:rounded-none md:rounded-tl-[calc(var(--control-size-sm)/2+12px)] md:[box-shadow:none]',
  'md:[border-top-style:solid] md:[border-top-width:1px] md:[border-top-color:var(--border)] md:[border-left-style:solid] md:[border-left-width:1px] md:[border-left-color:var(--border)]',
)
/**
 * Thẻ `phu` (panel sửa — CEO 03/12 "nền phần mở bên cạnh bằng màu nền của phần nội dung lớn"): nền lùi `--nen-lui` y tấm
 * nội dung `.pD-main` (sidebar-styles `main`), cả khi nổi lẫn toàn trang; `--nen-mat` theo như ở `main`.
 */
export const xnThePhu = cn(
  'bg-(--nen-lui,var(--background)) [--nen-mat:var(--nen-lui)]',
  '[--nen-lui:var(--gray-25)] in-data-[theme=dark]:[--nen-lui:var(--gray-150)]',
)
/** Đầu thẻ toàn trang = thanh trên của trang (`thanh-tren` HoSoKhach): đệm đều 11, hàng 28 → cao 50; trái đường dẫn, phải thao tác. */
export const xnDauTrang = cn(kv, 'flex shrink-0 items-center justify-between gap-3 p-2.75')
/** Chân thẻ toàn trang: nút dồn phải thẳng mép phải cột nội dung 816 giữa thẻ (`xnCuonRong`), tối thiểu 24. */
export const xnChanRong = 'md:px-[max(24px,calc((100%-816px)/2))]'
/** Tiêu đề thẻ TOÀN TRANG: hàng đầu cách đỉnh khung 120 (tâm chữ hàng đầu = trang chi tiết 137,5 ở viewport, đo 09/12) = trang chi tiết (`KhungTrangChiTiet`) — CEO 09/12 "đồng bộ container… 160px từ đỉnh container content" → "gần lại 40px nữa". */
export const xnTieuDeToanTrang = 'md:pt-[69px]'
/**
 * `.b-ct-dau`: cao 52, cách 4, không xuống dòng, gạch dưới 1px alpha-05. Nút thao tác đứng TRÁI (kiểu Notion, CEO 27/11):
 * đệm trái 19 → icon 18 trong nút 28 (lề 5) thẳng mép nội dung 24 (đo 27/11); đệm phải 24.
 */
export const xnDau = cn(
  'flex h-[52px] min-w-0 shrink-0 items-center gap-1 pr-6 pl-[19px] whitespace-nowrap',
  // Nút thao tác đầu thẻ xám nhạt, rê / focus mới đậm (như Notion) — không giành mắt với tiêu đề.
  '[&>:is(button,a)]:text-muted-foreground [&>:is(button,a):hover]:text-foreground [&>:is(button,a):focus-visible]:text-foreground',
  'border-none border-current [border-bottom:1px_solid_var(--alpha-05)]',
)
/**
 * Xem nhanh có tab (`the.tab`, học bố cục Twenty 26/11 — artifact chưa có): gốc Tabs giãn hết thân thẻ (cột). Hàng tab
 * không cuộn theo nội dung: đệm 0 24 (mép tab đầu = mép nội dung), dưới 2 để vạch chọn 2px của tab `line` (thò 5px dưới
 * chân) đè đúng gạch chân 1px alpha-05 của hàng — cùng gạch với `xnDau`.
 */
export const xnTabs = cn(kv, 'flex min-h-0 flex-1 flex-col')
/**
 * Tiêu đề lớn dưới đầu thẻ, TRÊN hàng tab (học Notion — CEO 27/11 "tab cho xuống dưới, tiêu đề để chữ lớn"): heading-xl
 * 32/38 600 (Notion đo 27/11: 40/48 trên khung 976 — thẻ mình 440 nên lấy bậc token gần nhất), xuống dòng đủ, đệm 16 trên ·
 * 12 dưới · 24 hai bên (thẳng mép nội dung).
 */
export const xnTieuDe = cn(kv, 'shrink-0 px-6 pt-4 pb-3 [font:var(--text-heading-xl)] text-foreground [overflow-wrap:anywhere]')
// Đệm 24 hai bên = đệm nội dung: VẠCH ACTIVE (rộng bằng nút tab) của tab đầu thẳng mép nội dung 24, icon/chữ lùi theo đệm 12
// của tab (CEO 09/12 "tab cho lùi lại… căn chuẩn theo padding… từ chỗ active indicator" — thay luật toả ra ngoài 27/11).
// Tab trải hết, KHÔNG gom "+N Thêm" (CEO 27/11 "bỏ hành vi dropdown, chỉ trải tab ra") → thừa chỗ thì cuộn ngang, giấu thanh cuộn.
// Đệm dưới 3 (không 2): cuộn ngang cũng CẮT dọc theo mép trong viền → vạch tab active 2px (tab `line`, thò −5) bị cắt còn 1px
// (đo 07/12, CEO "gạch ngang tab active hơi mỏng"); thêm 1 → vạch nằm trọn trên kẻ đáy.
export const xnHangTab = cn(kv, 'shrink-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-6 pt-1 pb-[calc(--spacing(0.5)+1px)] [border-bottom:1px_solid_var(--alpha-05)]')
/**
 * Bố cục có `the.thuocTinh` (học Notion — CEO 27/11 "chuyển tab xuống dưới, ở trên là thông tin các cột"): MỘT vùng cuộn
 * chứa tiêu đề → thuộc tính → hàng tab (dính đỉnh vùng cuộn khi cuộn qua) → nội dung tab. Ẩn thanh cuộn.
 */
export const xnCuonCa = cn(kv, 'min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]')
/** Khối thuộc tính dưới tiêu đề: đệm 0 24, dưới 12. */
export const xnThuocTinh = cn(kv, 'px-6 pb-3')
/** Hàng tab dính trong vùng cuộn chung: nền thẻ che nội dung cuộn dưới nó. */
// Nền theo thẻ (`--nen-mat`), không trắng cứng — thẻ `phu` nền lùi thì hàng tab dính trắng lệch nền (CEO 07/12 "dính nền trắng").
export const xnHangTabDinh = 'sticky top-0 z-2 bg-(--nen-mat,var(--background))'
/**
 * Hàng tab `kieu: 'pill'` (CEO 10/12 ticket): không kẻ đáy — pill tự đủ nền đang chọn. Tab → nội dung chỉ còn đệm 12 của
 * TabsContent (CEO 10/12 "cho spacing gần vào": trước 8 + 8 + 12 = 28) → hàng không đệm dưới, vùng nội dung bỏ đệm trên.
 */
export const xnHangTabPill = 'pb-0 [border-bottom:none]!'
export const xnNoiDungTabPill = 'pt-0'
/** Toàn màn: hàng tab + kẻ đáy chỉ rộng bằng cột chữ 768 (không thò 24 mỗi bên như thẻ hẹp) — như hàng tab trang chi tiết
 * ticket/khách (CEO 09/12 "layout tab lệch ra ngoài"). `!` đè `[&>*]:max-w` của `xnCuonRong`. */
export const xnHangTabRong = 'mx-auto w-full max-w-[768px]! px-0!'
/** Nội dung tab trong vùng cuộn chung: đệm 8 24 24 (như `xnCuon`, không tự cuộn). */
export const xnNoiDungTab = cn(kv, 'px-6 pt-2 pb-6')
/** Vùng cuộn dưới hàng tab: đệm 8 24 24 (+ đệm trên 12 của TabsContent = 20 như `xnThan`), ẩn thanh cuộn. */
export const xnCuon = cn(kv, 'min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-6 [scrollbar-width:none]')
/**
 * Thanh thao tác dính đáy thẻ: đệm 16 trên/dưới · 24 hai bên, nút cỡ chuẩn 32 (CEO 27/11 "padding trên dưới 16px. CTA size
 * to hơn" — trước cao 52 với nút sm 28), dồn phải, cách 8, gạch trên 1px alpha-05.
 */
/**
 * Chân [Huỷ] [Lưu] khi panel có ô sửa đang chờ (`KhungLuuDong`, CEO 09/12): nổi trên nội dung ở đáy thẻ, lớp gradient nền
 * 100% (đáy) → 0% (trên) để chữ cuộn dưới mờ dần; chỉ nút nhận chuột.
 */
export const xnLuuNoi = cn(
  'pointer-events-none absolute inset-x-0 bottom-0 z-[6] flex justify-end px-6 pt-12 pb-4',
  'bg-linear-to-t from-(--nen-mat,var(--background)) to-transparent border-none border-current [&>*]:pointer-events-auto',
)
export const xnChan = cn(
  'flex shrink-0 items-center justify-end gap-2 px-6 py-4',
  'border-none border-current [border-top:1px_solid_var(--alpha-05)]',
)
/** `.b-ma`: 12/18 tertiary tabular-nums. */
export const xnMa = cn(kv, 'text-[12px] leading-[18px] text-(--color-text-tertiary) tabular-nums whitespace-nowrap')
/** Nhãn mã NGAY TRÊN tiêu đề Xem nhanh: 14/20 (text-sm) tertiary — to hơn `xnMa` đầu thẻ (CEO 08/12 "tăng size cho phần text phụ
 *  ở trên đầu tiêu đề chính"). */
export const xnNhanMa = cn(kv, '[font:var(--text-text-sm)] text-(--color-text-tertiary) tabular-nums whitespace-nowrap')
/** `.b-ct-cuon`: giãn + cuộn dọc, đệm 20 24 120, ẩn thanh cuộn. */
export const xnThan = cn(kv, 'flex-1 overflow-y-auto px-6 pt-5 pb-[120px] [scrollbar-width:none]')

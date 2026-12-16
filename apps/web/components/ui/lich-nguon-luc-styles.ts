/**
 * Kiểu của LichNguonLuc (lịch điều phối người × ngày). File thường (không 'use client') → server component dùng được.
 * Ngôn ngữ hình học theo KanbanBoard (kanban-styles.ts): khung Card radius-xl, ô thả tô alpha-05 + viền trong alpha-10,
 * khối kiểu thẻ shadow-100 → rê shadow-200, bóng kéo shadow-200. Màu khối = token surface theo trạng thái (như Badge soft).
 * `border-none border-current`: phần tử ăn preflight `0 solid var(--border)` của app.
 */

const khongVien = 'border-none border-current'

/** Vỏ: lưới + panel chờ xếp cạnh phải, cách 12, canh đỉnh (lưới cao theo số người). ≤ 1023 panel xuống dưới. */
export const vo = `${khongVien} flex items-start gap-3 max-[1023px]:flex-col max-[1023px]:items-stretch`

/** Khung lưới: Card radius-xl viền, tự cuộn hai chiều (≤ 900 cuộn ngang, cột người ghim). */
export const khung =
  'relative min-w-0 flex-1 overflow-auto rounded-(--radius-xl) border border-border bg-card [scrollbar-width:thin]'

/** Lưới: cột người 152 + N ngày ≥ 72 chia đều — 7 ngày vừa khung 1440 kể cả khi mở panel (đo 16/12); hẹp hơn thì cuộn ngang. */
export const luoi = `${khongVien} grid grid-cols-[152px_repeat(var(--so-ngay),minmax(72px,1fr))]`

/** Ô đầu cột (ngày) — dính đỉnh khi cuộn dọc. 12/18, tertiary; hôm nay = foreground. */
export const dau = [
  `${khongVien} sticky top-0 z-2 flex items-baseline gap-1.5 bg-card px-3 py-2.5 text-[12px] leading-[18px]`,
  'text-(--color-text-tertiary) [box-shadow:inset_0_-1px_0_var(--border)]',
  'data-cuoi-tuan:bg-(--alpha-02)',
].join(' ')
/** Số ngày trong đầu cột: 15/20 500 tabular. Hôm nay = vòng tròn nền foreground chữ nền (như Lịch Google/Jobber). */
export const dauSo = [
  `${khongVien} inline-grid min-w-6 place-items-center rounded-full px-1 text-[15px] leading-6 font-medium tabular-nums text-foreground`,
  'data-hom-nay:bg-foreground data-hom-nay:text-background',
].join(' ')

/** Ô góc trên trái (nhãn cột người) — dính đỉnh + trái. */
export const goc = `${dau} left-0 z-3`

/** Ô tên người — dính trái khi cuộn ngang; kẻ dưới + kẻ phải 1px. */
export const nguoi = [
  `${khongVien} sticky left-0 z-1 flex min-w-0 flex-col justify-center gap-0.5 bg-card px-3 py-2`,
  '[box-shadow:inset_-1px_0_0_var(--border),inset_0_-1px_0_var(--border)]',
].join(' ')
export const nguoiTen = `${khongVien} truncate text-[13px] leading-5 font-medium text-foreground data-mo:text-(--color-text-tertiary)`
export const nguoiPhu = `${khongVien} truncate text-[12px] leading-[18px] text-(--color-text-tertiary) tabular-nums`

/**
 * Ô thả (người × ngày): đệm 4, khối xếp dọc cách 4, kẻ dưới + kẻ phải. Cuối tuần nền alpha-02; hôm nay nền alpha-02
 * đậm hơn chút (alpha-03 không có → alpha-02 + vạch trái foreground mảnh ở đầu cột đã đủ). Kéo trên = alpha-05 + viền
 * trong alpha-10 (như cột Kanban).
 */
export const o = [
  `${khongVien} flex min-h-16 flex-col gap-1 p-1 transition-[background-color,box-shadow] duration-150 ease-[ease]`,
  '[box-shadow:inset_-1px_0_0_var(--border),inset_0_-1px_0_var(--border)]',
  'data-cuoi-tuan:bg-(--alpha-02) data-hom-nay:bg-(--alpha-02)',
  'data-tren:bg-(--alpha-05) data-tren:[box-shadow:inset_0_0_0_1px_var(--alpha-10)]',
].join(' ')

/**
 * Khối (một việc/chuyến trên lịch): nền + chữ + viền trái 3px theo trạng thái, bo radius-md, đệm 4/8, 12/16, tối đa 2
 * dòng. Rê → shadow-200. Đang kéo (`data-keo`) mờ 40%. Focus phím: vòng 2px ring trong mép.
 */
export const khoi = [
  'relative flex w-full min-w-0 flex-col items-start gap-0 rounded-(--radius-md) border-l-[3px] border-solid py-1 pr-2 pl-1.5',
  'text-left text-[12px] leading-4 [box-shadow:var(--shadow-100)] hover:[box-shadow:var(--shadow-200)]',
  'cursor-grab data-[keo-duoc=false]:cursor-pointer data-keo:opacity-40',
  'focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-ring focus-visible:-outline-offset-2',
].join(' ')
/** Màu khối theo trạng thái (surface token — cùng bộ với Badge soft). */
export const mauKhoi = {
  hen: 'bg-(--color-background-info-surface) border-l-(--color-text-info) text-foreground',
  xong: 'bg-(--alpha-02) border-l-(--color-text-success) text-(--color-text-tertiary)',
  huy: 'bg-(--alpha-02) border-l-(--alpha-15) text-(--color-text-tertiary) line-through',
  canhBao: 'bg-(--color-background-warning-surface) border-l-(--color-text-warning) text-foreground',
  /** Việc CHƯA xếp người (vd lượt bảo trì tới hạn chưa có chuyến): thẻ viền đứt, không bóng — "chỗ trống chờ điền". */
  cho: 'border border-dashed border-(--alpha-15) bg-card text-foreground [box-shadow:none] hover:[box-shadow:var(--shadow-100)]',
  /** Như `cho` nhưng đã quá hạn: viền đứt màu cảnh báo. */
  choQuaHan: 'border border-dashed border-(--color-text-warning) bg-card text-foreground [box-shadow:none] hover:[box-shadow:var(--shadow-100)]',
} as const
export type MauKhoi = keyof typeof mauKhoi
/** Dòng 1 khối: 500, một dòng cắt "…". Dòng 2: tertiary/kế thừa, một dòng cắt. */
export const khoiDong1 = `${khongVien} w-full truncate font-medium`
export const khoiDong2 = `${khongVien} w-full truncate opacity-75`
/** Bóng kéo (DragOverlay): ghép sau `khoi`, rộng cố định 160. */
export const khoiBong = 'w-40 [box-shadow:var(--shadow-200)] cursor-grabbing'

/** Panel chờ xếp: Card radius-xl rộng 256, đầu + danh sách tự cuộn. ≤ 1023 rộng đủ, cao tối đa 320. */
export const ben = [
  `${khongVien} sticky top-4 flex max-h-[calc(100dvh-2rem)] w-64 shrink-0 flex-col overflow-hidden rounded-(--radius-xl) border border-solid border-border bg-card`,
  'max-[1023px]:static max-[1023px]:w-full max-[1023px]:max-h-80',
].join(' ')
export const benDau = [
  `${khongVien} flex items-center gap-2 py-1.5 pr-1.5 pl-3 text-[13px] leading-5 font-medium`,
  '[box-shadow:inset_0_-1px_0_var(--border)]',
].join(' ')
export const benDem = `${khongVien} text-(--color-text-tertiary) tabular-nums font-normal`
export const benMoTa = `${khongVien} px-3 pt-2 text-[12px] leading-[18px] text-(--color-text-tertiary)`
export const benDs = `${khongVien} flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 [scrollbar-width:thin]`
/** Mục chờ xếp: thẻ viền đứt (chưa có chỗ), đệm 8/10, cách 2; rê shadow-100; nút Xếp bên phải. */
export const cho = [
  'flex items-center gap-2 rounded-(--radius-lg) border border-dashed border-(--alpha-15) bg-card px-2.5 py-2',
  'cursor-grab hover:[box-shadow:var(--shadow-100)] data-keo:opacity-40',
].join(' ')
export const choNoiDung = `${khongVien} flex min-w-0 flex-1 flex-col gap-0.5 text-[12px] leading-4`
export const choDong2 = `${khongVien} w-full truncate text-(--color-text-tertiary)`
export const choBong = 'w-64 border-solid [box-shadow:var(--shadow-200)] cursor-grabbing'
/** Rỗng: 12/18 tertiary giữa, đệm 20. */
export const rong = `${khongVien} px-3 py-5 text-center text-[12px] leading-[18px] text-(--color-text-tertiary)`
/**
 * Panel thu gọn (mặc định — như Jobber): dải dọc 40 cạnh phải, chữ dọc "Chưa xếp" + số; bấm mở panel. ≤ 1023: dải ngang.
 */
export const benGon = [
  'sticky top-4 h-auto w-10 shrink-0 flex-col justify-start gap-2 rounded-(--radius-xl) border border-solid border-border bg-card py-3',
  '[writing-mode:vertical-rl] max-[1023px]:w-full max-[1023px]:flex-row max-[1023px]:[writing-mode:horizontal-tb] max-[1023px]:py-2',
].join(' ')
export const benGonDem = `${khongVien} text-(--color-text-tertiary) tabular-nums`

/* ---- Dạng NGÀY (`theoNguoi={false}`) — mẫu Asana Calendar, CEO chọn 16/12: mỗi ngày một cột cao hết màn, thẻ việc xếp
   chồng trong cột, không chia hàng theo người (người = bộ lọc + avatar trên thẻ). Chỉ kẻ dọc giữa các cột. ---- */

/** Lưới ngày: N cột chia đều, tối thiểu 88 (khung 1440 khi panel mở rộng 656 → 7 cột × 93, đo 16/12); hẹp hơn thì cuộn ngang. */
export const luoiNgay = `${khongVien} grid grid-cols-[repeat(var(--so-ngay),minmax(88px,1fr))]`

/** Đầu cột ngày: thứ (12/18 tertiary) trên, số ngày dưới; dính đỉnh. Kẻ phải giữa các cột + kẻ dưới. */
export const dauNgay = [
  `${khongVien} sticky top-0 z-2 flex flex-col items-start gap-0.5 bg-card px-2.5 pt-2.5 pb-2 text-[12px] leading-[18px]`,
  'text-(--color-text-tertiary) [box-shadow:inset_-1px_0_0_var(--border),inset_0_-1px_0_var(--border)]',
  'last:[box-shadow:inset_0_-1px_0_var(--border)] data-cuoi-tuan:bg-(--alpha-02)',
].join(' ')

/** Cột ngày (ô thả): cao tối thiểu gần hết màn (≤ 1023 panel xuống dưới → cột chỉ 256 để thấy panel), đệm 6, thẻ cách 6; kẻ phải. Cuối tuần / hôm nay nền alpha-02; kéo trên như `o`. */
export const cot = [
  `${khongVien} flex min-h-[calc(100dvh-15rem)] flex-col gap-1.5 p-1.5 max-[1023px]:min-h-64 transition-[background-color,box-shadow] duration-150 ease-[ease]`,
  '[box-shadow:inset_-1px_0_0_var(--border)] last:[box-shadow:none]',
  'data-cuoi-tuan:bg-(--alpha-02) data-hom-nay:bg-(--alpha-02)',
  'data-tren:bg-(--alpha-05) data-tren:[box-shadow:inset_0_0_0_1px_var(--alpha-10)]',
].join(' ')

/** Thẻ (ghép sau `khoi`): bo radius-lg, đệm 6/8, các dòng cách 2; tên khách tối đa 2 dòng. */
export const khoiThe = '@container gap-0.5 rounded-(--radius-lg) py-1.5 pl-2'
export const khoiDong1The = `${khongVien} w-full line-clamp-2 break-words font-medium`
/*
 * Nhịp chữ của thẻ (CEO chốt 16/12): tên đậm rõ · tên việc đậm mờ · các dòng phụ nét mảnh (300) mờ.
 */
/** Thẻ: các dòng phụ khi `dong2` là mảng — mỗi phần một dòng, xuống dòng (không cắt "…"); nét mảnh, mờ. */
export const khoiDongPhu = `${khongVien} w-full break-words font-light opacity-75`
/** Thẻ: dòng tên việc ngay dưới dòng 1 — đậm, mờ. */
export const khoiViec = `${khongVien} w-full break-words font-medium opacity-75`
/** Thẻ: dòng cảnh báo cuối (vd "Quá hạn 19/10") — nét mảnh, chữ màu cảnh báo. */
export const khoiCanhBao = `${khongVien} w-full break-words font-light text-(--color-text-warning)`
/** Chân thẻ: avatar người + tên, mờ như dòng 2. Thẻ hẹp < 120 (khung 1440 khi panel mở) chỉ còn avatar — tên cắt cụt 3 chữ khó đọc hơn. */
export const khoiChan = `${khongVien} mt-0.5 flex w-full min-w-0 items-center gap-1.5 opacity-75 [&>span:last-child]:truncate @max-[120px]:[&>span:last-child]:hidden`

/** Nút "+ …" cuối cột (như "+ Add task" của Asana): ghost xs rộng hết cột, chữ tertiary, canh trái. */
export const them = 'w-full shrink-0 justify-start overflow-hidden text-(--color-text-tertiary) [&_svg]:shrink-0'

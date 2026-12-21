'use client'

import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { ArrowLeft, CaretDown, CaretRight, PencilSimple, WarningCircle, X } from '@phosphor-icons/react/ssr'
import { Command as CommandPrimitive } from 'cmdk'
import { locMucChon } from '@/bang/timkiem'
import type { MucChon } from '@/bang/OChonGoiY'
import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback } from './avatar'
import { Badge, BadgeCaret, BadgeDot, type badgeVariants } from './badge'
import { DateTimePicker } from './date-time-picker'
import { ComboboxPanel } from './combobox'
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from './command'
import { commandInput, commandInputWrapper, trongPopDs, trongPopGoc, trongPopHangTim } from './command-styles'
import { chip, chipX } from './detail-styles'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu'
import { Input } from './input'
import { Textarea } from './textarea'
import { Button } from './button'
import { Checkbox, ChoiceLabel } from './checkbox'
import { Switch } from './switch'
import {
  cat,
  chipPhu,
  DE_O,
  DE_O_TIM,
  deODau,
  deOMenu,
  deOPop,
  khach,
  LY_DO_CHO,
  mucPhu,
  mucPhuKhung,
  luuY,
  nguoi,
  oSua,
  oSuaChu,
  oSuaChuO,
  oSuaInput,
  oSuaMui,
  oSuaDeO,
  oSuaDeOChip,
  oSuaNhan,
  oSuaWrap,
  oSuaWrapDeO,
  recordPickerKhung,
} from './inline-edit-styles'
import { useDeO } from './de-o'
import { OTrong } from './o-trong'
import { menuCheck, menuContent } from './menu-styles'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { RecordPicker, type BanGhi } from './record-picker'
import { thongBao } from './sonner'
import { LuuDongCtx } from './luu-dong'
import type { VariantProps } from 'class-variance-authority'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { laChiNgay, MUI_VN, tachIso } from '@/lib/gio'


/**
 * InlineEdit — sửa tại chỗ trong dòng bảng/danh sách (README InlineEdit, chốt 18/11): bấm nội dung ô là sửa ngay.
 *
 * Chung mọi ô:
 * - Ô là `<button>` `aria-label="Sửa <trường> <mã>"`; giá trị đang có đọc qua `aria-describedby` (aria-label đè chữ bên
 *   trong nút). Nút mở menu/pop mang `aria-haspopup` + `aria-expanded` (Radix).
 * - Chặn nổi bọt lên dòng: bấm ô / mục menu (portal vẫn nổi bọt theo cây React) và Enter/Space không tới `onClick` /
 *   `onKeyDown` của dòng → không mở bản ghi.
 * - Trong dòng bảng / danh sách / panel Xem nhanh (`KhungLuuDong`, CEO 09/12 chọn A): chọn xong CHƯA lưu — ô hiện giá trị
 *   mới, dòng / panel hiện [Huỷ] [Lưu]; Lưu mới gọi `onLuu`, toast "đã lưu" không kèm Hoàn tác. Ngoài các vỏ đó (trang chi
 *   tiết…) giữ kiểu dưới.
 * - Lưu lạc quan: ô hiện giá trị mới ngay, gọi `onLuu(moi)`; xong → `thongBao.xong("<mã>: <trường> → <giá trị>")` có
 *   Hoàn tác (gọi `onLuu(cũ)`, ô về giá trị cũ); `onLuu` ném lỗi / reject → ô trả giá trị cũ + `thongBao.loi` có Thử lại;
 *   ném `DOMException` AbortError (người dùng huỷ hộp hỏi thêm) → ô trả giá trị cũ, không báo.
 *   `value` từ ngoài đổi (dữ liệu tải lại) → ô theo `value` mới.
 * - Menu/pop: portal vùng DS (z 90), bám ô, thiếu chỗ thì lật (Radix Popper, chừa mép 8), không bị vùng cuộn ngang của
 *   bảng cắt; cuộn → pop bám theo ô (Radix autoUpdate). Esc / bấm ngoài đóng, focus về ô.
 */

/** `hoanTac` = cú lưu là nút Hoàn tác của toast (về giá trị cũ) — bên gọi cần phân biệt thì đọc (vd trả trạng thái lần lỗi). */
type Luu<T> = (moi: T, hoanTac?: boolean) => unknown

const bang = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
const chuLoi = (e: unknown) => (e instanceof Error && e.message ? e.message : 'lỗi không rõ')
/** `onLuu` ném `DOMException` AbortError = người dùng huỷ (vd hộp hỏi thêm bấm Huỷ) → ô về giá trị cũ, không báo lỗi. */
const daHuy = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

/**
 * Giá trị đang hiện của ô + `luu(moi)` lạc quan. `xong(v)` = câu toast khi lưu xong; `truong` vào câu lỗi.
 * Đồng bộ `value` từ ngoài theo mẫu "giá trị trước đó" của React (không effect).
 */
const NhapCtx = createContext(false)
/**
 * Ô sửa trong HÀNG NHÁP (bản ghi chưa tạo — `DongThem`/`useDongMoi`, CEO 25/11): chọn = đổi giá trị cục bộ, chưa lưu gì
 * → không toast "đã lưu" + Hoàn tác. Bọc quanh các ô của hàng nháp.
 */
export function OSuaNhap({ children }: { children: ReactNode }) {
  return <NhapCtx.Provider value>{children}</NhapCtx.Provider>
}

function useLacQuan<T>(value: T, onLuu: Luu<T>, ma: string, truong: string, xong: (v: T) => string) {
  const nhap = useContext(NhapCtx)
  const dong = useContext(LuuDongCtx)
  const id = useId()
  const [gt, setGt] = useState(value)
  const [goc, setGoc] = useState(value)
  if (!bang(value, goc)) {
    setGoc(value)
    setGt(value)
  }
  // `chu` = câu toast tính LÚC CHỌN (closure của lượt render đó) — `null` khi hoàn tác (không báo lại).
  // `coHoanTac` false = lưu từ nút Lưu của dòng (người dùng đã xác nhận) → toast "đã lưu" không kèm Hoàn tác.
  async function ghi(moi: T, cu: T, chu: string | null, coHoanTac = true): Promise<void> {
    setGt(moi)
    try {
      // Hoàn tác (`chu` null) báo thêm cờ thứ hai; lưu thường gọi đúng một đối số như cũ.
      await (chu === null ? onLuu(moi, true) : onLuu(moi))
    } catch (e) {
      setGt(cu)
      if (daHuy(e)) return
      thongBao.loi(`${ma}: chưa lưu được ${truong} — ${chuLoi(e)}`, { thuLai: () => void ghi(moi, cu, chu, coHoanTac) })
      return
    }
    if (chu !== null && !nhap) thongBao.xong(chu, coHoanTac ? { hoanTac: () => ghi(cu, moi, null) } : undefined)
  }
  return {
    gt,
    /** `chu` — câu toast khi bên gọi biết tên mà state chưa kịp có (vd mục vừa chọn từ `tim`); mặc định `xong(moi)`. */
    luu: (moi: T, chu?: string) => {
      if (bang(moi, gt)) return
      // Trong dòng bảng / danh sách (CEO 09/12): chưa lưu — hiện giá trị mới, đăng ký nháp; dòng hiện [Huỷ] [Lưu].
      // Chọn lại đúng giá trị gốc = bỏ nháp của ô.
      if (dong && !nhap) {
        setGt(moi)
        const cau = chu ?? xong(moi)
        dong.dat(id, bang(moi, goc) ? null : { luu: () => ghi(moi, goc, cau, false), huy: () => setGt(goc) })
        return
      }
      void ghi(moi, gt, chu ?? xong(moi))
    },
  }
}

/** Neo ô: chặn bấm + Enter/Space nổi lên dòng (kể cả từ menu/pop trong portal — React nổi bọt theo cây component). */
function NeoO({ children, phuO, className }: { children: ReactNode; phuO?: boolean; className?: string }) {
  const deO = useDeO()
  return (
    <span
      data-slot="inline-edit"
      data-de-o={deO || undefined}
      // `phuO`: trigger là `OTrong` phủ cả ô bảng → bỏ `relative` của neo để nó định vị theo ô (td `relative`).
      className={cn(oSuaWrap, deO && oSuaWrapDeO, phuO && 'static', className)}
      onClick={(e: MouseEvent) => e.stopPropagation()}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
      }}
    >
      {children}
    </span>
  )
}

/** Mục radio của menu ô = `DropdownMenuRadioItem` DS (✓ bên phải khi đang chọn — `.b-tick` 16 trong `.b-noi`). */
function MucRadio({
  value,
  children,
  phai,
  chip,
  onSelect,
}: {
  value: string
  children: ReactNode
  /** Thay ✓ bằng icon khác (vd ▸ của mục mở bước 2). */
  phai?: ReactNode
  /**
   * Nội dung là chip (Badge): dòng KHÔNG tô nền khi rê / phím đánh dấu — chính chip đậm lên (Badge soft
   * `in-data-highlighted`). CEO 26/11: "khi chọn trạng thái ko cần cho hover thế này mà phải hiện hover ở chip".
   * Không dấu ✓ (CEO 26/11 "thừa" — giá trị đang chọn đã hiện ngay trên ô mở menu); trình đọc màn hình vẫn có
   * `aria-checked` của mục radio.
   */
  chip?: boolean
  onSelect(e: Event): void
}) {
  return (
    <DropdownMenuRadioItem value={value} onSelect={onSelect} indicator={chip ? false : phai} className={cn(chip && 'data-highlighted:bg-transparent')}>
      {children}
    </DropdownMenuRadioItem>
  )
}

// ======================= Nhãn (ưu tiên, loại lỗi…) =======================

export type MucNhan<T extends string = string> = {
  gt: T
  /** Nhãn vẽ trong ô + menu — thường là `<Badge variant="soft">` (README: P1 solid danger · P2 warning · P3 mặc định · P4 outline). */
  nhan: ReactNode
  /** Chữ cho toast + trình đọc màn hình khi `nhan` không phải chuỗi. */
  chu?: string
}

const chuNhan = (m: { nhan: ReactNode; chu?: string } | undefined, gt: string) =>
  m?.chu ?? (typeof m?.nhan === 'string' ? m.nhan : gt)

/**
 * Ô nhãn: menu chọn (DropdownMenu + RadioGroup), không khung, không mũi tên ngoài; rê / mở → viền 2px alpha-08 trên
 * chính nhãn (nhãn viền: viền trong alpha-25 + nền alpha-04). `rong` → menu rộng tối thiểu 240 (`.b-noi-rong`).
 */
export function OSuaNhan<T extends string>({
  ma,
  truong,
  value,
  muc,
  onLuu,
  rong,
}: {
  ma: string
  truong: string
  value: T
  muc: readonly MucNhan<T>[]
  onLuu: Luu<T>
  rong?: boolean
}) {
  const tim = (v: string) => muc.find((m) => m.gt === v)
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => `${ma}: ${truong} → ${chuNhan(tim(v), v)}`)
  const id = useId()
  const dang = tim(gt)
  const deO = useDeO()
  return (
    <NeoO>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-an-mui=""
            className={deO ? cn(oSua, oSuaDeO, oSuaDeOChip) : oSuaNhan}
            aria-label={`Sửa ${truong} ${ma}`}
            aria-describedby={id}
          >
            {/* display: contents → nhãn là "cháu" của nút trong DOM nhưng là con trong bố cục (viền rê vẽ trên nhãn). */}
            <span id={id} className="contents">
              {dang?.nhan ?? gt}
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" {...(deO ? DE_O : {})} className={cn(rong && 'min-w-[240px]', deO && deOMenu)}>
          {deO && (
            <>
              <div aria-hidden="true" className={deODau}>
                {dang?.nhan ?? gt}
              </div>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuRadioGroup value={gt}>
            {muc.map((m) => (
              <MucRadio key={m.gt} value={m.gt} chip={typeof m.nhan !== 'string'} onSelect={() => luu(m.gt)}>
                {m.nhan}
              </MucRadio>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </NeoO>
  )
}

// ======================= Trạng thái =======================

type MauBadge = NonNullable<VariantProps<typeof badgeVariants>['color']>

export type MucTrangThai = {
  gt: string
  nhan: string
  /** Màu Badge soft theo nghĩa (mới discovery · đang xử lý info · chờ warning · đóng success…); bỏ = xám. */
  color?: MauBadge
  /** Chọn trạng thái này phải chọn thêm lý do (vd "Chờ"). */
  hoiLyDo?: boolean
  /**
   * Nhóm của trạng thái (học Notion 27/11: To-do · In progress · Complete) — menu chia nhóm theo thứ tự `muc`, mỗi nhóm
   * có tiêu đề + vạch ngăn. Bỏ trống ở mọi mục = danh sách phẳng như cũ.
   */
  nhom?: string
  /** Dòng phụ dưới chip trong menu chọn (vd "Khách thấy: Đang chờ linh kiện" — option trạng thái kiểu Notion). */
  phu?: string
}
export type GiaTriTrangThai = { tt: string; lyDo?: string }

/** Chip trạng thái: Badge soft theo màu; "· lý do" chữ 400 mờ 80%; `caret` → ▾ 10px bên trong (ô bấm được). */
export function ChipTrangThai({ muc, value, caret, className }: { muc?: MucTrangThai; value: GiaTriTrangThai; caret?: boolean; className?: string }) {
  return (
    <Badge variant="soft" color={muc?.color ?? 'secondary'} className={className}>
      {/* Chấm 6px màu chữ badge đầu nhãn trạng thái (CEO 27/11 "thêm một icon tròn màu bên trong label nằm trước"). */}
      <BadgeDot />
      {muc?.nhan ?? value.tt}
      {/* Khoảng trắng đầu bị gộp mất trong flex (không hiện) nhưng giữ chữ "Chờ · KT" cho trình đọc màn hình. */}
      {value.lyDo && <span className={chipPhu}> · {value.lyDo}</span>}
      {caret && <BadgeCaret />}
    </Badge>
  )
}

/** Chip của một mục trong menu chọn; có `phu` → dòng phụ 12px muted dưới chip, chữ thẳng mép chữ tên. */
function ChipMuc({ muc, value }: { muc: MucTrangThai; value: GiaTriTrangThai }) {
  if (!muc.phu) return <ChipTrangThai muc={muc} value={value} />
  return (
    <span className={mucPhuKhung}>
      <ChipTrangThai muc={muc} value={value} />
      <span className={mucPhu}>{muc.phu}</span>
    </span>
  )
}

/**
 * Ô trạng thái: DS Badge soft + ▾ bên trong (`BadgeCaret`), menu radio các trạng thái. Mục `hoiLyDo` (vd "Chờ") mở
 * bước 2 "Chờ vì…" ngay trong menu (khách · KT · vật tư · hãng · duyệt — `lyDo`); chỉ lưu khi đủ trạng thái + lý do.
 * Bước 2: "Quay lại" hoặc ← về bước 1.
 * `haiTang` (trạng thái kiểu Notion, CEO 30/11): menu tầng 1 = các NHÓM (`nhom` của mục, theo thứ tự), mỗi nhóm là mục mở
 * menu con của DS (DropdownMenuSub — rê / → mở, ← đóng về nhóm); tầng 2 = mục của nhóm, chọn một. Mỗi tầng ít mục (≤ 7
 * với bộ trạng thái ticket) nên không cần ô tìm (CHUAN-FILTER > 10).
 */
export function OSuaTrangThai({
  ma,
  value,
  muc,
  onLuu,
  lyDo = LY_DO_CHO,
  truong = 'trạng thái',
  haiTang = false,
  nhanId,
}: {
  ma: string
  value: GiaTriTrangThai
  muc: readonly MucTrangThai[]
  onLuu: Luu<GiaTriTrangThai>
  lyDo?: readonly string[]
  truong?: string
  haiTang?: boolean
  /** Ô trong form có nhãn (`FieldLabel id`) → tên nút = nhãn + giá trị (`aria-labelledby`), thay "Sửa <trường> <mã>". */
  nhanId?: string
}) {
  const tim = (v: string) => muc.find((m) => m.gt === v)
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => `${ma} → ${tim(v.tt)?.nhan ?? v.tt}${v.lyDo ? ` ${v.lyDo}` : ''}`)
  const id = useId()
  // Bước 2: mã trạng thái đang hỏi lý do; null = bước 1.
  const [buoc2, setBuoc2] = useState<string | null>(null)
  const khungRef = useRef<HTMLDivElement>(null)
  const daDoi = useRef(false)
  // Đổi bước → mục cũ bị gỡ khỏi DOM, focus rơi ra ngoài menu → đưa vào bước mới: lý do đang chọn (APG), không có thì
  // lý do đầu; quay lại bước 1 → mục vừa rời.
  useEffect(() => {
    if (!daDoi.current) return
    daDoi.current = false
    const khung = khungRef.current
    const dich = buoc2
      ? (khung?.querySelector<HTMLElement>('[role="menuitemradio"][aria-checked="true"]') ??
        khung?.querySelector<HTMLElement>('[role="menuitemradio"]'))
      : khung?.querySelector('[data-hoi-ly-do]')?.closest<HTMLElement>('[role="menuitemradio"]')
    dich?.focus()
  }, [buoc2])
  const doiBuoc = (b: string | null) => {
    daDoi.current = true
    setBuoc2(b)
  }
  const deO = useDeO()

  return (
    <NeoO>
      <DropdownMenu onOpenChange={(mo) => mo && setBuoc2(null)}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            data-an-mui=""
            className={deO ? cn(oSua, oSuaDeO, oSuaDeOChip) : oSuaNhan}
            aria-label={nhanId ? undefined : `Sửa ${truong} ${ma}`}
            aria-labelledby={nhanId ? `${nhanId} ${id}` : undefined}
            aria-describedby={nhanId ? undefined : id}
          >
            <span id={id} className="contents">
              <ChipTrangThai muc={tim(gt.tt)} value={gt} caret />
            </span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          ref={khungRef}
          align="start"
          {...(deO ? DE_O : {})}
          className={cn(deO && deOMenu)}
          onKeyDown={(e) => {
            if (buoc2 && e.key === 'ArrowLeft') doiBuoc(null)
          }}
        >
          {deO && !buoc2 && (
            <>
              <div aria-hidden="true" className={deODau}>
                <ChipTrangThai muc={tim(gt.tt)} value={gt} />
              </div>
              <DropdownMenuSeparator />
            </>
          )}
          {haiTang ? (
            // Tầng 1 = nhóm (giữ thứ tự xuất hiện trong `muc`); tầng 2 = mục của nhóm.
            [...new Set(muc.map((m) => m.nhom ?? ''))].map((n) => (
              <DropdownMenuSub key={n}>
                <DropdownMenuSubTrigger>
                  <span className="min-w-0 truncate">{n}</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup value={gt.tt}>
                    {muc
                      .filter((m) => (m.nhom ?? '') === n)
                      .map((m) => (
                        <MucRadio key={m.gt} value={m.gt} chip onSelect={() => luu({ tt: m.gt })}>
                          <ChipMuc muc={m} value={{ tt: m.gt }} />
                        </MucRadio>
                      ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ))
          ) : buoc2 ? (
            <>
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault()
                  doiBuoc(null)
                }}
              >
                <ArrowLeft aria-hidden="true" />
                Quay lại
              </DropdownMenuItem>
              <DropdownMenuLabel>{tim(buoc2)?.nhan ?? buoc2} vì…</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={gt.tt === buoc2 && gt.lyDo ? gt.lyDo : ''}>
                {lyDo.map((l) => (
                  <MucRadio key={l} value={l} onSelect={() => luu({ tt: buoc2, lyDo: l })}>
                    {tim(buoc2)?.nhan ?? buoc2} {l}
                  </MucRadio>
                ))}
              </DropdownMenuRadioGroup>
            </>
          ) : (
            <DropdownMenuRadioGroup value={gt.tt}>
              {muc.map((m, i) => (
                <Fragment key={m.gt}>
                  {m.nhom && m.nhom !== muc[i - 1]?.nhom && (
                    <>
                      {i > 0 && <DropdownMenuSeparator />}
                      <DropdownMenuLabel>{m.nhom}</DropdownMenuLabel>
                    </>
                  )}
                  <MucRadio
                    value={m.gt}
                    chip
                    phai={
                      m.hoiLyDo ? (
                        <>
                          <span className="sr-only">(chọn lý do)</span>
                          <CaretRight aria-hidden="true" className={menuCheck} />
                        </>
                      ) : undefined
                    }
                    onSelect={(e) => {
                      if (!m.hoiLyDo) return luu({ tt: m.gt })
                      e.preventDefault()
                      doiBuoc(m.gt)
                    }}
                  >
                    {/* data-hoi-ly-do: điểm focus khi quay lại từ bước 2. */}
                    <span data-hoi-ly-do={m.hoiLyDo || undefined} className="contents">
                      <ChipMuc muc={m} value={{ tt: m.gt, lyDo: m.gt === gt.tt ? gt.lyDo : undefined }} />
                    </span>
                  </MucRadio>
                </Fragment>
              ))}
            </DropdownMenuRadioGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </NeoO>
  )
}

// ======================= Chữ (việc tiếp theo…) =======================

/**
 * Ô chữ: bấm → ô nhập tại chỗ (cao 30, rộng ≥ 240). Enter lưu, Esc huỷ (focus về ô), rời ô thì lưu. Chữ cắt khoảng
 * trắng; rỗng hoặc không đổi = không lưu. Bộ gõ tiếng Việt đang ghép chữ: Enter thuộc bộ gõ, KHÔNG lưu.
 * `them` (ô bảng trống — CEO 02/12 "bấm phải cho viết luôn"): chưa có giá trị → `OTrong` phủ cả ô ("+ Thêm <them>" khi
 * rê), bấm là gõ ngay tại ô. Ô bảng chứa nó phải `relative`.
 * `xuongDong` (thẻ hồ sơ khách — CEO 02/12 "sửa tại dòng"): giá trị dài (địa chỉ) XUỐNG DÒNG thay vì cắt "…", ô rộng theo
 * khung chứa (không trần 280, ô nhập không tối thiểu 240 — thẻ cột 1/3 chỉ ~210).
 */
export function OSuaChu({
  ma,
  truong,
  value,
  onLuu,
  placeholder = '—',
  them,
  xuongDong,
  onMacDinh,
  choXoa,
}: {
  ma: string
  truong: string
  value: string
  onLuu: Luu<string>
  placeholder?: string
  them?: string
  xuongDong?: boolean
  /** Trường không bắt buộc: xoá hết chữ rồi Lưu = lưu rỗng (mặc định ô rỗng bị bỏ qua, giữ giá trị cũ). */
  choXoa?: boolean
  /**
   * Có → (chỉ ở `xuongDong`) thêm ô tick "Mặc định" bên phải hàng nút (CEO 02/12): Lưu khi đã tick gọi hàm này với giá trị
   * đang gõ (kể cả khi không đổi chữ) thay cho `onLuu` — bên gọi tự lưu chữ + đặt mặc định. Ném lỗi → báo lỗi; AbortError → im.
   */
  onMacDinh?: (moi: string) => unknown
}) {
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => `${ma}: ${truong} → ${v}`)
  const deO = useDeO()
  const id = useId()
  const [sua, setSua] = useState(false)
  const [nhap, setNhap] = useState('')
  const [tick, setTick] = useState(false)
  const dangSua = useRef(false)
  const ghep = useRef(false)
  const traFocus = useRef(false)
  const nutRef = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    if (!sua && traFocus.current) {
      traFocus.current = false
      nutRef.current?.focus()
    }
  }, [sua])
  // Gọi một lần cho mỗi lượt sửa (Enter rồi ô nhập bị gỡ có thể bắn thêm blur).
  const ket = (luuLai: boolean, focusVe: boolean) => {
    if (!dangSua.current) return
    dangSua.current = false
    traFocus.current = focusVe
    setSua(false)
    const t = nhap.trim()
    if (luuLai && t && tick && onMacDinh) void datMacDinh(t)
    else if (luuLai && (t || choXoa) && t !== gt) luu(t)
  }
  const datMacDinh = async (t: string) => {
    try {
      await onMacDinh!(t)
    } catch (e) {
      if (!daHuy(e)) thongBao.loi(`${ma}: chưa đặt ${truong.toLocaleLowerCase('vi')} mặc định — ${chuLoi(e)}`)
    }
  }
  const ten = `Sửa ${truong} ${ma}`
  const mo = () => {
    dangSua.current = true
    setNhap(gt)
    setTick(false)
    setSua(true)
  }

  // Ngoài NeoO (span `relative`) để OTrong phủ được cả ô bảng; tự chặn bấm nổi lên dòng như NeoO.
  if (!sua && !gt && them)
    return (
      <OTrong
        ref={nutRef}
        nhan={them}
        onClick={(e) => {
          e.stopPropagation()
          mo()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
        }}
      />
    )

  // Ô bảng trống (`them`) đang gõ → ô nhập TRỌN bề ngang ô bảng (CEO 02/12 "fill full ra đây"): neo `static`, ô nhập định vị
  // theo td `relative`, chữ trong ô thẳng mép chữ tiêu đề cột.
  return (
    <NeoO phuO={!!them && sua} className={xuongDong ? 'flex w-full' : undefined}>
      {sua ? (
        xuongDong ? (
          // Giá trị dài (địa chỉ) → ô nhập TỰ GIÃN xuống dòng theo nội dung (CEO 02/12 "ô dài thì phải cho mở rộng ra");
          // Enter vẫn là lưu. Ô chữ TRẦN (CEO 02/12 "không cần khung focus, chỉ hiện nháy typing"): biến thể `tran` của Textarea
          // DS — chỉ báo focus = con trỏ nhập; lề âm + đệm = nút hiển thị → chữ không nhảy. Dưới ô: hai nút nhỏ Huỷ · Lưu (CEO
          // 02/12 "cho hiện lên 2 nút nhỏ để lưu hoặc huỷ"). Rời KHỎI cả cụm (ô + nút) mới lưu như cũ — Tab sang nút không lưu
          // vội; nút chặn mousedown để focus ở lại ô (Safari không focus nút khi bấm → blur sẽ lưu trước khi kịp Huỷ).
          <div
            className="flex w-full min-w-0 flex-col gap-1.5"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) ket(true, false)
            }}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Escape') {
                e.preventDefault()
                ket(false, true)
              }
            }}
          >
            <Textarea
              variant="tran"
              rows={1}
              className="-mx-1.5 w-[calc(100%+12px)] min-w-0 px-1.5 py-0.5"
              autoFocus
              aria-label={ten}
              value={nhap}
              onChange={(e) => setNhap(e.target.value)}
              onCompositionStart={() => {
                ghep.current = true
              }}
              onCompositionEnd={() => {
                ghep.current = false
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (e.nativeEvent.isComposing || e.keyCode === 229 || ghep.current) return
                  e.preventDefault()
                  ket(true, true)
                }
              }}
            />
            {/* CEO 02/12 (đổi lại): ô tick "Mặc định" bên trái thẳng mép chữ · Huỷ · Lưu dồn phải, Lưu ngoài cùng. */}
            <div className="flex items-center gap-1.5 border-none border-current">
              {onMacDinh && (
                <ChoiceLabel className="items-center text-muted-foreground" onMouseDown={(e) => e.preventDefault()}>
                  <Checkbox size="sm" checked={tick} onCheckedChange={(v) => setTick(v === true)} />
                  Mặc định
                </ChoiceLabel>
              )}
              <Button type="button" variant="ghost" size="xs" className="ml-auto" onMouseDown={(e) => e.preventDefault()} onClick={() => ket(false, true)}>
                Huỷ
              </Button>
              <Button type="button" size="xs" onMouseDown={(e) => e.preventDefault()} onClick={() => ket(true, true)}>
                Lưu
              </Button>
            </div>
          </div>
        ) : (
        <Input
          autoFocus
          aria-label={ten}
          value={nhap}
          className={cn(oSuaInput, them && 'absolute inset-x-0 top-1/2 w-auto min-w-0 -translate-y-1/2')}
          onChange={(e) => setNhap(e.target.value)}
          onCompositionStart={() => {
            ghep.current = true
          }}
          onCompositionEnd={() => {
            ghep.current = false
          }}
          onBlur={() => ket(true, false)}
          onKeyDown={(e) => {
            // Mọi phím trong ô nhập thuộc ô (Space, ↑↓ không tới dòng/bảng).
            e.stopPropagation()
            if (e.key === 'Enter') {
              if (e.nativeEvent.isComposing || e.keyCode === 229 || ghep.current) return
              e.preventDefault()
              ket(true, true)
            } else if (e.key === 'Escape') {
              e.preventDefault()
              ket(false, true)
            }
          }}
        />
        )
      ) : (
        <button
          ref={nutRef}
          type="button"
          className={cn(oSua, xuongDong ? 'min-h-0 w-[calc(100%+12px)] items-start' : deO ? oSuaChu : oSuaChuO)}
          aria-label={ten}
          aria-describedby={id}
          onClick={mo}
        >
          <span id={id} className={cn(xuongDong ? 'min-w-0 break-words' : cat, !gt && (xuongDong ? 'font-normal text-(--color-text-tertiary)' : 'text-muted-foreground'))}>
            {gt || placeholder}
          </span>
          {/* Xuống dòng: bút đứng giữa DÒNG ĐẦU (đệm trên 2 + nửa dòng − nửa icon 12), không trôi lên mép hộp. */}
          <PencilSimple aria-hidden="true" className={cn(oSuaMui, xuongDong && 'top-[calc(2px+0.5lh-6px)]')} />
        </button>
      )}
    </NeoO>
  )
}

// ======================= Hạn (ngày giờ) =======================

/** "YYYY-MM-DD…" → "dd/MM HH:mm" (ngày = mặc định `hienNgay`, khác năm dd/MM/yy; giờ lấy nguyên văn — không đổi múi). */
function hienHan(v: string) {
  const gio = v.slice(10).match(/(\d{2}):(\d{2})/)
  return `${hienNgay(v.slice(0, 10))}${gio ? ` ${gio[1]}:${gio[2]}` : ''}`
}

/** Giá trị ô hạn KHÔNG múi ("YYYY-MM-DD HH:mm" / "…THH:mm", giờ VN) → ISO có múi cho `DateTimePicker`; có múi / chỉ ngày giữ nguyên. */
const hanVeIso = (v: string) => (v.length > 10 && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(v) ? `${v.slice(0, 10)}T${v.slice(11, 16)}:00${MUI_VN}` : v)

/**
 * Ô hạn = `DateTimePicker gon` của DS (CEO 27/11 "sao bảng chọn date ko có chỗ chọn giờ"): lịch + ô ngày + ô GIỜ, chỉ lưu
 * khi Xong / Enter, Huỷ / Esc bỏ. Trả về đúng KIỂU của `value`: không múi → "YYYY-MM-DD<sep>HH:mm" (sep như value, mặc
 * định "T"), có múi → ISO múi VN; chỉ chọn ngày (chưa có giờ) → "YYYY-MM-DD" (bên gọi tự gán giờ mặc định, vd 17:00).
 * `hien` = cách hiện trong ô (mặc định "dd/MM HH:mm"; ô có màu trễ/hôm nay do bên gọi vẽ). `onXoa` → chân pop có "Xoá".
 */
export function OSuaHan({
  ma,
  value,
  onLuu,
  onXoa,
  gioMacDinh,
  truong = 'hạn',
  hien = hienHan,
  them,
}: {
  ma: string
  /** Ô bảng trống (CEO 02/12): chưa có hạn → `OTrong` phủ cả ô ("+ Thêm <them>" khi rê). Ô cần `relative`. */
  them?: string
  /** "YYYY-MM-DD" + phần giờ tuỳ ý ("" = chưa có). */
  value: string
  onLuu: Luu<string>
  onXoa?: () => unknown
  /** "HH:mm" bên gọi tự gán khi chỉ có ngày (vd Work 17:00) — hiện làm gợi ý ở ô giờ để người dùng biết trước. */
  gioMacDinh?: string
  truong?: string
  hien?: (v: string) => ReactNode
}) {
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => `${ma}: ${truong} → ${hienHan(v)}`)
  const coMui = value.length > 10 && hanVeIso(value) === value
  const sep = value[10] === ' ' ? ' ' : 'T'
  return (
    <NeoO phuO={!!them && !gt}>
      <DateTimePicker
        gon
        them={them}
        aria-label={`Sửa ${truong} ${ma}`}
        value={gt ? hanVeIso(gt) : null}
        hienGon={() => hien(gt)}
        // Hạn đã qua vẫn đặt được (việc trễ, ghi lại hạn cũ) — không chặn ngày trước hôm nay.
        tuNgay="0001-01-01"
        choXoa={!!onXoa}
        gioMacDinh={gioMacDinh}
        onValueChange={(v) => {
          if (v === null) return void onXoa?.()
          if (laChiNgay(v) || coMui) return luu(v)
          const { ngay, gio } = tachIso(v)
          luu(gio ? `${ngay}${sep}${gio}` : ngay)
        }}
      />
    </NeoO>
  )
}

// ======================= Người (chủ, người làm) =======================

/** Chữ cái avatar: chữ đầu của 2 từ cuối ("Kiều Trang" → "KT"). */
/** Chữ avatar của ô người: chữ đầu HAI TỪ CUỐI ("Nguyễn Thu Hiền" → "TH"). Khác `chuCaiDau` (avatar.tsx: từ đầu + cuối). */
export const chuDau = (ten: string) =>
  ten
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0] ?? '')
    .join('')
    .toUpperCase()

/**
 * Ô người: Combobox có tìm (Popover + `ComboboxPanel` — danh sách > 10 bắt buộc gõ để tìm, CHUAN-FILTER): `options` lọc
 * tại chỗ (không dấu, mã + tên) hoặc `tim` gọi server (+ `mucDangChon` để ô hiện tên). Ô: avatar + tên, ▾ khi rê.
 * `gon` (cột hẹp < 112px — bên gọi quyết) → chỉ avatar, không mũi tên, viền rê trên avatar; tên vẫn đọc qua mô tả.
 */
export function OSuaNguoi({
  ma,
  truong,
  value,
  options,
  tim,
  mucDangChon,
  onLuu,
  gon,
  max,
  chuaGiao = 'Chưa giao',
  avatar: coAvatar = true,
  onTaoMoi,
  hienNhan,
  them,
  xuongDong,
  onMoDoi,
}: {
  ma: string
  truong: string
  value: string | null
  options?: MucChon[]
  tim?: (q: string) => Promise<MucChon[]>
  mucDangChon?: MucChon
  onLuu: Luu<string | null>
  gon?: boolean
  max?: number
  chuaGiao?: string
  /** false = ô chọn chữ thường (không avatar) — `OSuaChon`. */
  avatar?: boolean
  /** Có → chân pop "＋ Thêm <truong> "…"": bên gọi tạo mục mới, trả mục đó → ô chọn luôn (lạc quan + Hoàn tác như chọn thường). */
  onTaoMoi?: (q: string) => Promise<MucChon>
  /** Chữ HIỆN trong ô (vd bỏ tiền tố máy của tên lỗi — `tenLoiNgan`); danh sách chọn + title giữ tên đủ. */
  hienNhan?: (nhan: string) => string
  /** Ô bảng trống (CEO 02/12): chưa chọn → `OTrong` phủ cả ô ("+ Thêm <them>" khi rê), bấm mở danh sách chọn. Ô cần `relative`. */
  them?: string
  /** Chữ XUỐNG DÒNG thay vì cắt "…" — ô làm tiêu đề (tiêu đề "Lỗi · Máy" của Xem nhanh ticket, CEO 08/12 "sửa lại mã lỗi
   *  hoặc tạo mới thì bấm ở trên tiêu đề"); cỡ / đậm kế thừa khung chứa như mọi ô (`[font:inherit]`). */
  xuongDong?: boolean
  /** Pop mở / đóng (kể cả đóng sau khi chọn) — vd ô Loại lỗi tạm hiện ở hàng bảng sau khi đổi máy, đóng thì trả lại ô thường. */
  onMoDoi?: (mo: boolean) => void
}) {
  // Mọi mục đã chọn trong phiên (chế độ `tim`: không có danh sách ở client) — Hoàn tác / Thử lại về mục CŨ vẫn hiện tên.
  const [nho, setNho] = useState<ReadonlyMap<string, MucChon>>(() => new Map())
  const tenCua = (v: string | null) =>
    v === null
      ? chuaGiao
      : (options?.find((m) => m.gt === v) ?? (mucDangChon?.gt === v ? mucDangChon : nho.get(v)))?.nhan ?? v
  const cau = (ten: string) => `${ma}: ${truong} → ${ten}`
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => cau(tenCua(v)))
  const id = useId()
  const [mo, datMo] = useState(false)
  const setMo = (v: boolean) => {
    datMo(v)
    onMoDoi?.(v)
  }
  const deO = useDeO()
  const ten = tenCua(gt)
  const trongO = gt === null && !!them
  const avatar =
    gt === null
      ? null
      : coAvatar
        ? (
            <Avatar aria-hidden="true">
              <AvatarFallback>{chuDau(ten)}</AvatarFallback>
            </Avatar>
          )
        : // Ô chọn chữ (OSuaChon): mục có `icon` → icon trong vòng tròn CỠ AVATAR (CEO 27/11 "để tránh trông xô lệch so với
          // avatar") — chữ ô Loại thẳng chữ ô người ở hàng trên/dưới.
          (options?.find((m) => m.gt === gt)?.icon && (
            <Avatar aria-hidden="true" className="[&_svg]:size-3">
              {options.find((m) => m.gt === gt)!.icon}
            </Avatar>
          )) ||
          null
  return (
    <NeoO phuO={trongO}>
      <Popover open={mo} onOpenChange={setMo}>
        <PopoverTrigger asChild>
          {trongO ? (
            <OTrong nhan={them!} />
          ) : (
          <button
            type="button"
            data-gon={gon ? '' : undefined}
            // Gọn mà TRỐNG ("—") → nền rê chữ nhật như ô chữ (CEO 03/12 "các hành vi vẫn chưa đồng bộ": viền ôm nhãn quanh "—" ra ô vuông bé).
            className={cn(gon && avatar ? oSuaNhan : oSua, xuongDong && 'items-start', deO && oSuaDeO)}
            aria-label={`Sửa ${truong} ${ma}`}
            aria-describedby={id}
          >
            {gon ? (
              <span id={id} className="contents">
                {avatar ?? <span className="text-muted-foreground">—</span>}
                <span className="sr-only">{ten}</span>
              </span>
            ) : (
              <>
                <span id={id} className={cn(nguoi, xuongDong && 'whitespace-normal')}>
                  {avatar}
                  <span className={cn(xuongDong ? 'min-w-0' : cat, gt === null && 'text-muted-foreground')} title={hienNhan && gt !== null ? ten : undefined}>
                    {hienNhan && gt !== null ? hienNhan(ten) : ten}
                  </span>
                </span>
                {/* Xuống dòng: ▾ ngang DÒNG ĐẦU (như bút của OSuaChu `xuongDong`). */}
                <CaretDown aria-hidden="true" className={cn(oSuaMui, xuongDong && 'top-[calc(2px+0.5lh-6px)]')} />
              </>
            )}
          </button>
          )}
        </PopoverTrigger>
        <PopoverContent
          aria-label={`Chọn ${truong}`}
          // Pop của ô bảng bám ô nhưng cách mép màn ≥ 16 (luật lớp nổi, tu-kiem A — 8 bị phê "sát viền").
          collisionPadding={16}
          {...(deO ? DE_O_TIM : {})}
          className={cn(
            menuContent,
            'w-auto min-w-[240px] max-w-[calc(100vw-16px)] max-h-(--radix-popover-content-available-height)',
            deO && deOPop,
          )}
        >
          <ComboboxPanel
            value={gt}
            options={options}
            tim={tim}
            max={max}
            searchPlaceholder="Gõ tên hoặc mã…"
            onSelect={(m) => {
              setNho((n) => new Map(n).set(m.gt, m))
              luu(m.gt, cau(m.nhan))
              setMo(false)
            }}
            loaiTao={truong}
            onTaoMoi={
              onTaoMoi &&
              (async (q) => {
                setMo(false)
                try {
                  const m = await onTaoMoi(q)
                  setNho((n) => new Map(n).set(m.gt, m))
                  luu(m.gt, cau(m.nhan))
                } catch (e) {
                  thongBao.loi(`${ma}: chưa thêm được ${truong} "${q}" — ${chuLoi(e)}`)
                }
              })
            }
          />
        </PopoverContent>
      </Popover>
    </NeoO>
  )
}

/**
 * Ô NHIỀU NGƯỜI (học Notion Person — CEO 27/11 "khi đã add rồi thì cho phép click vào tên người để hiện ra rồi add tiếp như
 * notion"): ô = avatar + tên từng người (trống → "Chưa có" mờ); bấm → pop (đè ô khi trong PropertyRow): dòng đầu = người đã
 * chọn thành CHIP có × + ô gõ ngay sau chip; dưới = nhân sự chưa chọn (lọc không dấu, tối đa 30). Chọn → thêm, pop Ở LẠI để
 * thêm tiếp, ô gõ xoá trắng; × hoặc Backspace khi ô gõ trống → bỏ người cuối. `khoaBo(m)` = không cho bỏ (vd người cuối
 * cùng của việc). Không lạc quan: bên gọi lưu rồi nạp lại `value` (thêm/bỏ là hai lệnh server riêng).
 */
export function OSuaNhieuNguoi({
  ma,
  truong,
  value,
  options,
  onThem,
  onBo,
  khoaBo,
}: {
  ma: string
  truong: string
  value: MucChon[]
  options: MucChon[]
  onThem: (m: MucChon) => unknown
  onBo: (m: MucChon) => unknown
  khoaBo?: (m: MucChon) => boolean
}) {
  const id = useId()
  const [mo, setMo] = useState(false)
  const [q, setQ] = useState('')
  const deO = useDeO()
  const daChon = new Set(value.map((v) => v.gt))
  const { ds } = locMucChon(options.filter((o) => !daChon.has(o.gt)), q, 30)
  const avatar = (ten: string, size?: 'sm') => (
    <Avatar aria-hidden="true" size={size}>
      <AvatarFallback>{chuDau(ten)}</AvatarFallback>
    </Avatar>
  )
  return (
    <NeoO>
      <Popover
        open={mo}
        onOpenChange={(m) => {
          setMo(m)
          if (!m) setQ('')
        }}
      >
        <PopoverTrigger asChild>
          <button type="button" className={cn(oSua, deO && oSuaDeO)} aria-label={`Sửa ${truong} ${ma}`} aria-describedby={id}>
            <span id={id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-none border-current">
              {value.length ? (
                value.map((v) => (
                  <span key={v.gt} className={nguoi}>
                    {avatar(v.nhan)}
                    <span className={cat}>{v.nhan}</span>
                  </span>
                ))
              ) : (
                <span className="text-(--color-text-tertiary)">Chưa có</span>
              )}
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          aria-label={`Chọn ${truong}`}
          collisionPadding={16}
          {...(deO ? DE_O_TIM : {})}
          className={cn(menuContent, 'w-auto min-w-[240px] max-w-[calc(100vw-16px)]', deO && deOPop)}
        >
          <Command shouldFilter={false} className={trongPopGoc}>
            <div className={cn(commandInputWrapper, trongPopHangTim, 'h-auto min-h-(--control-size-md) flex-wrap gap-1 py-1')}>
              {value.map((v) => (
                <span key={v.gt} className={chip}>
                  {avatar(v.nhan, 'sm')}
                  <span>{v.nhan}</span>
                  {!khoaBo?.(v) && (
                    <button type="button" data-slot="chip-x" className={chipX} aria-label={`Bỏ ${v.nhan}`} onClick={() => void onBo(v)}>
                      <X aria-hidden="true" />
                    </button>
                  )}
                </span>
              ))}
              <CommandPrimitive.Input
                autoFocus
                value={q}
                onValueChange={setQ}
                aria-label={`Thêm ${truong}`}
                placeholder={value.length ? 'Thêm người…' : 'Gõ tên…'}
                className={cn(commandInput, 'min-w-20')}
                onKeyDown={(e) => {
                  if (e.key !== 'Backspace' || q || !value.length) return
                  const cuoi = value[value.length - 1]
                  if (!khoaBo?.(cuoi)) void onBo(cuoi)
                }}
              />
            </div>
            <CommandList className={trongPopDs}>
              <CommandEmpty>{q.trim() ? `Không có ai khớp "${q.trim()}".` : 'Đã chọn hết.'}</CommandEmpty>
              {ds.length > 0 && (
                <CommandGroup heading="Nhân sự">
                  {ds.map((m) => (
                    <CommandItem
                      key={m.gt}
                      value={m.gt}
                      onSelect={() => {
                        void onThem(m)
                        setQ('')
                      }}
                    >
                      {avatar(m.nhan)}
                      {m.nhan}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </NeoO>
  )
}

/**
 * Ô chọn MỘT giá trị chữ có tìm (loại ticket, loại lỗi, máy…): như `OSuaNguoi` nhưng không avatar — Popover +
 * `ComboboxPanel` (gõ để tìm, CHUAN-FILTER), lưu lạc quan + Hoàn tác / Thử lại. Thêm 26/11 (danh sách ticket F: bấm ô để
 * chọn giá trị, học hành vi Twenty).
 */
export function OSuaChon(props: Omit<Parameters<typeof OSuaNguoi>[0], 'avatar' | 'gon'>) {
  return <OSuaNguoi {...props} avatar={false} />
}

// ======================= Khách (RecordPicker) =======================

/**
 * Ô khách: tên (cắt …) + cờ lưu ý đỏ; bấm → pop `RecordPicker` 400px (đủ thông tin phân biệt khách trùng tên, SĐT
 * chỉ 4 số cuối). Chọn → lưu cả bản ghi (bên gọi cập nhật ticket + cờ lưu ý theo khách mới). `onTaoMoi(chữ đang gõ)`
 * → đóng pop rồi gọi (bên gọi mở form tạo khách). `children` = cách vẽ ô thay mặc định (vd thêm số lần hỏi lại).
 */
export function OSuaKhach({
  ma,
  value,
  muc,
  tim,
  onLuu,
  onTaoMoi,
  truong = 'khách',
  children,
}: {
  ma: string
  value: BanGhi | null
  muc?: BanGhi[]
  tim?: (q: string) => Promise<BanGhi[]>
  onLuu: Luu<BanGhi | null>
  onTaoMoi?: (q: string) => void
  truong?: string
  children?: ReactNode
}) {
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => `${ma}: ${truong} → ${v?.ten ?? '—'}`)
  const id = useId()
  const [mo, setMo] = useState(false)
  const deO = useDeO()
  return (
    <NeoO>
      <Popover open={mo} onOpenChange={setMo}>
        <PopoverTrigger asChild>
          <button type="button" className={cn(oSua, deO && oSuaDeO)} aria-label={`Sửa ${truong} ${ma}`} aria-describedby={id}>
            <span id={id} className={khach}>
              {children ?? (
                <>
                  <span className={cn(cat, !gt && 'text-muted-foreground')}>{gt?.ten ?? '—'}</span>
                  {gt?.luuY && (
                    <span role="img" aria-label="Khách có lưu ý" className={luuY}>
                      <WarningCircle weight="fill" aria-hidden="true" />
                    </span>
                  )}
                </>
              )}
            </span>
            <CaretDown aria-hidden="true" className={oSuaMui} />
          </button>
        </PopoverTrigger>
        <PopoverContent aria-label={`Chọn ${truong}`} {...(deO ? DE_O_TIM : {})} className={cn(menuContent, recordPickerKhung)}>
          <RecordPicker
            muc={muc}
            tim={tim}
            value={gt?.ma}
            loai={truong}
            onChon={(b) => {
              luu(b)
              setMo(false)
            }}
            onTaoMoi={
              onTaoMoi &&
              ((q) => {
                setMo(false)
                onTaoMoi(q)
              })
            }
          />
        </PopoverContent>
      </Popover>
    </NeoO>
  )
}

/**
 * Tiêu đề trang / thẻ sửa tại chỗ kiểu Notion (tên khách trên hồ sơ — CEO 03/12 "tên KH click vào đây và sửa được luôn";
 * cùng cách tiêu đề việc ở Xem nhanh khu Việc, CEO 27/11): KHÔNG nút bút, chữ chính là ô (`Textarea variant="tran"`, kế
 * thừa cỡ/đậm của tiêu đề). Bấm là gõ; Enter / rời ô lưu (rỗng hay không đổi thì thôi), Esc trả chữ cũ. Lưu lạc quan như
 * mọi ô InlineEdit (toast có Hoàn tác; lỗi → về chữ cũ + báo; AbortError → về chữ cũ, im).
 */
export function OSuaTieuDe({ ma, truong, value, onLuu }: { ma: string; truong: string; value: string; onLuu: Luu<string> }) {
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => `${truong} → ${v}`)
  const [chu, setChu] = useState(gt)
  const [goc, setGoc] = useState(gt)
  if (gt !== goc) {
    setGoc(gt)
    setChu(gt)
  }
  const ket = () => {
    const v = chu.trim()
    if (!v || v === gt) return setChu(gt)
    luu(v)
  }
  return (
    <Textarea
      variant="tran"
      rows={1}
      aria-label={`Sửa ${truong}`}
      spellCheck={false}
      value={chu}
      onChange={(e) => setChu(e.target.value.replace(/\n/g, ' '))}
      onBlur={ket}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          e.preventDefault()
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          setChu(gt)
          requestAnimationFrame(() => (e.target as HTMLTextAreaElement).blur())
        }
      }}
    />
  )
}

// ======================= Tick / công tắc =======================

type PropsBat = {
  ma: string
  truong: string
  value: boolean
  onLuu: Luu<boolean>
  disabled?: boolean
}

function OSuaBat({ congTac, ma, truong, value, onLuu, disabled }: PropsBat & { congTac?: boolean }) {
  const { gt, luu } = useLacQuan(value, onLuu, ma, truong, (v) => `${ma}: ${truong} → ${congTac ? (v ? 'bật' : 'tắt') : v ? 'có' : 'không'}`)
  const O = congTac ? Switch : Checkbox
  return (
    // Đứng MỘT MÌNH trong ô (không nhãn chữ bên cạnh) → bỏ `top-px` canh-theo-chữ của Checkbox, neo canh giữa dòng: tâm ô tick
    // = tâm dòng (trước lệch xuống 1,5px ở bảng Nhân viên).
    <NeoO className="align-middle">
      <O aria-label={`Sửa ${truong} ${ma}`} checked={gt} disabled={disabled} onCheckedChange={(v) => luu(v === true)} className="top-0" />
    </NeoO>
  )
}

/**
 * Ô tick sửa tại chỗ (`Checkbox` DS) — cùng cơ chế mọi ô OSua* (CEO 09/12): trong dòng bảng / ListView / panel Xem nhanh
 * (`KhungLuuDong`) bấm chỉ là NHÁP, dòng hiện [Huỷ] [Lưu], Lưu mới gọi `onLuu`; bấm lại về giá trị gốc = bỏ nháp. Ngoài các
 * vỏ đó lưu ngay + toast Hoàn tác. Lỗi → ô về giá trị cũ + Thử lại. `aria-label` = "Sửa <trường> <mã>".
 * Nhiều ô của CÙNG một bản ghi trong một dòng được lưu LẦN LƯỢT theo thứ tự bấm — `onLuu` nào tính giá trị từ các ô khác
 * (vd tập vai trò) phải đọc bản mới nhất (ref), không đọc closure của lượt render lúc bấm.
 */
export function OSuaTick(props: PropsBat) {
  return <OSuaBat {...props} />
}

/** Ô công tắc sửa tại chỗ (`Switch` DS) — y hệt `OSuaTick`, chỉ khác hình (bật/tắt). */
export function OSuaCongTac(props: PropsBat) {
  return <OSuaBat {...props} congTac />
}

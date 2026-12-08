'use client'

import { useEffect, useId, useImperativeHandle, useRef, useState, type ReactNode, type Ref, type RefCallback } from 'react'
import {
  CalendarBlank,
  CaretDown,
  CaretRight,
  Check,
  DotsThree,
  EyeSlash,
  ListBullets,
  SlidersHorizontal,
  TextT,
  Trash,
  User,
  X,
  XCircle,
} from '@phosphor-icons/react/ssr'
import {
  canGiaTri,
  chipLoc,
  chonNhom,
  doiChonNhom,
  laRong,
  PHEP,
  PHEP_MAC_DINH,
  TEN_PHEP,
  TOI,
  type DieuKienLoc,
  type KieuTruong,
  type NhomGiaTri,
  type PhepLoc,
} from '@/bang/locTruong'
import { boDau } from '@/bang/timkiem'
import type { VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { chipKhung, chipX } from './bang-styles'
import { Badge, BadgeDot, BadgeX, type badgeVariants } from './badge'
import { Button } from './button'
import { Checkbox } from './checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu'
import { Command, CommandInput, CommandItem, CommandList, useGanMucSang } from './command'
import * as cs from './command-styles'
import { cdDau } from './data-view-styles'
import { DatePicker } from './date-picker'
import { DateRangePicker } from './date-range-picker'
import { Input } from './input'
import { MENU_SUB, menuCheck, menuContent, menuItem, menuLabel, menuSeparator } from './menu-styles'
import type { NgayCot } from './use-cot-bang'
import { KIEU_NGAY } from '@/lib/dinh-dang-ngay'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from './popover'
import { TooltipNhanh } from './tooltip'

/**
 * Bộ lọc THEO TRƯỜNG — học hành vi Twenty (docs/rework/2026-11-26-f-hoc-hanh-vi-twenty.md mục D; chỉ hành vi, không chép
 * mã AGPL). Logic thuần (URL, áp lên dòng, nhãn chip) ở `bang/locTruong.ts`; file này chỉ là lớp DS ghép từ Popover +
 * Command + Select + DatePicker/DateRangePicker + Input + kiểu chip `.ui-chip` của FilterBar.
 *
 * - `NutLoc`: nút "Lọc" ở thanh công cụ → pop: ô "Tìm trường" (khớp không dấu) → chọn trường → trang sửa điều kiện (← về
 *   danh sách). Trường đã có điều kiện → mở lại đúng điều kiện đó, không tạo trùng.
 * - `ChipLoc`: một điều kiện = một chip trong ThanhDangLoc: bấm chữ chip → pop sửa (neo vào chip), × → gỡ (focus sang chip
 *   kế bên).
 * - Sửa điều kiện: Select phép theo kiểu (`PHEP`) · giá trị: chọn/người = danh sách có ô tìm, tick nhiều (người ghim "Tôi"
 *   đầu) · ngày = DatePicker / DateRangePicker · chữ = Input (Enter đóng). Giá trị đổi → áp NGAY (`onDoi`). Bỏ hết giá trị
 *   thì GIỮ điều kiện cũ tới lúc đóng (chip không biến mất dưới tay) — đóng / ← khi rỗng → gỡ (`onDoi(id, null)`).
 * - Phím: cmdk ↑/↓ + Enter (chọn trường / tick giá trị); Tab đi qua ← · Điều kiện · ô giá trị; Esc đóng (lớp lồng trong —
 *   Select, lịch — chỉ đóng lớp đó), focus về nút mở (Radix).
 * - Pop cách mép khung nhìn ≥ 16 (`collisionPadding`), rộng 280 (tối đa 100vw − 32).
 * - Mở từ NGOÀI (menu tiêu đề cột "Lọc…", học Twenty): `useMoLoc()` → `mo(trường, neo)`. Trường đã có chip → mở chip đó;
 *   chưa có → pop của NutLoc mở thẳng trang sửa trường đó, neo vào `neo` (tiêu đề cột — Radix `virtualRef`; chip thì pop
 *   vẫn neo ở chip). Đóng → focus về `neo` (kể cả khi chip bị gỡ vì rỗng).
 */

type MauBadge = NonNullable<VariantProps<typeof badgeVariants>['color']>
export type TruongLoc = {
  id: string
  ten: string
  kieu: KieuTruong
  /** Chọn/người: các giá trị (mã + nhãn). Người tự có "Tôi" ghim đầu (giá trị `TOI`). `mau` = giá trị là Badge soft màu đó
   *  (option có màu) ở danh sách + chip token; không màu → chữ. */
  tuyChon?: GiaTriLoc[]
  /** Chọn 2 TẦNG (trạng thái kiểu Notion): tầng 1 = nhóm (giá trị nhóm = chọn cả nhóm), tầng 2 = giá trị con (`con`). */
  nhom?: NhomGiaTri[]
}
type GiaTriLoc = { giaTri: string; nhan: string; mau?: MauBadge }
type OnDoi = (truong: string, d: DieuKienLoc | null) => void
/** Mở pop lọc của một trường từ ngoài; `neo` = nơi neo pop + nhận lại focus khi đóng (vd nút tiêu đề cột). */
/** Mở từ tiêu đề cột: thêm "Ẩn cột" ở cuối pop (CEO 27/11 "chỉ giữ lại action ẩn cột ở cuối cùng"). */
/** Phần thêm ở CHÂN pop lọc mở từ tiêu đề cột (menu cột cũ đã bỏ — CEO 27/11): Định dạng ngày (cột ngày) + Ẩn cột. */
export type PhuMoLoc = { anCot?: () => void; ngay?: NgayCot }
export type MoLocRef = {
  mo: (truong: string, neo?: HTMLElement | null, phu?: PhuMoLoc) => void
  /** Bỏ điều kiện của trường (nút × trên chip nhãn cột). */
  xoa?: (truong: string) => void
}

/**
 * Nối nút "Lọc" + các chip với chỗ mở từ ngoài (menu tiêu đề cột): `<NutLoc ref={x.nut}>`, `<ChipLoc ref={x.chip(id)}>`,
 * rồi `x.mo(id, nútTiêuĐề)` — có chip của trường thì mở chip, không thì mở NutLoc ở trường đó.
 */
export function useMoLoc() {
  // Một object ổn định giữ nút + chip trong closure (không phải ref: React Compiler cấm truyền object chứa ref lúc render).
  const [x] = useState(() => {
    let nut: MoLocRef | null = null
    const chip = new Map<string, MoLocRef>()
    const cb = new Map<string, RefCallback<MoLocRef>>()
    return {
      nut: ((r) => {
        nut = r
      }) as RefCallback<MoLocRef>,
      chip: (id: string): RefCallback<MoLocRef> => {
        let f = cb.get(id)
        if (!f) {
          f = (r) => {
            if (r) chip.set(id, r)
            else chip.delete(id)
          }
          cb.set(id, f)
        }
        return f
      },
      // `mo.xoa`: gắn vào chính hàm `mo` để `moLocCot(id, dk, truong, mo)` có nút × mà 10 bên gọi không phải đổi.
      mo: Object.assign((id: string, neo?: HTMLElement | null, phu?: PhuMoLoc) => (chip.get(id) ?? nut)?.mo(id, neo, phu), {
        xoa: (id: string) => nut?.xoa?.(id),
      }),
    }
  })
  return x
}

/** Neo ngoài của pop (mở từ tiêu đề cột): neo ảo Radix theo khung phần tử + trả focus về nó khi đóng. */
function useNeoNgoai() {
  const neo = useRef<HTMLElement | null>(null)
  const [co, setCo] = useState(false)
  return {
    neo,
    dat: (el?: HTMLElement | null) => {
      neo.current = el ?? null
      setCo(!!el)
    },
    /** Đặt trong PopoverContent: neo ảo khi đang mở từ ngoài. */
    anchor: co ? <PopoverAnchor virtualRef={neo} /> : null,
    /** onCloseAutoFocus: có neo ngoài → focus về đó (true = đã xử lý). */
    traFocus: (e: Event) => {
      const el = neo.current
      if (!el) return false
      e.preventDefault()
      neo.current = null
      setCo(false)
      el.focus()
      return true
    },
  }
}

const ICON: Record<KieuTruong, ReactNode> = {
  chon: <ListBullets aria-hidden="true" />,
  nguoi: <User aria-hidden="true" />,
  ngay: <CalendarBlank aria-hidden="true" />,
  chu: <TextT aria-hidden="true" />,
}
const kv = 'border-none border-current'
const khungPop = cn(menuContent, 'w-[280px] max-w-[calc(100vw-32px)] max-h-(--radix-popover-content-available-height)')
const TU_FOCUS = '[data-tu-focus]'

/**
 * Chân pop lọc mở từ tiêu đề cột NGÀY: nhóm "Định dạng ngày" (chọn một, có dấu ✓ — trước ở menu cột, CEO 26/11). "Ẩn cột"
 * nằm trong ⋯ ở đầu pop (CEO 30/11, đầu pop một dòng kiểu Notion).
 */
function ChanCot({ phu }: { phu?: PhuMoLoc }) {
  // `phu` chụp lúc mở pop → giữ kiểu đang chọn tại chỗ để dấu ✓ theo kịp khi đổi.
  const [kieu, setKieu] = useState(phu?.ngay?.kieu)
  const idNhom = useId()
  if (!phu?.ngay) return null
  const { ngay } = phu
  const mucLop = cn(menuItem, 'hover:bg-(--menu-item-bg)')
  return (
    <>
      <div role="separator" className={menuSeparator} />
      <div role="group" aria-labelledby={idNhom}>
        <div id={idNhom} className={menuLabel}>
          Định dạng ngày
        </div>
        {KIEU_NGAY.map((k) => (
          <button
            key={k.kieu}
            type="button"
            aria-pressed={kieu === k.kieu}
            className={mucLop}
            onClick={() => {
              setKieu(k.kieu)
              ngay.onDoi(k.kieu)
            }}
          >
            <CalendarBlank aria-hidden="true" />
            {k.nhan}
            {kieu === k.kieu && <Check aria-hidden="true" className={menuCheck} />}
          </button>
        ))}
      </div>
    </>
  )
}

const moi = (t: TruongLoc): DieuKienLoc => ({ truong: t.id, phep: PHEP_MAC_DINH[t.kieu], giaTri: [] })
/** Nhãn của một giá trị lọc: giá trị (option) → nhóm (trạng thái 2 tầng) → chính nó. Dùng chung cho chip + tab. */
export const tenGiaTriLoc = (t: TruongLoc) => (g: string) =>
  g === TOI ? 'Tôi' : (t.tuyChon?.find((m) => m.giaTri === g)?.nhan ?? t.nhom?.find((m) => m.giaTri === g)?.nhan ?? g)
const tenGiaTri = tenGiaTriLoc

/** Danh sách có ô tìm (cmdk) — danh sách trường của nút Lọc. Mục sáng tự giữ (lọc ngoài, như ThemCot). */
function DsTim({
  tenTim,
  tenDs,
  goiY,
  muc,
  onChon,
  rong,
  bamMep,
}: {
  tenTim: string
  tenDs: string
  goiY: string
  muc: { gt: string; nhan: string; dau?: ReactNode }[]
  onChon: (gt: string) => void
  rong: string
  /** Ô tìm là hàng đầu pop → tràn mép trên (trongPopHangTim); nằm giữa pop → kẻ cả trên. */
  bamMep?: boolean
}) {
  const [go, setGo] = useState('')
  const [sang, setSang] = useState('')
  const goc = useRef<HTMLDivElement>(null)
  const tu = boDau(go.trim())
  const ds = tu ? muc.filter((m) => boDau(m.nhan).includes(tu)) : muc
  const sangThat = ds.some((m) => m.gt === sang) ? sang : (ds[0]?.gt ?? '')
  const ghiChu = !muc.length ? rong : !ds.length ? `Không có mục nào khớp "${go.trim()}"` : ''
  useGanMucSang(goc, sangThat)
  return (
    <Command
      ref={goc}
      value={sangThat}
      onValueChange={setSang}
      shouldFilter={false}
      vimBindings={false}
      label={tenTim}
      className={cs.trongPopGoc}
    >
      <CommandInput
        data-tu-focus=""
        value={go}
        onValueChange={setGo}
        placeholder={goiY}
        wrapperClassName={
          bamMep ? cs.trongPopHangTim : '-mx-(--menu-gutter) mb-(--menu-gutter) [border-top:1px_solid_var(--border)]'
        }
      />
      <div aria-live="polite" className={ghiChu ? cs.commandEmpty : kv}>
        {ghiChu}
      </div>
      <CommandList label={tenDs} className={cs.trongPopDs}>
        {ds.map((m) => (
          <CommandItem key={m.gt} value={m.gt} onSelect={() => onChon(m.gt)}>
            {m.dau}
            <span className="min-w-0 truncate">{m.nhan}</span>
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  )
}

/**
 * Đầu trang sửa — MỘT dòng kiểu Notion (CEO 30/11): `<Tên trường> <phép ⌄>` · nút ⋯ (Xoá bộ lọc · Ẩn cột khi mở từ tiêu
 * đề cột). Phép = DropdownMenu radio của DS (nút chữ nhỏ), thay ô Select rộng + hàng "← Trường" cũ.
 */
function DauSua({
  truong: t,
  nhap,
  onNhap,
  onXoa,
  anCot,
}: {
  truong: TruongLoc
  nhap: DieuKienLoc
  onNhap: (d: DieuKienLoc) => void
  onXoa: () => void
  anCot?: () => void
}) {
  const doiPhep = (p: PhepLoc) => {
    // Chọn/người/chữ giữ giá trị; ngày chỉ giữ khi cùng dạng một ngày (trước ↔ từ).
    const mot = (x: PhepLoc) => x === 'truoc' || x === 'sau'
    const giu = t.kieu !== 'ngay' || (mot(p) && mot(nhap.phep))
    onNhap({ ...nhap, phep: p, giaTri: canGiaTri(p) && giu ? nhap.giaTri : [] })
  }
  return (
    <div className={cn(cdDau, 'pl-2')}>
      <span className="min-w-0 truncate">{t.ten}</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="xs"
            // Ngày / phép không cần giá trị: nút phép là ô đầu tiên nhận focus.
            data-tu-focus={t.kieu === 'ngay' || !canGiaTri(nhap.phep) ? '' : undefined}
            aria-label={`Điều kiện lọc ${t.ten}`}
            className="font-normal text-muted-foreground"
          >
            {TEN_PHEP[nhap.phep]}
            <CaretDown aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuRadioGroup value={nhap.phep} onValueChange={(p) => doiPhep(p as PhepLoc)}>
            {PHEP[t.kieu].map((p) => (
              <DropdownMenuRadioItem key={p} value={p}>
                {TEN_PHEP[p]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-xs" aria-label={`Tuỳ chọn lọc ${t.ten}`} className="ml-auto">
            <DotsThree weight="bold" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onXoa}>
            <Trash aria-hidden="true" />
            Xoá bộ lọc
          </DropdownMenuItem>
          {anCot && (
            <DropdownMenuItem onSelect={anCot}>
              <EyeSlash aria-hidden="true" />
              Ẩn cột
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** Ô tick của dòng giá trị (DS Checkbox, chỉ để nhìn — dòng cmdk mới là chỗ bấm / phím). */
const oTick = (checked: boolean | 'indeterminate') => (
  <Checkbox size="sm" checked={checked} tabIndex={-1} aria-hidden="true" className="pointer-events-none" />
)

/** Trễ rê chuột của tầng 2 (ms): mở như submenu chuẩn · đóng khi rời cả dòng nhóm lẫn tầng 2. */
const RE_MO = 100
const RE_DONG = 300

/**
 * Giá trị trường chọn / người — multi-select kiểu Notion (CEO 30/11): ô TOKEN (giá trị đã chọn = Badge màu option, mỗi cái
 * có ×; gõ trong cùng ô để tìm không dấu; Backspace khi ô trống bỏ chip cuối — trống mà chưa có chip thì về danh sách
 * trường; ⊗ xoá hết) + danh sách Checkbox + Badge (không màu → chữ). Trường có `nhom` (trạng thái) chọn 2 TẦNG: tầng 1 =
 * nhóm (tick = cả nhóm, một phần = `indeterminate` + "k/n"), rê / → / bấm › mở tầng 2 (pop con neo bên phải dòng nhóm) =
 * giá trị con; ← hoặc Esc đóng tầng 2. Gõ tìm → bỏ tầng, hiện thẳng giá trị khớp kèm tên nhóm mờ. Tick (chuột hay
 * Enter) ở MỌI tầng KHÔNG đóng pop — "Giữ mở như Notion" (CEO 30/11, thay luật 27/11 "chọn xong đóng; Ctrl/⌘/Shift chọn
 * tiếp"); đóng bằng Esc / bấm ra ngoài.
 */
function ChonNhieu({
  truong: t,
  nhap,
  onNhap,
  lui,
}: {
  truong: TruongLoc
  nhap: DieuKienLoc
  onNhap: (d: DieuKienLoc) => void
  lui?: () => void
}) {
  const [go, setGo] = useState('')
  const [sang, setSang] = useState('')
  const [mo2, setMo2] = useState<{ nhom: string; phim: boolean } | null>(null)
  // Rê chuột mở tầng 2 như submenu chuẩn: vào dòng nhóm → mở sau RE_MO; rời dòng / tầng 2 → đóng sau RE_DONG trừ khi
  // chuột vào lại dòng đó hoặc vào tầng 2 (đường đi chéo từ dòng sang tầng 2 không đóng). `onPointerMove` KHÔNG dùng được:
  // cmdk 1.1 Item tự gán onPointerMove (đặt mục sáng) SAU props → nuốt handler của mình.
  // ponytail: hẹn giờ thay vùng tam giác (Radix "pointer grace"); đi chéo qua dòng nhóm khác > RE_MO thì đổi nhóm.
  const hen = useRef<ReturnType<typeof setTimeout>>(undefined)
  const henRe = (lam: () => void, ms: number) => {
    clearTimeout(hen.current)
    hen.current = setTimeout(lam, ms)
  }
  const reVao = (g: string) => henRe(() => setMo2((m) => (m?.nhom === g ? m : { nhom: g, phim: false })), RE_MO)
  const reRa = () => henRe(() => setMo2(null), RE_DONG)
  useEffect(() => () => clearTimeout(hen.current), [])
  const goc = useRef<HTMLDivElement>(null)
  const oTim = useRef<HTMLInputElement>(null)
  const ds2 = useRef<HTMLDivElement>(null)
  const [hang] = useState(() => new Map<string, HTMLElement>())
  const idGoiY = useId()
  const chon = nhap.giaTri
  const ten = tenGiaTri(t)
  const mau = (g: string) => t.tuyChon?.find((m) => m.giaTri === g)?.mau
  const cha = (g: string) => t.nhom?.find((n) => n.con.includes(g))
  const tu = boDau(go.trim())
  const nhom = !tu && t.nhom?.length ? t.nhom : null
  const muc: GiaTriLoc[] = [...(t.kieu === 'nguoi' ? [{ giaTri: TOI, nhan: 'Tôi' }] : []), ...(t.tuyChon ?? [])]
  const phang = tu ? muc.filter((m) => boDau(m.nhan).includes(tu)) : muc
  const gtDs = nhom ? nhom.map((n) => n.giaTri) : phang.map((m) => m.giaTri)
  const sangThat = gtDs.includes(sang) ? sang : (gtDs[0] ?? '')
  const ghiChu = !muc.length ? 'Chưa có giá trị nào' : !gtDs.length ? `Không có mục nào khớp "${go.trim()}"` : ''
  useGanMucSang(goc, sangThat)

  const doi = (giaTri: string[]) => onNhap({ ...nhap, giaTri })
  const bam = (g: string) => doi(t.nhom ? doiChonNhom(chon, t.nhom, g) : chon.includes(g) ? chon.filter((x) => x !== g) : [...chon, g])
  const daChon = (g: string) => chon.includes(g) || (!!cha(g) && chon.includes(cha(g)!.giaTri))
  const nhan = (g: string, m?: MauBadge) =>
    m ? (
      <Badge variant="soft" color={m} className="min-w-0">
        <BadgeDot />
        <span className="min-w-0 truncate">{ten(g)}</span>
      </Badge>
    ) : (
      <span className="min-w-0 truncate">{ten(g)}</span>
    )
  const nhom2 = mo2 ? t.nhom?.find((n) => n.giaTri === mo2.nhom) : undefined

  return (
    <Command
      ref={goc}
      onKeyDown={(e) => {
        // → trên dòng nhóm đang sáng: mở tầng 2 (focus vào đó).
        if (e.key === 'ArrowRight' && nhom && nhom.some((n) => n.giaTri === sangThat)) {
          e.preventDefault()
          setMo2({ nhom: sangThat, phim: true })
        }
      }}
      value={sangThat}
      onValueChange={setSang}
      shouldFilter={false}
      vimBindings={false}
      label={`Tìm ${t.ten}`}
      className={cs.trongPopGoc}
    >
      <CommandInput
        ref={oTim}
        data-tu-focus=""
        value={go}
        onValueChange={setGo}
        // LUÔN có placeholder + caret hiện cả khi ô trống (CEO 30/11 "không có trạng thái typing để user hiểu là cần bấm
        // search"): mở pop là ô gõ tự focus, caret nhấp nháy ngay. Riêng ô lọc — ô tìm menu thường vẫn ẩn caret.
        placeholder="Tìm…"
        className="placeholder-shown:caret-auto"
        wrapperClassName="-mx-(--menu-gutter) mb-(--menu-gutter) [border-top:1px_solid_var(--border)]"
        onKeyDown={(e) => {
          if (e.key !== 'Backspace' || go || e.nativeEvent.isComposing) return
          e.preventDefault()
          if (chon.length) doi(chon.slice(0, -1))
          else lui?.()
        }}
      >
        {chon.length > 0 && (
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Xoá hết"
            className="ml-auto text-muted-foreground"
            onClick={() => {
              doi([])
              oTim.current?.focus()
            }}
          >
            <XCircle aria-hidden="true" />
          </Button>
        )}
      </CommandInput>
      {/* Thẻ đang chọn = HÀNG RIÊNG dưới ô Tìm (CEO 03/12 "khung tìm giữ nguyên vị trí gốc… thêm một hàng riêng cho các thẻ
          filter đang được chọn"): chip không còn nằm trong ô gõ → ô Tìm đứng yên một dòng dù chọn bao nhiêu. Đệm trái 8 = đệm
          mục menu → MÉP NGOÀI viên thẳng ô tick của danh sách dưới (luật viên nhãn thẳng mép). */}
      {chon.length > 0 && (
        <div
          role="group"
          aria-label="Đang chọn"
          className="flex flex-wrap gap-1 px-2 pb-(--menu-gutter) border-none border-current"
          // Bấm chỗ không phải nút × (chữ chip, khe trống) → focus về ô gõ, như khi chip còn nằm trong ô.
          onMouseDown={(e) => {
            if ((e.target as Element).closest('button')) return
            e.preventDefault()
            oTim.current?.focus()
          }}
        >
          {chon.map((g) => (
            <span key={g} data-slot="token-loc" className="inline-flex min-w-0 max-w-full">
              <Badge variant="soft" color={mau(g) ?? 'default'} className="min-w-0">
                <span className="min-w-0 truncate">{ten(g)}</span>
                <BadgeX
                  aria-label={`Bỏ ${ten(g)}`}
                  onClick={() => {
                    doi(chon.filter((x) => x !== g))
                    oTim.current?.focus()
                  }}
                />
              </Badge>
            </span>
          ))}
        </div>
      )}
      <div aria-live="polite" className={ghiChu ? cs.commandEmpty : kv}>
        {ghiChu}
      </div>
      {nhom && (
        <span id={idGoiY} className="sr-only">
          Nhấn mũi tên phải để chọn từng loại trong nhóm
        </span>
      )}
      {/* Bấm chuột vào dòng không lấy focus khỏi ô gõ (phím →/←/Backspace vẫn ở ô token). */}
      <CommandList
        label={`Giá trị ${t.ten}`}
        className={cs.trongPopDs}
        onMouseDown={(e) => e.preventDefault()}
      >
        {nhom
          ? nhom.map((n) => {
              const { ca, so } = chonNhom(chon, n)
              return (
                <CommandItem
                  key={n.giaTri}
                  ref={(el) => {
                    if (el) hang.set(n.giaTri, el)
                    else hang.delete(n.giaTri)
                  }}
                  value={n.giaTri}
                  aria-checked={ca ? 'true' : so ? 'mixed' : 'false'}
                  // role=option không nhận aria-haspopup/expanded (ARIA) → gợi ý phím → bằng mô tả (re-review task 1).
                  aria-describedby={idGoiY}
                  onSelect={() => bam(n.giaTri)}
                  onPointerEnter={() => reVao(n.giaTri)}
                  onPointerLeave={reRa}
                >
                  {oTick(ca ? true : so ? 'indeterminate' : false)}
                  <span data-slot="nhom-ten" className="min-w-0 truncate">
                    {n.nhan}
                  </span>
                  {!ca && so > 0 && (
                    <span className="tabular-nums text-muted-foreground">
                      {so}/{n.con.length}
                    </span>
                  )}
                  <CaretRight
                    aria-hidden="true"
                    className={cn(menuCheck, 'text-muted-foreground')}
                    onClick={(e) => {
                      e.stopPropagation()
                      clearTimeout(hen.current)
                      setMo2({ nhom: n.giaTri, phim: false })
                    }}
                  />
                </CommandItem>
              )
            })
          : phang.map((m) => (
              <CommandItem key={m.giaTri} value={m.giaTri} aria-checked={daChon(m.giaTri)} onSelect={() => bam(m.giaTri)}>
                {oTick(daChon(m.giaTri))}
                {nhan(m.giaTri, m.mau)}
                {tu && cha(m.giaTri) && (
                  <span className="ml-auto shrink-0 [font:var(--text-text-xs)] text-muted-foreground">{cha(m.giaTri)!.nhan}</span>
                )}
              </CommandItem>
            ))}
      </CommandList>
      {nhom2 && (
        <Popover open onOpenChange={(o) => !o && setMo2(null)}>
          <PopoverAnchor virtualRef={{ current: hang.get(nhom2.giaTri) ?? null }} />
          <PopoverContent
            aria-label={nhom2.nhan}
            side="right"
            align="start"
            sideOffset={MENU_SUB.sideOffset}
            alignOffset={MENU_SUB.alignOffset}
            collisionPadding={16}
            className={khungPop}
            onPointerEnter={() => clearTimeout(hen.current)}
            onPointerLeave={reRa}
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              if (mo2?.phim) ds2.current?.focus()
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault()
              oTim.current?.focus()
            }}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft') return
              e.preventDefault()
              setMo2(null)
            }}
          >
            <TangHai nhom={nhom2} daChon={daChon} mau={mau} nhan={nhan} onChon={bam} goc={ds2} />
          </PopoverContent>
        </Popover>
      )}
    </Command>
  )
}

/** Tầng 2 của trường chọn 2 tầng: các giá trị con của một nhóm (Checkbox + Badge), ↑/↓ + Enter, bấm = tick (giữ mở). */
function TangHai({
  nhom,
  daChon,
  mau,
  nhan,
  onChon,
  goc,
}: {
  nhom: NhomGiaTri
  daChon: (g: string) => boolean
  mau: (g: string) => MauBadge | undefined
  nhan: (g: string, m?: MauBadge) => ReactNode
  onChon: (g: string) => void
  goc: Ref<HTMLDivElement>
}) {
  const [sang, setSang] = useState(nhom.con[0] ?? '')
  return (
    <Command
      ref={goc}
      tabIndex={-1}
      value={sang}
      onValueChange={setSang}
      shouldFilter={false}
      vimBindings={false}
      label={nhom.nhan}
      className={cn(cs.trongPopGoc, '[outline:none]')}
    >
      <CommandList label={nhom.nhan} className={cs.trongPopDs} onMouseDown={(e) => e.preventDefault()}>
        {nhom.con.map((g) => (
          <CommandItem key={g} value={g} aria-checked={daChon(g)} onSelect={() => onChon(g)}>
            {oTick(daChon(g))}
            {nhan(g, mau(g))}
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  )
}

/** Trang sửa một điều kiện: đầu một dòng (tên · phép ⌄ · ⋯) · ô giá trị theo kiểu. */
function SuaDieuKien({
  truong: t,
  nhap,
  onNhap,
  onXong,
  onXoa,
  anCot,
  lui,
}: {
  truong: TruongLoc
  nhap: DieuKienLoc
  onNhap: (d: DieuKienLoc) => void
  /** Đóng pop; `cuoi` = điều kiện vừa đặt (state `nhap` chưa kịp cập nhật). */
  onXong: (cuoi?: DieuKienLoc) => void
  /** ⋯ → "Xoá bộ lọc": gỡ điều kiện + đóng pop. */
  onXoa: () => void
  anCot?: () => void
  /** Về danh sách trường (Backspace khi ô trống) — chỉ khi vào từ danh sách trường của nút Lọc. */
  lui?: () => void
}) {
  const ngay = (v: string | null) => onNhap({ ...nhap, giaTri: v ? [v] : [] })
  let giaTri: ReactNode = null
  if (!canGiaTri(nhap.phep)) giaTri = null
  else if (t.kieu === 'chon' || t.kieu === 'nguoi')
    giaTri = <ChonNhieu truong={t} nhap={nhap} onNhap={onNhap} lui={lui} />
  else if (t.kieu === 'ngay')
    giaTri =
      nhap.phep === 'khoang' ? (
        <DateRangePicker
          aria-label="Khoảng ngày"
          value={nhap.giaTri.length === 2 ? { tu: nhap.giaTri[0], den: nhap.giaTri[1] } : null}
          onValueChange={(k) => onNhap({ ...nhap, giaTri: k ? [k.tu, k.den] : [] })}
        />
      ) : (
        <DatePicker aria-label="Ngày" value={nhap.giaTri[0] ?? null} onValueChange={ngay} />
      )
  else
    giaTri = (
      <Input
        data-tu-focus=""
        aria-label={`Giá trị lọc ${t.ten}`}
        placeholder="Nhập chữ…"
        value={nhap.giaTri[0] ?? ''}
        onChange={(e) => onNhap({ ...nhap, giaTri: [e.target.value] })}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
          e.preventDefault()
          onXong()
        }}
      />
    )
  return (
    <>
      <DauSua truong={t} nhap={nhap} onNhap={onNhap} onXoa={onXoa} anCot={anCot} />
      {/* Không thêm đệm dưới: khung pop đã đệm `--menu-gutter` 4 cạnh → ô nhập cách đáy = cách trái/phải (CEO 03/12). */}
      {t.kieu === 'ngay' || t.kieu === 'chu' ? <div className={cn(kv, 'flex flex-col gap-1.5')}>{giaTri}</div> : giaTri}
    </>
  )
}

/** Giữ bản nháp điều kiện đang sửa: áp ngay khi có giá trị; `dong()` gỡ nếu rỗng. */
function useNhap(dieuKien: DieuKienLoc[], onDoi: OnDoi) {
  const [nhap, setNhap] = useState<DieuKienLoc | null>(null)
  const doi = (d: DieuKienLoc) => {
    setNhap(d)
    if (!laRong(d)) onDoi(d.truong, d)
  }
  const dong = (cuoi: DieuKienLoc | null = nhap) => {
    if (cuoi && laRong(cuoi) && dieuKien.some((d) => d.truong === cuoi.truong)) onDoi(cuoi.truong, null)
    setNhap(null)
  }
  return { nhap, setNhap, doi, dong }
}

const focusTrong = (el: HTMLElement | null) => el?.querySelector<HTMLElement>(TU_FOCUS)?.focus()
/**
 * Chip `g` sắp bị gỡ → focus chip kế bên (sau, không có thì trước); hết chip → nút "Lọc" của trang (`data-slot="nut-loc"`,
 * nằm ở thanh công cụ, ngoài cây của chip nên phải tìm theo tài liệu). Gọi TRƯỚC khi gỡ (chip còn trong DOM).
 */
function focusKeBen(g: HTMLElement | null) {
  const ke = [g?.nextElementSibling, g?.previousElementSibling].find((e) => e?.matches('[data-slot="chip-loc"]'))
  ;(ke?.querySelector<HTMLElement>('button') ?? g?.ownerDocument.querySelector<HTMLElement>('[data-slot="nut-loc"]'))?.focus()
}

/**
 * `TieuDeCot moLoc` của một cột lọc được: chip nhãn "TÊN: GIÁ TRỊ" khi đang lọc + bấm tiêu đề mở thẳng pop lọc (kèm
 * "Ẩn cột") — CEO 27/11. `mo` = `useMoLoc().mo`. Trường không có trong `truong` → undefined (cột không lọc).
 */
export function moLocCot(
  id: string,
  dieuKien: DieuKienLoc[],
  truong: TruongLoc[],
  mo: MoLocRef['mo'] & { xoa?: (truong: string) => void },
) {
  const x = truong.find((y) => y.id === id)
  if (!x) return undefined
  const d = dieuKien.find((y) => y.truong === id)
  const c = d ? chipLoc(d, x.ten, tenGiaTri(x)) : undefined
  return {
    dang: !!d,
    // Chip nhãn cột = CHỈ nhãn trường (CEO 30/11 "chip chỉ cần chữ label"); câu đầy đủ cho trình đọc màn hình / tooltip.
    giaTri: c?.chu,
    moTa: c?.du,
    onMo: (neo: HTMLElement, phu?: PhuMoLoc) => mo(id, neo, phu),
    onXoa: d && mo.xoa ? () => mo.xoa!(id) : undefined,
  }
}

/**
 * Nút "Lọc" (thanh công cụ DataViewToolbar, khe `loc`) + pop chọn trường → sửa điều kiện. `onXoaHet` → khi đang có điều
 * kiện, nút "✕ Xoá bộ lọc" (ghost, có chữ) đứng TRƯỚC nút Lọc (CEO 27/11 "Thêm nút reset filter… label rõ ràng") — thay
 * "Xoá lọc" của hàng chip cũ. `coCot` (khuôn F): trường nào đang hiện thành chip ở nhãn cột (`moLocCot`) → `true`; điều
 * kiện của trường KHÔNG có cột đang hiện (cột ẩn, trường không có cột, chế độ Danh sách/Kanban) hiện `ChipLoc` ngay trước
 * nút Xoá — bộ lọc đang bật luôn thấy được ở đâu đó.
 */
export function NutLoc({
  truong,
  dieuKien,
  onDoi,
  onXoaHet,
  coCot,
  ref,
}: {
  truong: TruongLoc[]
  dieuKien: DieuKienLoc[]
  onDoi: OnDoi
  onXoaHet?: () => void
  coCot?: (truongId: string) => boolean
  ref?: Ref<MoLocRef>
}) {
  const [mo, setMo] = useState(false)
  const [phu, setPhu] = useState<PhuMoLoc>()
  // Vào trang sửa từ danh sách trường của chính pop này → Esc / Backspace (ô trống) quay về danh sách.
  const [tuDs, setTuDs] = useState(false)
  const { nhap, setNhap, doi, dong } = useNhap(dieuKien, onDoi)
  const khung = useRef<HTMLDivElement>(null)
  const ngoai = useNeoNgoai()
  useImperativeHandle(ref, () => ({
    mo: (id, neo, p) => {
      const x = truong.find((y) => y.id === id)
      if (!x) return
      ngoai.dat(neo)
      setPhu(p)
      setTuDs(false)
      setNhap(dieuKien.find((d) => d.truong === id) ?? moi(x))
      setMo(true)
    },
    xoa: (id) => onDoi(id, null),
  }))
  const t = nhap && truong.find((x) => x.id === nhap.truong)
  // Đổi trang trong pop đang mở (danh sách ↔ sửa) → focus ô đầu của trang mới.
  useEffect(() => {
    if (mo) focusTrong(khung.current)
  }, [mo, nhap?.truong])
  const doiMo = (o: boolean, cuoi?: DieuKienLoc | null) => {
    if (!o) dong(cuoi)
    else setPhu(undefined)
    setMo(o)
  }
  const lui = () => {
    dong()
    setNhap(null)
  }
  return (
    <>
    {coCot &&
      dieuKien.map((d) => {
        const x = !coCot(d.truong) && truong.find((y) => y.id === d.truong)
        return x && <ChipLoc key={d.truong} truong={x} dieuKien={d} onDoi={onDoi} />
      })}
    {onXoaHet && dieuKien.length > 0 && (
      <Button variant="ghost" size="sm" onClick={onXoaHet}>
        <X aria-hidden="true" />
        {/* Khổ điện thoại: chỉ icon (thanh công cụ 390 tràn mép — đo 27/11), chữ vẫn cho trình đọc màn hình. */}
        <span className="max-sm:sr-only">Xoá bộ lọc</span>
      </Button>
    )}
    <Popover open={mo} onOpenChange={doiMo}>
      {/* Cụm công cụ DataViewToolbar = nút icon ghost 32, icon 18 + tooltip (README) — y nút ⚙. */}
      <TooltipNhanh content="Lọc theo trường">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Lọc" data-slot="nut-loc" className="[&_svg]:size-[18px]">
            <SlidersHorizontal aria-hidden="true" />
          </Button>
        </PopoverTrigger>
      </TooltipNhanh>
      {ngoai.anchor}
      <PopoverContent
        ref={khung}
        aria-label="Lọc"
        data-slot="bo-loc-truong"
        align={ngoai.anchor ? 'start' : 'end'}
        collisionPadding={16}
        className={khungPop}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          focusTrong(khung.current)
        }}
        onCloseAutoFocus={(e) => void ngoai.traFocus(e)}
        onEscapeKeyDown={(e) => {
          if (!tuDs || !nhap) return
          e.preventDefault()
          lui()
        }}
      >
        {t && nhap ? (
          <>
            <SuaDieuKien
              truong={t}
              nhap={nhap}
              onNhap={doi}
              onXong={(d) => doiMo(false, d)}
              onXoa={() => {
                onDoi(t.id, null)
                doiMo(false, null)
              }}
              anCot={
                phu?.anCot &&
                (() => {
                  doiMo(false)
                  phu.anCot!()
                })
              }
              lui={tuDs ? lui : undefined}
            />
            <ChanCot phu={phu} />
          </>
        ) : (
          <DsTim
            bamMep
            tenTim="Tìm trường"
            tenDs="Trường"
            goiY="Tìm trường"
            rong="Không có trường nào"
            muc={truong.map((x) => ({ gt: x.id, nhan: x.ten, dau: ICON[x.kieu] }))}
            onChon={(id) => {
              const x = truong.find((y) => y.id === id)!
              setTuDs(true)
              setNhap(dieuKien.find((d) => d.truong === id) ?? moi(x))
            }}
          />
        )}
      </PopoverContent>
    </Popover>
    </>
  )
}

/** Một điều kiện đang áp = một chip (`.ui-chip` có ×): bấm chữ → sửa; × → gỡ. Đặt trong ThanhDangLoc (`dieuKien[].chip`). */
export function ChipLoc({
  truong: t,
  dieuKien: d,
  onDoi,
  ref,
}: {
  truong: TruongLoc
  dieuKien: DieuKienLoc
  onDoi: OnDoi
  ref?: Ref<MoLocRef>
}) {
  const [mo, setMo] = useState(false)
  const [phu, setPhu] = useState<PhuMoLoc>()
  const { nhap, setNhap, doi, dong } = useNhap([d], onDoi)
  const goc = useRef<HTMLSpanElement>(null)
  const khung = useRef<HTMLDivElement>(null)
  const ngoai = useNeoNgoai()
  const n = chipLoc(d, t.ten, tenGiaTri(t))
  // Đóng khi rỗng = chip sắp mất → không trả focus về chữ chip (Radix) mà sang chỗ còn lại (`focusKeBen`) — mở từ tiêu
  // đề cột thì về tiêu đề đó.
  const seGo = useRef(false)
  const doiMo = (o: boolean, cuoi: DieuKienLoc | null = nhap) => {
    if (o) setNhap(d)
    else {
      setPhu(undefined)
      seGo.current = !!cuoi && laRong(cuoi)
      // Chuyển focus TRƯỚC khi gỡ (bên gọi có thể gỡ chip ngay trong `onDoi`, Popover mất luôn, không còn onCloseAutoFocus).
      if (seGo.current) {
        const neo = ngoai.neo.current
        if (neo) neo.focus()
        else focusKeBen(goc.current)
      }
      dong(cuoi)
    }
    setMo(o)
  }
  useImperativeHandle(ref, () => ({
    mo: (_id, neo, p) => {
      ngoai.dat(neo)
      doiMo(true)
      setPhu(p)
    },
  }))
  const go = () => {
    focusKeBen(goc.current)
    onDoi(t.id, null)
  }
  return (
    <Popover open={mo} onOpenChange={doiMo}>
      <PopoverAnchor asChild>
        <span ref={goc} data-slot="chip-loc" className={cn(chipKhung, 'pl-0 pr-1')}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Sửa lọc ${n.du}`}
              title={n.du}
              className={cn(
                kv,
                'h-full min-w-0 truncate rounded-(--radius-full) bg-transparent pl-2.5 pr-0 text-inherit cursor-pointer',
                '[outline:none] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-solid focus-visible:outline-(--ring)',
              )}
            >
              {n.chu}
            </button>
          </PopoverTrigger>
          <button type="button" aria-label={`Bỏ lọc ${t.ten}`} className={chipX} onClick={go}>
            <X aria-hidden="true" />
          </button>
        </span>
      </PopoverAnchor>
      <PopoverContent
        ref={khung}
        aria-label={`Lọc ${t.ten}`}
        data-slot="bo-loc-truong"
        collisionPadding={16}
        className={khungPop}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          focusTrong(khung.current)
        }}
        onCloseAutoFocus={(e) => {
          if (seGo.current) {
            seGo.current = false
            e.preventDefault()
            ngoai.dat(null)
            return
          }
          ngoai.traFocus(e)
        }}
      >
        {nhap && (
          <SuaDieuKien
            truong={t}
            nhap={nhap}
            onNhap={doi}
            onXong={(c) => doiMo(false, c)}
            onXoa={() => doiMo(false, { ...d, phep: PHEP_MAC_DINH[t.kieu], giaTri: [] })}
            anCot={
              phu?.anCot &&
              (() => {
                doiMo(false)
                phu.anCot!()
              })
            }
          />
        )}
        {nhap && <ChanCot phu={phu} />}
      </PopoverContent>
    </Popover>
  )
}

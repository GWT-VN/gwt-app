'use client'

// Thuộc tính của panel Xem nhanh = CỘT của bảng (khuôn 08/12 B4, docs/rework/2026-12-08-khuon-bang-panel.md): mỗi cột một dòng
// PropertyRow theo THỨ TỰ cột đang xem; bỏ cột đã ở nhãn / tiêu đề (`boQua`); cột đang ẩn gập sau "N thuộc tính nữa" (mở toàn
// màn `aside[data-rong]` thì hiện hết). "Tuỳ chỉnh" ở đầu thẻ = `CotHienThi` nối thẳng ẩn/hiện + đổi chỗ cột của bảng.
// Gốc: panel ticket (app/ticket/_danh-sach/xem-nhanh-f.tsx) — mọi màn bảng dùng chung, không vẽ lại.
import { ghiDsVuaMo } from '@/components/khung/DuongVe'
import { Fragment, useEffect, useId, useState, type ReactNode } from 'react'
import { CaretDown, CaretUp, SlidersHorizontal } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { CotHienThi } from './cot-hien-thi'
import { cdKhung } from './data-view-styles'
import { Popover, PopoverContent, PopoverTrigger } from './popover'
import { PropertyList, PropertyRow } from './property-list'
import type { BenTha, CotBang, CotBangState } from './use-cot-bang'
import type { XemNhanhState } from './use-xem-nhanh'
import { XemNhanh, type TabXemNhanh } from './xem-nhanh'

/** Nút phẳng của panel (thuộc tính nữa · Tuỳ chỉnh): ghost, chữ mờ, nền rê bo chữ nhật, đệm gọn, icon 16 như icon nhãn. */
export const NUT_PHANG = 'gap-1 rounded-(--radius-md) px-(--control-gutter-2xs) text-muted-foreground [&_svg]:size-(--control-icon-size-sm)'

/** Phần state cột của bảng (`useCotBang`) mà panel được sửa: ẩn/hiện + đổi chỗ. */
export type QuanLyCot = { onAn: (an: string[]) => void; onDoiCho: (id: string, dich: string, ben: BenTha) => void }

/** `QuanLyCot` từ `useCotBang()` — ẩn/hiện ở panel = ẩn/hiện cột bảng (cùng đường ⚙ Cột hiển thị). */
export const quanLyCotTu = (cot: readonly CotBang[], c: Pick<CotBangState, 'anHien' | 'doiCho'>): QuanLyCot => ({
  onAn: (an) => cot.forEach((x) => c.anHien(x.id, !an.includes(x.id))),
  onDoiCho: c.doiCho,
})

/** Một dòng thuộc tính: icon + tên cột (nhãn mờ) · giá trị; trống → "Chưa có" mờ (PropertyRow). */
export function DongCot({ cot, children }: { cot: Pick<CotBang, 'ten' | 'icon'>; children?: ReactNode }) {
  return (
    <PropertyRow
      nhan={
        <>
          {cot.icon}
          {cot.ten}
        </>
      }
    >
      {children}
    </PropertyRow>
  )
}

export function ThuocTinhCot({
  cot,
  thuTu = cot.map((x) => x.id),
  an = cot.filter((x) => x.anMacDinh).map((x) => x.id),
  boQua = [],
  o,
  sau = {},
  cuoi,
}: {
  cot: readonly CotBang[]
  /** Thứ tự cột của BẢNG đang xem (`useCotBang().thuTu`); không có → thứ tự khai báo. */
  thuTu?: readonly string[]
  /** Cột đang ẩn ở bảng → gập sau "N thuộc tính nữa". */
  an?: readonly string[]
  /** Cột đã hiện ở nhãn / tiêu đề panel — không lặp (khuôn B4). */
  boQua?: readonly string[]
  /** Giá trị của cột (ô sửa tại chỗ hoặc chữ); trống (null / undefined / '' / false) → "Chưa có". */
  o: (id: string) => ReactNode
  /** Dòng KHÔNG phải cột, chèn ngay sau cột `id` (vd ticket: Kỹ thuật sau Phụ trách). */
  sau?: Record<string, ReactNode>
  /** Dòng KHÔNG phải cột, cuối nhóm đang hiện (vd Việc: Team, Việc cha). */
  cuoi?: ReactNode
}) {
  const [moAn, setMoAn] = useState(false)
  const idAn = useId()
  const bo = (id: string) => boQua.includes(id) || !cot.some((x) => x.id === id)
  const hang = (ids: readonly string[]) =>
    ids.map((id) => (
      <Fragment key={id}>
        <DongCot cot={cot.find((x) => x.id === id)!}>{o(id)}</DongCot>
        {sau[id]}
      </Fragment>
    ))
  const ds = thuTu.filter((id) => !bo(id))
  const dangAn = ds.filter((id) => an.includes(id))
  // Âm lề bớt 1px = nửa chênh icon 14 ↔ icon nhãn 16 → tâm icon nút thẳng tâm icon nhãn (CEO 07/12).
  const nutChan = cn(NUT_PHANG, '-ml-[calc(var(--control-gutter-2xs)-1px)] [&_svg]:size-(--control-icon-size-xs)')
  return (
    <>
      <PropertyList>
        {hang(ds.filter((id) => !an.includes(id)))}
        {cuoi}
        {/* `contents` → dt/dd vẫn chung lưới; thẻ hẹp gập, mở toàn màn (aside[data-rong]) thì hiện hết (CEO 07/12). */}
        {dangAn.length > 0 && (
          <div id={idAn} data-slot="props-an" className={cn('contents', !moAn && 'hidden in-data-rong:contents')}>
            {hang(dangAn)}
          </div>
        )}
      </PropertyList>
      {dangAn.length > 0 && (
        <Button
          variant="ghost"
          size="xs"
          shape="rounded"
          // mt 9: chữ dòng cuối → chữ nút = 21 = khoảng chữ ↔ chữ giữa các dòng thuộc tính (đo 07/12). Mở ra không giữ nền.
          className={cn(nutChan, 'mt-2.25 in-data-rong:hidden aria-expanded:bg-transparent')}
          aria-expanded={moAn}
          aria-controls={idAn}
          onClick={() => setMoAn((m) => !m)}
        >
          {moAn ? <CaretUp aria-hidden="true" /> : <CaretDown aria-hidden="true" />}
          {moAn ? 'Ẩn bớt' : `${dangAn.length} thuộc tính nữa`}
        </Button>
      )}
    </>
  )
}

/** "Tuỳ chỉnh" ở mép phải đầu thẻ (XemNhanh `the.thaoTac`): `CotHienThi` — ẩn/hiện + kéo đổi chỗ = đổi cột bảng. */
export function TuyChinhCot({
  cot,
  thuTu = cot.map((x) => x.id),
  an = cot.filter((x) => x.anMacDinh).map((x) => x.id),
  quanLyCot,
}: {
  cot: readonly CotBang[]
  thuTu?: readonly string[]
  an?: readonly string[]
  quanLyCot: QuanLyCot
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        {/* Nút PHẲNG cùng dáng "N thuộc tính nữa", cao 28 = các nút icon đầu thẻ. */}
        <Button variant="ghost" size="sm" shape="rounded" className={NUT_PHANG} aria-label="Tuỳ chỉnh thuộc tính">
          <SlidersHorizontal aria-hidden="true" />
          Tuỳ chỉnh
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="Tuỳ chỉnh thuộc tính"
        align="end"
        className={cdKhung}
        // Đang kéo dòng (`data-dang-keo`): Esc chỉ huỷ kéo, không đóng khung — như ⚙ của bảng.
        onEscapeKeyDown={(e) => {
          if (document.body.hasAttribute('data-dang-keo')) e.preventDefault()
        }}
      >
        <CotHienThi
          cot={thuTu.map((id) => cot.find((c) => c.id === id)!).filter(Boolean)}
          an={[...an]}
          onAn={quanLyCot.onAn}
          onDoiCho={quanLyCot.onDoiCho}
        />
      </PopoverContent>
    </Popover>
  )
}

/** Panel của một bản ghi bảng: nhãn mã · tiêu đề (cột chính) · ô theo cột · ⤢ · tab nội dung liên quan (nếu có). */
export type BanXemNhanh = {
  ma: string
  tieuDe: ReactNode
  /** Ô của cột — thường đúng hàm vẽ ô của bảng (cùng cách hiện / sửa). */
  o: (id: string) => ReactNode
  /** Cột đã ở nhãn / tiêu đề (cột chính tự bỏ). */
  boQua?: readonly string[]
  moTrang?: string
  tab?: { macDinh: string; ds: TabXemNhanh[] }
  /** Không tab: nội dung chi tiết dưới thuộc tính (vd máy = khối máy của hồ sơ khách — CEO 08/12 "panel chứa đủ trang chi tiết"). */
  duoi?: ReactNode
}

/**
 * Khung màn bảng có panel Xem nhanh (khuôn 08/12 A3/B — mọi bảng bản ghi): bọc CẢ màn (nội dung nhường chỗ cho thẻ), giữ
 * khoảng 16 giữa các khối như `KhungChon`. Bên gọi giữ `useXemNhanh` (để ô chính / ListView gọi `xn.mo`) và dựng bản ghi.
 */
export function KhungXemNhanh<T>({
  xn,
  cot,
  cotBang,
  ban,
  children,
}: {
  xn: XemNhanhState<T>
  cot: readonly CotBang[]
  cotBang: Pick<CotBangState, 'thuTu' | 'an' | 'anHien' | 'doiCho'>
  ban: (r: T) => BanXemNhanh
  children: ReactNode
}) {
  const b = xn.ban && ban(xn.ban)
  const chinh = cot.find((c) => c.chinh)?.id
  const thuoc = b && (
    <ThuocTinhCot
      key={b.ma + String(b.tieuDe)}
      cot={cot}
      thuTu={cotBang.thuTu}
      an={cotBang.an}
      boQua={[...(chinh ? [chinh] : []), ...(b.boQua ?? [])]}
      o={b.o}
    />
  )
  // ⤢ "Mở toàn trang" → ghi các dòng của bảng làm "danh sách vừa mở" (cột chuyển bản ghi bên lề trang chi tiết). Dòng bảng
  // mở panel bằng nút (không phải link) nên bộ bắt click link trong bảng của DuongVe không còn thấy (CEO 08/12 "thanh mục lục biến mất").
  const trangDong = (r: T) => {
    const x = ban(r)
    return x.moTrang ? { href: x.moTrang, ten: typeof x.tieuDe === 'string' && x.tieuDe ? x.tieuDe : x.ma } : undefined
  }
  // Công tắc Xem nhanh tắt → `xn.mo` sang trang chi tiết của dòng (use-xem-nhanh). Gán sau render (luật ref của React).
  useEffect(() => {
    xn.datTrangDong(trangDong)
  })
  const ghiDs = (e: React.MouseEvent) => {
    const a = (e.target as Element).closest('a[href]')
    if (!a || !b?.moTrang || a.getAttribute('href') !== b.moTrang) return
    ghiDsVuaMo(xn.dong.flatMap((r) => trangDong(r) ?? []))
  }
  return (
    <div className="contents" onClickCapture={ghiDs}>
    <XemNhanh
      coDinh
      the={
        b && {
          ma: b.ma,
          tieuDe: b.tieuDe,
          // Có tab → thuộc tính trên hàng tab (cuộn chung); không tab → thuộc tính là thân thẻ. `?xem_tab=` không còn trong bộ tab
          // (link cũ, vd `may` trước khi panel khách theo tab trang khách 08/12) → tab mặc định, không để panel trống.
          ...(b.tab
            ? { thuocTinh: thuoc, tab: { value: b.tab.ds.some((t) => t.gt === xn.tab) ? xn.tab! : b.tab.macDinh, onDoi: xn.doiTab, ds: b.tab.ds } }
            : { noiDung: b.duoi ? <div className="flex flex-col gap-4 border-none border-current">{thuoc}{b.duoi}</div> : thuoc }),
          thaoTac: <TuyChinhCot cot={cot} thuTu={cotBang.thuTu} an={cotBang.an} quanLyCot={quanLyCotTu(cot, cotBang)} />,
          moTrang: b.moTrang,
        }
      }
      onDong={() => xn.mo(null)}
      onTruoc={xn.truoc}
      onSau={xn.sau}
    >
      <div className="flex flex-col gap-4 border-none border-current">{children}</div>
    </XemNhanh>
    </div>
  )
}

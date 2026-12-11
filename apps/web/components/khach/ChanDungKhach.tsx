'use client'

/**
 * CHÂN DUNG KHÁCH — tab "Insight" (cuối) của hồ sơ khách (CEO 03/12: "cho thêm tab insight ở cuối cùng"; "tổng hợp để view như
 * chân dung khách hàng… dạng bento"; "Nối 9 ô P1").
 * - Lưới bento = các thẻ DS `TheGap coDinh` (cùng khuôn thẻ anh em của trang); ô rộng bằng col-span của CSS grid theo bề rộng
 *   khung (`@container` của TrangDuLieu): ≥ 760 ba cột · ≥ 440 hai cột (900: khung 495) · hẹp hơn một cột.
 * - Nội dung 9 ô TÍNH bằng hàm thuần `tinhChanDung` (./chan-dung.ts) từ dữ liệu trang đã tải + lõi lọc / đơn Sales (`them`, page
 *   truy vấn thêm). Khách demo tính từ CHÍNH bộ demo của trang — không còn mảng số cố định.
 * - Ô "Về khách" (insight thêm / sửa / xoá) chưa có nơi lưu → chỉ giữ trong bộ nhớ; khách demo có 3 điều mẫu.
 */
import { useRef, useState } from 'react'
import { Lightbulb, Plus, Sparkle, X } from '@phosphor-icons/react/ssr'
import type { Ticket } from '@/app/actions'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { kpiLabel, kpiValue, statUnit } from '@/components/ui/feedback-styles'
import { OSuaChu } from '@/components/ui/inline-edit'
import { Input } from '@/components/ui/input'
import { TheGap } from '@/components/ui/the-gap'
import { dinhDangSo } from '@/lib/dinh-dang-so'
import type { DongLoiMay } from '@/lib/khach/thong-ke-loi'
import { cn } from '@/lib/utils'
import { tinhChanDung, type ChanDungThem, type DongCD, type NguonCD, type OCD } from './chan-dung'
import type { BaoTriHoSo, GhiChuKH, KhachHoSo, LienHeHoSo, MayHoSo } from './HoSoKhach'
import { tenKenh, type KenhKhach } from './NguonKhach'
import { VAI_TRO } from './SuaKhach'

export type DieuVeKhach = { id: string; chu: string; nguon: NguonCD }
export const VE_KHACH_MAU = (): DieuVeKhach[] => [
  { id: 'v1', chu: 'Bếp dùng nước giếng khoan, có bồn lọc thô trước máy.', nguon: 'cs' },
  { id: 'v2', chu: 'Sắp mở chi nhánh 2 — có thể mua thêm máy đầu năm sau.', nguon: 'ai' },
  { id: 'v3', chu: 'Giờ cao điểm 10h–13h và 17h–21h: không hẹn KT giờ này.', nguon: 'cs' },
]

// Nhịp (một bộ số): ô ↔ ô 12 (= khoảng giữa thẻ của trang) · số → dòng 12 · dòng ↔ dòng 10 (= dòng icon thẻ Thông tin).
const LUOI = 'grid grid-cols-1 gap-3 @[440px]:grid-flow-dense @[440px]:grid-cols-2 @[760px]:grid-cols-3'
const THAN = 'flex flex-col gap-3 border-none border-current'
const DS_DONG = 'm-0 flex list-none flex-col gap-2.5 p-0'
const SPAN_RONG = '@[440px]:col-span-2'
const MAU_ICON = { danger: 'text-(--color-text-danger)', warning: 'text-(--color-text-warning)' } as const

/** Chỉ đánh dấu cái AI SUY RA (03/12: nhãn nguồn trên mọi dòng rối mắt). Không dấu = dữ liệu thật của app hoặc người nhập. */
function NhanNguon({ nguon, className }: { nguon?: NguonCD; className?: string }) {
  if (nguon !== 'ai') return null
  return (
    <Badge variant="soft" color="discovery" size="sm" className={cn('shrink-0', className)} data-nguon={nguon}>
      <Sparkle aria-hidden="true" />
      <span className="sr-only">Nguồn: </span>
      AI suy ra
    </Badge>
  )
}

/**
 * Dòng icon 16 + chữ + nhãn nguồn — khuôn `DongIcon` của thẻ Thông tin (icon lùi 2 cho thẳng tâm dòng chữ 20). Cờ đỏ / vàng tô
 * ICON (chữ giữ màu thường cho dễ đọc); chữ mờ = giá trị chưa có dữ liệu.
 */
function Dong({ icon: I, chu, nguon, muc, mo }: DongCD) {
  return (
    <li className="flex min-w-0 items-start gap-2" data-muc={muc}>
      <span aria-hidden="true" className={cn('mt-0.5 flex shrink-0 [&_svg]:size-4', muc ? MAU_ICON[muc] : 'text-muted-foreground')}>
        <I />
      </span>
      <span className={cn('min-w-0 flex-1 break-words', mo && 'text-(--color-text-tertiary)')}>
        {chu} <NhanNguon nguon={nguon} className="align-top" />
      </span>
    </li>
  )
}

/** Insight "Về khách": mỗi dòng một điều đáng nhớ; sửa tại dòng (OSuaChu), xoá (× khi rê/focus), "Thêm" ở đầu thẻ. */
function OInsight({ o, ten, mau }: { o: OCD; ten: string; mau: DieuVeKhach[] }) {
  const [ds, setDs] = useState(mau)
  const [nhap, setNhap] = useState<string | null>(null)
  const nut = useRef<HTMLButtonElement>(null)
  const xong = (luu: boolean) => {
    const chu = nhap?.trim()
    if (luu && chu) setDs((d) => [...d, { id: `v-moi-${Date.now()}`, chu, nguon: 'cs' }])
    setNhap(null)
    requestAnimationFrame(() => nut.current?.focus())
  }
  return (
    <TheGap
      coDinh
      tieuDe={o.tieuDe}
      data-o={o.id}
      className={cn(o.rong && SPAN_RONG)}
      thaoTac={
        // Cùng khuôn nút "Ticket mới" / "Thêm nhật ký": outline xs bo 8.
        <Button ref={nut} type="button" variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)" disabled={nhap !== null} onClick={() => setNhap('')}>
          <Plus aria-hidden="true" />
          Thêm
        </Button>
      }
    >
      <ul aria-label="Về khách" className={DS_DONG}>
        {ds.map((d) => (
          <li key={d.id} className="group/dieu flex min-w-0 items-start gap-2">
            <span aria-hidden="true" className="mt-0.5 flex shrink-0 text-muted-foreground [&_svg]:size-4">
              <Lightbulb />
            </span>
            {/* = DongIcon HoSoKhach: ô sửa đầu dòng toả dọc 2 (nút −my-0.5, textarea −mt-0.5) để chữ thẳng tâm icon. */}
            <span className="min-w-0 flex-1 break-words [&>.sr-only+span>button]:-my-0.5 [&>.sr-only+span>div>textarea]:-mt-0.5">
              <span className="sr-only">Về khách: </span>
              <OSuaChu
                xuongDong
                ma={ten}
                truong="Về khách"
                value={d.chu}
                placeholder="Về khách"
                onLuu={(v) => setDs((cu) => cu.map((x) => (x.id === d.id ? { ...x, chu: v } : x)))}
              />
            </span>
            <NhanNguon nguon={d.nguon} />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Xoá "${d.chu}"`}
              className="-my-0.5 opacity-0 group-hover/dieu:opacity-100 focus-visible:opacity-100"
              onClick={() => setDs((cu) => cu.filter((x) => x.id !== d.id))}
            >
              <X />
            </Button>
          </li>
        ))}
        {nhap !== null && (
          <li className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="flex shrink-0 text-muted-foreground [&_svg]:size-4">
              <Lightbulb />
            </span>
            <Input
              autoFocus
              aria-label="Điều mới về khách"
              placeholder="Vd: hay nghe máy sau 18h…"
              value={nhap}
              onChange={(e) => setNhap(e.target.value)}
              onBlur={() => xong(true)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                if (e.key === 'Enter') {
                  e.preventDefault()
                  xong(true)
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  xong(false)
                }
              }}
            />
          </li>
        )}
        {ds.length === 0 && nhap === null && <li className="text-(--color-text-tertiary)">Chưa ghi điều gì về khách</li>}
      </ul>
    </TheGap>
  )
}

function OThuong({ o }: { o: OCD }) {
  const coDong = !!o.dong?.length
  return (
    <TheGap coDinh tieuDe={o.tieuDe} data-o={o.id} className={cn(o.rong && SPAN_RONG)}>
      <div className={THAN}>
        {o.chip && (
          <Badge variant="soft" color={o.chip.color} className="self-start">
            {o.chip.nhan}
          </Badge>
        )}
        {o.so && (
          <div className="flex flex-col gap-1 border-none border-current">
            <span className={kpiLabel}>{o.so.nhan}</span>
            <span className={kpiValue}>
              {dinhDangSo(o.so.giaTri)}
              {o.so.donVi && (
                <>
                  {' '}
                  <span className={statUnit}>{o.so.donVi}</span>
                </>
              )}
            </span>
          </div>
        )}
        {coDong && (
          <ul className={DS_DONG}>
            {o.dong!.map((d) => (
              <Dong key={d.chu} {...d} />
            ))}
          </ul>
        )}
        {!coDong && !o.so && !o.chip && o.trong && <p className="m-0 text-(--color-text-tertiary)">{o.trong}</p>}
      </div>
    </TheGap>
  )
}

export function ChanDungKhach({
  demo,
  khach,
  kenh,
  may,
  tickets,
  dongLoi,
  baoTri,
  lienHe,
  ghiChu,
  them,
}: {
  demo: boolean
  khach: KhachHoSo
  kenh: KenhKhach | null
  may: MayHoSo[]
  tickets: Ticket[]
  dongLoi: DongLoiMay[]
  baoTri: BaoTriHoSo[]
  lienHe: LienHeHoSo[]
  ghiChu: GhiChuKH[]
  them: ChanDungThem
}) {
  const kenhDang = kenh?.id != null ? kenh.ds.find((k) => k.id === kenh.id) : undefined
  const o = tinhChanDung({
    khach,
    kenh: kenhDang ? { ten: tenKenh(kenhDang), tuDong: !!kenh?.tuDong } : null,
    may,
    tickets,
    dongLoi,
    baoTri,
    lienHe: lienHe.map((l) => ({ ...l, vaiTro: l.vaiTro && (VAI_TRO[l.vaiTro] ?? l.vaiTro) })),
    ghiChu,
    them,
  })
  return (
    <section aria-label="Chân dung khách" data-module="chan-dung" className={LUOI}>
      {o.map((x) => (x.insight ? <OInsight key={x.id} o={x} ten={khach.ten} mau={demo ? VE_KHACH_MAU() : []} /> : <OThuong key={x.id} o={x} />))}
    </section>
  )
}

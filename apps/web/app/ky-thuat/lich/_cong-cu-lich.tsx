'use client'

// Thanh công cụ của Điều phối / Lịch tháng: điều hướng thời gian (Hôm nay · ‹ › · chọn ngày — mẫu P13 của nghiên cứu
// 16/12) + nút Lọc DS theo trường (KTV · Tỉnh · Loại việc — P14–P16). Bộ lọc ghi vào URL tham số cũ `kt` / `tinh` / `loai`.
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { CaretLeft, CaretRight } from '@phosphor-icons/react/ssr'
import { ghiDieuKien, type DieuKienLoc } from '@/bang/locTruong'
import { NutLoc, type TruongLoc } from '@/components/ui/bo-loc-truong'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { DatePicker } from '@/components/ui/date-picker'

export function DieuHuongLich({
  nhan,
  homNay,
  truoc,
  sau,
  homNayHref,
  ngayChon,
  thamSo,
}: {
  /** "14 – 20/12/2026" / "Tháng 12/2026". */
  nhan: string
  homNay: boolean
  truoc: string
  sau: string
  homNayHref: string
  /** Ngày đang neo (để DatePicker mở đúng tháng). */
  ngayChon: string
  /** Tham số URL đặt khi chọn ngày: `tuan` (điều phối) hay `thang` (lịch tháng). */
  thamSo: 'tuan' | 'thang'
}) {
  const router = useRouter()
  const path = usePathname()
  const sp = useSearchParams()
  return (
    <div className="flex items-center gap-2">
      <Button asChild variant="outline" size="sm" aria-current={homNay ? 'date' : undefined}>
        <Link href={homNayHref}>Hôm nay</Link>
      </Button>
      <ButtonGroup>
        <Button asChild variant="ghost" size="icon-sm" aria-label={thamSo === 'tuan' ? 'Tuần trước' : 'Tháng trước'}>
          <Link href={truoc}>
            <CaretLeft aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild variant="ghost" size="icon-sm" aria-label={thamSo === 'tuan' ? 'Tuần sau' : 'Tháng sau'}>
          <Link href={sau}>
            <CaretRight aria-hidden="true" />
          </Link>
        </Button>
      </ButtonGroup>
      <h2 className="whitespace-nowrap text-[15px] leading-6 font-medium tabular-nums">{nhan}</h2>
      {/* Ô chọn ngày nhảy tới tuần/tháng — cỡ ô nhỏ; khổ điện thoại ẩn (‹ › + Hôm nay đủ, hàng 390 không chứa nổi). */}
      <div className="w-36 max-sm:hidden">
      <DatePicker
        aria-label="Chọn ngày"
        value={ngayChon}
        placeholder="Chọn ngày"
        onValueChange={(v) => {
          if (!v) return
          const p = new URLSearchParams(sp.toString())
          p.set(thamSo, thamSo === 'tuan' ? v : v.slice(0, 7))
          router.push(`${path}?${p}`)
        }}
      />
      </div>
    </div>
  )
}

export function NutLocLich({ truong, dieuKien }: { truong: TruongLoc[]; dieuKien: DieuKienLoc[] }) {
  const router = useRouter()
  const path = usePathname()
  const sp = useSearchParams()
  const ghi = (doi: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(doi)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    const q = p.toString()
    router.push(q ? `${path}?${q}` : path, { scroll: false })
  }
  return (
    <NutLoc
      truong={truong}
      dieuKien={dieuKien}
      onDoi={(id, d) => ghi({ [id]: ghiDieuKien(d, truong.find((x) => x.id === id)?.kieu ?? 'chon') })}
      onXoaHet={() => ghi(Object.fromEntries(truong.map((x) => [x.id, null])))}
    />
  )
}

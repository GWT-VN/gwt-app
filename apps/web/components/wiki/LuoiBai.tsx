import { Badge } from '@/components/ui/badge'
import { MediaCard } from '@/components/ui/media-card'
import { TIN_CAY_BAI } from '@/lib/wiki/kieu'
import { tranh } from '@/lib/wiki/may'
import type { KhoiWiki } from '@/lib/wiki/nav'
import { bieuTuong } from './bieu-tuong'

/** Một khối thẻ của màn phòng ban: tiêu đề + lưới bài. Có tranh thì dùng tranh, có hình HDSD thì dùng hình, còn lại là biểu tượng. */
export function LuoiBai({ khoi }: { khoi: KhoiWiki }) {
  // Cả khối đều là bản AI tổng hợp → nói một lần dưới tiêu đề, không gắn nhãn từng thẻ.
  const caKhoi = khoi.trang.every((t) => t.chuaKiem)
  // Một cỡ ô ảnh cho cả khối, để thẻ trong hàng không lệch nhau.
  const tiLe = khoi.trang.some((t) => tranh(t.href) ?? t.hinh) ? 4 / 3 : 2
  return (
    <section id={khoi.ma} aria-labelledby={`khoi-${khoi.ma}`} className="mt-8 scroll-mt-4 border-none">
      <h2 id={`khoi-${khoi.ma}`} className="m-0 text-[18px] leading-[26px] font-semibold">{khoi.ten}</h2>
      {caKhoi && <p className="m-0 mt-1 text-[13px] leading-[18px] text-muted-foreground">Bài do AI tổng hợp, chưa kiểm nguồn. Đọc để hiểu, không đọc số cho khách.</p>}
      <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-3 p-0 @2xl:grid-cols-3 @4xl:grid-cols-4">
        {khoi.trang.map((t) => {
          const anh = tranh(t.href) ?? t.hinh
          return (
            <li key={t.href} className="grid">
              <MediaCard
                anh={anh} vua={t.hinh ? 'net' : anh ? 'cover' : 'contain'} bieuTuong={bieuTuong(t.href, khoi.ma)} tiLe={tiLe}
                href={t.href} tieuDe={t.ten} moTa={t.moTa}
                phu={t.chuaKiem && !caKhoi && <Badge variant="soft" color="warning">{TIN_CAY_BAI.D}</Badge>}
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

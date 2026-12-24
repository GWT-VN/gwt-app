import { Badge } from '@/components/ui/badge'
import type { MaMay } from '@/lib/wiki/tach'

const NHAN = {
  thuong: { chu: 'Bình thường', mau: 'success' },
  'tu-xu-ly': { chu: 'Khách tự thử trước', mau: 'warning' },
  'ky-thuat': { chu: 'Luôn cử kỹ thuật', mau: 'danger' },
} as const

/** Mã hiện trên vòi, vẽ như màn hình vòi (chữ trắng nền đen) để CSKH nghe khách đọc mã là dò ra ngay. */
export function MaTrenVoi({ ma }: { ma: MaMay[] }) {
  if (ma.length === 0) return null
  return (
    <ul aria-label="Mã hiện trên vòi" className="m-0 mb-8 grid list-none grid-cols-1 gap-3 p-0 @xl:grid-cols-2 @3xl:grid-cols-3">
      {ma.map((m) => (
        <li key={m.ma} className="flex items-center gap-3 rounded-(--radius-xl) border border-solid border-(--border) bg-(--card) p-3">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-(--radius-md) bg-(--black) font-mono text-[20px] leading-none text-(--white)">{m.ma}</span>
          <span className="flex min-w-0 flex-col items-start gap-1 text-[14px] leading-[20px]">
            {m.nghia}
            <Badge variant="soft" color={NHAN[m.loai].mau}>{NHAN[m.loai].chu}</Badge>
          </span>
        </li>
      ))}
    </ul>
  )
}

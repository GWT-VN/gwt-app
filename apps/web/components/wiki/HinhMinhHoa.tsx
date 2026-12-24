import Image from 'next/image'
import type { HinhBai } from '@/lib/wiki/kieu'

/**
 * Hình trong bài. Hình vẽ HDSD là nét đen → nền trắng CỐ ĐỊNH ở cả hai theme. Nhiều hình một chỗ xếp lưới,
 * không đánh số: số bước nằm trong bài.
 * Bấm hình mở ảnh gốc ở tab mới (chữ trong hình HDSD nhỏ).
 */
export function HinhMinhHoa({ hinh }: { hinh: HinhBai[] }) {
  const luoi = hinh.length > 1
  return (
    <div className={luoi ? 'my-4 grid grid-cols-1 gap-3 @2xl:grid-cols-2' : 'my-4'}>
      {hinh.map((h) => (
        <figure key={h.src} className="m-0 flex flex-col overflow-hidden rounded-(--radius-xl) border border-solid border-(--border)">
          <a href={h.src} target="_blank" rel="noopener noreferrer" data-slot="hinh" aria-label={`Mở hình lớn: ${h.chuThich}`} className="flex flex-1 items-center justify-center bg-(--white) p-4">
            {luoi ? (
              <span className="relative block h-44 w-full"><Image src={h.src} alt={h.chuThich} fill unoptimized className="object-contain" /></span>
            ) : (
              // Hình xuất ở 1,5× → chia lại cho nét trên màn mật độ cao và không to quá khổ chữ.
              <Image src={h.src} alt={h.chuThich} width={Math.round(h.rong / 1.5)} height={Math.round(h.cao / 1.5)} unoptimized className="max-h-[28rem] max-w-full object-contain" />
            )}
          </a>
          <figcaption className="border-0 border-t border-solid border-(--border) px-4 py-2 text-[13px] leading-[18px] text-muted-foreground">
            {h.chuThich}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

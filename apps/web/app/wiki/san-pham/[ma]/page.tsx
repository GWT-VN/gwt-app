import Image from 'next/image'
import { notFound } from 'next/navigation'
import { MediaCard } from '@/components/ui/media-card'
import { StatCard } from '@/components/ui/stat-card'
import { ANH_MAY, SAN_PHAM } from '@/lib/wiki/data/san-pham'

/** Tab Tổng quan: ảnh máy, vài số cần nhớ, và hình lối tắt dẫn thẳng tới chỗ hay cần trong các tab. */
export default async function TrangSanPham({ params }: { params: Promise<{ ma: string }> }) {
  const { ma } = await params
  const sp = SAN_PHAM.find((s) => s.ma === ma)
  if (!sp) notFound()
  const goc = `/wiki/san-pham/${sp.ma}`
  return (
    <>
      <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-2">
        {ANH_MAY.includes(sp.maNoiBo) && (
          <div className="relative aspect-4/3 overflow-hidden rounded-(--radius-xl) @3xl:aspect-auto">
            <Image src={`/wiki/may/${sp.maNoiBo}.webp`} alt={sp.ten} fill unoptimized priority className="object-cover" />
          </div>
        )}
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[14px] leading-[20px] text-muted-foreground">{sp.tomTat}</p>
          <div className="grid flex-1 grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-2">
            {sp.noiBat?.map((n) => <StatCard key={n.ma} nhan={n.nhan} giaTri={n.so} donVi={n.donVi} />)}
          </div>
        </div>
      </div>
      {sp.loiTat && (
        <>
          <h2 className="mt-8 mb-4 text-[18px] leading-[26px] font-semibold">Xem nhanh bằng hình</h2>
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 @3xl:grid-cols-4">
            {sp.loiTat.map((l) => (
              <li key={l.den} className="grid"><MediaCard anh={l.src} vua="net" href={`${goc}/${l.den}`} tieuDe={l.ten} moTa={l.moTa} /></li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

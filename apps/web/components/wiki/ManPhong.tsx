import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/ui/page-header'
import { phongCua } from '@/lib/wiki/nav'
import { LuoiBai } from './LuoiBai'
import { OTimWiki } from './WikiShell'

/** Màn một phòng ban: tên phòng, rồi các khối thẻ. Dùng chung cho `/wiki/[khu]` và `/wiki/marketing` (Next đòi route riêng). */
export function ManPhong({ khu }: { khu: string }) {
  const p = phongCua(khu)
  if (!p) notFound()
  return (
    <section className="view">
      <PageHeader tieuDe={p.ten} meta={[p.moTa]} hanhDong={<OTimWiki />} />
      {[...p.khoi, ...(p.loiTat ?? [])].map((k) => <LuoiBai key={k.ma} khoi={k} />)}
    </section>
  )
}

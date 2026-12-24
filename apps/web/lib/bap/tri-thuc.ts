/**
 * Tìm / đọc bài tri thức (wiki, bài kỹ thuật, tài liệu máy) ở Masterdata cho Bắp trong app. Cùng cách tìm với `apps/bap/shopee/tri-thuc.mjs`
 * (Bắp Discord): so chữ bỏ dấu trên toàn bộ bài. Số liệu máy, giá, tồn: dùng `taoCongCuTra` của bot Pancake.
 */
import { boDau } from '@/bang/timkiem'
import { mdClient } from '@/lib/nen-tang/db'

export type Bai = { slug: string; title: string; hang: string | null; md: string }
const TRAN = 8
const DOAN = 300

/** ponytail: đọc hết (~100 bài, ~400 nghìn ký tự) rồi tìm trong JS; tới hàng nghìn bài thì chuyển sang tìm ở DB. */
export async function docBai(coWiki: boolean, db = mdClient()): Promise<Bai[]> {
  const [d, s] = await Promise.all([
    db.schema('chatbot').from('knowledge_docs').select('slug, title, hang, content_md').is('thay_boi', null),
    db.from('product_master').select('internal_code, name_en, chatbot_doc_md').not('chatbot_doc_md', 'is', null),
  ])
  if (d.error || s.error) throw new Error('Không đọc được kho tri thức')
  return [
    ...(d.data as { slug: string; title: string; hang: string | null; content_md: string | null }[])
      .filter((x) => coWiki || !x.slug.startsWith('wiki/')).map((x) => ({ slug: x.slug, title: x.title, hang: x.hang, md: x.content_md ?? '' })),
    ...(s.data as { internal_code: string; name_en: string | null; chatbot_doc_md: string }[])
      .map((x) => ({ slug: `san-pham/${x.internal_code}`, title: x.name_en || x.internal_code, hang: null, md: x.chatbot_doc_md })),
  ]
}

export function timBai(ds: Bai[], tuKhoa: string): string {
  const tu = boDau(tuKhoa).split(/\s+/).filter((x) => x.length >= 2)
  if (!tu.length) return 'Từ khoá trống.'
  const ket = ds
    .map((d) => ({ d, tit: boDau(d.title), than: boDau(d.md) }))
    .filter(({ tit, than }) => tu.every((w) => tit.includes(w) || than.includes(w)))
    .map(({ d, tit, than }) => ({ d, diem: tu.reduce((t, w) => t + than.split(w).length - 1 + (tit.includes(w) ? 3 : 0), 0) }))
    .sort((a, b) => b.diem - a.diem).slice(0, TRAN)
  if (!ket.length) return `Không thấy bài nào có "${tuKhoa.slice(0, 60)}".`
  return ket.map(({ d }) => {
    const goc = d.md.replace(/\s+/g, ' ')
    const i = Math.max(0, boDau(goc).indexOf(tu[0]) - 80)
    return `• ${d.slug} — ${d.title}${d.hang ? ` (hạng ${d.hang})` : ''}\n  …${goc.slice(i, i + DOAN)}…`
  }).join('\n')
}

export function docMotBai(ds: Bai[], slug: string): string {
  const s = slug.trim().replace(/^\//, '').toLowerCase()
  const d = ds.find((x) => x.slug.toLowerCase() === s)
  return d ? `${d.slug}${d.hang ? ` (hạng ${d.hang})` : ''}\n\n${d.md}` : `Không thấy bài "${slug.slice(0, 60)}" (hoặc người hỏi chưa có quyền đọc wiki). Dùng tim_tri_thuc để lấy đúng slug.`
}

import { docTep } from '@/lib/bap/hoi-thoai'
import { emailNguoiHoi } from '@/lib/bap/nguoi-hoi'

/** Tải tệp Bắp xuất. Tên tệp đã bị DB giới hạn [A-Za-z0-9._-] nên đặt thẳng vào header được. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const email = await emailNguoiHoi()
  const t = email && (await docTep(email, (await params).id))
  if (!t) return new Response('Không tìm thấy tệp', { status: 404 })
  return new Response(t.data, {
    headers: { 'Content-Type': t.mime, 'Content-Disposition': `attachment; filename="${t.ten}"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}

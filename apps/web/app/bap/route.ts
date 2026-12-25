import { after, type NextRequest } from 'next/server'
import { congCuApp } from '@/lib/bap/cong-cu-app'
import { docHop, guiCau, LoiBap } from '@/lib/bap/hoi-thoai'
import { emailNguoiHoi } from '@/lib/bap/nguoi-hoi'
import { traLoi } from '@/lib/bap/tra-loi'

// Route thay Server Action: khung chat hỏi lại 1,5 giây/lần, mà Server Action chạy lần lượt từng cái nên sẽ chặn thao tác khác của app.
/** Câu trả lời chạy trong `after` của POST: một câu tối đa 3 phút. */
export const maxDuration = 200
const loi = (status: number, chu: string) => Response.json({ loi: chu }, { status })

/** `?id=<uuid>` = hội thoại đó · `?id=` (rỗng) = cuộc mới · không có `id` = hội thoại gần nhất. */
export async function GET(req: NextRequest) {
  const email = await emailNguoiHoi()
  if (!email) return loi(401, 'Phiên đăng nhập đã hết. Tải lại trang.')
  const id = req.nextUrl.searchParams.get('id')
  return Response.json(await docHop(email, id === null ? undefined : id || null))
}

export async function POST(req: Request) {
  const email = await emailNguoiHoi()
  if (!email) return loi(401, 'Phiên đăng nhập đã hết. Tải lại trang.')
  const b = (await req.json().catch(() => null)) as { id?: unknown; chu?: unknown; trang?: unknown } | null
  if (typeof b?.chu !== 'string') return loi(400, 'Câu hỏi trống.')
  if (!process.env.ANTHROPIC_API_KEY) return loi(503, 'Bắp chưa được bật trên máy chủ này.')
  try {
    const them = await congCuApp() // theo quyền người hỏi; dựng trong request, trước khi trả lời chạy nền
    const g = await guiCau(email, typeof b.id === 'string' ? b.id : null, b.chu)
    const trang = typeof b.trang === 'string' ? b.trang.slice(0, 200) : undefined
    after(() => traLoi({ email, ...g, trang, them }))
    return Response.json(await docHop(email, g.cuoc))
  } catch (e) {
    if (e instanceof LoiBap) return loi(409, e.message)
    throw e
  }
}

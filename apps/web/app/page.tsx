import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { ChatBap } from '@/components/khung/ChatBap'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { coTheVaoCS, laChiKyThuatVien } from '@/lib/nen-tang/gac-cong'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { layNhanVien, requireNhanSu } from '@/lib/nen-tang/phien'
import { CanChuY, CanChuYCho } from './_can-chu-y'

export const metadata = { title: 'Trang chủ · GWT' }

/**
 * Trang chủ app = hỏi Bắp + việc cần chú ý (CEO 25/12 "home Agent first"), mở cho mọi nhân sự; đăng nhập xong vào đây.
 * Kỹ thuật thuần → lịch của họ. Link / dấu trang cũ của bảng "Máy đã lắp" (`/?bh=…&sp=…`) → tab "Đã lắp" của Kho serial, giữ lọc.
 */
const GIU = ['q', 'sp', 'bh', 'lap', 'cot', 'chieu', 'trang']

export default async function TrangChu({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireNhanSu()
  const sp = await searchParams
  // `loi`: vừa bị một trang từ chối quyền đẩy về — ở lại đây mà nói rõ, đẩy tiếp là chạy vòng.
  if (!sp.loi && (await laChiKyThuatVien())) redirect('/ky-thuat/cua-toi')
  const vaoCS = await coTheVaoCS()
  const loc = GIU.filter((k) => sp[k]).map((k) => [k, sp[k]!])
  if (vaoCS && loc.length) redirect(`/serial?${new URLSearchParams([['tt', 'da_lap'], ['view', 'da_lap'], ...loc])}`)
  const [nv, q] = await Promise.all([layNhanVien(), hoiQuyen({ ticket: ['cs.ticket.xem', 'NHANVIEN'], baoTri: ['cs.bao_tri.xem', 'NHANVIEN'] })])
  const goiY = [
    'Hôm nay tôi có việc gì?',
    ...(vaoCS && q.ticket ? ['Ticket nào lâu chưa ai đụng?'] : []),
    ...(vaoCS && q.baoTri ? ['Tuần này bảo trì những ai?'] : []),
    'CTS20 thay lõi bao lâu một lần?',
  ]
  // Cao = vùng nội dung của KhungApp, như trang chủ Wiki.
  return (
    <main className="h-[calc(100dvh-10px)] max-md:h-[calc(100dvh-53px)]">
      <ChatBap phai={null} nha={{ chao: `Chào ${nv?.ten ?? 'bạn'}, hôm nay cần gì?`, goiY, dau: sp.loi === 'khong_du_quyen' && <Alert color="warning"><AlertDescription>Bạn chưa có quyền mở trang vừa rồi. Cần dùng thì báo quản trị.</AlertDescription></Alert>, duoi: <Suspense fallback={<CanChuYCho />}><CanChuY /></Suspense> }} />
    </main>
  )
}

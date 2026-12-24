import { Suspense } from 'react'
import { notFound, redirect } from 'next/navigation'
import { chiTietDonCuaKhach } from '@/app/khach/[id]/don-hang-doc'
import { ManV2 } from '@/components/khung/ManV2'
import { HoSoKhach } from '@/components/khach/HoSoKhach'
import { dataClient } from '@/lib/nen-tang/db'
import { coTheVaoCS, coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { hoSoSales } from '../ho-so-sales'

export const metadata = { title: 'Hồ sơ khách · GWT' }
export const dynamic = 'force-dynamic'

/**
 * Khách Sales mở CHUNG trang khách (CEO 23/12 — không trang khách thứ hai):
 * - Đã nối hồ sơ CSKH + người xem vào được CSKH → chuyển sang `/khach/<id>` (như trang đơn, CEO 10/12).
 * - Còn lại (chưa có hồ sơ CSKH / chỉ có vai Sales) → cùng khuôn `HoSoKhach`, dữ liệu Sales.
 */
export default async function ChiTietKhachPage({
  params, searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ tab?: string; don?: string }>
}) {
  await requireNhanSu()
  if (!(await coTheVaoSales())) redirect('/?loi=khong_du_quyen')
  const code = decodeURIComponent((await params).code)
  const { tab, don } = await searchParams

  const { data: cs } = await dataClient().from('cs_customers').select('id').eq('customer_code', code).neq('trang_thai', 'da_xoa').maybeSingle()
  const idCs = (cs as { id?: string } | null)?.id
  if (idCs && (await coTheVaoCS())) {
    const q = new URLSearchParams()
    if (tab) q.set('tab', tab === 'don' ? 'don-hang' : tab)
    if (don) q.set('don', don)
    redirect(`/khach/${idCs}${q.size ? `?${q}` : ''}`)
  }

  const hs = await hoSoSales(code)
  if (!hs) notFound()
  return (
    <ManV2>
      <Suspense>
        <HoSoKhach demo={false} may={[]} tickets={[]} baoTri={[]} {...hs} donMo={await chiTietDonCuaKhach(don, hs.donHang)} />
      </Suspense>
    </ManV2>
  )
}

import { notFound, redirect } from 'next/navigation'
import { SalesScreen } from '@/app/sales/_ui'
import { TrangSuaKhachSales } from '@/components/khach/SuaKhachSales'
import { MucGiua } from '@/components/khung/DuongVe'
import { NutQuayLai } from '@/components/NutQuayLai'
import { coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { hoSoSales } from '../../ho-so-sales'

export const metadata = { title: 'Sửa khách · GWT Sales' }
export const dynamic = 'force-dynamic'

/** CEO chốt 22/08: khách từ Sheet CŨNG mở được màn sửa — form tự khoá những ô Sheet dựng lại từ đơn. */
export default async function SuaKhachPage({ params }: { params: Promise<{ code: string }> }) {
  await requireNhanSu()
  if (!(await coTheVaoSales())) redirect('/?loi=khong_du_quyen')
  const code = decodeURIComponent((await params).code)
  const hs = await hoSoSales(code)
  if (!hs) notFound()

  return (
    <SalesScreen className="max-w-2xl space-y-5">
      <NutQuayLai
        macDinh="/sales/khach"
        nhan="Khách hàng"
        giua={<MucGiua href={`/sales/khach/${encodeURIComponent(code)}`}>{hs.khach.ten}</MucGiua>}
        hienTai="Chỉnh sửa thông tin"
      />
      <TrangSuaKhachSales ma={code} maKh={hs.khach.maKh} sua={hs.sales.sua} />
    </SalesScreen>
  )
}

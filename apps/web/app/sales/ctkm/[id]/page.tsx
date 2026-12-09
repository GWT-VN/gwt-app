import { ManV2 } from '@/components/khung/ManV2'
import { ThaoTacChiTiet } from '@/components/khung/ThaoTacChiTiet'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { PageHeader } from '@/components/ui/page-header'
import { notFound, redirect } from 'next/navigation'
import { chiTietCtkm, nguonChoForm, quyenCtkm } from '../actions'
import { CtkmForm } from '../CtkmForm'

export const metadata = { title: 'Sửa chương trình · GWT Sales' }
export const dynamic = 'force-dynamic'

/**
 * /sales/ctkm/[id] = trang chi tiết chương trình (là form sửa): khung trang chi tiết dùng chung như trang khách / ticket — thanh
 * trên dính "‹ Khuyến mãi / tên" + thao tác, cột danh sách vừa mở, cột nội dung 896 (thay link "← Chương trình khuyến mãi" tự vẽ).
 */
export default async function SuaCtkmPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const quyen = await quyenCtkm()
  if (!quyen.soan) redirect('/sales/ctkm?loi=khong_du_quyen')
  const [ct, nguon] = await Promise.all([chiTietCtkm(id), nguonChoForm()])
  if (!ct) notFound()

  return (
    <ManV2>
      <KhungTrangChiTiet
        ve={{ nhan: 'Khuyến mãi', href: '/sales/ctkm' }}
        nhanDs="chương trình"
        hienTai={ct.ten}
        thaoTac={<ThaoTacChiTiet />}
      >
        <div className="flex flex-col gap-4 border-none border-current">
          <div className="border-none border-current">
            <PageHeader tieuDe={ct.ten} />
            <p className="text-sm text-muted-foreground">
              Sửa xong chương trình quay về <b>bản nháp</b> và phải duyệt lại — người soạn không tự đẩy thay đổi lên đơn đang chạy.
            </p>
          </div>
          <CtkmForm kenhDs={nguon.kenh} spDs={nguon.sp} initial={ct} coQuyenDuyet={quyen.duyet} />
        </div>
      </KhungTrangChiTiet>
    </ManV2>
  )
}

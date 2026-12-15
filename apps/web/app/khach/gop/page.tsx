import { redirect } from 'next/navigation'
import { coTheVaoCS } from '@/lib/nen-tang/gac-cong'
import { requireStaff } from '@/lib/nen-tang/phien'
import { khachDayDu } from '@/app/actions'
import { URL_TAB_KHACH } from '@/app/khach-hang/truong-khach'
import { GopKhachManHinh } from '@/components/GopKhachManHinh'
import { ManV2 } from '@/components/khung/ManV2'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'

export const metadata = { title: 'Gộp khách trùng · GWT CSKH' }
export const dynamic = 'force-dynamic'

/**
 * Gộp khách trùng — chỉ còn trang SO SÁNH hai hồ sơ rồi gộp (`?giu=` / `?gop=` từ tab "Nghi trùng" của bảng khách hoặc nút
 * trong hồ sơ khách; `?chon=1` = gộp thủ công). Không tham số → tab "Nghi trùng" (CEO 15/12 gom danh sách cặp vào bảng khách).
 */
export default async function GopKhachPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await requireStaff()
  if (!(await coTheVaoCS())) redirect('/work')
  const sp = await searchParams
  const { giu, gop, chon } = sp

  if (giu || gop || chon) {
    const [kGiu, kGop] = await Promise.all([
      giu ? khachDayDu(giu) : Promise.resolve(null),
      gop ? khachDayDu(gop) : Promise.resolve(null),
    ])
    return (
      <ManV2>
        {/* Cùng khung TRANG CHI TIẾT với khách / ticket (CEO 14/12 "UI lệch so với các màn khác"): đường dẫn trên thanh dính
            đỉnh, tiêu đề cách đỉnh 120, cột nội dung 896. */}
        <KhungTrangChiTiet ve={{ nhan: 'Khách hàng', href: URL_TAB_KHACH.nghiTrung }} nhanDs="cặp gộp" hienTai="So sánh hai hồ sơ">
          {/* Tiêu đề (tên khách đang gộp) dựng trong GopKhachManHinh — đổi cặp ngay trên trang thì tiêu đề đổi theo.
              `key` theo cặp id: đổi cặp trong CÙNG route thì React giữ component cũ, state khởi tạo từ props không chạy lại. */}
          <GopKhachManHinh key={`${giu ?? ''}-${gop ?? ''}`} giuBanDau={kGiu} gopBanDau={kGop} />
        </KhungTrangChiTiet>
      </ManV2>
    )
  }

  // Danh sách cặp đã gom vào bảng khách, tab "Nghi trùng" (CEO 15/12). Link cũ /khach/gop vẫn tới đúng chỗ.
  redirect(URL_TAB_KHACH.nghiTrung)
}

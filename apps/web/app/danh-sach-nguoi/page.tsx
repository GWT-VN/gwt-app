import { Suspense } from 'react'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { PageHeader } from '@/components/ui/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { redirect } from 'next/navigation'
import { requireStaff } from '@/lib/nen-tang/phien'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { coSuaDanhSach } from '@/lib/nen-tang/sua-danh-sach-server'
import { dsNguoiQuanTri } from '@/app/ticket/nguoi-actions'
import { dsKyThuat, listTabView, trangThaiTaiKhoanKT } from '@/app/actions'
import { DanhSachCs } from '@/components/ticket/DanhSachCs'
import { RosterKyThuat } from '@/components/RosterKyThuat'
import { TabNguoi } from './TabNguoi'

/**
 * Danh sách người (Hiệp 19/11/2026): chỗ DUY NHẤT thêm / xoá CS theo dõi và thêm / sửa / xoá kỹ thuật.
 * Hai tab: ?tab=cs (mặc định) và ?tab=kt (hồ sơ thợ đầy đủ, thay trang /ky-thuat/nhan-su cũ). Mỗi tab một bảng khuôn 08/12
 * (docs/rework/2026-12-08-khuon-bang-panel.md) — tìm / lọc chạy ở client (danh sách vài chục người).
 * CHỈ người giữ vai trò "Sửa danh sách người" (bánh răng › Nhân viên, cột DS người › Sửa). Trên ticket mọi người chỉ chọn.
 */
export default async function DanhSachNguoiPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaff()
  if (!(await coSuaDanhSach())) redirect('/?loi=khong_du_quyen')
  const tab = (await searchParams).tab === 'kt' ? 'kt' : 'cs'
  const r = await dsNguoiQuanTri()
  if (!r.ok) {
    return <ManV2><TrangDuLieu><PageHeader tieuDe="Danh sách người" /><Alert color="danger"><AlertDescription>{r.error}</AlertDescription></Alert></TrangDuLieu></ManV2>
  }
  // Hồ sơ thợ đòi cs.ky_thuat.ho_so (như trang /ky-thuat/nhan-su cũ) — hỏi trước khi đọc.
  const quyen = await hoiQuyen({
    hoSo: ['cs.ky_thuat.ho_so', 'QUANLY'], taiKhoanKT: ['cs.ky_thuat.tai_khoan', 'ADMIN'], viewChung: ['he_thong.view_chung', 'QUANLY'],
  })
  const [kt, tabRieng] = await Promise.all([
    tab === 'kt' && quyen.hoSo ? Promise.all([dsKyThuat(false), trangThaiTaiKhoanKT()]) : null,
    listTabView(tab === 'kt' ? 'ds_kt_tab' : 'ds_cs_tab'),
  ])
  const soTicket = Object.fromEntries(r.kt.map((x) => [x.id, x.so_ticket]))
  const soLichHen = Object.fromEntries(r.kt.map((x) => [x.id, x.so_lich_hen]))

  return (
    <ManV2>
      <TrangDuLieu className="space-y-4">
        <PageHeader tieuDe="Danh sách người" />
        <p className="text-sm text-muted-foreground">
          Danh sách CS theo dõi và kỹ thuật dùng để chọn trên ticket, gán lịch. Chỉ người có vai trò “Sửa danh sách người” (bánh răng › Nhân viên) sửa được.
          Ticket đã xong vẫn giữ tên người đã xoá. Gõ lại đúng tên để khôi phục.
        </p>
        <TabNguoi tab={tab}>
          <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
            <Suspense>
              {tab === 'cs' ? <DanhSachCs ds={r.cs} tabRieng={tabRieng} quyenTabChung={quyen.viewChung} />
                : kt ? (
                  <RosterKyThuat dsKt={kt[0]} trangThai={kt[1]} choTaiKhoanKT={quyen.taiKhoanKT} soTicket={soTicket} soLichHen={soLichHen}
                    tabRieng={tabRieng} quyenTabChung={quyen.viewChung} />
                ) : <Alert color="warning"><AlertDescription>Tài khoản này chưa có quyền xem hồ sơ kỹ thuật.</AlertDescription></Alert>}
            </Suspense>
          </CauHinhBangDs>
        </TabNguoi>
      </TrangDuLieu>
    </ManV2>
  )
}

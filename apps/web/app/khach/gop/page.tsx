import { Suspense } from 'react'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { coTheVaoCS } from '@/lib/nen-tang/gac-cong'
import { requireStaff } from '@/lib/nen-tang/phien'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { khachDayDu, capKhachNghiTrung, listTabView } from '@/app/actions'
import { KhungChon, sapXepHopLe, soSanh } from '@/bang'
import { apLoc, docTatCa } from '@/bang/locTruong'
import { boDau } from '@/bang/timkiem'
import { BangGopKhach } from '@/components/BangGopKhach'
import { GopKhachManHinh } from '@/components/GopKhachManHinh'
import { ManV2 } from '@/components/khung/ManV2'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { Button } from '@/components/ui/button'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import type { CapNghiTrung } from '@/lib/nghiTrung'
import { KHOA_LOC_GOP, TRUONG_GOP } from './truong-gop'

export const metadata = { title: 'Gộp khách trùng · GWT CSKH' }
export const dynamic = 'force-dynamic'

/** Cột sắp được (⇅) — khoá = id cột `kieu: 'sap'` của BangGopKhach. */
const SAP: Record<string, (c: CapNghiTrung) => string | number> = {
  gop: (c) => c.gop.full_name,
  do_chac: (c) => (c.do_chac === 'cao' ? 0 : 1),
}

/**
 * Gộp khách trùng — hai tầng (CEO 11/12 "giữ 4 màn riêng", dựng theo khuôn bảng):
 *  · không tham số → bảng cặp nghi trùng (khuôn Ticket F), nút "Gộp thủ công";
 *  · `?giu=` / `?gop=` (từ bảng, từ nút trong hồ sơ khách) hoặc `?chon=1` (gộp thủ công) → trang so sánh hai hồ sơ rồi gộp.
 */
export default async function GopKhachPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await requireStaff()
  if (!(await coTheVaoCS())) redirect('/work')
  const sp = await searchParams
  const { giu, gop, chon, q = '', cot, chieu } = sp

  if (giu || gop || chon) {
    const [kGiu, kGop] = await Promise.all([
      giu ? khachDayDu(giu) : Promise.resolve(null),
      gop ? khachDayDu(gop) : Promise.resolve(null),
    ])
    return (
      <ManV2>
        {/* Cùng khung TRANG CHI TIẾT với khách / ticket (CEO 14/12 "UI lệch so với các màn khác"): đường dẫn trên thanh dính
            đỉnh, tiêu đề cách đỉnh 120, cột nội dung 896. */}
        <KhungTrangChiTiet ve={{ nhan: 'Gộp khách trùng', href: '/khach/gop' }} nhanDs="cặp gộp" hienTai="So sánh hai hồ sơ">
          {/* Tiêu đề (tên khách đang gộp) dựng trong GopKhachManHinh — đổi cặp ngay trên trang thì tiêu đề đổi theo.
              `key` theo cặp id: đổi cặp trong CÙNG route thì React giữ component cũ, state khởi tạo từ props không chạy lại. */}
          <GopKhachManHinh key={`${giu ?? ''}-${gop ?? ''}`} giuBanDau={kGiu} gopBanDau={kGop} />
        </KhungTrangChiTiet>
      </ManV2>
    )
  }

  const [cap, tabRieng, quyen] = await Promise.all([
    capKhachNghiTrung(),
    listTabView('gop_khach_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  // Chưa bấm ⇅ → giữ thứ tự của capNghiTrung (trùng tên trước); bấm mới sắp lại.
  const sapXep = sapXepHopLe(cot, chieu, Object.keys(SAP), { cot: 'do_chac', tang: true })
  const tu = boDau(q).toLowerCase().trim()
  const timDuoc = tu ? cap.filter((c) => boDau(`${c.giu.full_name} ${c.gop.full_name}`).toLowerCase().includes(tu)) : cap
  const loc = apLoc(timDuoc, docTatCa(sp, TRUONG_GOP), [{ id: 'do_chac', kieu: 'chon', lay: (c) => c.do_chac }])
  const hien = cot ? [...loc].sort(soSanh(SAP[sapXep.cot], sapXep.tang)) : loc

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={Object.fromEntries(KHOA_LOC_GOP.map((k) => [k, sp[k]]))}>
            <Suspense>
              <BangGopKhach
                rows={hien}
                sapXep={sapXep}
                tabRieng={tabRieng}
                quyenTabChung={quyen.viewChung}
                nutChinh={<Button asChild><Link href="/khach/gop?chon=1">Gộp thủ công</Link></Button>}
              />
            </Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

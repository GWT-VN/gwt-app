import Link from 'next/link'
import { Suspense } from 'react'
import { listTabView } from '@/app/actions'
import { sapXepHopLe, soSanh } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { BangDungSan } from '@/components/BangDungSan'
import { ManV2 } from '@/components/khung/ManV2'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import type { CotBang } from '@/components/ui/use-cot-bang'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { dinhDangSo } from '@/lib/dinh-dang-so'
import { coTheVaoCS } from '@/lib/nen-tang/gac-cong'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { chanKeToan, goi, thu, type KyHoaDon } from './_gac'
import { NutNhapKy } from './_nhap'
import { TrangThaiKy } from './_ui'
import { TAB_KY, TRANG_THAI_KY, TRUONG_KY, tenKy } from './truong-ke-toan'

export const metadata = { title: 'Kỳ hoá đơn · GWT Kế toán' }
export const dynamic = 'force-dynamic'

const COT: CotBang[] = [
  { id: 'ky', ten: 'Tháng', kieu: 'sap', khoa: true, chinh: true, nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' } },
  { id: 'tt', ten: 'Trạng thái', kieu: 'thuong' },
  { id: 'can_xem', ten: 'Cần xem', kieu: 'sap', nghia: { tang: 'Ít trước', giam: 'Nhiều trước' } },
  { id: 'vao', ten: 'Mua vào', kieu: 'thuong' },
  { id: 'ra', ten: 'Bán ra', kieu: 'thuong' },
  { id: 'cap_nhat', ten: 'Cập nhật', kieu: 'thuong' },
]
const DU_LIEU: TruongDuLieu<KyHoaDon>[] = [{ id: 'tt', kieu: 'chon', lay: (k) => k.status }]
const SAP: Record<string, (k: KyHoaDon) => string | number> = { ky: (k) => k.ky, can_xem: (k) => k.so_canh_bao }

/** Kỳ hoá đơn: mỗi tháng một dòng. Nhập thư mục kế toán gửi → mở kỳ để xem lại mã → tải Excel gửi lại. */
export default async function KyHoaDonPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await chanKeToan()
  const sp = await searchParams
  // Tab riêng lưu qua action của khu CSKH; người chỉ làm kế toán không lưu được nên không hiện nút thêm tab.
  const luuTab = await coTheVaoCS()
  const [r, tabRieng, quyen] = await Promise.all([
    thu(async () => ({ ky: await goi<KyHoaDon[]>('ky_list') })),
    luuTab ? listTabView('ke_toan_ky_tab') : [],
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: 'ky', tang: false })
  const ds = apLoc(r.ok ? r.ky : [], docTatCa(sp, TRUONG_KY), DU_LIEU).sort(soSanh(SAP[sapXep.cot], sapXep.tang))

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <Suspense>
            <BangDungSan
              tieuDe="Kỳ hoá đơn"
              nhan="kỳ"
              bang="ke_toan_ky_tab"
              tabCoDinh={TAB_KY}
              tabRieng={tabRieng}
              quyenTabChung={quyen.viewChung}
              themTab={luuTab}
              viDuTen="VD: Kỳ chưa gửi"
              khu="Kế toán"
              truong={TRUONG_KY.map((x) => ({ ...x, tuyChon: TRANG_THAI_KY }))}
              cot={COT}
              dienThoai={{ tren: 'ky', duoi: 'tt', duoiPhai: 'can_xem' }}
              tong={ds.length}
              nutChinh={<NutNhapKy />}
              sapXep={sapXep}
              rong={r.ok ? undefined : { tieuDe: 'Chưa tải được danh sách kỳ', moTa: r.error, kieu: 'loi' }}
              dong={ds.map((k) => ({
                khoa: k.ky,
                href: `/ke-toan/hoa-don/${k.ky}`,
                o: {
                  ky: <Link href={`/ke-toan/hoa-don/${k.ky}`} className="hover:underline">{tenKy(k.ky)}</Link>,
                  tt: <TrangThaiKy status={k.status} suaThem={k.edits_after_sent} />,
                  can_xem: k.so_canh_bao ? `${dinhDangSo(k.so_canh_bao)} dòng` : null,
                  vao: `${dinhDangSo(k.so_dong_vao)} dòng`,
                  ra: `${dinhDangSo(k.so_dong_ra)} dòng`,
                  cap_nhat: <span className="text-muted-foreground">{hienNgay(k.cap_nhat, 'gio')}</span>,
                },
              }))}
            />
          </Suspense>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

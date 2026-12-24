import { apLoc, docTatCa } from '@/bang/locTruong'
import { TRUONG_DOI_TAC } from '../../truong-sales'
import { Suspense } from 'react'
import Link from 'next/link'
import { listTabView } from '@/app/actions'
import { boDau, KhungChon, sapXepHopLe, soSanh } from '@/bang'
import { ManV2 } from '@/components/khung/ManV2'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { Button } from '@/components/ui/button'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { catTrang } from '../../_trang'
import { quyenCtkm } from '../../ctkm/actions'
import { danhSachDoiTac, lichSuBac, type DoiTac } from '../actions'
import { BangDoiTac } from './BangDoiTac'

export const metadata = { title: 'Đối tác đại lý · GWT Sales' }
export const dynamic = 'force-dynamic'

const THU_BAC = { NPP: 1, DAI_LY: 2, GIOI_THIEU: 3 } as const
const SAP: Record<string, (d: DoiTac) => string | number> = {
  ten: (d) => d.ten ?? d.customer_code,
  ma: (d) => d.customer_code,
  bac: (d) => THU_BAC[d.bac],
  tu: (d) => d.hieu_luc_tu,
}

// Đối tác đại lý — khuôn bảng F như Chính sách giá (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md).
export default async function DoiTacPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const [ds, lichSu, quyen, tabRieng, q] = await Promise.all([
    danhSachDoiTac(),
    lichSuBac(),
    quyenCtkm(),
    listTabView('sales_doi_tac_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  const s = boDau((sp.q ?? '').trim())
  const khop = s ? ds.filter((d) => boDau(d.customer_code).includes(s) || boDau(d.ten ?? '').includes(s)) : ds
  const loc = apLoc(khop, docTatCa(sp, TRUONG_DOI_TAC), [{ id: 'bac', kieu: 'chon', lay: (d) => d.bac }])
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: 'ten', tang: true })
  const trang = Math.max(1, Number(sp.trang) || 1)
  const { rows, tong, soTrang } = catTrang([...loc].sort(soSanh(SAP[sapXep.cot], sapXep.tang)), trang)

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={rows.map((d) => d.id)} tong={tong} bat={false} thamSo={{}}>
            <Suspense>
              <BangDoiTac
                rows={rows}
                tong={tong}
                trang={trang}
                soTrang={soTrang}
                sapXep={sapXep}
                tabRieng={tabRieng}
                quyenTabChung={q.viewChung}
                lichSu={lichSu}
                coQuyenSoan={quyen.soan}
                lienKet={
                  <>
                    <Button variant="outline" asChild>
                      <Link href="/sales/gia">Bảng giá niêm yết</Link>
                    </Button>
                    <Button variant="outline" asChild>
                      <Link href="/sales/gia/chinh-sach">Chính sách giá</Link>
                    </Button>
                  </>
                }
              />
            </Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

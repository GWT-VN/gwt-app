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
import { chinhSachGia, lichSuChinhSach, type DongChinhSach } from '../actions'
import { BangChinhSach } from '../BangChinhSach'

export const metadata = { title: 'Chính sách giá đại lý · GWT Sales' }
export const dynamic = 'force-dynamic'

const SAP: Record<string, (d: DongChinhSach) => string | number> = { ten: (d) => d.ten, ma: (d) => d.ma, niem_yet: (d) => d.niem_yet }

// Chính sách giá đại lý (ma trận 3 bậc) — khuôn bảng F như Bảng giá niêm yết (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md).
export default async function ChinhSachPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const [ds, lichSu, quyen, tabRieng, q] = await Promise.all([
    chinhSachGia(),
    lichSuChinhSach(),
    quyenCtkm(),
    listTabView('sales_chinh_sach_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  const s = boDau((sp.q ?? '').trim())
  const khop = s ? ds.filter((d) => boDau(d.ma).includes(s) || boDau(d.ten).includes(s)) : ds
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: 'ten', tang: true })
  const trang = Math.max(1, Number(sp.trang) || 1)
  const { rows, tong, soTrang } = catTrang([...khop].sort(soSanh(SAP[sapXep.cot], sapXep.tang)), trang)

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={rows.map((d) => d.ma)} tong={tong} bat={quyen.soan} thamSo={{}}>
            <Suspense>
              <BangChinhSach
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
                      <Link href="/sales/gia/doi-tac">Đối tác đại lý</Link>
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

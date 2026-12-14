import { Suspense } from 'react'
import { listKenh, listTabView, type Kenh } from '@/app/actions'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { KhungChon, sapXepHopLe, soSanh } from '@/bang'
import { apLoc, docTatCa } from '@/bang/locTruong'
import { boDau } from '@/bang/timkiem'
import { DanhMucKenh } from '@/components/DanhMucKenh'
import { ManV2 } from '@/components/khung/ManV2'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { KHOA_LOC_DM_KENH, TRUONG_DM_KENH } from './truong-dm-kenh'

/** Cột sắp được (⇅) — khoá = id cột `kieu: 'sap'` của DanhMucKenh. */
const SAP: Record<string, (k: Kenh) => string | number> = {
  ten: (k) => k.channel_l2 ?? '',
  l1: (k) => k.channel_l1,
  so_khach: (k) => k.so_khach ?? 0,
}

// Danh mục Kênh / đối tác — khuôn bảng Ticket F. Tìm / Lọc ▸ Nhóm kênh / ⇅ trong bộ nhớ (vài chục kênh, tải trọn).
export default async function KenhPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const sp = await searchParams
  const { q = '', cot, chieu } = sp
  const [kenh, tabRieng, quyen] = await Promise.all([
    listKenh(),
    listTabView('dm_kenh_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])

  // Chưa bấm ⇅ → giữ thứ tự server (nhóm → sort_order → tên); bấm mới sắp lại.
  const sapXep = sapXepHopLe(cot, chieu, Object.keys(SAP), { cot: 'l1', tang: true })
  const tu = boDau(q).toLowerCase().trim()
  const timDuoc = tu ? kenh.filter((k) => boDau(`${k.channel_l1} ${k.channel_l2 ?? ''}`).toLowerCase().includes(tu)) : kenh
  const loc = apLoc(timDuoc, docTatCa(sp, TRUONG_DM_KENH), [{ id: 'l1', kieu: 'chon', lay: (k) => k.channel_l1 }])
  const hien = cot ? [...loc].sort(soSanh(SAP[sapXep.cot], sapXep.tang)) : loc
  const nhomKenh = [...new Set(kenh.map((k) => k.channel_l1))].map((g) => ({ giaTri: g, nhan: g }))

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={Object.fromEntries(KHOA_LOC_DM_KENH.map((k) => [k, sp[k]]))}>
            <Suspense>
              <DanhMucKenh rows={hien} sapXep={sapXep} tabRieng={tabRieng} quyenTabChung={quyen.viewChung} nhomKenh={nhomKenh} />
            </Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

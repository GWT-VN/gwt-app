import { Suspense } from 'react'
import { listKhachChoDuyet, listTabView, listYeuCauExport, listYeuCauThayDoi } from '@/app/actions'
import { boDau, KhungChon, ThanhDaChon } from '@/bang'
import { DuyetExportList, DuyetHangLoat, DuyetKhachList, DuyetList } from '@/components/DuyetList'
import { ManV2 } from '@/components/khung/ManV2'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { chanNeuThieuQuyen, hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { TAB_DUYET, tomTat } from './truong-duyet'

const khop = (q: string, ...chu: (string | null | undefined)[]) => !q || boDau(chu.join(' ')).toLowerCase().includes(q)

// Chờ duyệt — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md). Ba hàng chờ (trước là ba khối xếp chồng) thành
// ba TAB cố định `hang` — mỗi tab một bảng khác cột, chỉ tải dữ liệu của tab đang xem. Hàng chờ thiếu quyền → ẩn tab đó.
export default async function DuyetPage({ searchParams }: { searchParams: Promise<{ q?: string; hang?: string }> }) {
  await chanNeuThieuQuyen('cs.yeu_cau.xem', 'QUANLY')
  const sp = await searchParams
  // Trang gác bằng cs.yeu_cau.xem, nhưng khách chờ duyệt đòi cs.khach.duyet_cho và yêu cầu xuất đòi cs.khach.duyet_xuat —
  // quyền khác nhau. Gọi vô điều kiện thì ai thiếu quyền kia bị đá khỏi trang (hai hàm list tự chặn).
  const [quyen, tabRieng] = await Promise.all([
    hoiQuyen({
      khach: ['cs.khach.duyet_cho', 'QUANLY'],
      xuat: ['cs.khach.duyet_xuat', 'QUANLY'],
      viewChung: ['he_thong.view_chung', 'QUANLY'],
    }),
    listTabView('duyet_tab'),
  ])
  const hang = sp.hang === 'khach' && quyen.khach ? 'khach' : sp.hang === 'xuat' && quyen.xuat ? 'xuat' : ''
  const q = boDau((sp.q ?? '').trim()).toLowerCase()
  const tab = {
    coDinh: TAB_DUYET.filter((t) => (t.v !== 'khach' || quyen.khach) && (t.v !== 'xuat' || quyen.xuat)),
    rieng: tabRieng,
    quyenChung: quyen.viewChung,
  }

  let bang
  let khoaTrang: string[] = []
  if (hang === 'khach') {
    const ds = (await listKhachChoDuyet()).filter((k) => khop(q, k.full_name, k.primary_phone))
    bang = <DuyetKhachList key="khach" items={ds} tab={tab} />
  } else if (hang === 'xuat') {
    const ds = (await listYeuCauExport()).filter((y) => khop(q, y.nguoi_gui, y.tieu_chi?.q == null ? null : String(y.tieu_chi.q)))
    bang = <DuyetExportList key="xuat" items={ds} tab={tab} />
  } else {
    const ds = (await listYeuCauThayDoi()).filter((y) => khop(q, tomTat(y), y.ly_do, y.nguoi_gui))
    khoaTrang = ds.map((y) => y.id)
    bang = (
      <DuyetList
        key="sua-xoa"
        items={ds}
        tab={tab}
        choChon
        thanhDaChon={<ThanhDaChon nhan="yêu cầu"><DuyetHangLoat /></ThanhDaChon>}
      />
    )
  }

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          {/* Chọn nhiều chỉ ở tab Sửa / xoá (duyệt hàng loạt có từ màn cũ); đổi tab / từ khoá = bỏ lựa chọn. */}
          <KhungChon khoaTrang={khoaTrang} tong={khoaTrang.length} bat={hang === ''} thamSo={{ q: sp.q ?? '', hang }}>
            <Suspense>{bang}</Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

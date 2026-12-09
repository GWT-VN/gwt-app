import { Suspense } from 'react'
import {
  listKhachChoDuyet, listTabView, listYeuCauExport, listYeuCauThayDoi, type KhachTom, type YeuCauExport, type YeuCauThayDoi,
} from '@/app/actions'
import { soSanh } from '@/app/sales/_trang'
import { boDau, KhungChon, sapXepHopLe, ThanhDaChon } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { DuyetExportList, DuyetHangLoat, DuyetKhachList, DuyetList } from '@/components/DuyetList'
import { ManV2 } from '@/components/khung/ManV2'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { chanNeuThieuQuyen, hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { KHOA_LOC_DUYET, NHAN_BANG, NHAN_LOAI, TAB_DUYET, tomTat, TRUONG_DUYET_SUA, TRUONG_DUYET_XUAT } from './truong-duyet'

const khop = (q: string, ...chu: (string | null | undefined)[]) => !q || boDau(chu.join(' ')).toLowerCase().includes(q)

/** Giá trị Lọc ▸ trường lấy từ dữ liệu CHƯA lọc (docs/CHUAN-FILTER.md); `nhan` = tên hiện ở cột. */
const tuyChon = (ds: (string | null | undefined)[], nhan: (g: string) => string = (g) => g) =>
  [...new Set(ds.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'vi')).map((g) => ({ giaTri: g, nhan: nhan(g) }))

// Lọc ▸ trường + ⇅ (khuôn F) áp ở đây trong bộ nhớ — mỗi hàng chờ tải trọn.
const LOC_SUA: TruongDuLieu<YeuCauThayDoi>[] = [
  { id: 'loai', kieu: 'chon', lay: (y) => y.loai },
  { id: 'doi_tuong', kieu: 'chon', lay: (y) => y.doi_tuong },
  { id: 'nguoi_gui', kieu: 'chon', lay: (y) => y.nguoi_gui },
  { id: 'luc', kieu: 'ngay', lay: (y) => y.created_at },
]
const LOC_XUAT: TruongDuLieu<YeuCauExport>[] = [
  { id: 'nguoi_gui', kieu: 'chon', lay: (y) => y.nguoi_gui },
  { id: 'luc', kieu: 'ngay', lay: (y) => y.created_at },
]
const SAP_YEU_CAU: Record<string, (y: { nguoi_gui: string | null; created_at: string }) => string | null> = {
  nguoi_gui: (y) => y.nguoi_gui, luc: (y) => y.created_at,
}
const SAP_KHACH: Record<string, (k: KhachTom) => string | null> = { full_name: (k) => k.full_name }

// Chờ duyệt — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md). Ba hàng chờ (trước là ba khối xếp chồng) thành
// ba TAB cố định `hang` — mỗi tab một bảng khác cột, chỉ tải dữ liệu của tab đang xem. Hàng chờ thiếu quyền → ẩn tab đó.
export default async function DuyetPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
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
    // Mặc định = thứ tự server (mới gửi trước, không có cột ngày) → `cot: ''` = chưa sắp theo cột nào.
    const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP_KHACH), { cot: '', tang: true })
    const ds = (await listKhachChoDuyet()).filter((k) => khop(q, k.full_name, k.primary_phone))
    if (SAP_KHACH[sapXep.cot]) ds.sort(soSanh(SAP_KHACH[sapXep.cot], sapXep.tang))
    bang = <DuyetKhachList key="khach" items={ds} tab={tab} sapXep={sapXep} />
  } else if (hang === 'xuat') {
    const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP_YEU_CAU), { cot: 'luc', tang: false })
    const tatCa = await listYeuCauExport()
    const ds = [...apLoc(tatCa.filter((y) => khop(q, y.nguoi_gui, y.tieu_chi?.q == null ? null : String(y.tieu_chi.q))), docTatCa(sp, TRUONG_DUYET_XUAT), LOC_XUAT)]
      .sort(soSanh(SAP_YEU_CAU[sapXep.cot], sapXep.tang))
    bang = (
      <DuyetExportList key="xuat" items={ds} tab={tab} sapXep={sapXep} tuyChonLoc={{ nguoi_gui: tuyChon(tatCa.map((y) => y.nguoi_gui)) }} />
    )
  } else {
    const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP_YEU_CAU), { cot: 'luc', tang: false })
    const tatCa = await listYeuCauThayDoi()
    const ds = [...apLoc(tatCa.filter((y) => khop(q, tomTat(y), y.ly_do, y.nguoi_gui)), docTatCa(sp, TRUONG_DUYET_SUA), LOC_SUA)]
      .sort(soSanh(SAP_YEU_CAU[sapXep.cot], sapXep.tang))
    khoaTrang = ds.map((y) => y.id)
    bang = (
      <DuyetList
        key="sua-xoa"
        items={ds}
        tab={tab}
        sapXep={sapXep}
        tuyChonLoc={{
          loai: tuyChon(tatCa.map((y) => y.loai), (g) => NHAN_LOAI[g] ?? g),
          doi_tuong: tuyChon(tatCa.map((y) => y.doi_tuong), (g) => NHAN_BANG[g] ?? g),
          nguoi_gui: tuyChon(tatCa.map((y) => y.nguoi_gui)),
        }}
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
          <KhungChon
            khoaTrang={khoaTrang}
            tong={khoaTrang.length}
            bat={hang === ''}
            thamSo={{ ...Object.fromEntries(KHOA_LOC_DUYET.map((k) => [k, sp[k]])), hang }}
          >
            <Suspense>{bang}</Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

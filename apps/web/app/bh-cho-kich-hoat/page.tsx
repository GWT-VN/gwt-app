import { Suspense } from 'react'
import { bhChoKichHoat, listTabView } from '@/app/actions'
import { BHChoKichHoatList, BangBHChoSerial } from '@/components/BHChoKichHoatList'
import { dsMayChoSerial } from '@/app/may/chua-serial-actions'
import { docAnToan } from '@/lib/loi/anToan'
import { MOI_TRANG } from '@/lib/danhSach'
import { maMayNgan } from '@/lib/may/ten-ngan'
import { boDau } from '@/bang/timkiem'
import { KhungChon, sapXepHopLe, soSanh } from '@/bang'
import { apLoc, docTatCa } from '@/bang/locTruong'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { KHOA_LOC_BH, TRUONG_BH, TRUONG_BH_SERIAL } from './truong-bh'

const GIOI_HAN = 500

/** Giá trị Lọc ▸ "Máy" lấy từ dữ liệu CHƯA lọc (docs/CHUAN-FILTER.md) — không co lại theo chính bộ lọc. */
const tuyChon = (ds: (string | null | undefined)[]) =>
  [...new Set(ds.filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'vi')).map((g) => ({ giaTri: g, nhan: g }))

// Máy đã bán hoặc đã lắp mà bảo hành chưa kích hoạt — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md).
// Kích hoạt xong dòng tự biến mất khỏi bảng. Lọc ▸ trường + ⇅ áp ở đây trong bộ nhớ (≤ GIOI_HAN dòng đã tải).
export default async function BHChoKichHoatPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const sp = await searchParams
  const { q = '', nguon = '' } = sp
  const choSerialTab = nguon === 'cho_serial'
  // Khuôn F 27/11: tab không số đếm → bỏ lượt đếm bhChoKichHoatDem và chỉ tải máy chờ serial ở đúng tab của nó (trước
  // tải ở mọi tab để đếm) — tiết kiệm egress; bộ đếm là PhanTrang dưới bảng.
  const [tatCa, { data: choSerial }, tabRieng, quyen] = await Promise.all([
    choSerialTab ? Promise.resolve([]) : bhChoKichHoat(q, nguon || undefined, GIOI_HAN),
    choSerialTab ? docAnToan('dsMayChoSerial', () => dsMayChoSerial(), []) : { data: [] },
    listTabView('bh_cho_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  const chung = { tabRieng, quyenTabChung: quyen.viewChung }
  // Cắt trang sau lọc + sắp: vẽ hết ~390 dòng là trang 5 MB, vượt giới hạn CPU của Cloudflare (Error 1102).
  const cat = <T,>(ds: T[]) => {
    const soTrang = Math.max(1, Math.ceil(ds.length / MOI_TRANG))
    const trang = Math.min(soTrang, Math.max(1, Math.trunc(Number(sp.trang)) || 1))
    return { items: ds.slice((trang - 1) * MOI_TRANG, trang * MOI_TRANG), tong: ds.length, trang, soTrang }
  }
  const thamSo = Object.fromEntries(KHOA_LOC_BH.map((k) => [k, sp[k]]))

  let bang
  if (choSerialTab) {
    const k = boDau(q).toLowerCase()
    const timThay = k
      ? choSerial.filter((m) => boDau([m.serial, m.internal_code, m.parent_serial, m.ten_khach].join(' ')).toLowerCase().includes(k))
      : choSerial
    const SAP: Record<string, (m: (typeof choSerial)[number]) => string | null> = {
      khach: (m) => m.ten_khach, install_date: (m) => m.install_date,
    }
    const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: 'install_date', tang: false })
    const rows = [...apLoc(timThay, docTatCa(sp, TRUONG_BH_SERIAL), [
      { id: 'may', kieu: 'chon', lay: (m) => m.internal_code },
      { id: 'ngay', kieu: 'ngay', lay: (m) => m.install_date },
    ])].sort(soSanh(SAP[sapXep.cot], sapXep.tang))
    bang = (
      <BangBHChoSerial key="serial" {...cat(rows)} sapXep={sapXep} tuyChonLoc={{ may: tuyChon(timThay.map((m) => m.internal_code)) }} {...chung} />
    )
  } else {
    const ngay = (r: (typeof tatCa)[number]) => (r.serial ? r.ngay_lap : r.ngay_dat_hang)
    const may = (r: (typeof tatCa)[number]) => maMayNgan({ product_name: r.ten_noi_bo, internal_code: null })
    const SAP: Record<string, (r: (typeof tatCa)[number]) => string | null> = { khach: (r) => r.ten_khach, ngay }
    const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: 'ngay', tang: false })
    const rows = [...apLoc(tatCa, docTatCa(sp, TRUONG_BH), [
      { id: 'may', kieu: 'chon', lay: may },
      { id: 'ngay', kieu: 'ngay', lay: ngay },
    ])].sort(soSanh(SAP[sapXep.cot], sapXep.tang))
    bang = (
      <BHChoKichHoatList
        key="cho"
        {...cat(rows)}
        // Cắt ở DB (GIOI_HAN) tính trên số đã tải, không phải số còn sau lọc.
        catBot={tatCa.length >= GIOI_HAN ? GIOI_HAN : undefined}
        sapXep={sapXep}
        tuyChonLoc={{ may: tuyChon(tatCa.map(may)) }}
        {...chung}
      />
    )
  }

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={thamSo}>
            {/* key: hai bảng khác cột — đổi tab là dựng lại trạng thái cột. */}
            <Suspense>{bang}</Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

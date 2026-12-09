import { Suspense } from 'react'
import { KhungChon } from '@/bang'
import { kenhChon, listTabView, type NhomKenh } from '@/app/actions'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { TINH_VN } from '@/lib/tinh'
import { BangSoatKenh } from '@/components/BangSoatKenh'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { soatKenh } from './loc-kenh'
import { KHOA_LOC_KENH, TRUONG_KENH } from './truong-kenh'

/**
 * Soát KÊNH của khách CSKH — CEO yêu cầu 31/08/2026.
 *
 * Nguyên văn: *"Gửi lại tôi danh sách để tôi kiểm tra chứ mở từng người 113 người bao giờ mới
 * xong. Chia ra gồm 113 máy điền, 74 người điền và 240 trống thành 3 tab cho tôi xem."*
 *
 * Ba tab đúng ba mức tin cậy khác nhau, nên phải tách chứ không gộp một bảng có cột "nguồn":
 *  · **máy điền** — hệ suy ra, CẦN NGƯỜI DUYỆT. Đây là nhóm đáng soát nhất.
 *  · **người điền** — đã có người xác nhận, chỉ xem lại khi nghi ngờ.
 *  · **còn trống** — chưa ai điền, cần điền.
 * Khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md): ba nhóm là tab cố định (app/khach/kenh/truong-kenh.ts).
 */
const MO_TA: Record<NhomKenh, string> = {
  may: 'Hệ tự suy từ đơn/khách — cần anh duyệt',
  nguoi: 'Đã có người xác nhận',
  trong: 'Chưa có kênh',
}

export default async function SoatKenhPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const sp = await searchParams
  const { nhom: nhomRaw, q = '', trang: trangRaw, cot, chieu } = sp
  const nhom: NhomKenh = nhomRaw === 'nguoi' || nhomRaw === 'trong' ? nhomRaw : 'may'
  const trang = Math.max(1, Number(trangRaw) || 1)
  // `dem` (3 lượt count head của soatKenhKhach) không còn hiện — tab không số đếm (khuôn F 27/11).
  // Tìm / Lọc ▸ trường / ⇅ / trang: lọc ở DB (./loc-kenh.ts).
  const [{ rows, tong, soTrang, sapXep }, kenh, tabRieng, quyen] = await Promise.all([
    soatKenh(nhom, q, { trang, cot, chieu, loc: Object.fromEntries(TRUONG_KENH.map((x) => [x.id, sp[x.id]])) }),
    kenhChon(),
    listTabView('kenh_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{ ...Object.fromEntries(KHOA_LOC_KENH.map((k) => [k, sp[k]])), nhom }}>
            <Suspense>
              <BangSoatKenh
                rows={rows}
                tong={tong}
                trang={trang}
                soTrang={soTrang}
                sapXep={sapXep}
                tuyChonLoc={{
                  kenh: kenh.map((k) => ({ giaTri: String(k.id), nhan: [k.channel_l1, k.channel_l2].filter(Boolean).join(' › ') })),
                  tinh: TINH_VN.map((t) => ({ giaTri: t, nhan: t })),
                }}
                kenh={kenh}
                tabRieng={tabRieng}
                quyenTabChung={quyen.viewChung}
                moTaNhom={MO_TA[nhom]}
              />
            </Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

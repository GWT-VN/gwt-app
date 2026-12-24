import { Suspense } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import {
  listKhachHang, khoaTatCaKhachHang, exportCuaToi, listTabView, kenhChon, tuyChonKhach, khachNghiTrungTheoGop,
} from '@/app/actions'
import { ExportKhachButton } from '@/components/ExportKhachButton'
import { ThaoTacHangLoat } from '@/components/ThaoTacHangLoat'
import { BangKhach } from '@/components/BangKhach'
import { TaoKhachButton } from '@/components/TaoKhachButton'
import { SUA_HL_KHACH } from '@/lib/danhSach'
import { KhungChon, ThanhDaChon } from '@/bang'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { TRUONG_KHACH } from './truong-khach'
import { MAY_KHACH_DEMO, TICKET_DEMO } from '@/lib/ticket/demo'

/** DEV: khách ảo đầu bảng (CEO 02/12 "để một khách ảo ngay ở đầu bảng KH để tôi click xem") — mở /khach/DEMO-KH-1 (dữ liệu mẫu, không đụng DB). */
function khachAo() {
  const t = TICKET_DEMO.find((x) => x.customer_id === 'DEMO-KH-1')
  if (!t) return []
  return [
    {
      id: 'DEMO-KH-1',
      full_name: `${t.customer_name ?? 'Khách demo'} (khách ảo)`,
      primary_phone: t.primary_phone,
      address: null,
      province: t.province,
      source: 'Facebook',
      notes: null,
      machines: (MAY_KHACH_DEMO['DEMO-KH-1'] ?? []).length,
      ma_kh: 'DEMO-KH-1',
      customer_code: null,
      channel_id: null,
      channel_tu_dong: null,
    },
  ]
}

// Danh sách khách CSKH — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md).
export default async function KhachHangPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const sp = await searchParams
  const { q = '', trang: trangRaw, cot, chieu, thieu_sdt, kenh_tu_dong, can_don, nghi_trung } = sp
  const loc = Object.fromEntries(TRUONG_KHACH.map((x) => [x.id, sp[x.id]]))
  const trang = Math.max(1, Number(trangRaw) || 1)
  // Tab "Nghi trùng": mỗi cặp một dòng = hồ sơ sẽ bị gộp; cột "Trùng với" + nút "So sánh" đọc cặp từ đây.
  const capTrung = nghi_trung === '1' ? await khachNghiTrungTheoGop() : undefined
  // Không đếm cho tab (khuôn F — bộ đếm duy nhất là phân trang dưới bảng, `tong` của listKhachHang).
  const [{ rows, tong, soTrang, sapXep }, quyen, exportDuyet, tabRieng, kenh, tuyChon] =
    await Promise.all([
      listKhachHang(q, {
        trang, cot, chieu, loc, thieuSdt: thieu_sdt === '1', kenhTuDong: kenh_tu_dong === '1', canDon: can_don === '1',
        chiId: capTrung && Object.keys(capTrung),
      }),
      hoiQuyen({
        hangLoat: ['cs.hang_loat.cap_nhat', 'QUANLY'],
        xoaHangLoat: ['cs.khach.xoa_hang_loat', 'ADMIN'],
        viewChung: ['he_thong.view_chung', 'QUANLY'],
      }),
      exportCuaToi(),
      listTabView('khach_tab'),
      kenhChon(),
      tuyChonKhach(),
    ])

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon
            khoaTrang={rows.map((c) => c.id)}
            tong={tong}
            bat={quyen.hangLoat}
            thamSo={{ q, cot, chieu, thieu_sdt, kenh_tu_dong, can_don, nghi_trung, ...loc }}
            layTatCaKhoa={khoaTatCaKhachHang}
          >
            <Suspense>
              <BangKhach
                rows={process.env.NODE_ENV !== 'production' && trang === 1 && !q && !sp.view && !Object.values(loc).some(Boolean) ? [...khachAo(), ...rows] : rows}
                tong={tong}
                trang={trang}
                soTrang={soTrang}
                sapXep={sapXep}
                choChon={quyen.hangLoat}
                tabRieng={tabRieng}
                quyenTabChung={quyen.viewChung}
                tuyChonLoc={tuyChon}
                kenh={kenh}
                capTrung={capTrung}
                taoKhach={
                  nghi_trung === '1' ? (
                    <>
                      <Button asChild variant="secondary"><Link href="/khach/gop?chon=1">Gộp thủ công</Link></Button>
                      <TaoKhachButton kenh={kenh} />
                    </>
                  ) : <TaoKhachButton kenh={kenh} />
                }
                xuatExcel={<ExportKhachButton q={q} daDuyet={exportDuyet} />}
                thanhDaChon={
                  <ThanhDaChon nhan="khách">
                    <ThaoTacHangLoat bang="cs_customers" truong={SUA_HL_KHACH} choPhepXoa={quyen.xoaHangLoat} />
                  </ThanhDaChon>
                }
              />
            </Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

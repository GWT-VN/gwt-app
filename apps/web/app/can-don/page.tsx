import { Suspense } from 'react'
import Link from 'next/link'
import { boComboThieuCon, listTabView, listToFix, ticketThieuData } from '@/app/actions'
import { boDau, KhungChon } from '@/bang'
import { BangBoThieuCon, BangTicketThieu } from '@/components/BangCanDon'
import { ManV2 } from '@/components/khung/ManV2'
import { Button } from '@/components/ui/button'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'

const GIOI_HAN_TICKET = 300
const khop = (q: string, ...chu: (string | null | undefined)[]) => !q || boDau(chu.join(' ')).toLowerCase().includes(q)

// Data cần dọn — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md). Hai danh sách cũ thành hai tab `hang` (chỉ
// tải dữ liệu của tab đang xem); khách cần dọn đã có màn riêng /khach → giữ lối sang ở ghi chú dưới bảng.
export default async function CanDonPage({ searchParams }: { searchParams: Promise<{ q?: string; hang?: string }> }) {
  const sp = await searchParams
  const bo = sp.hang === 'bo'
  const q = boDau((sp.q ?? '').trim()).toLowerCase()
  const [tickets, boThieu, khach, tabRieng, quyen] = await Promise.all([
    bo ? Promise.resolve([]) : ticketThieuData(GIOI_HAN_TICKET),
    bo ? boComboThieuCon() : Promise.resolve([]),
    listToFix('', { moiTrang: 1 }),
    listTabView('can_don_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  const chung = {
    tabRieng,
    quyenTabChung: quyen.viewChung,
    ghiChu: (
      <>
        {khach.tong} khách thiếu SĐT / địa chỉ —{' '}
        <Link href="/khach" className="font-medium underline">mở danh sách khách cần dọn</Link>.
      </>
    ),
  }

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{ q: sp.q ?? '', hang: sp.hang ?? '' }}>
            <Suspense>
              {/* key: hai bảng khác cột — đổi tab là dựng lại trạng thái cột. */}
              {bo ? (
                <BangBoThieuCon key="bo" rows={boThieu.filter((b) => khop(q, b.ma_bo, b.combo, b.customer_name))} {...chung} />
              ) : (
                <BangTicketThieu
                  key="ticket"
                  rows={tickets.filter((t) => khop(q, t.ticket_code, t.customer_name, t.source_serial))}
                  nutChinh={<Button asChild><Link href="/tao-ticket">Tạo ticket</Link></Button>}
                  {...chung}
                  ghiChu={<>{tickets.length >= GIOI_HAN_TICKET && `Chỉ hiện ${GIOI_HAN_TICKET} ticket mới nhất. `}{chung.ghiChu}</>}
                />
              )}
            </Suspense>
          </KhungChon>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

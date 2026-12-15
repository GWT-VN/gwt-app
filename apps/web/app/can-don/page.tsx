import { Suspense } from 'react'
import { URL_TAB_KHACH } from '@/app/khach-hang/truong-khach'
import Link from 'next/link'
import { boComboThieuCon, listTabView, listToFix, ticketThieuData, type BoThieuCon, type TicketThieu } from '@/app/actions'
import { boDau, KhungChon, sapXepHopLe, soSanh } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { BangBoThieuCon, BangTicketThieu } from '@/components/BangCanDon'
import { ManV2 } from '@/components/khung/ManV2'
import { Button } from '@/components/ui/button'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { KHOA_LOC_CAN_DON, TRUONG_BO_THIEU, TRUONG_TICKET_THIEU } from './truong-can-don'

const GIOI_HAN_TICKET = 300
const khop = (q: string, ...chu: (string | null | undefined)[]) => !q || boDau(chu.join(' ')).toLowerCase().includes(q)

// Lọc ▸ trường + ⇅ (khuôn F) áp ở đây trong bộ nhớ — hai danh sách đã tải trọn (ticket cắt ở GIOI_HAN_TICKET).
const LOC_TICKET: TruongDuLieu<TicketThieu>[] = [
  { id: 'thieu', kieu: 'chon', lay: (t) => [!t.customer_id ? 'khach' : '', !t.serial ? 'may' : ''].filter(Boolean) },
  { id: 'created_at', kieu: 'ngay', lay: (t) => t.created_at },
]
const SAP_TICKET: Record<string, (t: TicketThieu) => string | null> = { khach: (t) => t.customer_name, created_at: (t) => t.created_at }
const LOC_BO: TruongDuLieu<BoThieuCon>[] = [
  { id: 'combo', kieu: 'chon', lay: (b) => b.combo },
  { id: 'so_con', kieu: 'chon', lay: (b) => String(b.so_con) },
]
const SAP_BO: Record<string, (b: BoThieuCon) => string | number | null> = {
  ma_bo: (b) => b.ma_bo, so_con: (b) => b.so_con, khach: (b) => b.customer_name,
}

// Data cần dọn — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md). Hai danh sách cũ thành hai tab `hang` (chỉ
// tải dữ liệu của tab đang xem); khách cần dọn đã có màn riêng /khach → giữ lối sang ở ghi chú dưới bảng.
export default async function CanDonPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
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
  const sapTicket = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP_TICKET), { cot: 'created_at', tang: false })
  const sapBo = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP_BO), { cot: 'so_con', tang: true })
  const chung = {
    tabRieng,
    quyenTabChung: quyen.viewChung,
    ghiChu: (
      <>
        {khach.tong} khách thiếu SĐT / địa chỉ —{' '}
        <Link href={URL_TAB_KHACH.canDon} className="font-medium underline">mở danh sách khách cần dọn</Link>.
      </>
    ),
  }

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={Object.fromEntries(KHOA_LOC_CAN_DON.map((k) => [k, sp[k]]))}>
            <Suspense>
              {/* key: hai bảng khác cột — đổi tab là dựng lại trạng thái cột. */}
              {bo ? (
                <BangBoThieuCon
                  key="bo"
                  rows={[...apLoc(boThieu.filter((b) => khop(q, b.ma_bo, b.combo, b.customer_name)), docTatCa(sp, TRUONG_BO_THIEU), LOC_BO)]
                    .sort(soSanh(SAP_BO[sapBo.cot], sapBo.tang))}
                  sapXep={sapBo}
                  tuyChonLoc={{
                    // Giá trị lấy từ dữ liệu CHƯA lọc (docs/CHUAN-FILTER.md).
                    combo: [...new Set(boThieu.map((b) => b.combo).filter((x): x is string => !!x))].sort().map((g) => ({ giaTri: g, nhan: g })),
                    so_con: [...new Set(boThieu.map((b) => b.so_con))].sort().map((n) => ({ giaTri: String(n), nhan: `${n}/3 thiết bị` })),
                  }}
                  {...chung}
                />
              ) : (
                <BangTicketThieu
                  key="ticket"
                  rows={[...apLoc(tickets.filter((t) => khop(q, t.ticket_code, t.customer_name, t.source_serial)), docTatCa(sp, TRUONG_TICKET_THIEU), LOC_TICKET)]
                    .sort(soSanh(SAP_TICKET[sapTicket.cot], sapTicket.tang))}
                  sapXep={sapTicket}
                  tuyChonLoc={{ thieu: [{ giaTri: 'khach', nhan: 'Khách' }, { giaTri: 'may', nhan: 'Máy' }] }}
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

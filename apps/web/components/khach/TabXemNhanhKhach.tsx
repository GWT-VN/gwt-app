'use client'

// Tab nội dung của panel Xem nhanh một KHÁCH (danh sách /khach-hang, Duyệt). CEO 08/12: "sideview phải chứa đủ hết nội dung
// của trang chi tiết và các tab" → ĐÚNG bộ tab + nội dung của trang khách (Tổng quan · Máy & ticket · Đơn hàng · Insight),
// cùng component, cùng nguồn (`hoSoDayDu`). Thứ cần khung lớn (chi tiết ticket, chi tiết đơn, sửa thông tin khách) → mở trang khách.
import { useRouter } from 'next/navigation'
import { ChartPieSlice, House, Package, Receipt } from '@phosphor-icons/react/ssr'
import type { HoSoDayDu } from '@/app/khach/[id]/ho-so-day-du'
import type { HoSoKhachSales } from '@/app/sales/khach/ho-so-sales'
import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'
import type { TabXemNhanh } from '@/components/ui/xem-nhanh'
import { ChanDungKhach } from './ChanDungKhach'
import { duongHoSoKhach, MayTicketSales, MayVaTicket, TheThongTinKH, TongQuan } from './HoSoKhach'
import { NhatKyKhach } from './NhatKyKhach'
import { TabDonHang } from './TabDonHang'
import { useHoSoDayDu, useHoSoSales } from './use-ho-so'

/** Tab mở sẵn — như trang khách (không `?tab=` → Tổng quan). */
export const TAB_KHACH_MAC_DINH = 'thong-tin'

const CHAN_DUNG_RONG = { loi: null, sales: null, taoLuc: null }

function DangTai() {
  return (
    <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label="Đang tải hồ sơ khách">
      <Skeleton className="h-24" />
      <Skeleton className="h-40" />
    </div>
  )
}

function KhungHoSo<T>({ hs, children }: { hs: T | null | undefined; children: (hs: T) => React.ReactNode }) {
  if (hs === undefined) return <DangTai />
  if (!hs) return <EmptyState size="sm" tieuDe="Không đọc được hồ sơ" moTa="Mở toàn trang để xem chi tiết khách." />
  return <div className="flex min-w-0 flex-col gap-3 border-none border-current">{children(hs)}</div>
}

const TheoHoSo = ({ id, children }: { id: string; children: (hs: HoSoDayDu) => React.ReactNode }) => (
  <KhungHoSo hs={useHoSoDayDu(id)}>{children}</KhungHoSo>
)

const TheoHoSoSales = ({ ma, children }: { ma: string; children: (hs: HoSoKhachSales) => React.ReactNode }) => (
  <KhungHoSo hs={useHoSoSales(ma)}>{children}</KhungHoSo>
)

/** Bấm ticket → trang khách, tab "Máy & ticket", mở sẵn ticket đó (panel lồng panel thì chật). */
function useMoTicket(id: string) {
  const router = useRouter()
  return (ma?: string) => router.push(duongHoSoKhach(id, ma))
}

function TabTongQuan({ id }: { id: string }) {
  const moTicket = useMoTicket(id)
  return (
    <TheoHoSo id={id}>
      {(hs) => (
        <>
          <TongQuan tickets={hs.tickets} moTicket={moTicket} sua={hs.suaTicket ?? null} xem={null} />
          <NhatKyKhach
            tickets={hs.tickets}
            may={hs.may}
            baoTri={hs.baoTri}
            ghiChu={hs.ghiChu ?? []}
            ghiChuTicket={hs.ghiChuTicket}
            demo={hs.demo}
          />
          {/* Sửa thông tin khách = panel Chỉnh sửa của trang khách → ở đây nút "Mở hồ sơ". */}
          <TheThongTinKH
            khach={hs.khach}
            lienHe={hs.lienHe ?? []}
            diaChiPhu={hs.diaChiPhu ?? []}
            thongTinKhac={hs.thongTinKhac ?? []}
            demo={hs.demo}
            moHoSo={`/khach/${encodeURIComponent(id)}`}
            // Panel bên: segment Cá nhân · Công ty lên đầu thẻ cạnh tiêu đề (CEO 08/12, như panel ticket 07/12); trang khách giữ dưới kẻ.
            segDau
          />
        </>
      )}
    </TheoHoSo>
  )
}

function TabMayTicket({ id }: { id: string }) {
  const moTicket = useMoTicket(id)
  return (
    <TheoHoSo id={id}>
      {(hs) => (
        <MayVaTicket
          khachId={hs.khach.id}
          tickets={hs.tickets}
          dongLoi={hs.dongLoi ?? []}
          may={hs.may}
          baoTri={hs.baoTri}
          loi={hs.chanDung?.loi ?? null}
          ticketMo={null}
          moTicket={moTicket}
          sua={hs.suaTicket ?? null}
          quyenMay={hs.quyenMay ?? null}
        />
      )}
    </TheoHoSo>
  )
}

function TabDon({ id }: { id: string }) {
  const router = useRouter()
  return (
    <TheoHoSo id={id}>
      {(hs) => (
        <TabDonHang
          don={hs.donHang ?? { kieu: 'chua-ma' }}
          chiTiet={null}
          demo={hs.demo}
          moDon={(ma) => router.push(`/khach/${encodeURIComponent(id)}?tab=don-hang&don=${encodeURIComponent(ma)}`)}
        />
      )}
    </TheoHoSo>
  )
}

function TabInsight({ id }: { id: string }) {
  return (
    <TheoHoSo id={id}>
      {(hs) => (
        <ChanDungKhach
          demo={hs.demo}
          khach={hs.khach}
          kenh={hs.kenh ?? null}
          may={hs.may}
          tickets={hs.tickets}
          dongLoi={hs.dongLoi ?? []}
          baoTri={hs.baoTri}
          lienHe={hs.lienHe ?? []}
          ghiChu={hs.ghiChu ?? []}
          them={hs.chanDung ?? CHAN_DUNG_RONG}
        />
      )}
    </TheoHoSo>
  )
}

/** Tab của panel khách = tab trang khách (cùng nhãn) — `key` theo khách để đổi khách không giữ nội dung cũ. */
export const tabXemNhanhKhach = (id: string): TabXemNhanh[] => [
  { gt: 'thong-tin', nhan: 'Tổng quan', icon: <House aria-hidden="true" />, noiDung: <TabTongQuan key={id} id={id} /> },
  { gt: 'ticket', nhan: 'Máy & ticket', icon: <Package aria-hidden="true" />, noiDung: <TabMayTicket key={id} id={id} /> },
  { gt: 'don-hang', nhan: 'Đơn hàng', icon: <Receipt aria-hidden="true" />, noiDung: <TabDon key={id} id={id} /> },
  { gt: 'insight', nhan: 'Insight', icon: <ChartPieSlice aria-hidden="true" />, noiDung: <TabInsight key={id} id={id} /> },
]

const trangKhachSales = (ma: string) => `/sales/khach/${encodeURIComponent(ma)}`

function DonSales({ ma, hs }: { ma: string; hs: HoSoKhachSales }) {
  const router = useRouter()
  return (
    <TabDonHang don={hs.donHang} chiTiet={null} demo={false} moDon={(don) => router.push(`${trangKhachSales(ma)}?tab=don-hang&don=${encodeURIComponent(don)}`)} />
  )
}

/** Tab của panel một khách Sales chưa xem được bên CSKH = đúng tab trang khách của họ (CEO 23/12 "cùng format KH"). */
export const tabXemNhanhKhachSales = (ma: string): TabXemNhanh[] => [
  {
    gt: 'thong-tin', nhan: 'Tổng quan', icon: <House aria-hidden="true" />,
    noiDung: (
      <TheoHoSoSales key={ma} ma={ma}>
        {(hs) => (
          <>
            <DonSales ma={ma} hs={hs} />
            <TheThongTinKH khach={hs.khach} lienHe={[]} diaChiPhu={[]} thongTinKhac={hs.thongTinKhac} demo={false} chiXem moHoSo={trangKhachSales(ma)} segDau />
          </>
        )}
      </TheoHoSoSales>
    ),
  },
  {
    gt: 'ticket', nhan: 'Máy & ticket', icon: <Package aria-hidden="true" />,
    noiDung: <TheoHoSoSales key={ma} ma={ma}>{(hs) => <MayTicketSales maSales={ma} sales={hs.sales} />}</TheoHoSoSales>,
  },
  {
    gt: 'don-hang', nhan: 'Đơn hàng', icon: <Receipt aria-hidden="true" />,
    noiDung: <TheoHoSoSales key={ma} ma={ma}>{(hs) => <DonSales ma={ma} hs={hs} />}</TheoHoSoSales>,
  },
]

/** Trang chi tiết một máy = khối máy trong hồ sơ khách (CEO 08/12 "máy đi theo phần KH"): tab Máy & ticket chọn sẵn máy. */
export const duongMayTrongKhach = (khachId: string, serial: string) =>
  `/khach/${encodeURIComponent(khachId)}?tab=ticket&may=${encodeURIComponent(serial)}`

/**
 * Nội dung chi tiết của panel Xem nhanh một MÁY (bảng Máy đã lắp, Lịch thay lõi): đúng khối máy của hồ sơ khách — thẻ máy +
 * thao tác · ticket của máy · thẻ từng lõi (CEO 08/12 "áp hết": panel chứa đủ trang chi tiết). Máy chưa gắn khách → null.
 */
export function XemNhanhMay({ khachId, serial }: { khachId: string | null; serial: string }) {
  const moTicket = useMoTicket(khachId ?? '')
  if (!khachId) return null
  return (
    <TheoHoSo key={`${khachId}:${serial}`} id={khachId}>
      {(hs) => (
        <MayVaTicket
          khachId={hs.khach.id}
          tickets={hs.tickets}
          dongLoi={hs.dongLoi ?? []}
          may={hs.may}
          baoTri={hs.baoTri}
          loi={hs.chanDung?.loi ?? null}
          ticketMo={null}
          moTicket={moTicket}
          sua={hs.suaTicket ?? null}
          quyenMay={hs.quyenMay ?? null}
          chiMay={serial}
        />
      )}
    </TheoHoSo>
  )
}

/** `xemNhanh.tab` của bảng có dòng = một khách (⤢ về /khach/[id]): đủ tab trang khách; dòng chưa gắn khách → chỉ thuộc tính. */
export const xemKhach = (khachId: string | null | undefined) =>
  khachId ? { macDinh: TAB_KHACH_MAC_DINH, ds: tabXemNhanhKhach(khachId) } : undefined

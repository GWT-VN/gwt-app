'use client'

// Tab nội dung của panel Xem nhanh một KHÁCH (danh sách /khach-hang — khuôn 08/12 B6): lấy từ HỒ SƠ khách như panel ticket
// (Máy · Ticket · Nhật ký), mỗi mục một thẻ / dòng, thứ phụ để sau ⤢ "Mở toàn trang".
import { useRouter } from 'next/navigation'
import { ChatText, Package, Ticket as IconTicket } from '@phosphor-icons/react/ssr'
import { EmptyState } from '@/components/ui/empty-state'
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import type { TabXemNhanh } from '@/components/ui/xem-nhanh'
import { duongHoSoKhach, TheThongTinMay, TheTicket } from './HoSoKhach'
import { NhatKyKhach } from './NhatKyKhach'
import type { HoSoNguon } from './ho-so-nguon'
import { useHoSoKhach } from './use-ho-so'

export const TAB_KHACH_XEM = ['may', 'ticket', 'nk'] as const

function DangTai() {
  return (
    <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label="Đang tải hồ sơ khách">
      <Skeleton className="h-24" />
      <Skeleton className="h-40" />
    </div>
  )
}

function TheoHoSo({ id, children }: { id: string; children: (hs: HoSoNguon) => React.ReactNode }) {
  const hs = useHoSoKhach(id)
  if (hs === undefined) return <DangTai />
  if (!hs) return <EmptyState size="sm" tieuDe="Không đọc được hồ sơ" moTa="Mở toàn trang để xem chi tiết khách." />
  return children(hs)
}

function TabMay({ id }: { id: string }) {
  return (
    <TheoHoSo id={id}>
      {(hs) =>
        hs.may.length ? (
          <div className="flex flex-col gap-3 border-none border-current">
            {hs.may.map((m) => (
              <TheThongTinMay
                key={m.serial ?? m.product_name}
                ten={m.product_name}
                serial={m.serial}
                may={m}
                soTicket={hs.tickets.filter((t) => t.serial === m.serial).length}
                // Bấm thẻ → trang KH, tab "Máy & ticket", chọn sẵn máy này; không mở ticket nào — cần thì người dùng tự bấm.
                // Máy sống trong hồ sơ khách, không phải trang /may (CEO 08/12).
                href={`${duongHoSoKhach(id)}&may=${encodeURIComponent(m.serial ?? 'chua-ro')}`}
              />
            ))}
          </div>
        ) : (
          <EmptyState size="sm" tieuDe="Chưa có máy" moTa="Khách này chưa có máy đã lắp." />
        )
      }
    </TheoHoSo>
  )
}

function TabTicket({ id }: { id: string }) {
  const router = useRouter()
  return (
    <TheoHoSo id={id}>
      {(hs) => {
        const ds = [...hs.tickets].sort((a, b) => b.created_at.localeCompare(a.created_at))
        if (!ds.length) return <EmptyState size="sm" tieuDe="Chưa có ticket" moTa="Khách này chưa có ticket nào." />
        return (
          <ItemGroup aria-label={`Ticket của ${hs.khach.ten}`} className="flex flex-col gap-2">
            {ds.map((t) => (
              <TheTicket key={t.ticket_code} t={t} sua={null} mo={() => router.push(duongHoSoKhach(id, t.ticket_code))} />
            ))}
          </ItemGroup>
        )
      }}
    </TheoHoSo>
  )
}

function TabNhatKy({ id }: { id: string }) {
  return (
    <TheoHoSo id={id}>
      {(hs) => (
        <NhatKyKhach
          tickets={hs.tickets}
          may={hs.may}
          baoTri={hs.baoTri}
          ghiChu={hs.ghiChu}
          ghiChuTicket={hs.ghiChuTicket}
          demo={hs.demo}
          choGhi={false}
        />
      )}
    </TheoHoSo>
  )
}

/** Tab của panel khách — `key` theo khách để đổi khách không giữ nội dung cũ. */
export const tabXemNhanhKhach = (id: string): TabXemNhanh[] => [
  { gt: 'may', nhan: 'Máy', icon: <Package aria-hidden="true" />, noiDung: <TabMay key={id} id={id} /> },
  { gt: 'ticket', nhan: 'Ticket', icon: <IconTicket aria-hidden="true" />, noiDung: <TabTicket key={id} id={id} /> },
  { gt: 'nk', nhan: 'Nhật ký', icon: <ChatText aria-hidden="true" />, noiDung: <TabNhatKy key={id} id={id} /> },
]

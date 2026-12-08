'use client'

// Tab chi tiết ticket lấy nội dung từ HỒ SƠ KHÁCH (CEO 07/12 "Detail KH nên là khởi nguồn nội dung cho tất cả mọi thứ"):
// Lần lỗi (/ticket) = thẻ máy của hồ sơ + lần lỗi · Nhật ký = nhật ký khách lọc theo ticket · Ticket khác = thẻ "Ticket gần đây".
// Trang khách đưa sẵn hồ sơ (`sanCo`); /ticket đọc qua `docHoSoKhach` (một lần mỗi khách, dùng chung giữa các tab).
// Không đọc được (thiếu quyền khách / ticket chưa gắn khách) → `null` → phía gọi hiện bản riêng của ticket như cũ.
import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import type { Ticket } from '@/app/actions'
import { docHoSoKhach } from '@/app/khach/ho-so-actions'
import { TheThongTinMay, TheTicket, type SuaTicketKhach } from '@/components/khach/HoSoKhach'
import { NhatKyKhach } from '@/components/khach/NhatKyKhach'
import type { HoSoNguon } from '@/components/khach/ho-so-nguon'
import { EmptyState } from '@/components/ui/empty-state'
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'

// ponytail: bộ đệm cả phiên trang (không hết hạn) — ghi chú ticket gõ ở đây xoá mục khách đó; sửa khách ở nơi khác thì F5.
const dem = new Map<string, Promise<HoSoNguon | null>>()
const quen = (id: string) => dem.delete(id)

/** Hồ sơ khách của ticket: `undefined` = đang tải · `null` = không có / không đọc được. */
export function useHoSo(t: Ticket, sanCo?: HoSoNguon | null): HoSoNguon | null | undefined {
  const id = sanCo ? null : t.customer_id
  const [kq, setKq] = useState<{ id: string; hs: HoSoNguon | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let huy = false
    let p = dem.get(id)
    if (!p) {
      p = docHoSoKhach(id)
      dem.set(id, p)
      p.catch(() => quen(id))
    }
    p.then(
      (hs) => !huy && setKq({ id, hs }),
      () => !huy && setKq({ id, hs: null }),
    )
    return () => {
      huy = true
    }
  }, [id])
  if (sanCo) return sanCo
  if (!id) return null
  return kq?.id === id ? kq.hs : undefined
}

function DangTai() {
  return (
    <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label="Đang tải hồ sơ khách">
      <Skeleton className="h-24" />
      <Skeleton className="h-40" />
    </div>
  )
}

/** Chọn bản hồ sơ / bản riêng của ticket (`thay`) theo kết quả đọc. */
function TheoHoSo({ t, sanCo, thay, children }: { t: Ticket; sanCo?: HoSoNguon | null; thay: ReactNode; children: (hs: HoSoNguon) => ReactNode }) {
  const hs = useHoSo(t, sanCo)
  if (hs === undefined) return <DangTai />
  return hs ? children(hs) : thay
}

/** Ticket hiện tại luôn có trong danh sách (hồ sơ có thể giới hạn số ticket đọc). */
const coTicket = (hs: HoSoNguon, t: Ticket) => (hs.tickets.some((x) => x.ticket_code === t.ticket_code) ? hs.tickets : [t, ...hs.tickets])

/**
 * Tab Lần lỗi ở /ticket (CEO 08/12 "chỉ hiện tab ticket có ngày lắp/bảo hành và lần lỗi luôn" — thay tab Tổng quan, bỏ thẻ
 * Thông tin khách): thẻ máy của ticket (cùng thẻ "Máy & ticket" hồ sơ: ngày lắp · bảo hành) · lần lỗi (`children`). Khối "Việc đã
 * gắn" bỏ 08/12 (CEO gạch). Không đọc được hồ sơ → thẻ máy chỉ tên + serial của ticket. Khoảng thẻ ↔ thẻ 12 như cột hồ sơ.
 */
export function MayVaLanLoi({ t, children }: { t: Ticket; children: ReactNode }) {
  const hs = useHoSo(t)
  if (hs === undefined) return <DangTai />
  const may = hs && t.serial ? hs.may.find((m) => m.serial === t.serial) : undefined
  const ds = hs ? coTicket(hs, t) : [t]
  return (
    <div className="flex flex-col gap-3 border-none border-current">
      <TheThongTinMay
        ten={may?.product_name ?? t.product_name ?? null}
        serial={t.serial ?? null}
        may={may}
        soTicket={t.serial ? ds.filter((x) => x.serial === t.serial).length : 1}
      />
      {children}
    </div>
  )
}

/** Nhật ký = nhật ký khách lọc theo ticket; ghi chú gõ ở đây lưu `ticket_note` (khách demo: chỉ giữ trên trang). */
export function NhatKyHoSo({ t, sanCo, choGhi, thay }: { t: Ticket; sanCo?: HoSoNguon | null; choGhi: boolean; thay: ReactNode }) {
  const router = useRouter()
  return (
    <TheoHoSo t={t} sanCo={sanCo} thay={thay}>
      {(hs) => (
        <NhatKyKhach
          tickets={coTicket(hs, t)}
          may={hs.may}
          baoTri={hs.baoTri}
          ghiChu={hs.ghiChu}
          ghiChuTicket={hs.ghiChuTicket}
          ticket={t.ticket_code}
          demo={hs.demo}
          choGhi={choGhi}
          // Đã lưu: bỏ bộ đệm hồ sơ + làm mới trang (trang khách: nhật ký Tổng quan thấy ghi chú mới).
          onDaGhi={() => {
            quen(hs.khach.id)
            router.refresh()
          }}
        />
      )}
    </TheoHoSo>
  )
}

/** Ticket khác của khách = thẻ "Ticket gần đây" (mới → cũ). Mở được tại chỗ → `onMo`; không → sang trang ticket. */
export function TicketKhacHoSo({
  t,
  sanCo,
  sua,
  moDuoc,
  onMo,
  thay,
}: {
  t: Ticket
  sanCo?: HoSoNguon | null
  sua: SuaTicketKhach | null
  moDuoc: (ma: string) => boolean
  onMo: (ma: string) => void
  thay: ReactNode
}) {
  const router = useRouter()
  return (
    <TheoHoSo t={t} sanCo={sanCo} thay={thay}>
      {(hs) => {
        const ds = hs.tickets.filter((x) => x.ticket_code !== t.ticket_code).sort((a, b) => b.created_at.localeCompare(a.created_at))
        if (!ds.length) return <EmptyState size="sm" tieuDe="Không có ticket khác" moTa="Khách này chưa có ticket nào khác." />
        return (
          <ItemGroup aria-label={`Ticket khác của ${hs.khach.ten}`} className="flex flex-col gap-2">
            {ds.map((x) => (
              <TheTicket
                key={x.ticket_code}
                t={x}
                sua={sua}
                mo={() => (moDuoc(x.ticket_code) ? onMo(x.ticket_code) : router.push(`/ticket/${encodeURIComponent(x.ticket_code)}`))}
              />
            ))}
          </ItemGroup>
        )
      }}
    </TheoHoSo>
  )
}

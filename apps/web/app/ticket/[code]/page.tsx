import { notFound, redirect } from 'next/navigation'
import { getTicket } from '@/app/actions'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { canhBaoTuQuery } from '@/lib/loi/canhBao'
import { duongHoSoKhach } from '@/lib/khach/duong'
import { ChiTietTicket } from '@/components/ticket/ChiTietTicket'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'

/**
 * /ticket/[mã]: ticket có khách (và người xem có quyền xem khách) → trang KH, tab Ticket, ticket mở sẵn — CEO 30/11 "quy về
 * 1 trang KH có đầy đủ các tab liên quan". Mọi link /ticket/[mã] cũ (bảng, Xem nhanh, nhóm lỗi, lịch KT…) đi qua đây.
 * Ticket chưa gắn khách / không có quyền xem khách → chi tiết đứng riêng như trước.
 */
export default async function TicketPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ canhBao?: string | string[]; variant?: string }> }) {
  const { code } = await params
  const sp = await searchParams
  const canhBao = canhBaoTuQuery(sp.canhBao)
  const ma = decodeURIComponent(code)
  // PROTOTYPE vứt đi (dev): ?variant= giữ trang riêng.
  const thu = process.env.NODE_ENV !== 'production' && sp.variant ? sp.variant : undefined
  if (!thu) {
    // ponytail: getTicket gọi 2 lần (đây + ChiTietTicket) khi không chuyển trang — một truy vấn nhỏ.
    const [t, quyen] = await Promise.all([getTicket(ma), hoiQuyen({ xemKhach: ['cs.khach.xem', 'NHANVIEN'] })])
    if (!t) notFound()
    if (t.customer_id && quyen.xemKhach) redirect(`${duongHoSoKhach(t.customer_id, ma)}${canhBao ? `&canhBao=${encodeURIComponent(canhBao)}` : ''}`)
  }
  return (
    <ManV2>
      {thu ? <ChiTietTicket ma={ma} canhBao={canhBao} variant={thu} /> : (
        <TrangDuLieu className="max-w-5xl">
          <ChiTietTicket ma={ma} canhBao={canhBao} />
        </TrangDuLieu>
      )}
    </ManV2>
  )
}

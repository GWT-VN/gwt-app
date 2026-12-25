import Link from 'next/link'
import { CalendarCheck, CaretRight, CheckCircle, CheckSquare, Lifebuoy, Warning } from '@phosphor-icons/react/ssr'
import type { Icon } from '@phosphor-icons/react'
import { baoTriChuaXep, listKhachChoDuyet, listYeuCauExport, listYeuCauThayDoi, searchTickets } from '@/app/actions'
import { vieCcuaToi } from '@/app/work/actions'
import { TOI } from '@/bang/locTruong'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { coTheVaoCS } from '@/lib/nen-tang/gac-cong'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { layNhanVien } from '@/lib/nen-tang/phien'
import { nhomTheoHan } from '@/lib/work'

type Muc = { so: number; icon: Icon; ten: string; phu?: string; href: string }

/** Khoảng ngày của ô "Chưa xếp" trên bảng Lịch lúc mới mở (app/ky-thuat/lich): quá hạn tới 60 ngày … hết Chủ nhật tuần này. */
export function cuaSoLich(homNay: string): [string, string] {
  const cong = (n: number) => new Date(Date.parse(homNay) + n * 86_400_000).toISOString().slice(0, 10)
  return [cong(-60), cong((7 - new Date(homNay).getUTCDay()) % 7)]
}

const dem = (khan: boolean, tuyChon: Parameters<typeof searchTickets>[4] = {}) =>
  searchTickets('', 'Open', khan, undefined, { moiTrang: 1, kemDongMay: false, ...tuyChon }).then((r) => r.tong)

/**
 * Việc cần chú ý của chính người đăng nhập, theo quyền (hỏi quyền trước: hàm đọc thiếu quyền là chuyển hướng cả trang). Mỗi mục
 * đếm bằng ĐÚNG bộ lọc của màn nó mở, chỉ hiện mục có số. Ticket không có hạn xử lý nên không có "ticket quá hạn".
 */
export async function CanChuY() {
  const [nv, vaoCS, q] = await Promise.all([layNhanVien(), coTheVaoCS(), hoiQuyen({
    ticket: ['cs.ticket.xem', 'NHANVIEN'], xepLich: ['cs.ky_thuat.xep_lich', 'QUANLY'], hoSoKt: ['cs.ky_thuat.ho_so', 'QUANLY'],
    duyet: ['cs.yeu_cau.xem', 'QUANLY'], khach: ['cs.khach.duyet_cho', 'QUANLY'], xuat: ['cs.khach.duyet_xuat', 'QUANLY'],
  })])
  const muc: (Promise<Muc> | false)[] = [
    vieCcuaToi().then((ds) => {
      const toi = ds.filter((v) => v.assignees.some((a) => a.staff_id === nv?.id))
      const gap = toi.filter((v) => ['qua_han', 'hom_nay'].includes(nhomTheoHan(v.due_at))).length
      return { so: toi.length, icon: CheckSquare, ten: 'việc giao cho bạn', phu: gap ? `${gap} việc quá hạn hoặc tới hạn hôm nay` : undefined, href: '/work' }
    }),
    vaoCS && q.ticket && !!nv && dem(false, { toiId: nv.id, locTruong: [{ truong: 'cs', phep: 'la', giaTri: [TOI] }] })
      .then((so) => ({ so, icon: Lifebuoy, ten: 'ticket bạn phụ trách đang mở', href: `/ticket?${new URLSearchParams({ tt: 'Open', cs: TOI })}` })),
    vaoCS && q.ticket && dem(true).then((so) => ({ so, icon: Warning, ten: 'ticket khẩn đang mở', href: '/ticket?khan=1' })),
    vaoCS && q.xepLich && q.hoSoKt && baoTriChuaXep(...cuaSoLich(ngayVNHomNay()))
      .then((d) => ({ so: d.length, icon: CalendarCheck, ten: 'lượt bảo trì chưa xếp kỹ thuật', phu: 'Tới hết tuần này, gồm cả lượt quá hạn', href: '/ky-thuat/lich' })),
    vaoCS && q.duyet && listYeuCauThayDoi().then((d) => ({ so: d.length, icon: CheckCircle, ten: 'yêu cầu sửa, xoá chờ duyệt', href: '/duyet' })),
    vaoCS && q.duyet && q.khach && listKhachChoDuyet().then((d) => ({ so: d.length, icon: CheckCircle, ten: 'khách mới chờ duyệt', href: '/duyet?hang=khach' })),
    vaoCS && q.duyet && q.xuat && listYeuCauExport().then((d) => ({ so: d.length, icon: CheckCircle, ten: 'yêu cầu xuất file chờ duyệt', href: '/duyet?hang=xuat' })),
  ]
  const kq = await Promise.allSettled(muc.filter((x) => x !== false))
  const loi = kq.filter((r) => r.status === 'rejected')
  for (const r of loi) console.error('[trang chủ]', r.reason)
  const ds = kq.flatMap((r) => (r.status === 'fulfilled' && r.value.so > 0 ? [r.value] : []))
  return (
    <section aria-labelledby="can-chu-y" className="flex flex-col gap-2 text-sm/5">
      <h2 id="can-chu-y" className="m-0 text-sm/5 font-medium text-muted-foreground">Cần chú ý</h2>
      {ds.length > 0 && (
        <ItemGroup className="gap-2">
          {ds.map((x) => (
            <Item key={x.href} asChild size="sm" variant="outline">
              <Link href={x.href} prefetch={false}>
                <ItemMedia variant="icon"><x.icon aria-hidden="true" /></ItemMedia>
                <ItemContent className="min-w-0"><ItemTitle>{x.so} {x.ten}</ItemTitle>{x.phu && <ItemDescription>{x.phu}</ItemDescription>}</ItemContent>
                <ItemActions><CaretRight aria-hidden="true" className="text-muted-foreground" /></ItemActions>
              </Link>
            </Item>
          ))}
        </ItemGroup>
      )}
      {loi.length > 0 ? <p className="m-0 text-muted-foreground">Có mục chưa đọc được. Tải lại trang để thử lại.</p>
        : ds.length === 0 && <p className="m-0 text-muted-foreground">Không có việc nào đang chờ bạn.</p>}
    </section>
  )
}

export const CanChuYCho = () => <div className="flex flex-col gap-2" aria-hidden="true"><Skeleton className="h-5 w-24" /><Skeleton className="h-14" /><Skeleton className="h-14" /></div>

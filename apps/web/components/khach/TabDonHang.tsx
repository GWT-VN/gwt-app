'use client'

/**
 * Tab ĐƠN HÀNG của hồ sơ khách (CEO 03/12 "Làm detail cho các tab còn lại" → "Cả hai": danh sách thật + mở chi tiết tại chỗ).
 * - Danh sách = mỗi đơn MỘT THẺ đứng riêng (CEO 07/12, cùng khuôn thẻ ticket ở Tổng quan), mới → cũ; không tiêu đề/tóm tắt.
 * - Bấm một thẻ → mở chi tiết NGAY TRONG THẺ, một đơn một lúc, giữ ở URL `?don=` (F5 vẫn mở): URL đổi → server dựng chi tiết
 *   (`chiTietDon` của khu Sales); chờ → khung chờ.
 */
import { useId, useState, type ReactNode } from 'react'
import { Receipt } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { DonChiTiet } from '@/app/sales/actions'
import { StatusBadge, TabBadge } from '@/app/sales/_ui'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Item, ItemContent, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { TheGap } from '@/components/ui/the-gap'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { maMayNgan } from '@/lib/may/ten-ngan'
import { dinhDangSo } from '@/lib/dinh-dang-so'
import { cn } from '@/lib/utils'
import { AN_RAT_HEP } from './dong-mo-rong'
import { type DonKhach as DsDonCo, type DsDonKhach } from './don-hang'

const tien = (n: number | null) => (n == null ? '' : dinhDangSo(n))

export function TabDonHang({ don, chiTiet, demo, moDon, donDau }: {
  don: DsDonKhach
  chiTiet: DonChiTiet | null
  demo: boolean
  /** Có → bấm thẻ đơn gọi hàm này (panel Xem nhanh khách: mở trang khách ở đơn đó) thay vì mở chi tiết tại chỗ theo `?don=`. */
  moDon?: (ma: string) => void
  /** Đơn mở sẵn khi vừa chuyển từ tab khác sang (URL cập nhật sau). */
  donDau?: string | null
}) {
  const sp = useSearchParams()
  const router = useRouter()
  const duong = usePathname()
  // Giữ ở state: bấm là mở/gập ngay, URL cập nhật sau (server dựng chi tiết theo `?don=`).
  const [mo, setMo] = useState(() => donDau ?? sp.get('don'))
  const doi = (ma: string) => {
    if (moDon) return moDon(ma)
    const moi = mo === ma ? null : ma
    setMo(moi)
    const u = new URLSearchParams(sp.toString())
    u.set('tab', 'don-hang')
    if (moi) u.set('don', moi)
    else u.delete('don')
    router.replace(`${duong}?${u}`, { scroll: false })
  }

  if (don.kieu !== 'co') {
    const rong = {
      'chua-ma': <EmptyState size="sm" tieuDe="Chưa nối mã khách Sales" moTa="Khách này chưa có mã khách bên Sales nên chưa tra được đơn." />,
      'khong-quyen': (
        <EmptyState
          size="sm"
          kieu="quyen"
          tieuDe="Không có quyền xem đơn hàng"
          moTa="Cần vai Sales (sales, sales_manager) hoặc admin — hỏi quản trị để được cấp."
        />
      ),
      loi: <EmptyState size="sm" kieu="loi" tieuDe="Không tải được đơn hàng" moTa="Nguồn đơn Sales đang lỗi. Tải lại trang để thử lại." />,
    }[don.kieu]
    return (
      <TheGap coDinh tieuDe="Đơn hàng" data-module="don-hang">
        {rong}
      </TheGap>
    )
  }

  const ds = don.ds
  if (ds.length === 0)
    return (
      <TheGap coDinh tieuDe="Đơn hàng" data-module="don-hang">
        <EmptyState size="sm" tieuDe="Chưa có đơn nào" moTa="Đơn bán của khách (Sheet Sales + đơn tạo trên app) sẽ hiện ở đây." />
      </TheGap>
    )
  // Mỗi đơn là thẻ RIÊNG trên nền trang (CEO 07/12 "tách ra card riêng ấy ko nằm trong card lớn"), không tiêu đề/tóm tắt
  // phía trên (CEO 07/12 "bỏ phần này đi" — tab đã gọi tên); thẻ cách nhau 12 như thẻ ticket ở tab Máy & ticket.
  return (
    <section data-module="don-hang" aria-label="Đơn hàng" className="flex flex-col border-none border-current">
      <ItemGroup aria-label="Đơn hàng của khách" className="flex flex-col gap-3">
        {ds.map((d) => (
          <TheDon key={d.ma} d={d} mo={mo === d.ma} doi={() => doi(d.ma)}>
            {chiTiet?.order_code === d.ma ? (
              <ChiTietDon don={chiTiet} demo={demo} />
            ) : (
              <div className="flex flex-col gap-3 border-none border-current" aria-busy="true" aria-label={`Đang tải ${d.ma}`}>
                <Skeleton className="h-8 w-2/3" />
                <Skeleton className="h-24 w-full" />
              </div>
            )}
          </TheDon>
        ))}
      </ItemGroup>
    </section>
  )
}

/** Một thẻ đơn: "Sản phẩm (+n)" ── viên trạng thái · "mã đơn · ngày · tổng ₫" (14, mờ — CEO 07/12 "tăng size chữ"). Nút ở tiêu đề phủ cả thẻ (::after) →
 *  mở/gập; chi tiết nằm dưới, nổi trên lớp phủ (z-1) để bấm được link/bảng bên trong. */
function TheDon({ d, mo, doi, children }: { d: DsDonCo; mo: boolean; doi: () => void; children: ReactNode }) {
  const idCt = useId()
  return (
    <Item
      size="sm"
      variant="outline"
      data-don={d.ma}
      data-xem={mo || undefined}
      className="relative flex-wrap items-center gap-3 bg-(--card) px-3 py-3 [box-shadow:var(--shadow-100)] has-[[data-mo]:hover]:bg-(--alpha-05)"
    >
      <ItemMedia variant="icon" className="size-(--control-size-3xl) rounded-full">
        <Receipt aria-hidden="true" className="size-5" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <span className="flex min-w-0 items-center justify-between gap-2 border-none border-current">
          <ItemTitle className="min-w-0 text-[15px] leading-5 text-[color-mix(in_srgb,var(--foreground)_98%,transparent)]">
            <button
              type="button"
              data-mo=""
              onClick={doi}
              aria-expanded={mo}
              aria-controls={mo ? idCt : undefined}
              aria-label={d.ma}
              className="flex min-w-0 cursor-pointer items-center gap-1.5 bg-transparent p-0 text-left outline-none after:absolute after:inset-0 after:rounded-(--radius-md) after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {/* Mã máy NGẮN như mọi bảng (CTS10, GN620 — lib/may/ten-ngan); hàng không phải máy giữ tên. Tên đủ ở title + chi tiết. */}
              <span className="min-w-0 truncate" title={d.sp ?? undefined}>
                {maMayNgan({ product_name: d.sp, internal_code: null })}
              </span>
              {d.soDong > 1 && <span className="shrink-0 tabular-nums text-muted-foreground">+{d.soDong - 1}</span>}
            </button>
          </ItemTitle>
          <span className="flex h-5 shrink-0 items-center border-none border-current">
            {d.qua ? (
              <Badge variant="soft" color="warning">
                Quà tặng
              </Badge>
            ) : (
              <StatusBadge value={d.trangThai} />
            )}
          </span>
        </span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 border-none border-current text-[14px] leading-5 text-[color-mix(in_srgb,var(--muted-foreground)_97%,var(--foreground))] tabular-nums">
          <span className="shrink-0">{d.ma}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={d.ngay ?? undefined} className="shrink-0">
            {hienNgay(d.ngay, 'day-du')}
          </time>
          {d.tong != null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{tien(d.tong)} ₫</span>
            </>
          )}
        </span>
      </ItemContent>
      {mo && (
        <div id={idCt} data-chi-tiet-don={d.ma} className="@container relative z-1 flex basis-full flex-col gap-4 border-none border-current pt-1">
          {children}
        </div>
      )}
    </Item>
  )
}

/** Chi tiết đơn (dữ liệu `chiTietDon` của khu Sales): các dòng hàng + tổng tiền TRƯỚC (CEO 07/12 "cho card chi tiết thanh toán lên trên")
 *  · thông tin đơn · link trang đơn Sales. */
function ChiTietDon({ don, demo }: { don: DonChiTiet; demo: boolean }) {
  const tang = don.source_tab === 'DON_TANG'
  const km = don.lines.reduce((s, l) => s + (l.khuyen_mai ?? 0), 0)
  const quaSheet = typeof don.oSheet?.qua_tang === 'string' ? don.oSheet.qua_tang : null
  return (
    <>
      <TableWrap vien>
        <Table variant="thuong" aria-label={`Sản phẩm trong đơn ${don.order_code}`}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-full">Sản phẩm</TableHead>
              <TableHead phai>SL</TableHead>
              {!tang && (
                <TableHead phai className={AN_RAT_HEP}>
                  Đơn giá
                </TableHead>
              )}
              {!tang && <TableHead phai>Thành tiền</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {don.lines.map((l) => (
              <TableRow key={l.key}>
                <TableCell className="max-w-0 whitespace-normal">
                  {/* Chi tiết giữ TÊN ĐỦ (không cắt) — tên dài thì xuống dòng; mã nội bộ + nhãn Tặng theo sau. */}
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 border-none border-current">
                    <span className="min-w-0">{l.product_name}</span>
                    {l.internal_code && <span className="shrink-0 tabular-nums text-muted-foreground">{l.internal_code}</span>}
                    {l.is_gift && (
                      <Badge variant="soft" color="warning" className="shrink-0">
                        Tặng
                      </Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell phai className="tabular-nums">
                  {l.quantity == null ? '' : dinhDangSo(l.quantity)}
                </TableCell>
                {!tang && (
                  <TableCell phai className={cn(AN_RAT_HEP, 'tabular-nums')}>
                    {tien(l.unit_price_vat)}
                  </TableCell>
                )}
                {!tang && (
                  <TableCell phai className="tabular-nums">
                    {tien(l.amount_vat)}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
          {!tang && (
            <TableFooter>
              <TableRow>
                {/* Không colSpan: cột Đơn giá ẩn khi hẹp → colSpan cố định đẻ cột ma. Mỗi cột một ô, ô trống ẩn theo cột. */}
                <TableCell className="font-semibold">Tổng (gồm VAT)</TableCell>
                <TableCell />
                <TableCell className={AN_RAT_HEP} />
                <TableCell phai className="font-semibold tabular-nums">
                  {dinhDangSo(don.total_vat)}
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </TableWrap>

      {/* Thông tin đơn kiểu "nhãn trên – giá trị dưới" (CEO 07/12 "Thử layout: Loại đơn / POU · Kênh / Zalo · Người bán (user
          tag)"): lưới ô, mỗi ô một PropertyList layout="stack" (DS) — rộng 3 cột, hẹp 2 cột. KHÔNG lặp thứ đầu thẻ/bảng đã có
          (CEO 07/12): Ngày, Tình trạng ở đầu thẻ; món tặng ở bảng (nhãn Tặng). Kênh = kênh con (Zalo…), thiếu thì kênh cha.
          Lùi ngang = đệm ô bảng 12 + viền khung bảng 1 → chữ thẳng mép chữ trong bảng ở trên (CEO 07/12). */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-none border-current px-[calc(--spacing(3)+1px)] @[560px]:grid-cols-3">
        {[
          ['Loại đơn', <TabBadge key="l" tab={don.source_tab} />],
          ['Kênh', don.channel_detail || don.channel],
          [
            'Người bán',
            don.created_by && (
              <span key="n" className="flex min-w-0 items-center gap-1.5 border-none border-current">
                <Avatar aria-hidden="true" size="sm">
                  <AvatarFallback>{chuCaiDau(don.created_by)}</AvatarFallback>
                </Avatar>
                <span className="truncate">{don.created_by}</span>
              </span>
            ),
          ],
          ...(tang ? [] : [['Thanh toán', don.payment_status && <StatusBadge key="t" value={don.payment_status} />] as const]),
          [
            'CTKM',
            (quaSheet || km > 0) && (
              <span key="k" className="flex flex-col gap-1 border-none border-current">
                {quaSheet && <span>{quaSheet}</span>}
                {km > 0 && <span className="tabular-nums">Giảm so với niêm yết {dinhDangSo(km)} ₫</span>}
              </span>
            ),
          ],
          ['Ghi chú', don.note && <span key="g" className="whitespace-pre-line">{don.note}</span>],
        ].map(([nhan, gt]) => (
          <PropertyList key={nhan as string} layout="stack">
            <PropertyRow nhan={nhan}>{gt}</PropertyRow>
          </PropertyList>
        ))}
      </div>

      {!demo && (
        <Button variant="outline" size="sm" className="self-start" asChild>
          <Link href={`/sales/don/${encodeURIComponent(don.order_code)}?nguon=sales`} prefetch={false}>
            Mở trang đơn ở khu Sales
          </Link>
        </Button>
      )}
    </>
  )
}

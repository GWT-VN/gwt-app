import type { DonChiTiet } from '@/app/sales/actions'
import { nhanVat } from '@/app/sales/_types'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { dinhDangSo } from '@/lib/dinh-dang-so'
import { cn } from '@/lib/utils'

const tien = (n: number | null) => (n == null ? '' : dinhDangSo(Math.round(n)))
/** Cột ẩn khi thẻ hẹp (vỏ `@container`). Khai ở đây, không import từ file 'use client': server component đọc ra rỗng. */
const AN_RAT_HEP = '@max-[420px]:hidden'
const PHU = 'block text-[12px] leading-[18px] text-muted-foreground'

// Ô có dòng phụ: hàng cao hơn 36 cố định của bảng → tự mang đệm dọc 8 để chữ không sát kẻ.
const HAI_DONG = '[&>td]:py-2'

/**
 * Bảng sản phẩm của một đơn — dùng chung tab Đơn hàng (trang khách) và trang đơn Sales. Bốn cột; `dayDu` (trang đơn) thêm DÒNG
 * PHỤ mờ dưới ô thay vì thêm cột: mã · VAT dưới tên, niêm yết (khi khác giá bán) dưới đơn giá, giảm / tăng so với niêm yết dưới thành tiền (CEO 24/12 "chưa
 * clean như detail KH": 9 cột tràn mất cột Tổng). Đơn tặng (`DON_TANG`) không có dữ liệu tiền → bỏ hẳn cột tiền, không hiện 0.
 */
export function BangSanPhamDon({ don, dayDu }: { don: DonChiTiet; dayDu?: boolean }) {
  const tang = don.source_tab === 'DON_TANG'
  return (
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
          {don.lines.map((l) => {
            const phu = dayDu
              ? [l.internal_code !== l.product_name && l.internal_code, !tang && (l.vat_pct != null || l.vat_loai) && `VAT ${nhanVat(l.vat_pct, l.vat_loai)}`].filter(Boolean).join(' · ')
              : ''
            return (
              <TableRow key={l.key} className={cn(dayDu && ['align-top', HAI_DONG])}>
                <TableCell className="max-w-0 whitespace-normal">
                  {/* Chi tiết giữ TÊN ĐỦ (không cắt) — tên dài thì xuống dòng; mã nội bộ + nhãn Tặng theo sau. */}
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 border-none border-current">
                    <span className="min-w-0">{l.product_name}</span>
                    {!dayDu && l.internal_code && <span className="shrink-0 tabular-nums text-muted-foreground">{l.internal_code}</span>}
                    {l.is_gift && (
                      <Badge variant="soft" color="warning" className="shrink-0">
                        Tặng
                      </Badge>
                    )}
                  </span>
                  {phu && <span className={PHU}>{phu}</span>}
                </TableCell>
                <TableCell phai className="tabular-nums">
                  {l.quantity == null ? '' : dinhDangSo(l.quantity)}
                </TableCell>
                {!tang && (
                  <TableCell phai className={cn(AN_RAT_HEP, 'tabular-nums')}>
                    {tien(l.unit_price_vat)}
                    {dayDu && l.gia_niem_yet != null && l.gia_niem_yet !== l.unit_price_vat && <span className={PHU}>Niêm yết {tien(l.gia_niem_yet)}</span>}
                  </TableCell>
                )}
                {!tang && (
                  <TableCell phai className="tabular-nums">
                    {tien(l.amount_vat)}
                    {dayDu && !!l.khuyen_mai && (
                      <span className={PHU}>
                        {l.khuyen_mai > 0 ? 'Giảm' : 'Tăng'} {tien(Math.abs(l.khuyen_mai))}
                      </span>
                    )}
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
        {!tang && (
          <TableFooter>
            <TableRow className={cn(dayDu && HAI_DONG)}>
              {/* Không colSpan: cột Đơn giá ẩn khi hẹp → colSpan cố định đẻ cột ma. Mỗi cột một ô, ô trống ẩn theo cột. */}
              <TableCell colSpan={dayDu ? 2 : undefined} className={cn('font-semibold', dayDu && 'whitespace-normal')}>
                Tổng (gồm VAT)
                {dayDu && (
                  <span className={cn(PHU, 'font-normal tabular-nums')}>
                    <span className="whitespace-nowrap">Trước VAT {tien(don.total_net)}</span> · <span className="whitespace-nowrap">VAT {tien(don.total_vat_tien)}</span>
                  </span>
                )}
              </TableCell>
              {!dayDu && <TableCell />}
              <TableCell className={AN_RAT_HEP} />
              <TableCell phai className="font-semibold tabular-nums">
                {tien(don.total_vat)}
              </TableCell>
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </TableWrap>
  )
}

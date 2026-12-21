import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DetailHeading, DetailLayout } from '@/components/ui/detail-layout'
import { PropertyList } from '@/components/ui/property-list'
import { Table, TableWrap, TableHeader, TableBody, TableFooter, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { PageHeader } from '@/components/ui/page-header'
import { MaBanGhi } from '@/components/khung/DuongVe'
import { NutQuayLai } from '@/components/NutQuayLai'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { dataClient } from '@/lib/nen-tang/db'
import { coTheVaoCS, coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { chiTietDon } from '../../actions'
import { OrderActions } from '../../OrderActions'
import { Field, SalesScreen, StatusBadge, TabBadge, fmtQty, fmtVnd } from '../../_ui'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import {
  nhanVat, NHAN_O_SHEET, KHOI_O_SHEET, O_TICK, O_TIEN, O_NGAY,
} from '../../_types'

export const metadata = { title: 'Chi tiết đơn · GWT Sales' }
export const dynamic = 'force-dynamic'

export default async function ChiTietDonPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ nguon?: string }>
}) {
  await requireNhanSu()
  if (!(await coTheVaoSales())) redirect('/?loi=khong_du_quyen')
  const { code } = await params
  const orderCode = decodeURIComponent(code)
  const don = await chiTietDon(orderCode)
  if (!don) notFound()
  // CEO 10/12 (phương án B): "mở đầy đủ" một đơn = tab Đơn hàng ở trang khách, đơn mở sẵn — khi khách đã nối hồ sơ CS và
  // người xem vào được CSKH. Chỉ vai Sales / khách chưa nối → ở lại trang này. `?nguon=sales` = ở lại (nút trong tab Đơn hàng).
  if ((await searchParams).nguon !== 'sales' && (await coTheVaoCS())) {
    const db = dataClient()
    // Đơn bản Sheet không mang mã khách → tra qua customer_purchases (đơn ↔ khách).
    let ma = don.customer_code
    if (!ma) {
      const { data } = await db.from('customer_purchases').select('customer_code').eq('order_code', don.order_code).limit(1).maybeSingle()
      ma = (data as { customer_code?: string } | null)?.customer_code ?? null
    }
    const { data: cs } = ma ? await db.from('cs_customers').select('id').eq('customer_code', ma).maybeSingle() : { data: null }
    const id = (cs as { id?: string } | null)?.id
    if (id) redirect(`/khach/${id}?tab=don-hang&don=${encodeURIComponent(don.order_code)}`)
  }
  // Đơn TẶNG chỉ có ở customer_purchases — bảng đó KHÔNG có cột tiền. Ẩn hẳn các cột
  // tiền thay vì hiện '0 ₫', vì 0 đ trông như "đã bán giá 0" chứ không phải "không có dữ liệu".
  const laDonTang = don.source_tab === 'DON_TANG'

  return (
    <SalesScreen className="max-w-[1100px] space-y-5">
      {/* Đường dẫn phẳng "‹ Đơn hàng / mã" như mọi trang chi tiết (CEO 09/12 — thay link "← Đơn hàng" tự vẽ). */}
      <NutQuayLai macDinh="/sales" nhan="Đơn hàng" hienTai={don.order_code} />
      {/* Đầu trang như trang khách / ticket: mã trên tiêu đề; tiêu đề = khách = tiêu đề panel Xem nhanh đơn (CEO 30/11). */}
      <PageHeader
        duongDan={<MaBanGhi hienTai={<span className="font-medium tabular-nums">{don.order_code}</span>} />}
        tieuDe={don.customer_name || don.order_code}
        meta={[
          <TabBadge key="loai" tab={don.source_tab} />,
          <Badge key="nguon" variant="soft" color={don.is_app ? 'info' : 'secondary'}>
            {don.is_app ? 'Đơn tạo từ app' : 'Từ Google Sheet'}
          </Badge>,
          ...(don.is_app && don.theo_sheet ? [
            <Badge key="sheet" variant="soft" color="warning" title="Đơn đã ghi lên Google Sheet Sales. Ô Sheet có (tình trạng, thanh toán, sản phẩm…) hiện theo Sheet — nguồn chuẩn. Sửa ở đây: bot chỉ ghi lên Sheet các ô vừa đổi.">
              Đang hiện bản Google Sheet
            </Badge>,
          ] : []),
          ...(don.created_by ? ['bởi ' + don.created_by] : []),
        ]}
        hanhDong={don.is_app ? <OrderActions orderCode={don.order_code} /> : undefined}
      />

      <DetailLayout
        benKhiHep="duoi"
        nhanBen="Thông tin đơn"
        chinh={
          <>
            {/* Tiêu đề khối + bảng viền DS (như "Ticket trong nhóm" của nhóm lỗi) — thay section + kẻ dưới tự vẽ. */}
            <DetailHeading>Sản phẩm trong đơn</DetailHeading>
              <TableWrap vien>
                <Table variant="thuong">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Sản phẩm</TableHead>
                      <TableHead>Mã nội bộ</TableHead>
                      <TableHead>Danh mục</TableHead>
                      <TableHead phai>SL</TableHead>
                      {!laDonTang && <TableHead phai title="Đơn giá ĐÃ GỒM VAT">Đơn giá<span className="ml-0.5 font-normal text-muted-foreground">(gồm VAT)</span></TableHead>}
                      {!laDonTang && <TableHead phai title="Giá niêm yết 1 đơn vị, đã gồm VAT">Niêm yết</TableHead>}
                      {!laDonTang && <TableHead phai title="(giá niêm yết × SL) − thành tiền">Khuyến mãi</TableHead>}
                      {!laDonTang && <TableHead phai>VAT</TableHead>}
                      {!laDonTang && <TableHead phai>Thành tiền</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {don.lines.map((l) => (
                      <TableRow key={l.key}>
                        <TableCell className="text-foreground">
                          <span className="inline-flex items-center gap-2">
                            {l.product_name}
                            {l.is_gift && (
                              <Badge variant="soft" color="warning">Tặng</Badge>
                            )}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">{l.internal_code}</TableCell>
                        <TableCell className="text-muted-foreground">{[l.category_l1, l.category_l2].filter(Boolean).join(' / ')}</TableCell>
                        <TableCell phai className="text-foreground">{fmtQty(l.quantity)}</TableCell>
                        {!laDonTang && <TableCell phai className="text-foreground">{fmtVnd(l.unit_price_vat)}</TableCell>}
                        {!laDonTang && (
                          <TableCell phai className="text-muted-foreground">
                            {l.gia_niem_yet == null ? null : fmtVnd(l.gia_niem_yet)}
                          </TableCell>
                        )}
                        {!laDonTang && (
                          <TableCell phai>
                            {l.khuyen_mai == null ? (
                              null
                            ) : l.khuyen_mai > 0 ? (
                              <span className="font-medium text-(--color-text-success)">{fmtVnd(l.khuyen_mai)}</span>
                            ) : l.khuyen_mai < 0 ? (
                              <span className="text-(--color-text-warning)" title="Bán CAO hơn giá niêm yết">+{fmtVnd(-l.khuyen_mai)}</span>
                            ) : (
                              <span className="text-muted-foreground" title="Bán đúng giá niêm yết">0 ₫</span>
                            )}
                          </TableCell>
                        )}
                        {!laDonTang && (
                          <TableCell phai className="text-muted-foreground">
                            {nhanVat(l.vat_pct, l.vat_loai)}
                          </TableCell>
                        )}
                        {!laDonTang && <TableCell phai className="font-medium text-foreground">{fmtVnd(l.amount_vat)}</TableCell>}
                      </TableRow>
                    ))}
                  </TableBody>
                  {/* colSpan=8 vì bảng có 9 cột: SP · Mã · Danh mục · SL · Đơn giá · Niêm yết ·
                      Khuyến mãi · VAT · Thành tiền. Thêm/bớt cột thì PHẢI sửa số này. */}
                  {!laDonTang && (
                  <TableFooter>
                    <TableRow>
                      <TableCell phai colSpan={8} className="text-muted-foreground">Tổng trước VAT</TableCell>
                      <TableCell phai className="text-foreground">{fmtVnd(don.total_net)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell phai colSpan={8} className="text-muted-foreground">Tiền VAT</TableCell>
                      <TableCell phai className="text-foreground">{fmtVnd(don.total_vat_tien)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell phai colSpan={8} className="font-medium text-foreground">Tổng sau VAT</TableCell>
                      <TableCell phai className="text-base font-semibold text-foreground">{fmtVnd(don.total_vat)}</TableCell>
                    </TableRow>
                  </TableFooter>
                  )}
                </Table>
              </TableWrap>

            {laDonTang && (
              <p className="text-xs text-muted-foreground">
                Đơn tặng lấy từ bảng lịch sử mua (<code>customer_purchases</code>) — bảng này không lưu giá,
                nên đơn tặng không có số tiền. Không phải lỗi hiển thị.
              </p>
            )}

            {/* 31 ô Sheet bổ sung.
                CEO 24/08: *"ko biết có lưu hay ko vì ko hiển thị lại"*. Trước đây trang này
                chỉ hiện Ghi chú; muốn xem 30 ô kia phải bấm Sửa — tức là để kiểm tra app có
                ghi đúng không thì phải mở màn SỬA, nơi lỡ tay là đổi dữ liệu thật.
                Chỉ hiện ô CÓ giá trị: đơn POU mà bày 20 ô POE trống thì đọc mệt hơn là không có. */}
            {don.oSheet && <OSheet o={don.oSheet} />}

            {(don.note || don.lines.some((l) => l.note)) && (
              <Card>
                <CardHeader>
                  <CardTitle role="heading" aria-level={2}>Ghi chú</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">
                    {don.note && <li>{don.note}</li>}
                    {don.lines.filter((l) => l.note).map((l) => (
                      <li key={l.key}>{l.note}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        }
        ben={
          <div className="space-y-4">
            <Card>
              <PropertyList>
                <Field label="Ngày" value={hienNgay(don.order_date)} />
                <Field
                  label="Khách"
                  value={
                    don.customer_code ? (
                      <Link href={`/sales/khach/${encodeURIComponent(don.customer_code)}`} className="text-(--color-text-info) hover:underline">
                        {don.customer_name || don.customer_code}
                      </Link>
                    ) : (
                      don.customer_name
                    )
                  }
                />
                <Field label="Tỉnh/TP" value={don.province} />
                <Field
                  label="Kênh"
                  value={don.channel ? don.channel + (don.channel_detail ? ` · ${don.channel_detail}` : '') : null}
                />
                <Field label="Tình trạng hàng" value={<StatusBadge value={don.fulfillment_status} />} />
                <Field label="Thanh toán" value={<StatusBadge value={don.payment_status} />} />
                <Field label="Hình thức TT" value={don.payment_method} />
                <Field label="Số dòng" value={don.lines.length} />
                {laDonTang ? (
                  <Field label="Tổng sau VAT" value={<span className="text-muted-foreground">không có dữ liệu tiền</span>} />
                ) : (
                  <Field label="Tổng sau VAT" value={<span className="font-semibold">{fmtVnd(don.total_vat)}</span>} />
                )}
              </PropertyList>
            </Card>

            {/* Cả đơn từ Sheet (05/11/2026: ô bổ sung đồng bộ từ Sheet Sales) */}
            {(don.address || don.partner_order_code || don.shipping_code || don.install_date) && (
              <Card>
                <PropertyList>
                  <Field label="Địa chỉ" value={don.address} />
                  <Field label="Mã đơn đối tác" value={don.partner_order_code} />
                  <Field label="Mã vận đơn" value={don.shipping_code} />
                  <Field label="Ngày lắp đặt" value={hienNgay(don.install_date)} />
                </PropertyList>
              </Card>
            )}
          </div>
        }
      />
    </SalesScreen>
  )
}

/** Có gì để hiện không — chuỗi rỗng, null, và `false` của ô tick đều coi như trống. */
function coGiaTri(v: unknown): boolean {
  if (v == null) return false
  if (typeof v === 'boolean') return v
  if (typeof v === 'string') return v.trim() !== ''
  if (typeof v === 'number') return true
  return true
}

function hienGiaTri(khoa: string, v: unknown) {
  if (O_TICK.has(khoa)) return <span className="text-(--color-text-success)">✓ có</span>
  if (O_TIEN.has(khoa)) return fmtVnd(Number(v) || 0)
  if (O_NGAY.has(khoa)) return hienNgay(String(v))
  const chu = String(v)
  // Link tracking bấm được — dán vào rồi mà phải copy tay thì thà không lưu.
  if (khoa === 'tracking_url' && /^https?:\/\//.test(chu)) {
    return (
      <a href={chu} target="_blank" rel="noopener noreferrer" className="break-all text-(--color-text-info) hover:underline">
        {chu}
      </a>
    )
  }
  return <span className="whitespace-pre-wrap">{chu}</span>
}

function OSheet({ o }: { o: Record<string, unknown> }) {
  const khoi = KHOI_O_SHEET
    .map((k) => ({ ten: k.ten, o: k.o.filter((x) => coGiaTri(o[x])) }))
    .filter((k) => k.o.length > 0)
  if (khoi.length === 0) return null
  return (
    // Card DS + tiêu đề nhóm của PropertyList (`tieuDe` → h3) — thay section + nhãn chữ hoa tự vẽ.
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>Thông tin thêm</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {khoi.map((k) => (
          <div key={k.ten}>
            <PropertyList tieuDe={k.ten}>
              {k.o.map((x) => (
                <Field key={x} label={NHAN_O_SHEET[x] ?? x} value={hienGiaTri(x, o[x])} />
              ))}
            </PropertyList>
          </div>
        ))}
      </CardContent>
      <p className="mt-3 text-xs text-muted-foreground">
        Chỉ hiện ô đã điền. Ô để trống không hiện — bấm <b>Sửa</b> để xem và điền đủ danh sách.
      </p>
    </Card>
  )
}

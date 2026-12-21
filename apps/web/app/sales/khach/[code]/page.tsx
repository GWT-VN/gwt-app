import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DetailLayout } from '@/components/ui/detail-layout'
import { EmptyState } from '@/components/ui/empty-state'
import { PropertyList } from '@/components/ui/property-list'
import { Table, TableWrap, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { PageHeader } from '@/components/ui/page-header'
import { MaBanGhi } from '@/components/khung/DuongVe'
import { NutQuayLai } from '@/components/NutQuayLai'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { chiTietKhach } from '../../actions'
import { isAppCustomer } from '../../_db'
import { CustomerActions } from '../../CustomerActions'
import { Field, SalesScreen, TabBadge, fmtPhone, fmtQty } from '../../_ui'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { TabHoSo } from './tab-ho-so'

export const metadata = { title: 'Hồ sơ khách · GWT Sales' }
export const dynamic = 'force-dynamic'

export default async function ChiTietKhachPage({
  params, searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  await requireNhanSu()
  if (!(await coTheVaoSales())) redirect('/?loi=khong_du_quyen')
  const { code } = await params
  const { tab } = await searchParams
  const data = await chiTietKhach(decodeURIComponent(code))
  if (!data) notFound()
  const { customer: c, daNoiCS, purchases } = data
  // Máy/bảo hành/bảo trì/ticket CỐ Ý không hiện ở Sales — CEO chốt 22/08: mấy thứ đó
  // xem bên CSKH. Nhồi vào đây là hai khu hiện hai bản của cùng một dữ liệu rồi lệch nhau.
  const dangXem = tab === 'don' ? 'don' : 'hoso'
  const nen = `/sales/khach/${encodeURIComponent(c.customer_code)}`

  // Bảng dòng mua: viền DS (`TableWrap vien`), rỗng = EmptyState — số dòng nằm ở nhãn tab (TabsCount), không lặp tiêu đề khối.
  const bangDon =
    purchases.length === 0 ? (
      <EmptyState tieuDe="Chưa có dòng mua nào." />
    ) : (
      <TableWrap vien>
        <Table variant="thuong" aria-label="Sản phẩm đã mua">
          <TableHeader>
            <TableRow>
              <TableHead>Ngày</TableHead>
              <TableHead>Đơn</TableHead>
              <TableHead>Sản phẩm</TableHead>
              <TableHead>Mã nội bộ</TableHead>
              <TableHead>Danh mục</TableHead>
              <TableHead phai>SL</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchases.map((p) => (
              <TableRow key={p.key}>
                <TableCell className="whitespace-nowrap text-muted-foreground">{hienNgay(p.order_date)}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {p.order_code ? (
                    <Link href={`/sales/don/${encodeURIComponent(p.order_code)}`} className="inline-flex items-center gap-1.5 text-(--color-text-info) hover:underline">
                      <TabBadge tab={p.source_tab} />
                      <span className="text-xs">{p.order_code}</span>
                    </Link>
                  ) : (
                    <TabBadge tab={p.source_tab} />
                  )}
                </TableCell>
                <TableCell className="text-foreground">
                  <span className="inline-flex items-center gap-2">
                    {p.product_name}
                    {p.is_gift && <Badge variant="soft" color="warning">Tặng</Badge>}
                  </span>
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">{p.internal_code}</TableCell>
                <TableCell className="text-muted-foreground">{[p.category_l1, p.category_l2].filter(Boolean).join(' / ')}</TableCell>
                <TableCell phai className="text-foreground">{fmtQty(p.quantity)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
    )

  const hoSo = (
    <DetailLayout
      benKhiHep="duoi"
      nhanBen="Thông tin bán hàng"
      chinh={
        <Card>
          <PropertyList tieuDe="Thông tin liên hệ">
            {/* Trống → null: PropertyRow hiện "Chưa có" mờ (fmtPhone trả "—" khi trống). */}
            <Field label="SĐT" value={c.phone ? fmtPhone(c.phone) : null} />
            <Field label="Tỉnh/TP" value={c.province} />
            <Field label="Địa chỉ" value={c.address} />
            <Field label="Email" value={c.email} />
            <Field label="Công ty (HĐ)" value={c.company_invoice} />
            <Field label="MST" value={c.tax_code} />
            <Field label="Địa chỉ công ty" value={c.dia_chi_cty} />
            <Field label="SĐT công ty" value={c.sdt_cty} />
            <Field label="Người đại diện" value={c.nguoi_dai_dien} />
            <Field label="Chức danh" value={c.chuc_vu_dai_dien} />
            {c.note && <Field label="Ghi chú" value={<span className="whitespace-pre-wrap">{c.note}</span>} />}
          </PropertyList>
        </Card>
      }
      ben={
        <Card>
          <PropertyList tieuDe="Thông tin bán hàng">
            <Field label="Số đơn" value={`${c.total_orders ?? 0}${c.total_gift_orders ? ` (+${c.total_gift_orders} tặng)` : ''}`} />
            <Field label="Mua lần đầu" value={hienNgay(c.first_order_date)} />
            <Field label="Mua gần nhất" value={hienNgay(c.last_order_date)} />
            <Field label="Kênh" value={c.kenh} />
            <Field label="Sales phụ trách" value={c.sales_owner} />
            <Field label="Mã khách (hệ mới)" value={c.ma_kh} />
          </PropertyList>
        </Card>
      }
    />
  )

  return (
    <SalesScreen className="max-w-[1100px] space-y-6">
      {/* Đường dẫn phẳng "‹ Khách hàng / tên" như mọi trang chi tiết (CEO 09/12 — thay link "← Khách hàng" tự vẽ). */}
      <NutQuayLai macDinh="/sales/khach" nhan="Khách hàng" hienTai={c.name || c.customer_code} />
      {/* Đầu trang như trang khách CSKH: mã trên tên, không lặp mã ở meta. */}
      <PageHeader
        duongDan={<MaBanGhi hienTai={<span className="font-medium tabular-nums">{c.customer_code}</span>} />}
        tieuDe={c.name || '(chưa có tên)'}
        meta={[
          <Badge key="lien-ket" variant="soft" color={daNoiCS ? 'success' : 'secondary'}>
            {daNoiCS ? 'Đã nối hồ sơ CS' : 'Chưa nối CS'}
          </Badge>,
          ...(!isAppCustomer(c.customer_code) ? ['Khách từ Sheet — sửa được các ô của app'] : []),
        ]}
        hanhDong={isAppCustomer(c.customer_code)
          ? <CustomerActions customerCode={c.customer_code} />
          : <Button variant="outline" asChild><Link href={nen + '/sua'}>Sửa hồ sơ</Link></Button>}
      />

      {/* Hàng tab DS (Tabs line + kẻ mờ, như trang khách CSKH) thay hàng link gạch chân tự vẽ; `?tab=don` vẫn mở tab Đơn. */}
      <TabHoSo
        dau={dangXem}
        aria="Phần hồ sơ khách"
        tabs={[
          { gt: 'hoso', nhan: 'Hồ sơ', noiDung: hoSo },
          { gt: 'don', nhan: 'Đơn đã mua', dem: purchases.length, noiDung: bangDon },
        ]}
      />
    </SalesScreen>
  )
}

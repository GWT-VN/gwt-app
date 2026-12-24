import type { ReactNode } from 'react'
import { CalendarBlank, CreditCard, MapPin, Receipt, Storefront, Truck, User, UserCircle, Wrench } from '@phosphor-icons/react/ssr'
import { bangCskh } from '@/lib/cskh/bang'
import { BangSanPhamDon } from '@/components/khach/BangSanPhamDon'
import { DongIcon, NhomNho } from '@/components/khach/dong-icon'
import { MaBanGhi } from '@/components/khung/DuongVe'
import { ManV2 } from '@/components/khung/ManV2'
import { ThaoTacChiTiet } from '@/components/khung/ThaoTacChiTiet'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { Badge } from '@/components/ui/badge'
import { coChipThuocTinh, HangChipThuocTinh } from '@/components/ui/chip-thuoc-tinh'
import { PageHeader } from '@/components/ui/page-header'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Separator } from '@/components/ui/separator'
import { TheGap } from '@/components/ui/the-gap'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { dataClient } from '@/lib/nen-tang/db'
import { coTheVaoCS, coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { chiTietDon } from '../../actions'
import { OrderActions } from '../../OrderActions'
import { StatusBadge, TabBadge, fmtVnd } from '../../_ui'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import {
  NHAN_O_SHEET, KHOI_O_SHEET, O_TICK, O_TIEN, O_NGAY,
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
    const { data: cs } = ma ? await bangCskh('cs_customers').select('id').eq('customer_code', ma).maybeSingle() : { data: null }
    const id = (cs as { id?: string } | null)?.id
    if (id) redirect(`/khach/${id}?tab=don-hang&don=${encodeURIComponent(don.order_code)}`)
  }
  // Đơn TẶNG chỉ có ở customer_purchases, bảng đó không có cột tiền.
  const laDonTang = don.source_tab === 'DON_TANG'
  const kenh = [don.channel, don.channel_detail].filter(Boolean).join(' · ')
  const ghiChu = [don.note, ...don.lines.map((l) => l.note)].filter((x): x is string => !!x?.trim())
  const coGiao = don.partner_order_code || don.shipping_code || don.install_date

  // Cùng khuôn trang khách (CEO 24/12 "layout đơn hàng chưa clean như detail KH"): khung chi tiết chung · mã + tên · hàng chip ·
  // lưới 2/3 nội dung + 1/3 thẻ Thông tin. Ô trống không hiện.
  return (
    <ManV2>
      <KhungTrangChiTiet
        ve={{ nhan: 'Đơn hàng', href: '/sales' }}
        nhanDs="đơn"
        hienTai={don.order_code}
        thaoTac={<ThaoTacChiTiet ma={don.order_code} nhanMa="mã đơn" them={don.is_app && <OrderActions orderCode={don.order_code} />} />}
      >
        <div className="contents [&_[data-slot=page-header-top]]:min-h-0">
          <PageHeader
            duongDan={<MaBanGhi hienTai={<span className="font-medium normal-nums">{don.order_code}</span>} />}
            tieuDe={don.customer_name || don.order_code}
          />
        </div>
        <HangChipThuocTinh aria-label="Thông tin đơn" className="mt-4">
          <TabBadge tab={don.source_tab} className={coChipThuocTinh} />
          <StatusBadge value={don.fulfillment_status} className={coChipThuocTinh} />
          <StatusBadge value={don.payment_status} className={coChipThuocTinh} />
          <Badge variant="soft" color={don.is_app ? 'info' : 'secondary'} className={coChipThuocTinh}>
            {don.is_app ? 'Đơn tạo từ app' : 'Từ Google Sheet'}
          </Badge>
          {don.is_app && don.theo_sheet && (
            <Badge variant="soft" color="warning" className={coChipThuocTinh} title="Đơn đã ghi lên Google Sheet Sales. Ô Sheet có (tình trạng, thanh toán, sản phẩm…) hiện theo Sheet — nguồn chuẩn. Sửa ở đây: bot chỉ ghi lên Sheet các ô vừa đổi.">
              Đang hiện bản Google Sheet
            </Badge>
          )}
        </HangChipThuocTinh>
        <Separator className="mt-4" />
        <div className="mt-4 grid grid-cols-1 items-start gap-3 @[680px]:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-3 border-none border-current @[680px]:col-span-2">
            <TheGap coDinh ke tieuDe="Sản phẩm" className="@container">
              <BangSanPhamDon don={don} dayDu />
              {laDonTang && <p className="mt-3 mb-0 text-xs text-muted-foreground">Đơn tặng không lưu giá nên không có số tiền.</p>}
            </TheGap>
            {/* CEO 24/08 "ko biết có lưu hay ko vì ko hiển thị lại": ô bổ sung của Sheet phải xem được ở đây, chỉ hiện ô đã điền. */}
            {don.oSheet && <OSheet o={don.oSheet} />}
            {ghiChu.length > 0 && (
              <TheGap coDinh ke tieuDe="Ghi chú">
                <div className="flex flex-col gap-2 border-none border-current">
                  {ghiChu.map((g, i) => <p key={i} className="m-0 whitespace-pre-line">{g}</p>)}
                </div>
              </TheGap>
            )}
          </div>
          <TheGap coDinh ke tieuDe="Thông tin" className="min-w-0">
            <div className="flex flex-col gap-5 border-none border-current">
              <NhomNho nhan="Khách hàng">
                <DongIcon icon={<User />} nhan="Khách">
                  {don.customer_code ? (
                    <Link href={`/sales/khach/${encodeURIComponent(don.customer_code)}`} prefetch={false} className="hover:underline">
                      {don.customer_name || don.customer_code}
                    </Link>
                  ) : don.customer_name}
                </DongIcon>
                <DongIcon icon={<MapPin />} nhan="Địa chỉ">
                  {[don.address, don.province && !don.address?.includes(don.province) && don.province].filter(Boolean).join(', ')}
                </DongIcon>
              </NhomNho>
              <NhomNho nhan="Đơn hàng">
                <DongNhan icon={<CalendarBlank />} nhan="Ngày đặt">{hienNgay(don.order_date, 'day-du')}</DongNhan>
                <DongNhan icon={<Storefront />} nhan="Kênh">{kenh}</DongNhan>
                <DongNhan icon={<CreditCard />} nhan="Hình thức thanh toán">{don.payment_method}</DongNhan>
                <DongNhan icon={<UserCircle />} nhan="Người tạo">{don.created_by}</DongNhan>
              </NhomNho>
              {coGiao && (
                <NhomNho nhan="Giao hàng">
                  <DongNhan icon={<Truck />} nhan="Mã vận đơn">{don.shipping_code}</DongNhan>
                  <DongNhan icon={<Wrench />} nhan="Ngày lắp đặt">{hienNgay(don.install_date, 'day-du')}</DongNhan>
                  <DongNhan icon={<Receipt />} nhan="Mã đơn đối tác">{don.partner_order_code}</DongNhan>
                </NhomNho>
              )}
            </div>
          </TheGap>
        </div>
      </KhungTrangChiTiet>
    </ManV2>
  )
}

/** Dòng "nhãn mờ trên, giá trị dưới" của thẻ Thông tin (như Ngày sinh ở trang khách). Trống → bỏ dòng. */
function DongNhan({ icon, nhan, children }: { icon: ReactNode; nhan: string; children?: ReactNode }) {
  if (!children) return null
  return (
    <DongIcon icon={icon} nhan={nhan}>
      <span aria-hidden="true" className="block text-muted-foreground">{nhan}</span>
      {children}
    </DongIcon>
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
  if (O_TICK.has(khoa)) return 'Có'
  if (O_TIEN.has(khoa)) return fmtVnd(Number(v) || 0)
  if (O_NGAY.has(khoa)) return hienNgay(String(v))
  const chu = String(v)
  // Link tracking bấm được — dán vào rồi mà phải copy tay thì thà không lưu.
  if (khoa === 'tracking_url' && /^https?:\/\//.test(chu)) {
    return (
      <a href={chu} target="_blank" rel="noopener noreferrer" className="break-all hover:underline">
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
    <TheGap coDinh ke tieuDe="Thông tin thêm" className="@container">
      <div className="flex flex-col gap-5 border-none border-current">
        {khoi.map((k) => (
          <section key={k.ten} aria-label={k.ten} className="flex flex-col gap-2">
            <h3 className="m-0 text-[12px] leading-[18px] font-medium text-muted-foreground">{k.ten}</h3>
            {/* Lưới ô "nhãn trên, giá trị dưới" như chi tiết đơn ở tab Đơn hàng của trang khách. */}
            <div className="grid grid-cols-2 items-start gap-x-6 gap-y-3 border-none border-current @[480px]:grid-cols-3">
              {k.o.map((x) => (
                // Chữ dài (quà tặng, địa chỉ xuất HĐ…) chiếm cả hàng, không nhốt trong 1/3 cột.
                <PropertyList key={x} layout="stack" className={String(o[x]).length > 40 ? 'col-span-full' : undefined}>
                  <PropertyRow nhan={NHAN_O_SHEET[x] ?? x}>{hienGiaTri(x, o[x])}</PropertyRow>
                </PropertyList>
              ))}
            </div>
          </section>
        ))}
      </div>
    </TheGap>
  )
}

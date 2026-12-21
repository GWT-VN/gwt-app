import Link from 'next/link'
import { MaBanGhi, MucGiua } from '@/components/khung/DuongVe'
import { ThaoTacChiTiet } from '@/components/khung/ThaoTacChiTiet'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { duongHoSoKhach } from '@/lib/khach/duong'
import { notFound } from 'next/navigation'
import { getMachine, mayKhoInfo, ticketsOfSerial, lichSuSerial, dsTrangThai, daiLyCuaMay, donDaiLyChon, doiTacChon } from '@/app/actions'
import { NHAN_DO_CHAC } from '@/lib/danhSach'
import { WarrantyBadge } from '@/components/Badge'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ActivateForm } from '@/components/ActivateForm'
import { TicketList } from '@/components/TicketList'
import { LoiCuaMay } from '@/components/LoiCuaMay'
import { QuanLyMay } from '@/components/QuanLyMay'
import { GanDaiLy } from '@/components/GanDaiLy'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { docChoSerial } from '@/app/may/chua-serial-actions'
import { BoSungSerial } from '@/components/bh/BoSungSerial'
import { docThongTinLap } from '@/app/may/huy-lap-actions'
import { QuanLyLap } from '@/components/bh/QuanLyLap'
import { docAnToan } from '@/lib/loi/anToan'
import { ManV2 } from '@/components/khung/ManV2'
import { differenceInMonths, parseISO } from 'date-fns'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Meter } from '@/components/ui/meter'
import { PageHeader } from '@/components/ui/page-header'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'

/** Một thẻ của trang máy: Card DS + tiêu đề cấp 2 (thay `section` + `h2` tự vẽ). */
function The({ tieuDe, children }: { tieuDe: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {tieuDe}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

/** Thuộc tính máy = PropertyList DS (trống → "Chưa có" mờ như panel Xem nhanh), giá trị mã dùng số đều. */
function ThuocTinhMay({ rows }: { rows: { label: string; value: React.ReactNode; mono?: boolean }[] }) {
  return (
    <PropertyList>
      {rows.map(({ label, value, mono }) => (
        <PropertyRow key={label} nhan={label}>
          {mono && value ? <span className="tabular-nums">{value}</span> : value}
        </PropertyRow>
      ))}
    </PropertyList>
  )
}

/** Đầu trang chi tiết như trang khách / ticket: mã (serial) trên tiêu đề, hàng mã bỏ cao tối thiểu của PageHeader. */
function DauTrang({ serial, tieuDe, meta }: { serial: string; tieuDe: React.ReactNode; meta: React.ReactNode[] }) {
  return (
    <div className="contents [&_[data-slot=page-header-top]]:min-h-0">
      <PageHeader duongDan={<MaBanGhi hienTai={<span className="font-medium tabular-nums">{serial}</span>} />} tieuDe={tieuDe} meta={meta} />
    </div>
  )
}

export default async function MachinePage({ params }: { params: Promise<{ serial: string }> }) {
  const { serial } = await params
  const serialGoc = decodeURIComponent(serial)
  const m = await getMachine(serialGoc)
  // Máy CHƯA lắp khách không có trong v_installed_base -> vẫn cho xem trang máy KHO
  // (thông tin gọn + nhật ký vòng đời trạng thái), thay vì 404.
  if (!m) return <MayKhoView serial={serialGoc} />
  const [tickets, vongDoi, quyen, dsTT, daiLy, donDaiLy, doiTacDs, { data: cho }, { data: lap }] = await Promise.all([
    ticketsOfSerial(m.serial), lichSuSerial(m.serial), hoiQuyen({
      lichKT: ['cs.ky_thuat.ho_so', 'QUANLY'],
      lapThuDoi: ['cs.may.lap_thu_doi', 'QUANLY'],
      suaKhach: ['cs.khach.xin_xoa', 'NHANVIEN'],
      khoSerial: ['cs.serial.kho', 'QUANLY'],
      kichHoat: ['cs.may.kich_hoat_bh', 'NHANVIEN'],
    }), dsTrangThai(), daiLyCuaMay(m.serial), donDaiLyChon(), doiTacChon(),
    // Cờ chờ bổ sung serial (18/11) — chưa áp migration thì coi như không chờ.
    docAnToan('docChoSerial', () => docChoSerial(m.serial), { cho_serial: false, internal_code: null }),
    // Bộ combo + huỷ lắp (nhập nhầm) bất cứ lúc nào + sửa ngày cả bộ (18/11). Đọc lỗi → không hiện khung.
    docAnToan('docThongTinLap', () => docThongTinLap(m.serial), null),
  ])
  // Máy này có phải máy THAY THẾ (đổi máy cho khách) không -> hiện tính chuyển tiếp.
  const suKienThayThe = vongDoi.su_kien.find((s) => s.su_kien === 'doi_may_lap_moi')

  // Chỉ chứa DỮ LIỆU, không chứa JSX — cách hiển thị do chỗ render quyết định.
  // (Để JSX trong mảng thì eslint react/jsx-key báo lỗi, dù ở đây không cần key.)
  const rows: { label: string; value: React.ReactNode; mono?: boolean }[] = [
    { label: 'Serial', value: m.serial, mono: true },
    { label: 'Máy', value: m.product_name },
    { label: 'Mã nội bộ', value: m.internal_code, mono: true },
    { label: 'Nhóm', value: m.category_l2 },
    {
      label: 'Ngày bắt đầu BH',
      value: (
        <>
          {hienNgay(m.warranty_start ?? m.install_date)}
          {/* Ngày đoán phải nhìn ra ngay — nếu không, CS đọc hạn BH rồi báo chắc nịch
              cho khách trong khi mốc gốc chỉ là ước lượng. */}
          {m.ngay_lap_do_chac && m.ngay_lap_do_chac !== 'chinh_xac' && (
            <Badge variant="soft" color="warning" className="ml-2">
              {NHAN_DO_CHAC[m.ngay_lap_do_chac]} — ngày chỉ là ước lượng
            </Badge>
          )}
        </>
      ),
    },
    { label: 'Trạng thái máy', value: m.status },
    { label: 'Hết BH máy', value: hienNgay(m.warranty_full_end) },
    { label: 'Hết BH linh kiện', value: hienNgay(m.warranty_core_end) },
    ...(m.ghi_chu ? [{ label: 'Ghi chú', value: m.ghi_chu }] : []),
  ]
  // Chỉ vẽ khi BH đang tính thật (đã kích hoạt + có chính sách) — cùng điều kiện với WarrantyBadge; "còn/hết" lấy cờ
  // `con_han_may` của view (so CURRENT_DATE trên DB) để không lệch badge ngay ngày hết hạn (server chạy UTC).
  const bh = m.warranty_activated && m.co_chinh_sach_bh ? thoiHanBH(m.warranty_start ?? m.install_date, m.warranty_full_end, !!m.con_han_may) : null

  return (
    <ManV2>
      {/* Khung trang chi tiết dùng chung (trang khách / ticket): thanh trên dính "‹ danh sách / … / serial" + thao tác, cột danh
          sách vừa mở. Máy thuộc khách → "‹ Khách hàng / tên khách / serial" như ticket (CEO 09/12); chưa lắp → "‹ Máy đã lắp / serial". */}
      <KhungTrangChiTiet
        ve={m.customer_id ? { nhan: 'Khách hàng', href: '/khach-hang' } : { nhan: 'Kho serial', href: '/serial?tt=da_lap&view=da_lap' }}
        tenDs="Máy"
        nhanDs="máy"
        giua={m.customer_id ? <MucGiua href={duongHoSoKhach(m.customer_id)}>{m.customer_name ?? 'Khách'}</MucGiua> : null}
        hienTai={m.serial}
        thaoTac={<ThaoTacChiTiet ma={m.serial} nhanMa="serial" />}
      >
        <DauTrang serial={m.serial} tieuDe={m.product_name ?? m.serial} meta={[<WarrantyBadge key="bh" m={m} />]} />
        {/* Thẻ ↔ thẻ 12 như trang khách (CEO 01/12). */}
        <div className="mt-4 flex min-w-0 flex-col gap-3 border-none border-current">
          {cho.cho_serial && <BoSungSerial maTam={m.serial} internalCode={cho.internal_code ?? m.internal_code} choSua={quyen.kichHoat} />}
          {lap && <QuanLyLap serial={m.serial} tt={lap} choSua={quyen.kichHoat} />}

          <The tieuDe="Khách hàng">
            {suKienThayThe && (
              <Alert color="info" className="mb-3">
                <AlertDescription>
                  <strong>Máy thay thế</strong> — {suKienThayThe.ghi_chu ?? 'kế thừa bảo hành + khách của máy cũ'}
                </AlertDescription>
              </Alert>
            )}
            {m.customer_id ? (
              <p className="text-sm">
                <Link href={`/khach/${m.customer_id}`} prefetch={false} className="text-foreground underline font-medium">
                  {m.customer_name}
                </Link>
                <span className="text-muted-foreground"> · </span>
                <span className="tabular-nums text-xs">{m.primary_phone ?? <span className="text-(--color-text-warning)">chưa có SĐT</span>}</span>
              </p>
            ) : <p className="text-sm text-muted-foreground">Chưa gắn khách</p>}
          </The>

          <The tieuDe="Thông tin máy">
            <ThuocTinhMay rows={rows} />
            {bh && (
              <Meter
                className="mt-4"
                nhan="Thời hạn bảo hành máy"
                value={bh.daQua}
                max={bh.tong}
                giaTri={bh.con > 0 ? `còn ${bh.con} tháng` : 'Hết bảo hành'}
                color={bh.con <= 0 ? 'danger' : bh.con <= 3 ? 'warning' : undefined}
              />
            )}
          </The>

          <The tieuDe="Lõi lọc & lịch thay">
            <LoiCuaMay serial={m.serial} />
            {quyen.lichKT && m.customer_id && (
              <Button asChild className="mt-3">
                <Link href={`/ky-thuat?kh=${m.customer_id}&loai=thay_loi&ref=${encodeURIComponent(m.serial)}`}>+ Tạo lịch kỹ thuật (thay lõi máy này)</Link>
              </Button>
            )}
          </The>

          <The tieuDe={`Ticket của máy này (${tickets.length})`}>
            <TicketList tickets={tickets} empty="Máy này chưa có ticket nào." />
          </The>

          <The tieuDe="Bảo hành">
            {/* Mã bộ combo không có bảo hành riêng — bảo hành nằm ở từng thiết bị (18/11: bấm nhầm ở đây tạo BH vô nghĩa). */}
            {lap?.la_bo ? (
              <p className="text-sm text-muted-foreground">Bảo hành tính theo <strong>từng thiết bị</strong> trong bộ (danh sách ở trên). Đổi ngày cho cả bộ bằng nút &quot;Sửa ngày bảo hành cả bộ&quot;.</p>
            ) : (
              <ActivateForm
                serial={m.serial}
                defaultDate={m.warranty_start ?? m.install_date}
                activated={m.warranty_activated}
                hasPolicy={m.co_chinh_sach_bh}
              />
            )}
          </The>

          <The tieuDe="Quản lý máy">
            <GanDaiLy serial={m.serial} daiLyTen={daiLy.dai_ly_ten}
              daiLyDon={daiLy.dai_ly_don} doiTacList={doiTacDs} donList={donDaiLy} />

            <QuanLyMay serial={m.serial} internalCode={m.internal_code} trangThai={vongDoi.trang_thai} suKien={vongDoi.su_kien}
              dangLap={!!m.customer_id} ds={dsTT}
              choLapThuDoi={quyen.lapThuDoi} choSuaKhach={quyen.suaKhach} choKhoSerial={quyen.khoSerial} />
          </The>
        </div>
      </KhungTrangChiTiet>
    </ManV2>
  )
}

/** Tháng BH máy đã qua / tổng / còn (tháng tròn, tính tới hôm nay). Thiếu một trong hai mốc → null (không vẽ Meter).
 *  `conHan` = cờ `con_han_may` của DB — nguồn duy nhất cho "còn / hết" (khớp WarrantyBadge). */
function thoiHanBH(batDau: string | null, hetHan: string | null, conHan: boolean) {
  if (!batDau || !hetHan) return null
  const dau = parseISO(batDau)
  const cuoi = parseISO(hetHan)
  const tong = differenceInMonths(cuoi, dau)
  if (tong <= 0) return null
  const homNay = new Date()
  const daQua = Math.min(tong, Math.max(0, differenceInMonths(homNay, dau)))
  // Còn < 1 tháng tròn nhưng chưa tới hạn → vẫn "còn 1 tháng", không báo hết sớm.
  return { tong, daQua, con: conHan ? Math.max(1, tong - daQua) : 0 }
}

/** Trang gọn cho máy CHƯA lắp khách (đang ở kho: trưng bày/mkt/bảo trì…). Không có
 *  trong v_installed_base nên thiếu BH/khách; nhưng vẫn cần xem + đổi trạng thái và
 *  NHẤT LÀ nhật ký vòng đời (lịch sử trạng thái theo thời gian). */

async function MayKhoView({ serial }: { serial: string }) {
  const kho = await mayKhoInfo(serial)
  if (!kho) notFound()
  const [vongDoi, quyen, dsTT] = await Promise.all([
    lichSuSerial(kho.serial),
    hoiQuyen({
      lapThuDoi: ['cs.may.lap_thu_doi', 'QUANLY'],
      suaKhach: ['cs.khach.xin_xoa', 'NHANVIEN'],
      khoSerial: ['cs.serial.kho', 'QUANLY'],
    }),
    dsTrangThai(),
  ])
  const mapTT = new Map(dsTT.map((t) => [t.code, t]))
  // Trống → null: PropertyRow hiện "Chưa có" mờ (không "—").
  const nhanTT = (c: string | null) => (c ? mapTT.get(c)?.nhan ?? c : null)
  const rows: { label: string; value: React.ReactNode; mono?: boolean }[] = [
    { label: 'Serial', value: kho.serial, mono: true },
    { label: 'Tên nội bộ', value: kho.ten_noi_bo },
    { label: 'Mã nội bộ', value: kho.ma_noi_bo, mono: true },
    // Trạng thái KHO (lichSuSerial); v_serial_kho.trang_thai là trạng thái kích hoạt BH (chua_kich_hoat) — trước hiện mã thô.
    { label: 'Trạng thái', value: nhanTT(vongDoi.trang_thai) },
  ]

  return (
    <ManV2>
      <KhungTrangChiTiet
        ve={{ nhan: 'Kho serial', href: '/serial' }}
        tenDs="Serial"
        nhanDs="serial"
        hienTai={kho.serial}
        thaoTac={<ThaoTacChiTiet ma={kho.serial} nhanMa="serial" />}
      >
        <DauTrang
          serial={kho.serial}
          tieuDe={kho.ten_noi_bo ?? kho.serial}
          meta={[<Badge key="kho" variant="soft" color="secondary">Máy trong kho — chưa lắp khách</Badge>]}
        />
        <div className="mt-4 flex min-w-0 flex-col gap-3 border-none border-current">
          <The tieuDe="Thông tin máy">
            <ThuocTinhMay rows={rows} />
          </The>

          <The tieuDe="Quản lý máy & lịch sử trạng thái">
            <QuanLyMay serial={kho.serial} internalCode={kho.ma_noi_bo} trangThai={vongDoi.trang_thai} suKien={vongDoi.su_kien}
              dangLap={false} ds={dsTT}
              choLapThuDoi={quyen.lapThuDoi} choSuaKhach={quyen.suaKhach} choKhoSerial={quyen.khoSerial} />
          </The>
        </div>
      </KhungTrangChiTiet>
    </ManV2>
  )
}

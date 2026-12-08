import Link from 'next/link'
import { Suspense } from 'react'
import { HoSoKhach } from '@/components/khach/HoSoKhach'
import { hoSoDemo, hoSoThat, ngayIso } from '@/lib/khach/ho-so'
import { ChiTietTicket } from '@/components/ticket/ChiTietTicket'
import { canhBaoTuQuery } from '@/lib/loi/canhBao'
import { notFound } from 'next/navigation'
import { dongLoiCuaTicket, gomTicketTheoMay } from '@/lib/khach/thong-ke-loi'
import { getCustomer, ticketsOfCustomer, machinesOfCustomer, kenhChon, baoTriCuaKhach, diaChiCuaKhach } from '@/app/actions'
import { DiaChiKhachList } from '@/components/DiaChiKhachList'
import { NuocCuaKhach } from '@/components/NuocCuaKhach'
import { CustomerEditor } from '@/components/CustomerEditor'
import { GopKhachButton } from '@/components/GopKhachButton'
import { GanKenh } from '@/components/GanKenh'
import { KhachTabs } from '@/components/KhachTabs'
import { TicketList } from '@/components/TicketList'
import { WarrantyBadge, vnDate } from '@/components/Badge'
import { NutQuayLai } from '@/components/NutQuayLai'
import { chanDungThem } from './chan-dung-doc'
import { chiTietDonCuaKhach, donHangCuaKhach } from './don-hang-doc'
import { gomDon, tomTatDon } from '@/components/khach/don-hang'
import type { DonChiTiet, DonLine } from '@/app/sales/actions'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { dsTrangThai } from '@/app/ticket/trang-thai-actions'
import { cskhNguon } from '@/lib/cskh/nguon'
import { docAnToan } from '@/lib/loi/anToan'
import type { SuaTicketKhach } from '@/components/khach/HoSoKhach'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { PageHeader } from '@/components/ui/page-header'

/**
 * Sửa nhanh TRẠNG THÁI ở thẻ Ticket gần đây (CEO 04/12 "chỉ cho chỉnh trạng thái"): như trang /ticket — quyền cs.ticket.tao_sua,
 * option trạng thái kiểu Notion khi CSKH_NGUON=md (đọc lỗi → 3 trạng thái cũ). Không quyền → null (chip chỉ đọc).
 */
async function suaTicketKhach(): Promise<SuaTicketKhach | null> {
  const [{ sua }, tt] = await Promise.all([
    hoiQuyen({ sua: ['cs.ticket.tao_sua', 'NHANVIEN'] }),
    cskhNguon() === 'md'
      ? docAnToan('dsTrangThai', () => dsTrangThai().then((ds) => ({ ds })), undefined).then((r) => r.data)
      : Promise.resolve(undefined),
  ])
  return sua ? { ttDs: tt?.ds } : null
}

/**
 * Đơn MẪU của khách demo (tab Đơn hàng, chỉ trong bộ nhớ) — đúng hồ sơ Sales mẫu của tab Insight: 3 đơn bán + 1 đơn tặng
 * (`customers.total_orders` không tính đơn tặng), đơn đầu −425 ngày, gần nhất −5 ngày; máy khớp máy demo (GN610 · GN620 · CTS10).
 */
function donDemo(): DonChiTiet[] {
  const dong = (ma: string, ten: string, sl: number, gia: number | null, them: Partial<DonLine> = {}): DonLine => ({
    key: `${ma}-${ten}`, product_name: ten, internal_code: ma, category_l1: null, category_l2: null, quantity: sl,
    unit_price_vat: gia, amount_vat: gia == null ? null : gia * sl, unit_price_net: null, amount_net: null, vat_pct: 0.08, vat_loai: 'VAT',
    gia_niem_yet: null, khuyen_mai: null, is_gift: false, note: null, ...them,
  })
  const don = (ma: string, lech: number, tab: string, lines: DonLine[], them: Partial<DonChiTiet> = {}): DonChiTiet => {
    const tong = lines.reduce((s, l) => s + (l.amount_vat ?? 0), 0)
    return {
      order_code: ma, order_date: ngayIso(lech).slice(0, 10), source_tab: tab, customer_code: 'KA-0042', customer_name: 'Nguyễn Văn An',
      province: 'Hà Nội', address: null, channel: null, channel_detail: null, fulfillment_status: null, payment_status: null, payment_method: null,
      partner_order_code: null, shipping_code: null, install_date: null, total_vat: tong, total_net: Math.round(tong / 1.08),
      total_vat_tien: tong - Math.round(tong / 1.08), note: null, created_by: null, is_app: false, theo_sheet: false, lines, oSheet: null, ...them,
    }
  }
  return [
    don('DEMO-D1', -425, 'DON_POU', [dong('GPUN-GN610', 'Máy lọc nước GE GN610', 1, 12_900_000, { khuyen_mai: 600_000 }), dong('LOI-GN610-N1', 'Bộ lõi thay năm đầu GN610', 1, 1_200_000)], {
      channel: 'Online', channel_detail: 'Facebook', created_by: 'Trần Thị Lan', fulfillment_status: 'Hoàn thành', payment_status: 'Đã thu đủ', note: 'Lắp kèm vòi cổ ngỗng, bếp tầng 1.',
    }),
    don('DEMO-T1', -420, 'DON_TANG', [dong('GE-BINH-DB', 'Bình lọc nước để bàn GE', 1, null, { is_gift: true, vat_pct: null, vat_loai: null })], { created_by: 'Trần Thị Lan' }),
    don('DEMO-D2', -200, 'DON_POE', [dong('GPUN-GN620', 'Máy lọc nước GE GN620', 1, 18_500_000)], {
      channel: 'Đại lý', channel_detail: 'NPP Long Biên', created_by: 'Trần Thị Lan', fulfillment_status: 'Hoàn thành', payment_status: 'Đã thu đủ',
    }),
    don('DEMO-D3', -5, 'DON_POU', [dong('GPUN-CTS10W', 'Máy lọc nước GE CTS10 (màu trắng)', 1, 9_900_000), dong('LOI-PP-5', 'Lõi PP 5µm', 1, 0, { is_gift: true })], {
      channel: 'Online', channel_detail: 'Zalo', created_by: 'Phạm Minh Đức', fulfillment_status: 'Chờ lắp', payment_status: 'Đã cọc',
      oSheet: { qua_tang: 'CTKM tháng 11: tặng 1 lõi PP thay thế' }, is_app: true,
    }),
  ]
}

/**
 * /khach/[id] = HỒ SƠ KHÁCH v2 (2 cột, 3 tab cố định `?tab=` ticket / thong-tin / bao-tri — CEO 27/11). Màn cũ (tab Máy/Ticket/Bảo trì/Sửa thông tin)
 * giữ ở `?cu=1` tới khi v2 có đủ phần sửa thông tin / kênh / địa chỉ / nước. Dev: `DEMO-KH-*` = khách của ticket Demo.
 */
export default async function CustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const { id } = await params
  const sp = await searchParams
  if (sp.cu === '1') return <TrangKhachCu id={id} />
  if (process.env.NODE_ENV !== 'production' && id.startsWith('DEMO-KH-')) {
    // Hồ sơ demo đọc CHUNG đường với Xem nhanh ticket (lib/khach/ho-so.ts) — một nguồn.
    const h = hoSoDemo(id)
    if (!h) notFound()
    const { may, tickets } = h
    const tenMay = (s: string) => may.find((m) => m.serial === s)?.product_name ?? null
    const DON_DEMO = donDemo()
    const dsDemo = gomDon(
      DON_DEMO.flatMap((d) => d.lines.map((l) => ({ order_code: d.order_code, order_date: d.order_date, source_tab: d.source_tab, is_gift: l.is_gift, product_name: l.product_name }))),
      DON_DEMO.flatMap((d) => d.lines.map((l) => ({ order_code: d.order_code, amount_vat: l.amount_vat, fulfillment_status: d.fulfillment_status }))),
    )
    return (
      <ManV2>
        <Suspense>
          <HoSoKhach
            demo
            suaTicket={await suaTicketKhach()}
            khach={h.khach}
            may={may}
            tickets={tickets}
            dongLoi={tickets.flatMap((x) => dongLoiCuaTicket(x, x.dong_may ?? [], tenMay))}
            baoTri={h.baoTri}
            ghiChu={h.ghiChu}
            ghiChuTicket={h.ghiChuTicket}
            lienHe={h.lienHe}
            diaChiPhu={h.diaChiPhu}
            thongTinKhac={h.thongTinKhac}
            // Tab Insight: lõi lọc (dạng dòng v_core_forecast) + hồ sơ Sales MẪU của chính các máy demo trên.
            chanDung={{
              loi: may.slice(0, 1).flatMap((m) => [
                { ...m, filter_code: 'L1', filter_name: 'Lõi PP 5µm', han_som: ngayIso(-12).slice(0, 10), han_muon: ngayIso(-12).slice(0, 10), tinh_trang: 'QUÁ HẠN' },
                { ...m, filter_code: 'L4', filter_name: 'Màng RO', han_som: ngayIso(20).slice(0, 10), han_muon: ngayIso(50).slice(0, 10), tinh_trang: 'sắp đến hạn (≤30 ngày)' },
                { ...m, filter_code: 'L5', filter_name: 'Lõi T33', han_som: ngayIso(160).slice(0, 10), han_muon: ngayIso(190).slice(0, 10), tinh_trang: 'còn hạn' },
              ]),
              // Mua hàng = tóm tắt của chính các đơn demo (tab Đơn hàng) → hai tab không lệch nhau: 3 đơn + 1 đơn tặng, đầu −425, cuối −5.
              sales: tomTatDon(dsDemo),
              taoLuc: ngayIso(-430),
            }}
            donHang={{ kieu: 'co', ds: dsDemo }}
            donMo={DON_DEMO.find((d) => d.order_code === sp.don) ?? null}
          />
        </Suspense>
      </ManV2>
    )
  }
  // Hồ sơ đọc CHUNG đường với Xem nhanh ticket (lib/khach/ho-so.ts) — một nguồn cho trang khách và các tab ticket.
  const h = await hoSoThat(id)
  if (!h) notFound()
  const { khach, may: machines, tickets, dongTheoMa } = h
  const [kenh, chanDung, donHang, suaTicket] = await Promise.all([
    // Kênh cần quyền he_thong.kenh — thiếu quyền thì Kênh hiện "Chưa có", không hỏng cả hồ sơ.
    kenhChon().catch(() => []),
    // Tab Insight: lõi lọc + đơn Sales (mỗi nguồn hỏng → null, ô hiện câu trống).
    chanDungThem(id, khach.maSales, h.taoLuc),
    // Tab Đơn hàng: đơn Sales theo mã khách Sales (cổng khu Sales; chưa mã / thiếu quyền / lỗi → trạng thái rỗng của tab).
    donHangCuaKhach(khach.maSales),
    suaTicketKhach(),
  ])
  // Đơn đang mở ở tab Đơn hàng (`?don=`, chỉ đơn của chính khách này) — như `?ticket=`: URL đổi → dựng chi tiết.
  const donMo = await chiTietDonCuaKhach(sp.don, donHang)
  const tenMay = (s: string) => machines.find((m) => m.serial === s)?.product_name ?? null
  const dongLoi = tickets.flatMap((t) => dongLoiCuaTicket(t, dongTheoMa[t.ticket_code] ?? [], tenMay))
  // Ticket đang mở ở tab Ticket (CEO 30/11: chi tiết ticket nằm TRONG trang KH): `?ticket=` của khách này; tab Ticket mà chưa
  // chọn → ticket mặc định như HoSoKhach (thẻ máy đầu có ticket, ticket mới nhất). Chỉ dựng khi cần — tab khác không tốn truy vấn.
  // M5 "Máy & ticket" là bản MẶC ĐỊNH (CEO 07/12 "cập nhật máy & ticket mặc định"); `?variant=` khác = phương án cũ.
  const variant = sp.variant ?? 'gop-may'
  const maXem = sp.ticket && tickets.some((t) => t.ticket_code === sp.ticket)
    ? sp.ticket
    : sp.tab === 'ticket' && sp.ticket === undefined && variant !== 'vao' && variant !== 'ben' && variant !== 'tom-tat' && variant !== 'gop-may' ? gomTicketTheoMay(tickets, dongLoi, machines, null).find((n) => n.tickets.length)?.tickets[0]?.ticket_code : undefined
  // PROTOTYPE vứt đi (CEO 01/12 "prototype các version detail của tab ticket"): `?variant=` đổi cách hiện chi tiết ticket.
  const BO = { tab: 'tab', ben: 'tab', 'tom-tat': 'tab', 'hop-thu': 'thuoc-tinh', 'cot-phai': 'chinh', dong: 'dong', 'toi-gian': 'toi-gian', 'moi-nhat': 'moi-nhat', 'viec-tiep': 'viec-tiep', 'van-ban': 'van-ban' } as const
  const bo = sp.variant && sp.variant in BO ? BO[sp.variant as keyof typeof BO] : undefined
  return (
    <ManV2>
      <Suspense>
        <HoSoKhach
          demo={false}
          suaTicket={suaTicket}
          khach={khach}
          may={machines}
          // Dòng máy gắn vào ticket ĐÚNG như danh sách /ticket (lib/loi/anToan) → thẻ ticket đọc cùng trường với bảng (CEO 03/12).
          tickets={tickets}
          dongLoi={dongLoi}
          chiTietPhu={maXem && sp.variant === 'cot-phai' ? <ChiTietTicket ma={maXem} trongKhach bo="phu" /> : null}
          chiTiet={maXem ? { ma: maXem, node: <ChiTietTicket ma={maXem} canhBao={canhBaoTuQuery(sp.canhBao)} trongKhach bo={bo} /> } : null}
          lienHe={h.lienHe}
          diaChiPhu={h.diaChiPhu}
          thongTinKhac={h.thongTinKhac}
          ghiChuTicket={h.ghiChuTicket}
          chanDung={chanDung}
          donHang={donHang}
          donMo={donMo}
          kenh={{ ds: kenh, ...h.kenhKhach }}
          baoTri={h.baoTri}
        />
      </Suspense>
    </ManV2>
  )
}

/** Màn khách cũ (trước v2) — `?cu=1`. */
async function TrangKhachCu({ id }: { id: string }) {
  const { customer, contacts } = await getCustomer(id)
  if (!customer) notFound()
  const [tickets, machines, kenh, baoTri, quyen, diaChi] = await Promise.all([
    ticketsOfCustomer(id), machinesOfCustomer(id), kenhChon(), baoTriCuaKhach(id),
    // Link "Tạo lịch bảo trì" dẫn tới /bao-tri/len-lich, mà trang đó gác bằng
    // cs.bao_tri.tao_plan. Hỏi đúng quyền đó thay vì cờ vai trò thô laQuanLy.
    hoiQuyen({ taoPlan: ['cs.bao_tri.tao_plan', 'QUANLY'] }),
    diaChiCuaKhach(id),
  ])
  const btDaXong = baoTri.filter((v) => v.completed_at).length

  // Bốn khối dưới đây là NGUYÊN nội dung của 4 section cũ, chỉ bỏ dòng <h2> vì
  // nhãn tab đã nói rồi. Không đổi một dòng logic nào bên trong.
  const khoiMay = (
    <section className="bg-card rounded-(--radius-xl) border border-border p-5 ">
      {machines.length === 0 ? (
        <p className="text-sm text-muted-foreground">Khách này chưa có máy nào trong hệ thống.</p>
      ) : (
        <ul className="divide-y border rounded-lg">
          {machines.map((m) => (
            <li key={m.serial} className="px-3 py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/may/${encodeURIComponent(m.serial)}`} prefetch={false} className="text-foreground underline">
                  {m.product_name ?? m.serial}
                </Link>
                <div className="tabular-nums text-xs text-muted-foreground">{m.serial}</div>
                <div className="text-xs text-muted-foreground">Lắp: {vnDate(m.install_date)}</div>
              </div>
              <WarrantyBadge m={m} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  const khoiTicket = (
    <section className="bg-card rounded-(--radius-xl) border border-border p-5 ">
      <TicketList tickets={tickets} empty="Khách này chưa có ticket nào." />
    </section>
  )

  const khoiBaoTri = (
    <section className="bg-card rounded-(--radius-xl) border border-border p-5 ">
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-sm text-muted-foreground">{btDaXong}/{baoTri.length} lượt đã làm</p>
        {quyen.taoPlan && (
          <Link href={`/bao-tri/len-lich?kh=${customer.id}`} prefetch={false} className="text-xs text-(--color-text-info) underline whitespace-nowrap">
            ＋ Tạo lịch bảo trì
          </Link>
        )}
      </div>
      {baoTri.length === 0 ? (
        <p className="text-sm text-muted-foreground">Khách này chưa có lịch bảo trì.</p>
      ) : (
        <ul className="divide-y border rounded-lg text-sm">
          {baoTri.map((v) => {
            const doNuoc = [
              v.tds_truoc != null || v.tds_sau != null ? `TDS ${v.tds_truoc ?? '?'}→${v.tds_sau ?? '?'}` : null,
              v.ph_truoc != null || v.ph_sau != null ? `pH ${v.ph_truoc ?? '?'}→${v.ph_sau ?? '?'}` : null,
              v.do_cung_truoc != null || v.do_cung_sau != null ? `Độ cứng ${v.do_cung_truoc ?? '?'}→${v.do_cung_sau ?? '?'}` : null,
              v.clo_truoc != null || v.clo_sau != null ? `Clo ${v.clo_truoc ?? '?'}→${v.clo_sau ?? '?'}` : null,
            ].filter(Boolean).join(' · ')
            return (
              <li key={v.visit_id} className="px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-foreground">
                    <span className="text-muted-foreground">Lần {v.lan_thu ?? '?'}</span> · {vnDate(v.due_date)}
                    {v.bo_may && <span className="text-muted-foreground"> · {v.bo_may}</span>}
                  </span>
                  {v.completed_at
                    ? <span className="text-xs text-(--color-text-success)">✓ đã làm {vnDate(v.completed_at.slice(0, 10))}</span>
                    : <span className="text-xs text-(--color-text-warning)">chưa làm</span>}
                </div>
                {(doNuoc || v.ket_qua_ghi_chu) && <div className="text-[11px] text-muted-foreground mt-0.5">💧 {doNuoc}{v.ket_qua_ghi_chu ? ` · ${v.ket_qua_ghi_chu}` : ''}</div>}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )

  const khoiThongTin = (
    <div className="space-y-4">
      <section className="bg-card rounded-(--radius-xl) border border-border p-5 ">
        <h2 className="font-medium text-foreground mb-1">Kênh / đối tác</h2>
        <p className="text-xs text-muted-foreground mb-2">Đại lý/KTS/KOL quản lý khách này (taxonomy chung với Sales).</p>
        {/* Nói thẳng kênh này ở đâu ra. Người dùng nhìn ô đã điền sẵn thì mặc định tin là
            có người điền — mà đây là máy suy từ đơn bên Sales, sai được. */}
        {customer.channel_tu_dong && (
          <p className="mb-2 rounded-lg bg-(--color-background-info-surface) px-2.5 py-1.5 text-xs text-(--color-text-info)">
            🤖 Kênh này do <strong>máy tự điền</strong> theo kênh của <strong>đơn đầu tiên</strong> bên
            Sales — chưa ai xác nhận. Sai thì chọn lại; đúng thì bấm <strong>“Đúng rồi, bỏ nhãn”</strong>.
          </p>
        )}
        <GanKenh customerId={customer.id} channelId={customer.channel_id} kenh={kenh} tuDong={customer.channel_tu_dong} />
      </section>
      <CustomerEditor customer={customer} contacts={contacts} />
      <DiaChiKhachList customerId={customer.id} items={diaChi} />

      {/* Lịch sử chất lượng nước — CEO yêu cầu 31/08: xem theo TỪNG LẦN kiểm tra. */}
      <NuocCuaKhach customerId={customer.id} />
    </div>
  )

  return (
    <ManV2>
      <TrangDuLieu className="max-w-4xl">
        <div className="min-w-0 space-y-4">
          <NutQuayLai macDinh="/" />

          {/* Đầu trang: ai — gọi số nào — ở đâu — bao nhiêu máy/ticket/bảo trì.
              Trước đây phải cuộn qua 5 khối dọc mới ráp đủ chừng đó thông tin. */}
          <section className="rounded-(--radius-xl) border border-border bg-card p-5 ">
            <div className="flex items-start gap-4 flex-wrap">
              <span className="grid h-12 w-12 flex-none place-items-center rounded-(--radius-xl) bg-[#fbeadd] text-lg font-bold text-[#8a4a1c]">
                {(customer.full_name ?? '?').trim().slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-[200px] flex-1">
                {/* Mã khách hiện ngay ở đầu hồ sơ: CEO 24/08 cầm mã đi tra mà không màn nào
                    hiện mã. `ma_kh` là mã dùng chung hai khu; `customer_code` là mã nối sang
                    Sales — hiện cả hai vì đang có 4 cặp lệch nhau cần đối chiếu tận nơi. */}
                <PageHeader
                  tieuDe={customer.full_name}
                  meta={[
                    customer.primary_phone
                      ? <span key="sdt" className="tabular-nums">{customer.primary_phone}</span>
                      : <span key="sdt" className="text-(--color-text-warning)">thiếu SĐT</span>,
                    customer.province,
                    customer.source,
                    customer.ma_kh && <span key="ma" className="tabular-nums">{customer.ma_kh}</span>,
                    customer.customer_code && <span key="sales" className="tabular-nums">Sales {customer.customer_code}</span>,
                  ].filter(Boolean)}
                  hanhDong={<GopKhachButton giuId={customer.id} tenGiu={customer.full_name} />}
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-px overflow-hidden rounded-lg border border-border bg-muted">
              {[
                { n: String(machines.length), t: 'Máy đã lắp' },
                { n: String(tickets.length), t: 'Ticket' },
                { n: `${btDaXong}/${baoTri.length}`, t: 'Bảo trì đã làm' },
                { n: String(contacts.length), t: 'Liên hệ' },
              ].map((o) => (
                <div key={o.t} className="bg-muted px-3 py-2.5 text-center">
                  <div className="text-lg font-bold tabular-nums text-foreground">{o.n}</div>
                  <div className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted-foreground">{o.t}</div>
                </div>
              ))}
            </div>
          </section>

          <KhachTabs
            tabs={[
              { khoa: 'may', nhan: `Máy (${machines.length})`, noiDung: khoiMay },
              { khoa: 'ticket', nhan: `Ticket (${tickets.length})`, noiDung: khoiTicket },
              { khoa: 'baotri', nhan: `Bảo trì (${baoTri.length})`, noiDung: khoiBaoTri },
              { khoa: 'thongtin', nhan: '✎ Sửa thông tin', noiDung: khoiThongTin },
            ]}
          />
        </div>
      </TrangDuLieu>
    </ManV2>
  )
}

import 'server-only'

// Dữ liệu ĐỦ của hồ sơ khách — dùng chung trang /khach/[id] và panel Xem nhanh khách (danh sách /khach-hang, Duyệt): CEO 08/12
// "sideview phải chứa đủ hết nội dung của trang chi tiết và các tab". Một đường đọc, không ghép lại ở từng nơi.
import type { ComponentProps } from 'react'
import { kenhChon } from '@/app/actions'
import type { DonChiTiet, DonLine } from '@/app/sales/actions'
import { danhMucLoi } from '@/app/ticket/loi-actions'
import { dsTrangThai } from '@/app/ticket/trang-thai-actions'
import type { HoSoKhach, SuaTicketKhach } from '@/components/khach/HoSoKhach'
import { gomDon, tomTatDon } from '@/components/khach/don-hang'
import { cskhNguon } from '@/lib/cskh/nguon'
import { hoSoDemo, hoSoThat, laKhachDemo, ngayIso } from '@/lib/khach/ho-so'
import { dongLoiCuaTicket } from '@/lib/khach/thong-ke-loi'
import { docAnToan } from '@/lib/loi/anToan'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { chanDungThem } from './chan-dung-doc'
import { chiTietDonCuaKhach, donHangCuaKhach } from './don-hang-doc'

export type HoSoDayDu = Omit<ComponentProps<typeof HoSoKhach>, 'tab'>

/**
 * Sửa nhanh TRẠNG THÁI ở thẻ Ticket gần đây (CEO 04/12 "chỉ cho chỉnh trạng thái"): như trang /ticket — quyền cs.ticket.tao_sua,
 * option trạng thái kiểu Notion khi CSKH_NGUON=md (đọc lỗi → 3 trạng thái cũ). Không quyền → null (chip chỉ đọc).
 */
async function suaTicketKhach(): Promise<SuaTicketKhach | null> {
  const [{ sua }, tt, loi] = await Promise.all([
    hoiQuyen({ sua: ['cs.ticket.tao_sua', 'NHANVIEN'] }),
    cskhNguon() === 'md'
      ? docAnToan('dsTrangThai', () => dsTrangThai().then((ds) => ({ ds })), undefined).then((r) => r.data)
      : Promise.resolve(undefined),
    // Danh mục lỗi cho tiêu đề panel ticket (đổi loại lỗi — CEO 09/12 "không được thay loại lỗi nếu chọn sai"), như /ticket.
    docAnToan('danhMucLoi', () => danhMucLoi(), []).then((r) => r.data),
  ])
  if (!sua) return null
  const dsLoi = loi.map((d) => ({ code: d.code, ten: d.ten, ma_may: d.ma_may, ngung: d.trang_thai === 'ngung', choDuyet: d.trang_thai === 'cho_duyet' }))
  return { ttDs: tt?.ds, dsLoi }
}

/** Quyền thao tác máy ở thẻ máy tab "Máy & ticket" — cặp (mã, luật cũ) KHỚP trang máy cũ / server action tương ứng. */
const quyenMay = () =>
  hoiQuyen({
    kichHoat: ['cs.may.kich_hoat_bh', 'NHANVIEN'],
    lichKT: ['cs.ky_thuat.ho_so', 'QUANLY'],
    lapThuDoi: ['cs.may.lap_thu_doi', 'QUANLY'],
    suaKhach: ['cs.khach.xin_xoa', 'NHANVIEN'],
    khoSerial: ['cs.serial.kho', 'QUANLY'],
    thayLoi: ['cs.may.thay_loi', 'NHANVIEN'],
  })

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

/** Hồ sơ đủ của khách (demo hoặc thật); `don` = đơn đang mở (`?don=`). Không có khách → null. */
export async function hoSoDayDu(id: string, don?: string): Promise<HoSoDayDu | null> {
  if (laKhachDemo(id)) {
    // Hồ sơ demo đọc CHUNG đường với Xem nhanh ticket (lib/khach/ho-so.ts) — một nguồn.
    const h = hoSoDemo(id)
    if (!h) return null
    const { may, tickets } = h
    const tenMay = (s: string) => may.find((m) => m.serial === s)?.product_name ?? null
    const DON_DEMO = donDemo()
    const dsDemo = gomDon(
      DON_DEMO.flatMap((d) => d.lines.map((l) => ({ order_code: d.order_code, order_date: d.order_date, source_tab: d.source_tab, is_gift: l.is_gift, product_name: l.product_name }))),
      DON_DEMO.flatMap((d) => d.lines.map((l) => ({ order_code: d.order_code, amount_vat: l.amount_vat, fulfillment_status: d.fulfillment_status }))),
    )
    return {
      demo: true,
      suaTicket: await suaTicketKhach(),
      quyenMay: await quyenMay(),
      khach: h.khach,
      may,
      tickets,
      dongLoi: tickets.flatMap((x) => dongLoiCuaTicket(x, x.dong_may ?? [], tenMay)),
      baoTri: h.baoTri,
      ghiChu: h.ghiChu,
      ghiChuTicket: h.ghiChuTicket,
      lienHe: h.lienHe,
      diaChiPhu: h.diaChiPhu,
      thongTinKhac: h.thongTinKhac,
      chanDung: {
        loi: may.slice(0, 1).flatMap((m) => [
          { ...m, filter_code: 'L1', filter_name: 'Lõi PP 5µm', han_som: ngayIso(-12).slice(0, 10), han_muon: ngayIso(-12).slice(0, 10), tinh_trang: 'QUÁ HẠN' },
          { ...m, filter_code: 'L4', filter_name: 'Màng RO', han_som: ngayIso(20).slice(0, 10), han_muon: ngayIso(50).slice(0, 10), tinh_trang: 'sắp đến hạn (≤30 ngày)' },
          { ...m, filter_code: 'L5', filter_name: 'Lõi T33', han_som: ngayIso(160).slice(0, 10), han_muon: ngayIso(190).slice(0, 10), tinh_trang: 'còn hạn' },
        ]),
        sales: tomTatDon(dsDemo),
        taoLuc: ngayIso(-430),
      },
      donHang: { kieu: 'co', ds: dsDemo },
      donMo: DON_DEMO.find((d) => d.order_code === don) ?? null,
    }
  }
  const h = await hoSoThat(id)
  if (!h) return null
  const { khach, may: machines, tickets, dongTheoMa } = h
  const [kenh, chanDung, donHang, suaTicket, qMay] = await Promise.all([
    kenhChon().catch(() => []),
    chanDungThem(id, khach.maSales, h.taoLuc),
    donHangCuaKhach(khach.maSales),
    suaTicketKhach(),
    quyenMay(),
  ])
  const tenMay = (s: string) => machines.find((m) => m.serial === s)?.product_name ?? null
  return {
    demo: false,
    suaTicket,
    quyenMay: qMay,
    khach,
    may: machines,
    tickets,
    dongLoi: tickets.flatMap((t) => dongLoiCuaTicket(t, dongTheoMa[t.ticket_code] ?? [], tenMay)),
    lienHe: h.lienHe,
    diaChiPhu: h.diaChiPhu,
    thongTinKhac: h.thongTinKhac,
    ghiChuTicket: h.ghiChuTicket,
    chanDung,
    donHang,
    donMo: await chiTietDonCuaKhach(don, donHang),
    kenh: { ds: kenh, ...h.kenhKhach },
    baoTri: h.baoTri,
  }
}

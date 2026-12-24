// HỒ SƠ KHÁCH = NGUỒN nội dung cho mọi màn đụng tới khách (CEO 07/12 "Detail KH nên là khởi nguồn nội dung cho tất cả mọi
// thứ"): trang khách `/khach/[id]` và các tab của chi tiết ticket (Xem nhanh /ticket, panel ticket ở trang khách) cùng đọc
// từ ĐÂY — một chỗ đọc, một cách ghép, không hai bản lệch nhau. Chỉ chạy ở server (gọi thẳng các hàm đọc DB).
import { bangCskh, cotCskh } from '@/lib/cskh/bang'
import 'server-only'
import { maDaNhanMay } from './da-nhan-may'
import { baoTriCuaKhach, diaChiCuaKhach, getCustomer, machinesOfCustomer, ticketsOfCustomer, type Ticket } from '@/app/actions'
import { thongTinKhacCuaKhach } from '@/app/khach/[id]/thong-tin-khac-actions'
import { dongMayTheoTickets } from '@/app/ticket/loi-actions'
import { viecLuotBaoTri } from '@/app/work/actions'
import { MAY_KHACH_DEMO, TICKET_DEMO } from '@/lib/ticket/demo'
import type { HoSoNguon } from '@/components/khach/ho-so-nguon'
import type { GhiChuKH, MayHoSo } from '@/components/khach/HoSoKhach'
import { tomTatMayTicket } from '@/lib/loi/dongMay'
import { GIOI_HAN, maTicketHopLe } from '@/lib/loi/kiemDauVao'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { requireStaff } from '@/lib/nen-tang/phien'

/** Ngày demo lệch `lech` ngày so với hôm nay (ISO). */
export const ngayIso = (lech: number) => new Date(Date.now() + lech * 864e5).toISOString()

/** Ghi chú MẪU cho khách demo — đủ 3 nguồn (gõ tay · AI tóm tắt Pancake · mốc Pancake) để xem UI trước khi có dữ liệu. */
const GHI_CHU_DEMO: GhiChuKH[] = [
  {
    id: 'd1',
    nguon: 'pancake',
    ai: 'Pancake',
    luc: '2026-11-25T09:12:00+07:00',
    noiDung: 'Khách nhắn page hỏi giá máy lọc âm tủ, để lại SĐT.',
  },
  {
    id: 'd2',
    nguon: 'ai',
    ai: 'Trợ lý AI',
    luc: '2026-11-25T17:30:00+07:00',
    tuDau: '14 tin',
    noiDung: 'Quan tâm máy âm tủ cho bếp mới, nhà dùng nước giếng. Hỏi lắp trong tuần sau. Chưa chốt — chờ báo giá kèm lõi thay năm đầu.',
  },
  {
    id: 'd3',
    nguon: 'tay',
    ai: 'CSKH',
    luc: '2026-11-26T10:05:00+07:00',
    noiDung: 'Đã gọi lại, gửi báo giá qua Zalo. Hẹn gọi lại thứ Hai.',
  },
  {
    id: 'd4',
    nguon: 'tay',
    ai: 'CSKH',
    luc: '2026-12-01T14:40:00+07:00',
    noiDung: 'Khách báo máy kêu to sau khi thay lõi.\nĐã hướng dẫn xả khí, khách chưa thử.',
  },
]

/** Khách demo (DEMO-KH-*) chỉ có ở môi trường dev. */
export const laKhachDemo = (id: string) => process.env.NODE_ENV !== 'production' && id.startsWith('DEMO-KH-')

/**
 * Hồ sơ khách DEMO (chỉ trong bộ nhớ): thêm 2 máy (1 máy chờ serial) + 3 ticket cũ (Xong / Huỷ / đang mở) + bảo trì 3 lần —
 * nội dung mẫu cho từng thẻ (CEO 02/12). Không có khách → null.
 */
export function hoSoDemo(id: string): HoSoNguon | null {
  const cua = TICKET_DEMO.filter((t) => t.customer_id === id)
  if (!cua.length) return null
  const t = cua[0]
  const may: MayHoSo[] = [
    ...(MAY_KHACH_DEMO[id] ?? []).map((m) => ({
      ...m,
      install_date: ngayIso(-200),
    })),
    {
      serial: 'DEMO-SN-3101',
      product_name: 'Máy lọc nước GE GN620',
      internal_code: 'GPUN-GN620',
      warranty_activated: true,
      warranty_full_end: ngayIso(40).slice(0, 10),
      install_date: ngayIso(-420),
    },
    {
      serial: 'TAM202612001',
      product_name: 'Máy lọc nước GE CTS10 (màu trắng)',
      internal_code: null,
      warranty_activated: false,
      warranty_full_end: null,
      install_date: ngayIso(-3),
      cho_serial: true,
    },
  ]
  const tickets: Ticket[] = [
    ...cua,
    ...(
      [
        ['DEMO-1031', 'Bảo hành', 'Open', 'DEMO-SN-3101', 'Máy lọc nước GE GN620', 'GN620 · Áp yếu', 5],
        ['DEMO-1032', 'Thay lõi', 'Done', 'DEMO-SN-3101', 'Máy lọc nước GE GN620', 'GN620 · Thay lõi định kỳ', 40],
        ['DEMO-1033', 'Tư vấn', 'Cancel', t.serial!, t.product_name!, 'GN610 · Hỏi giá lõi', 75],
      ] as const
    ).map(([ma, loai, state, serial, ten, loi, truoc]) => ({
      ...t,
      ticket_code: ma,
      ticket_type: loai,
      state,
      khan: ma === 'DEMO-1031', // demo một ticket KHẨN để xem ô icon đỏ (CEO 04/12)
      moi: false,
      serial,
      source_serial: serial,
      product_name: ten,
      description: `Demo: khách báo "${loi.split(' · ')[1]}" — nội dung minh hoạ.`,
      created_at: ngayIso(-truoc),
      hoat_dong_cuoi: ngayIso(-truoc + 1),
      dong_may: [
        {
          nhan: loi,
          serial,
          chuaPhanLoai: false,
          loi_code: `DEMO-LOI-${ma}`,
          loi_ten: loi.split(' · ')[1],
          internal_code: loi.split(' · ')[0],
        },
      ],
    })),
  ]
  return {
    demo: true,
    khach: {
      id,
      ten: t.customer_name ?? id,
      sdt: t.primary_phone,
      tinh: t.province,
      diaChi: 'Số 12 ngõ 34 Nguyễn Văn Cừ, Phường Bồ Đề, Quận Long Biên, Hà Nội',
      nguon: 'Facebook',
      trangNguon: 'GWT Máy lọc nước Hà Nội',
      maKh: id,
      maSales: 'KA-0042',
      phuTrach: null,
      email: 'an.nguyen@senvang.vn',
      ngaySinh: '1985-06-15',
      // Dữ liệu MẪU (khách ảo) — để xem nhóm Doanh nghiệp có đủ trường.
      cty: {
        ten: 'Công ty TNHH Nhà hàng Sen Vàng',
        mst: '0109876543',
        daiDien: 'Nguyễn Văn An',
        chucVu: 'Giám đốc',
        sdt: '02438123456',
        email: 'ketoan@senvang.vn',
        diaChi: 'Số 12 ngõ 34 Nguyễn Văn Cừ, Phường Bồ Đề, Quận Long Biên, Hà Nội',
      },
    },
    may,
    tickets,
    baoTri: [
      {
        id: 'demo-bt-1',
        lan: 1,
        ngay: ngayIso(-110),
        xong: ngayIso(-108),
        boMay: 'GN610',
      },
      { id: 'demo-bt-2', lan: 2, ngay: ngayIso(9), xong: null, boMay: 'GN610' },
      {
        id: 'demo-bt-3',
        lan: 3,
        ngay: ngayIso(190),
        xong: null,
        boMay: 'GN610',
      },
    ],
    ghiChu: GHI_CHU_DEMO,
    // Ghi chú ticket MẪU (ticket demo không có trong DB) — để thấy nhật ký khách gộp ghi chú của ticket.
    ghiChuTicket: [
      {
        id: 'demo-gt-1',
        ticketCode: t.ticket_code,
        ai: 'CS Demo Mai',
        luc: ngayIso(-1),
        noiDung: 'Đã gọi khách, hẹn kỹ thuật qua kiểm tra.',
      },
    ],
    lienHe: [
      {
        id: 'demo-1',
        sdt: t.primary_phone,
        ten: 'Anh An',
        vaiTro: 'owner',
        chinh: true,
      },
      {
        id: 'demo-2',
        sdt: '0912345678', // pii-ok: số giả
        ten: 'Chị Hoa',
        vaiTro: 'manager',
        chinh: false,
      },
    ],
    diaChiPhu: [
      {
        id: 'demo-dc',
        diaChi: 'Bếp tầng 2, 12 Nguyễn Văn Cừ, Long Biên',
        loai: 'lap_dat',
        tinh: 'Hà Nội',
      },
    ],
    thongTinKhac: [{ id: 'demo-ttk', nhan: 'Ngày sinh', noiDung: '15/06/1985' }],
  }
}

/**
 * Ghi chú của MỌI ticket của khách (bảng `ticket_note`, một lần đọc — không N+1). Thiếu quyền xem ticket / lỗi → rỗng (nhật ký
 * khách vẫn hiện phần khác). ponytail: tra tối đa GIOI_HAN.soMaTicket ticket mới nhất.
 */
async function ghiChuTicketCuaKhach(tickets: Ticket[]): Promise<HoSoNguon['ghiChuTicket']> {
  const ma = tickets
    .slice(0, GIOI_HAN.soMaTicket)
    .map((t) => t.ticket_code)
    .filter(maTicketHopLe)
  if (!ma.length) return []
  try {
    await doQuyen('cs.ticket.xem')
    const { data, error } = await bangCskh('ticket_note')
      .select(cotCskh('ticket_note', 'id, ticket_code, noi_dung, tac_gia, created_at'))
      .in('ticket_code', ma)
      .order('created_at', { ascending: false })
    if (error) return []
    return ((data ?? []) as unknown as { id: string; ticket_code: string; noi_dung: string; tac_gia: string | null; created_at: string }[]).map((n) => ({
      id: n.id,
      ticketCode: n.ticket_code,
      ai: n.tac_gia ?? 'CSKH',
      luc: n.created_at,
      noiDung: n.noi_dung,
    }))
  } catch {
    return []
  }
}

/**
 * Hồ sơ khách THẬT. `dongTheoMa` (dòng máy theo mã ticket — trang khách tính "Máy & lỗi") và `taoLuc` (ngày tạo khách — tab
 * Insight), `kenhKhach` (kênh đang gắn) trả kèm cho trang khách; không thuộc hồ sơ gửi xuống client. Khách không tồn tại → null.
 */
export async function hoSoThat(id: string): Promise<
  | (HoSoNguon & {
      dongTheoMa: Awaited<ReturnType<typeof dongMayTheoTickets>>
      taoLuc: string | null
      kenhKhach: { id: number | null; tuDong: boolean }
    })
  | null
> {
  const { customer, contacts } = await getCustomer(id)
  if (!customer) return null
  const [tickets, machines, baoTri, diaChi, thongTinKhac, daNhanMay] = await Promise.all([
    ticketsOfCustomer(id),
    machinesOfCustomer(id),
    baoTriCuaKhach(id),
    diaChiCuaKhach(id),
    // DB chưa có bảng (migration chưa áp) → nhóm Thông tin khác trống, không hỏng cả hồ sơ (bài học migration 52).
    thongTinKhacCuaKhach(id).catch(() => []),
    maDaNhanMay([customer.customer_code]),
  ])
  // ponytail: tra tối đa GIOI_HAN.soMaTicket (200) ticket mới nhất — khách vượt mức thì Máy & lỗi đếm thiếu ticket cũ.
  // Dòng máy cần cs.ticket.xem — vai chỉ có cs.khach.xem thì Máy & lỗi rỗng, không hỏng cả hồ sơ.
  const [dongTheoMa, ghiChuTicket, viecLuot] = await Promise.all([
    tickets.length
      ? dongMayTheoTickets(tickets.slice(0, GIOI_HAN.soMaTicket).map((t) => t.ticket_code)).catch(() => ({}) as Record<string, never>)
      : Promise.resolve({} as Record<string, never>),
    ghiChuTicketCuaKhach(tickets),
    viecLuotBaoTri(baoTri.map((v) => v.visit_id)),
  ])
  return {
    demo: false,
    dongTheoMa,
    taoLuc: (customer as { created_at?: string | null }).created_at ?? null,
    kenhKhach: {
      id: customer.channel_id ?? null,
      tuDong: !!customer.channel_tu_dong,
    },
    khach: {
      id: customer.id,
      ten: customer.full_name,
      sdt: customer.primary_phone,
      tinh: customer.province,
      diaChi: customer.address,
      nguon: customer.source,
      maKh: customer.ma_kh ?? null,
      maSales: customer.customer_code ?? null,
      daNhanMay: daNhanMay.size > 0,
      // ST chưa có "phụ trách" ở mức khách → để trống (đợt sau nối nguồn).
      phuTrach: null,
      cty: {
        ten: customer.ten_cty ?? null,
        mst: customer.mst ?? null,
        daiDien: customer.nguoi_dai_dien ?? null,
        chucVu: customer.chuc_vu_dai_dien ?? null,
        sdt: customer.sdt_cty ?? null,
        email: customer.email_cty ?? null,
        diaChi: customer.dia_chi_cty ?? null,
      },
    },
    may: machines,
    // Dòng máy gắn vào ticket ĐÚNG như danh sách /ticket (lib/loi/anToan) → thẻ ticket đọc cùng trường với bảng (CEO 03/12).
    tickets: tickets.map((t) => ({
      ...t,
      dong_may: tomTatMayTicket(dongTheoMa[t.ticket_code] ?? []),
    })),
    baoTri: baoTri.map((v) => ({
      id: v.visit_id,
      lan: v.lan_thu,
      ngay: v.due_date,
      xong: v.completed_at,
      boMay: v.bo_may,
      doNuoc: {
        tds_truoc: v.tds_truoc, tds_sau: v.tds_sau, ph_truoc: v.ph_truoc, ph_sau: v.ph_sau,
        do_cung_truoc: v.do_cung_truoc, do_cung_sau: v.do_cung_sau, clo_truoc: v.clo_truoc, clo_sau: v.clo_sau,
        ket_qua_ghi_chu: v.ket_qua_ghi_chu,
      },
      viec: viecLuot.find((x) => x.visit_id === v.visit_id) ?? null,
    })),
    ghiChu: [],
    ghiChuTicket,
    lienHe: contacts.map((c) => ({
      id: c.id,
      sdt: c.phone,
      ten: c.contact_name,
      vaiTro: c.role,
      chinh: c.is_primary,
      zalo: c.zalo_ok,
      ghiChu: c.ghi_chu,
    })),
    diaChiPhu: diaChi.map((d) => ({
      id: d.id,
      diaChi: d.dia_chi,
      loai: d.loai,
      tinh: d.tinh,
      ghiChu: d.ghi_chu,
    })),
    thongTinKhac,
  }
}

/** Hồ sơ của khách theo id (demo hoặc thật) — đường đọc DUY NHẤT dùng chung. */
export async function docHoSo(id: string): Promise<HoSoNguon | null> {
  await requireStaff()
  if (laKhachDemo(id)) return hoSoDemo(id)
  const h = await hoSoThat(id)
  if (!h) return null
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { dongTheoMa, taoLuc, kenhKhach, ...hoSo } = h
  return hoSo
}

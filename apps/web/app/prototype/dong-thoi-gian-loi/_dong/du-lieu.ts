// PROTOTYPE vứt đi — dữ liệu demo (không PII) + luật thuần của dòng thời gian lần lỗi.

export type Vai = 'khach' | 'cskh' | 'kt'
/** `moc` = mốc thường · `gop` = dữ liệu cũ (2 ô chữ gộp) · `viec` = "Việc tiếp" (ghim, tick khi xong). */
export type Moc = {
  id: string
  lan: number
  vai: Vai
  ten?: string
  /** ISO +07:00 */
  luc: string
  noiDung: string
  kieu: 'moc' | 'gop' | 'viec'
  /** Việc tiếp: lúc tick xong (ISO). */
  xongLuc?: string
}
export type DuLieu = { trangThai: string; soLan: number; moc: Moc[] }

export const NGUOI: { ma: string; vai: Vai; ten?: string; nhan: string }[] = [
  { ma: 'khach', vai: 'khach', nhan: 'Khách' },
  { ma: 'cskh-lan', vai: 'cskh', ten: 'Lan', nhan: 'CSKH Lan' },
  { ma: 'kt-phong', vai: 'kt', ten: 'Phong', nhan: 'KT Phong' },
  { ma: 'kt-son', vai: 'kt', ten: 'Sơn', nhan: 'KT Sơn' },
]
export const VAI: Record<Vai, string> = { khach: 'Khách', cskh: 'CSKH', kt: 'KT' }

const m = (id: string, lan: number, nguoi: string, luc: string, noiDung: string, kieu: Moc['kieu'] = 'moc'): Moc => {
  const n = NGUOI.find((x) => x.ma === nguoi)!
  return { id, lan, vai: n.vai, ten: n.ten, luc: `${luc}:00+07:00`, noiDung, kieu }
}

export const duLieuDau = (): DuLieu => ({
  trangThai: 'Đang xử lý',
  soLan: 5,
  moc: [
    // Lần 1, 2, 4 = dữ liệu cũ: chỉ có 2 khối chữ gộp → hiện thành 2 mốc "(gộp)".
    m('l1-k', 1, 'khach', '2025-03-04T09:00', 'Khách báo máy chảy chậm, vòi nóng yếu.', 'gop'),
    { ...m('l1-x', 1, 'cskh-lan', '2025-03-06T16:00', 'CSKH hướng dẫn kiểm tra van cấp. KT tới thay lõi số 1, chảy bình thường.', 'gop'), ten: undefined },
    m('l2-k', 2, 'khach', '2025-09-15T10:00', 'Rò nước dưới chân máy.', 'gop'),
    { ...m('l2-x', 2, 'cskh-lan', '2025-09-16T15:00', 'KT siết lại khớp nối ống thải, hết rò.', 'gop'), ten: undefined },
    m('l3-1', 3, 'khach', '2026-02-10T08:30', 'Máy báo lỗi E1, không ra nước nóng.'),
    m('l3-2', 3, 'kt-son', '2026-02-11T15:00', 'Thay cảm biến nhiệt, máy chạy lại bình thường.'),
    m('l4-k', 4, 'khach', '2026-06-02T09:00', '02/06 khách báo máy chảy chậm, vòi nóng yếu.\n04/06 gọi lại: vẫn chậm.', 'gop'),
    { ...m('l4-x', 4, 'cskh-lan', '2026-06-05T16:00', '02/06 CSKH hướng dẫn kiểm tra van cấp nước.\n05/06 KT tới thay lõi số 1, nước chảy bình thường.', 'gop'), ten: undefined },
    m('l5-1', 5, 'khach', '2026-11-13T09:15', 'Máy mới dùng, nước có mùi nhựa.'),
    m('l5-2', 5, 'cskh-lan', '2026-11-13T09:40', 'Hướng dẫn khách xả nước 10 phút trước khi dùng.'),
    m('l5-3', 5, 'khach', '2026-11-19T10:05', 'Đã xả theo hướng dẫn, vẫn còn mùi.'),
    m('l5-4', 5, 'cskh-lan', '2026-11-19T14:30', 'Kiểm tra qua video: khách dùng chưa đúng (chưa xả bình nóng). Hướng dẫn vệ sinh bình.'),
    m('l5-5', 5, 'khach', '2026-11-20T08:50', 'Vẫn còn mùi, muốn có người tới xem.'),
    m('l5-6', 5, 'kt-phong', '2026-11-20T19:30', 'Tới nhà đo TDS 25ppm. Nước lạnh đã đỡ, nước nóng vẫn còn mùi.'),
    m('l5-7', 5, 'kt-son', '2026-11-27T10:00', 'Đổi máy mới CTS10NB.'),
    m('l5-8', 5, 'khach', '2026-11-27T10:45', 'Sau khi đổi, nước vị bình thường, còn hơi mùi máy mới.'),
    m('l5-9', 5, 'cskh-lan', '2026-11-27T11:00', 'Gửi khách lưu ý sử dụng dòng CTS10.', 'viec'),
  ],
})

/** Khách demo cho thẻ Khách cột phải (khuôn thẻ Khách của HoSoKhach). SĐT che sẵn — không PII. */
export const KHACH_DEMO = { ten: 'Khách demo', sdt: '0900 *** 482', tinh: 'TP. Hồ Chí Minh', phuTrach: 'Lan' }

/** Lần mới → cũ (trục dọc: Lần 5 trên cùng … Lần 1 dưới cùng). */
export const lanMoiTruoc = (d: DuLieu) => Array.from({ length: d.soLan }, (_, i) => d.soLan - i)

/** Mốc hiện trên dòng thời gian của một lần (Việc tiếp chỉ hiện khi đã xong), xếp theo giờ. */
export const mocCuaLan = (d: DuLieu, lan: number) =>
  d.moc
    .filter((x) => x.lan === lan && (x.kieu !== 'viec' || x.xongLuc))
    .sort((a, b) => Date.parse(a.xongLuc ?? a.luc) - Date.parse(b.xongLuc ?? b.luc))

export const viecMo = (d: DuLieu) => d.moc.filter((x) => x.kieu === 'viec' && !x.xongLuc)

/** Luật đóng ticket: mỗi lần lỗi có ≥ 1 mốc xử lý của CSKH/KT (gộp cũ tính; Việc tiếp chưa xong không tính). null = đóng được. */
export function lyDoChuaDong(d: DuLieu): string | null {
  for (let lan = 1; lan <= d.soLan; lan++) {
    if (!mocCuaLan(d, lan).some((x) => x.vai !== 'khach')) return `Lần ${lan} chưa có mốc xử lý của CSKH/KT.`
  }
  return null
}

export const tenNguoi = (x: Pick<Moc, 'vai' | 'ten'>) => (x.vai === 'khach' ? 'Khách' : `${VAI[x.vai]} ${x.ten ?? ''}`.trim())

import { chuanBiThuMuc, type TomTatThuMuc } from './cong-thue'
import { taoEngineDauRa } from './dau-ra'
import { taoEngineDauVao } from './dau-vao'
import type { DuLieuEngine, KetQuaDauRa, KetQuaDauVao } from './kieu'
import { ganKhoaDong, type Huong } from './khoa-dong'
import { docNexia, type DongTho } from './nexia'

/** Một phần tử `p_rows` của accounting.nhap_ky — tên cột như bảng invoice_lines. */
export type DongNhap = ReturnType<typeof dongNhap>

export type KetQuaDocThuMuc =
  | { ok: true; ky: string; tep: Uint8Array; headers: Record<Huong, string[]>; rows: DongNhap[]; tomTat: TomTatThuMuc; canXem: number }
  | { ok: false; loi: string[] }

function dongNhap(direction: Huong, d: DongTho, lineKey: string, m: Partial<Omit<KetQuaDauVao, 'conf'> & Omit<KetQuaDauRa, 'conf'>> & { conf: string }) {
  const t = d.truong
  return {
    direction, line_key: lineKey, row_order: d.rowOrder,
    ky_hieu: t.kyHieu || null, so_hd: t.soHd || null, ngay_lap: t.ngayLap, mccqt: t.mccqt || null,
    ten_ban: t.tenBan || null, mst_ban: t.mstBan || null, ten_mua: t.tenMua || null, mst_mua: t.mstMua || null,
    ten_hang: t.tenHang || null, dvt: t.dvt || null, so_luong: t.soLuong, don_gia: t.donGia, thue_suat: t.thueSuat || null,
    thanh_tien: t.thanhTien, tien_thue: t.tienThue, tong_thanh_toan: t.tongThanhToan, trang_thai: t.trangThai || null, tinh_chat: t.tinhChat || null,
    raw: d.raw,
    engine_code: m.code || null, engine_conf: m.conf, engine_reason: m.reason || null, engine_kind: m.kind ?? 'goods',
    code: m.code || null, code_name: m.codeName || null, tk_no: m.tkNo || null, tk_co: m.tkCo || null, vat_1331: m.vat1331 || null,
    customer_code: m.customerCode || null, product_group: m.productGroup || null,
    channel_l1: m.channelL1 || null, channel_l2: m.channelL2 || null, dealer_name: m.dealerName || null,
  }
}

/** Thư mục cổng thuế kế toán gửi → tệp ghép + dòng đã gán mã. Chạy ở trình duyệt, chưa ghi gì; sai thì trả câu lỗi. */
export async function docThuMuc(files: { ten: string; buf: Uint8Array }[], opt: { ky: string | null; bia: Uint8Array | null; engine: DuLieuEngine }): Promise<KetQuaDocThuMuc> {
  const kq = await chuanBiThuMuc(files, opt)
  if (!kq.ok) return kq
  const { vao, ra } = await docNexia(kq.nexia)
  if (!vao || !ra) return { ok: false, loi: ['Không đọc được hai tab hoá đơn trong tệp vừa ghép.'] }
  const engVao = taoEngineDauVao(opt.engine), engRa = taoEngineDauRa(opt.engine)
  const [khoaVao, khoaRa] = await Promise.all([ganKhoaDong(vao.dong, 'vao'), ganKhoaDong(ra.dong, 'ra')])
  const rows = [
    ...vao.dong.map((d, i) => dongNhap('vao', d, khoaVao[i], engVao.phanLoai(d.truong.tenBan, d.truong.tenHang, d.truong.tienThue))),
    ...ra.dong.map((d, i) => dongNhap('ra', d, khoaRa[i], engRa.phanLoaiRa(d.truong.tenHang, d.truong.mstMua, d.truong.tenMua))),
  ]
  return {
    ok: true, ky: kq.ky, tep: kq.nexia, headers: { vao: vao.headers, ra: ra.headers }, rows, tomTat: kq.tomTat,
    canXem: rows.filter((r) => !r.code || !['cao', 'trung binh'].includes(r.engine_conf)).length, // cùng luật accounting.can_xem
  }
}

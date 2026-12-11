// Trạng thái ticket kiểu Notion: option (id) nằm trong 3 nhóm cố định = tickets.state (Open / Done / Cancel).
// Nguồn MD: customization.field_options + view v_ticket_status (Ruling 2). Dùng được cả client lẫn server.
// MỘT chỗ cho nhãn / màu / thứ tự trạng thái — nơi khác không tự khai lại {Open: 'Đang mở'…}.
import type { MucTrangThai } from '@/components/ui/inline-edit'
import type { TrangThaiLanMd } from '@/lib/loi/lanLoi'
import { mauBadge, type MauOption } from './mau'

export type NhomTT = 'Open' | 'Done' | 'Cancel'
export const NHOM_TT: readonly NhomTT[] = ['Open', 'Done', 'Cancel']
export const TEN_NHOM: Record<NhomTT, string> = { Open: 'Đang mở', Done: 'Đã xong', Cancel: 'Đã huỷ' }
export const laNhomTT = (v: unknown): v is NhomTT => NHOM_TT.includes(v as NhomTT)

export type OptionTT = {
  id: string
  nhan: string
  mau: MauOption
  nhom: NhomTT
  macDinh: boolean
  nguongNgay: number | null
  an: boolean
  /** Tên trạng thái khách thấy (field_options.customer_label); null = chưa đặt / st. */
  khachThay: string | null
  /** Vào trạng thái này thì báo khách (notify_customer) — chưa có kênh gửi; st luôn false. */
  baoKhach: boolean
}

/**
 * Màu 3 trạng thái cũ — MỘT chỗ khai (re-review task 1): `nhan` = màu nhãn kiểu Notion (OptionTT, dùng khi md rơi về trạng
 * thái cũ vì nhóm không còn option mặc định chưa ẩn); `semantic` = màu Badge semantic của st (Y như trước, st không đổi).
 */
const MAU_CU: Record<NhomTT, { nhan: MauOption; semantic: MucTrangThai['color'] }> = {
  Open: { nhan: 'yellow', semantic: 'warning' },
  Done: { nhan: 'green', semantic: 'success' },
  Cancel: { nhan: 'gray', semantic: 'secondary' },
}
/** 3 trạng thái cũ (CSKH_NGUON ≠ md): id = giá trị tickets.state, mỗi cái là mặc định của nhóm mình. */
export const TT_CU: readonly OptionTT[] = NHOM_TT.map((g) => ({
  id: g, nhan: TEN_NHOM[g], mau: MAU_CU[g].nhan, nhom: g, macDinh: true, nguongNgay: null, an: false, khachThay: null, baoKhach: false,
}))
/** Mục chọn 3 trạng thái cũ (st) — màu semantic + menu 2 nhóm "Đang mở" / "Đã đóng" như trước. */
export const MUC_TT_CU: MucTrangThai[] = TT_CU.map((o) => ({
  gt: o.id,
  nhan: o.nhan,
  color: MAU_CU[o.nhom].semantic,
  nhom: o.nhom === 'Open' ? 'Đang mở' : 'Đã đóng',
}))

/**
 * Bản JS của Ruling 2 (= view customization.v_ticket_status): option đã lưu nếu nhóm của nó = `state`, không thì mặc định
 * (chưa ẩn) của nhóm `state`. Dùng cho ticket Demo / chưa nạp view. Nhóm không có option nào → trạng thái cũ của nhóm.
 */
export function trangThaiHieuLuc(state: NhomTT, optionId: string | null, ds: readonly OptionTT[]): OptionTT {
  return (
    ds.find((o) => o.id === optionId && o.nhom === state) ??
    ds.find((o) => o.nhom === state && o.macDinh && !o.an) ??
    TT_CU.find((o) => o.nhom === state)!
  )
}

/**
 * Mục chọn của ô Trạng thái (OSuaTrangThai): option chưa ẩn, chia 3 nhóm theo thứ tự `ds`.
 * CEO 30/11: CHƯA hiện "Khách thấy: …" — chăm sóc khách đang làm tay (CSKH tự nhắn), khách chưa xem gì từ app. Tên khách
 * thấy vẫn lưu ở MD (`customer_label`); bật lại dòng phụ (`phu`) khi có kênh báo khách tự động.
 */
export const mucTrangThai = (ds: readonly OptionTT[]): MucTrangThai[] =>
  ds.filter((o) => !o.an).map((o) => ({ gt: o.id, nhan: o.nhan, color: mauBadge(o.mau), nhom: TEN_NHOM[o.nhom] }))

/**
 * Giá trị lọc trường Trạng thái kiểu Notion, chọn 2 tầng (CEO 30/11 "gộp lại (đang mở) → sang menu thứ 2 chọn loại"):
 * `tuyChon` = option (nhãn + màu Badge) — chip, tìm phẳng; `nhom` = 3 nhóm, giá trị nhóm = Open|Done|Cancel (chọn CẢ nhóm,
 * như tab "Đã xong" `tt=Done`), `con` = id option của nhóm theo thứ tự. Option ẩn chỉ hiện khi đang được lọc, kèm "(đã ẩn)".
 * URL dùng chung khoá `tt`: `tt=Open,<uuid>` = nhóm Open HOẶC option đó.
 */
export function tuyChonLocTT(ds: readonly OptionTT[], dangChon: readonly string[] = []) {
  const hien = ds.filter((o) => !o.an || dangChon.includes(o.id))
  return {
    tuyChon: hien.map((o) => ({ giaTri: o.id, nhan: o.an ? `${o.nhan} (đã ẩn)` : o.nhan, mau: mauBadge(o.mau) })),
    nhom: NHOM_TT.map((g) => ({ giaTri: g as string, nhan: TEN_NHOM[g], con: hien.filter((o) => o.nhom === g).map((o) => o.id) })),
  }
}

/** Khoá sắp theo trạng thái: nhóm (Open → Done → Cancel) rồi thứ tự option (`ds` đã xếp sẵn). */
export function khoaSapTT(t: { state: NhomTT; trang_thai?: OptionTT | null }, ds: readonly OptionTT[]): [number, number] {
  const o = t.trang_thai ?? trangThaiHieuLuc(t.state, null, ds)
  const i = ds.findIndex((x) => x.id === o.id)
  return [NHOM_TT.indexOf(o.nhom), i < 0 ? ds.length : i]
}

/** Sắp dòng theo trạng thái (tăng = Open → Done → Cancel, trong nhóm theo thứ tự option); khẩn lên đầu khi `khanTruoc`;
 *  khoá phụ ticket_code → trang không nhảy dòng. */
export function sapTheoTrangThai<T extends { ticket_code: string; state: NhomTT; khan?: boolean | null; trang_thai?: OptionTT | null }>(
  rows: T[],
  ds: readonly OptionTT[],
  tang: boolean,
  khanTruoc = true,
): T[] {
  const k = new Map(rows.map((r) => [r.ticket_code, khoaSapTT(r, ds)]))
  return [...rows].sort((a, b) => {
    if (khanTruoc && !!a.khan !== !!b.khan) return a.khan ? -1 : 1
    const [ga, ia] = k.get(a.ticket_code)!
    const [gb, ib] = k.get(b.ticket_code)!
    const d = ga - gb || ia - ib
    return (tang ? d : -d) || a.ticket_code.localeCompare(b.ticket_code)
  })
}

/** Option mặc định khi tạo ticket = mặc định (chưa ẩn) của nhóm Open ("Mới tiếp nhận"). */
export const macDinhTao = (ds: readonly OptionTT[]): OptionTT => trangThaiHieuLuc('Open', null, ds)

/** Mục chọn trạng thái lúc TẠO ticket: chỉ option nhóm Open — tạo thẳng vào Done là đóng mà không qua kiểm xử lý (spec
 *  quyết định 8); huỷ thì tạo rồi chọn lý do huỷ. */
export const mucTaoTicket = (ds: readonly OptionTT[]): MucTrangThai[] => mucTrangThai(ds.filter((o) => o.nhom === 'Open'))

/** Tạo ticket với option `id`: `state` = nhóm của option; `ghiThem` = option KHÔNG phải mặc định của nhóm → phải ghi
 *  ticket_extras sau khi tạo (doiTrangThai); mặc định thì view tự suy ra, không cần ghi. */
export function trangThaiKhiTao(id: string, ds: readonly OptionTT[]): { state: NhomTT; ghiThem: OptionTT | null } {
  const o = ds.find((x) => x.id === id) ?? macDinhTao(ds)
  return { state: o.nhom, ghiThem: trangThaiHieuLuc(o.nhom, null, ds).id === o.id ? null : o }
}

/** Dải gợi ý "Mọi lần lỗi đã xử lý — đóng ticket?" (spec quyết định 9 — ticket KHÔNG tự đóng): ticket đang mở và luật mốc
 *  cho đóng (`lyDo` = `lyDoChuaDong` của lib/loi/moc.ts — khớp RPC MD; trạng thái chờ / đang xử lý từng lần không còn quyết
 *  định, Task 12) + có ≥ 1 lần cần xử lý (toàn "không lỗi" → không gợi ý: câu "đã xử lý" sai nghĩa). */
export const goiYDong = (lan: readonly { status?: TrangThaiLanMd }[], lyDo: string | null, state: NhomTT): boolean =>
  state === 'Open' && lyDo === null && lan.some((l) => l.status !== 'khong_loi')

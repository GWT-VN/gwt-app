// Trạng thái ticket kiểu Notion: option (id) nằm trong 3 nhóm cố định = tickets.state (Open / Done / Cancel).
// Nguồn MD: customization.field_options + view v_ticket_status (Ruling 2). Dùng được cả client lẫn server.
import type { MucTrangThai } from '@/components/ui/inline-edit'
import { mauBadge, type MauOption } from './mau'

export type NhomTT = 'Open' | 'Done' | 'Cancel'
export const NHOM_TT: readonly NhomTT[] = ['Open', 'Done', 'Cancel']
export const TEN_NHOM: Record<NhomTT, string> = { Open: 'Đang mở', Done: 'Đã xong', Cancel: 'Đã huỷ' }

export type OptionTT = {
  id: string
  nhan: string
  mau: MauOption
  nhom: NhomTT
  macDinh: boolean
  nguongNgay: number | null
  an: boolean
}

/** 3 trạng thái cũ (CSKH_NGUON ≠ md): id = giá trị tickets.state, mỗi cái là mặc định của nhóm mình; màu như TT của F. */
export const TT_CU: readonly OptionTT[] = [
  { id: 'Open', nhan: 'Đang mở', mau: 'yellow', nhom: 'Open', macDinh: true, nguongNgay: null, an: false },
  { id: 'Done', nhan: 'Đã xong', mau: 'green', nhom: 'Done', macDinh: true, nguongNgay: null, an: false },
  { id: 'Cancel', nhan: 'Đã huỷ', mau: 'gray', nhom: 'Cancel', macDinh: true, nguongNgay: null, an: false },
]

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

/** Mục chọn của ô Trạng thái (OSuaTrangThai): option chưa ẩn, chia 3 nhóm theo thứ tự `ds`. */
export const mucTrangThai = (ds: readonly OptionTT[]): MucTrangThai[] =>
  ds.filter((o) => !o.an).map((o) => ({ gt: o.id, nhan: o.nhan, color: mauBadge(o.mau), nhom: TEN_NHOM[o.nhom] }))

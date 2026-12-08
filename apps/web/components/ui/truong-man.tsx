// Sổ trường của MỘT màn (CEO 30/11 "phải gom"): mỗi trường khai MỘT lần — tên, icon, vai, cách hiện NGẮN + chuỗi đủ — và
// mọi dạng xem SINH ra từ đó: cột Bảng (`CotBang`), cột ListView (`CotDanhSach`), dòng thẻ Kanban (`TruongThe`), trường lọc
// (`TruongDuLieu` + tên), dòng Xem nhanh (`giaTri`). Đổi cách hiện một trường = sửa đúng một chỗ trong sổ.
// File THƯỜNG (không 'use client', chỉ JSX thuần): sổ của màn có phần lọc chạy cả ở server (page.tsx lọc ticket Demo).
import { Fragment, type ReactNode } from 'react'
import type { Icon } from '@phosphor-icons/react'
import type { TruongDuLieu } from '@/bang/locTruong'
import type { TruongThe } from './kanban-board'
import type { CotDanhSach, VungDienThoai } from './list-view'
import type { CotBang } from './use-cot-bang'

type BoKhoa<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never

export type TruongMan<T> = {
  id: string
  ten: string
  /** Icon Phosphor (thẻ Kanban, Xem nhanh). */
  icon?: Icon
  /** `chinh` = thực thể của màn: cột đầu Bảng (`CotBang.chinh`), ô dòng tên ListView — chữ chính. Mặc định phụ. */
  vai?: 'chinh' | 'phu'
  /** Giá trị dạng NGẮN (ô, dòng, thẻ — vd mã máy "CTS20"); null / '' = trống (mỗi dạng xem tự hiện chỗ trống của nó). */
  hien: (t: T) => ReactNode
  /** Chuỗi ĐỦ cho `title` khi `hien` đã rút gọn (vd "Máy lọc nước GE CTS20 · S123"). */
  du?: (t: T) => string | undefined
  /** Có cột ở Bảng: phần riêng của `CotBang` (kieu, khoa, rongToiDa…) — id / tên lấy từ trường; `chinh` mặc định theo `vai`,
   *  khai ở đây khi cột chính của Bảng khác ô tên ListView (vd ticket: Bảng chính = Loại lỗi, ListView = "MÃ · Khách"). */
  bang?: BoKhoa<CotBang, 'id' | 'ten'>
  /**
   * Có cột ở ListView. `gop` = ô gộp nhiều trường theo THỨ TỰ khai (vd dòng tên ticket "MÃ · Tên khách" — ngoại lệ thứ tự
   * của màn khai ở đây, ListView không biết); `noi` = gộp thành MỘT dòng chữ cắt "…" nối bằng `noi` (vd "CTS20 · Rò nước").
   */
  ds?: { rong: string; dienThoai?: VungDienThoai; anKhiHep?: boolean; phai?: boolean; gop?: readonly string[]; noi?: string }
  /** Có dòng trên thẻ Kanban. */
  the?: boolean
  /** Lọc / tìm theo trường (`bang/locTruong`): `id` = tham số URL. */
  loc?: Omit<TruongDuLieu<T>, 'id'>
}

/** Ô vẽ riêng của một dạng xem (ô sửa tại chỗ, nút mở…) — nhận chính trường để đọc `hien` / `vai`. */
export type VeO<T> = (t: T, f: TruongMan<T>) => ReactNode

const trong = (v: ReactNode) => v == null || v === '' || v === false

export function truong<T>(so: readonly TruongMan<T>[], id: string): TruongMan<T> {
  const f = so.find((x) => x.id === id)
  if (!f) throw new Error(`Sổ trường không có "${id}"`)
  return f
}

/** Giá trị NGẮN kèm chuỗi đủ ở `title`; trống → null (bên gọi hiện "—" / tên trường mờ). */
export function giaTri<T>(f: TruongMan<T>, t: T, className?: string): ReactNode {
  const v = f.hien(t)
  if (trong(v)) return null
  const du = f.du?.(t)
  const title = du && du !== v ? du : undefined
  return title || className ? (
    <span className={className} title={title}>
      {v}
    </span>
  ) : (
    v
  )
}

const chinh = <T,>(f: TruongMan<T>) => (f.vai === 'chinh' ? { chinh: true } : {})

/** Cột Bảng (`useCotBang`) theo thứ tự sổ. */
export const cotBangTu = <T,>(so: readonly TruongMan<T>[]): CotBang[] =>
  so.flatMap((f) => (f.bang ? [{ ...chinh(f), ...f.bang, id: f.id, ten: f.ten } as CotBang] : []))

/** Title ô gộp: chuỗi đủ (hoặc chữ ngắn) của từng trường — chỉ giá trị CHỮ (không bao giờ "[object Object]"), bỏ trùng
 *  (vd Máy + Loại lỗi cùng `du` = mọi dòng máy). */
function tieuDeGop<T>(phan: readonly TruongMan<T>[], t: T, noi: string): string | undefined {
  const chu = phan.map((x) => x.du?.(t) ?? x.hien(t)).filter((v): v is string => typeof v === 'string' && v !== '')
  return [...new Set(chu)].join(noi) || undefined
}

/** Cột ListView theo thứ tự sổ, riêng ô TÊN (trường `vai: 'chinh'`) luôn đứng đầu dòng dù Bảng xếp cột khác (vd ticket: Bảng
 *  Mã · Máy · Loại lỗi · Khách, ListView vẫn "MÃ · Khách" đầu — CEO 08/12). Ô = `o[id]` của bên gọi, không có thì `giaTri`
 *  (trống = để trống). Ô gộp: tên = tên các trường nối " · ". */
export function cotDanhSachTu<T>(so: readonly TruongMan<T>[], o: Partial<Record<string, VeO<T>>> = {}): CotDanhSach<T>[] {
  return [...so].sort((a, b) => +(b.vai === 'chinh') - +(a.vai === 'chinh')).flatMap((f) => {
    if (!f.ds) return []
    const { gop, noi, ...ds } = f.ds
    const phan = (gop ?? [f.id]).map((id) => truong(so, id))
    const ve = (x: TruongMan<T>, t: T) => o[x.id]?.(t, x) ?? giaTri(x, t)
    const cot: CotDanhSach<T> = {
      ...ds,
      id: f.id,
      ten: phan.map((x) => x.ten).join(' · '),
      ...chinh(f),
      o:
        noi == null
          ? (t) => phan.map((x) => <Fragment key={x.id}>{ve(x, t)}</Fragment>)
          : (t) => {
              const co = phan.filter((x) => !trong(x.hien(t)))
              return (
                <span className="min-w-0 truncate" title={tieuDeGop(co, t, noi)}>
                  {co.length ? co.map((x, i) => <Fragment key={x.id}>{i > 0 && noi}{x.hien(t)}</Fragment>) : null}
                </span>
              )
            },
    }
    return [cot]
  })
}

/** Dòng thẻ Kanban (`NoiDungTheTruong`): trường `the`, theo thứ tự sổ; trống → tên trường mờ (KanbanBoard). */
export const truongTheTu = <T,>(so: readonly TruongMan<T>[], t: T): TruongThe[] =>
  so.flatMap((f) => {
    if (!f.the) return []
    const I = f.icon
    return [{ id: f.id, ten: f.ten, icon: I ? <I /> : null, giaTri: giaTri(f, t) }]
  })

/** Trường lọc (`bang/locTruong`) theo `thuTu` (thứ tự danh sách "Tìm trường" — khác thứ tự cột). */
export const truongLocTu = <T,>(so: readonly TruongMan<T>[], thuTu: readonly string[]): (TruongDuLieu<T> & { ten: string })[] =>
  thuTu.map((id) => {
    const f = truong(so, id)
    if (!f.loc) throw new Error(`Trường "${id}" không có phần lọc`)
    return { id, ten: f.ten, ...f.loc }
  })

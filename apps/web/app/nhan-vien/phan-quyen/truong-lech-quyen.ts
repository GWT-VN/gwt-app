// Trường lọc + tab của bảng Lệch quyền (khuôn bảng 08/12 — docs/rework/2026-12-08-khuon-bang-panel.md). Nhật ký ≤ 300 dòng
// (`docLech`) → page lọc trong bộ nhớ bằng `apLoc`.
import type { KieuTruong } from '@/bang/locTruong'
import type { DongLech } from '@/lib/nen-tang/ma-tran'
import { HO_SO_QUYEN, laMaQuyenHopLe } from '@/lib/nen-tang/quyen'

/** Tên việc của mã quyền (mã lạ — quyền đã bỏ — thì giữ nguyên mã). */
export const tenViec = (d: Pick<DongLech, 'ma_quyen'>) => (laMaQuyenHopLe(d.ma_quyen) ? HO_SO_QUYEN[d.ma_quyen].nhan : d.ma_quyen)
/** Giá trị lọc "Ma trận nói" (`mt`) của một dòng. */
export const maTranNoi = (d: Pick<DongLech, 'ma_tran'>) => (d.ma_tran ? 'cho' : 'chan')

export const TRUONG_LECH: { id: string; ten: string; kieu: KieuTruong }[] = [{ id: 'mt', ten: 'Ma trận nói', kieu: 'chon' }]
/** `chan` = ma trận sẽ CHẶN việc hôm nay làm được · `cho` = ma trận sẽ MỞ thêm việc mới. */
export const MA_TRAN_NOI = [
  { giaTri: 'chan', nhan: 'CHẶN' },
  { giaTri: 'cho', nhan: 'cho làm' },
]
export const KHOA_LOC_LECH = ['q', 'mt']
export const TAB_LECH = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'chan', ten: 'Sẽ chặn', loc: 'mt=chan', nguy: true },
  { v: 'cho', ten: 'Sẽ mở thêm', loc: 'mt=cho' },
]

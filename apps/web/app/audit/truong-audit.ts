// Trường lọc + tab của Nhật ký thao tác /audit (khuôn Ticket F — docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). `cot` =
// cột audit_log lọc ở DB (bang/locDb). Kết quả chỉ có hai giá trị ghi bởi `ghiAudit` (lib/nen-tang/nhat-ky.ts).
import type { KieuTruong } from '@/bang/locTruong'

export const TRUONG_AUDIT: { id: string; ten: string; kieu: KieuTruong; cot: string }[] = [
  { id: 'kq', ten: 'Kết quả', kieu: 'chon', cot: 'ket_qua' },
  { id: 'luc', ten: 'Lúc', kieu: 'ngay', cot: 'luc' },
  { id: 'nguoi', ten: 'Người', kieu: 'chon', cot: 'actor' },
  { id: 'hd', ten: 'Hành động', kieu: 'chon', cot: 'hanh_dong' },
]
export const KET_QUA_AUDIT = [
  { giaTri: 'ok', nhan: 'ok' },
  { giaTri: 'loi', nhan: 'loi' },
]
/** ⇅ — id cột bảng → cột audit_log (whitelist của listNhatKyThaoTac). Hành động không sắp: mã thô khác nhãn hiển thị. */
export const SAP_AUDIT: Record<string, string> = { luc: 'luc', actor: 'actor', doi_tuong: 'doi_tuong' }
export const KHOA_LOC_AUDIT = ['q', ...TRUONG_AUDIT.map((x) => x.id), 'cot', 'chieu']
export const TAB_AUDIT = [
  { v: 'tat-ca', ten: 'Tất cả', loc: '' },
  { v: 'loi', ten: 'Lỗi', loc: 'kq=loi', nguy: true },
]

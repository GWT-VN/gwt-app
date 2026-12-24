import { dataClient, mdClient } from '@/lib/nen-tang/db'

/**
 * Nguồn dữ liệu CSKH v2: 'md' = GWT-Masterdata (`customer_care.*`), 'st' = GWT-SalesTracking như trước. Chỉ đúng
 * `CSKH_NGUON=md` mới bật MD — trống / gõ sai đều về 'st' (app chạy y như cũ). Đọc env server → chỉ gọi phía server.
 */
export const cskhNguon = (): 'md' | 'st' => (process.env.CSKH_NGUON === 'md' ? 'md' : 'st')

/**
 * Client ĐỌC khách / máy / ticket CSKH theo nguồn (service_role — chỉ server, sau requireStaff()). Ghi: `lib/cskh/khach.ts`,
 * `lib/cskh/ticket.ts`, `lib/cskh/bang.ts`.
 */
export const cskhDb = () => (cskhNguon() === 'md' ? mdClient() : dataClient())

/**
 * Việc còn ghi thẳng ST (máy, bảo hành, nhóm lỗi — đợt 3–4) mà màn hình đã đọc MD: chặn kèm lời nhắc, không ghi vào chỗ
 * người bấm không thấy. ST → null (chạy tiếp).
 */
export const chanMd = (viec: string) =>
  cskhNguon() === 'md' ? { ok: false as const, error: `Bản này đang dùng Masterdata: ${viec} tạm làm ở app cũ.` } : null

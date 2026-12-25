import 'server-only'
import { mdClient } from '@/lib/nen-tang/db'
import { thongBaoLoiDb } from '@/lib/loi/kiemDauVao'

/**
 * Ghi máy / serial / bảo trì / lõi ở Masterdata: mỗi nghiệp vụ một hàm `customer_care.*` = một giao dịch (kiểm chủ máy, bảo hành, trạng thái serial,
 * nhật ký đi cùng nhau). Gọi SAU khi kiểm quyền. Lỗi hàm tự báo (P0001) là câu tiếng Việt cho người dùng, lỗi khác → câu chung.
 */
type Ham =
  | 'record_machine_event' | 'sync_serial_status' | 'approve_serial_request' | 'install_machine' | 'install_bundle' | 'activate_machine'
  | 'assign_serial' | 'replace_serial' | 'cancel_install' | 'set_bundle_date' | 'return_machine' | 'swap_machine'
  | 'create_maintenance_plan' | 'save_maintenance_schedule' | 'complete_visit' | 'move_visits' | 'log_filter_replacement' | 'create_trip' | 'set_machine_dealer'

export async function mayMd<T = unknown>(ham: Ham, p: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const { data, error } = await mdClient().schema('customer_care').rpc(ham, p)
  return error ? { ok: false, error: thongBaoLoiDb(error, ham) } : { ok: true, data: data as T }
}

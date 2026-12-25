import { dataClient, mdClient } from '@/lib/nen-tang/db'
import { cskhNguon } from './nguon'

/**
 * Bảng CSKH đã dời sang GWT-Masterdata (schema `customer_care`): tên bảng + tên cột ở ST → tên ở MD (cột không kê = trùng
 * tên). MỘT chỗ khai báo — nơi gọi giữ nguyên tên ST, `CSKH_NGUON=md` thì đọc / ghi đúng bảng MD.
 * Bỏ file này khi ST hết dùng (đổi thẳng tên ở nơi gọi).
 */
const MD = {
  // Bảng gốc dùng chung (schema public): ghi khách đi lib/cskh/khach.ts, ghi ticket đi lib/cskh/ticket.ts — ở đây chỉ đọc.
  cs_customers: { bang: 'customers', schema: 'public', cot: {} },
  tickets: { bang: 'tickets', schema: 'public', cot: {} },
  customer_contacts: { bang: 'customer_contacts', schema: 'public', cot: {} },
  customer_addresses: { bang: 'customer_addresses', cot: { dia_chi: 'address', loai: 'kind', tinh: 'province', ghi_chu: 'note' } },
  customer_thong_tin_khac: { bang: 'customer_extra_fields', cot: { nhan: 'label', noi_dung: 'content', thu_tu: 'sort_order' } },
  cs_khach_khong_trung: { bang: 'distinct_customers', cot: { khach_a: 'customer_a', khach_b: 'customer_b', nguoi: 'created_by' } },
  yeu_cau_thay_doi: {
    bang: 'change_requests',
    cot: {
      doi_tuong: 'entity', ban_ghi_id: 'entity_key', loai: 'kind', payload: 'patch', ly_do: 'reason', nguoi_gui: 'requested_by',
      trang_thai: 'status', ly_do_tu_choi: 'reject_reason', duyet_boi: 'reviewed_by', duyet_luc: 'reviewed_at',
    },
  },
  audit_log: {
    bang: 'audits',
    cot: { luc: 'created_at', actor: 'source_actor', hanh_dong: 'action', doi_tuong: 'entity_key', chi_tiet: 'detail', ket_qua: 'result' },
  },
  ticket_note: { bang: 'ticket_notes', cot: { noi_dung: 'body', tac_gia: 'source_author' } },
  ticket_note_tep: {
    bang: 'ticket_note_files',
    cot: { duong_dan: 'storage_path', ten: 'file_name', loai: 'mime_type', kich_thuoc: 'size_bytes', tao_boi: 'created_by' },
  },
  ticket_muc: {
    bang: 'ticket_items',
    cot: {
      loai: 'kind', so_luong: 'quantity', mo_ta: 'description', so_tien: 'amount', tinh_phi: 'is_charged',
      ngay_thu_phi: 'charged_on', serial_cu: 'old_serial', serial_moi: 'new_serial', tac_gia: 'created_by',
    },
  },
  // Dòng máy ST = lần lỗi MD (cùng id khi chép). MD không có `nguon` / `cs_sua` (cờ chống Sheet ghi đè).
  ticket_may: {
    bang: 'issue_reports',
    cot: {
      thu_tu: 'report_no', loi_code: 'issue_code', mo_ta: 'customer_said', huong_xu_ly: 'handling',
      huong_xu_ly_nguon: 'handling_source', trang_thai: 'status', tao_boi: 'created_by',
    },
  },
  loi_danh_muc: {
    bang: 'issue_codes',
    cot: {
      nhom: 'group_code', ten: 'name', ma_may: 'model_patterns', dau_hieu: 'signs', huong_xu_ly: 'handling', nguon: 'source',
      trang_thai: 'status', duyet_boi: 'approved_by', duyet_luc: 'approved_at', thu_tu: 'sort_order',
    },
  },
  // Máy + serial (đợt 3). `v_installed_base` ở MD có thêm `cho_serial` — chỗ chỉ ĐỌC máy đều qua view này; ghi máy đi lib/cskh/may.ts.
  v_installed_base: { bang: 'v_machines', cot: {} },
  v_serial_kho: { bang: 'v_serial_stock', cot: {} },
  v_may_kho: { bang: 'v_serial_models', cot: {} },
  serial_trang_thai: {
    bang: 'machine_statuses',
    cot: { nhan: 'label', mau: 'color', thu_tu: 'sort_order', he_thong: 'is_system', cho_dat_tay: 'can_set_manually', hoat_dong: 'is_active' },
  },
  serial_registry: {
    bang: 'machine_serials',
    cot: { ten_noi_bo: 'name', ma_quoc_te: 'global_code', stt: 'row_no', code_file_goc: 'source_code', trang_thai: 'status' },
  },
  serial_pending: {
    bang: 'serial_requests',
    cot: {
      ma_quoc_te: 'global_code', ten_noi_bo: 'name', ghi_chu: 'note', nguoi_tao: 'requested_by', trang_thai: 'status',
      ly_do_tu_choi: 'reject_reason', duyet_boi: 'reviewed_by', duyet_luc: 'reviewed_at',
    },
  },
  serial_su_dung: {
    bang: 'machine_events',
    cot: { su_kien: 'event', tu_trang_thai: 'from_status', den_trang_thai: 'to_status', ghi_chu: 'note', boi: 'actor', luc: 'occurred_at' },
  },
  // Bảo trì + lõi (đợt 4): ĐỌC qua view (nối sẵn bảng phụ, giữ tên cột ST). Ghi đi lib/cskh/bao-tri.ts + hàm customer_care.*.
  maintenance_plan: { bang: 'v_maintenance_plans', cot: {} },
  maintenance_visit: { bang: 'v_maintenance_visits', cot: {} },
  v_maintenance_due: { bang: 'v_maintenance_due', cot: {} },
  v_core_forecast: { bang: 'v_filter_schedule', cot: {} },
  filter_replacement: { bang: 'filter_replacement', schema: 'public', cot: {} },
  v_doanh_so_cskh: {
    bang: 'v_service_revenue',
    cot: {
      thang: 'month', ten_hang_muc: 'item_name', danh_muc: 'category', so_luot: 'line_count',
      tong_so_luong: 'total_quantity', tong_tien: 'total_amount',
    },
  },
} as const satisfies Record<string, { bang: string; schema?: 'public'; cot: Record<string, string> }>

export type BangCskh = keyof typeof MD
const tenMd = (b: BangCskh, c: string) => (MD[b].cot as Record<string, string>)[c] ?? c

/** Query builder của bảng theo nguồn (service_role — chỉ server, sau requireStaff()). */
export const bangCskh = (b: BangCskh) =>
  cskhNguon() === 'md'
    ? ((('schema' in MD[b]) ? mdClient() : mdClient().schema('customer_care')).from(MD[b].bang) as unknown as ReturnType<ReturnType<typeof dataClient>['from']>)
    : dataClient().from(b)

/** Danh sách cột cho `.select()`: MD trả về dưới tên ST (alias PostgREST `ten_st:ten_md`). */
export const cotCskh = (b: BangCskh, cot: string): string =>
  cskhNguon() === 'md'
    ? cot.split(',').map((c) => c.trim()).map((c) => (tenMd(b, c) === c ? c : `${c}:${tenMd(b, c)}`)).join(', ')
    : cot

/** Tên cột cho `.eq()` / `.order()` — PostgREST lọc theo tên thật, không theo alias. */
export const tenCotCskh = (b: BangCskh, cot: string): string => (cskhNguon() === 'md' ? tenMd(b, cot) : cot)

/** Dòng để `.insert()` / `.update()`. */
export const dongCskh = (b: BangCskh, dong: Record<string, unknown>): Record<string, unknown> =>
  cskhNguon() === 'md' ? Object.fromEntries(Object.entries(dong).map(([k, v]) => [tenMd(b, k), v])) : dong

/** Trạng thái hàng chờ duyệt (`yeu_cau_thay_doi.trang_thai`, `serial_pending.trang_thai`) theo nguồn. */
export const ttYeuCau = (t: 'cho_duyet' | 'da_duyet' | 'tu_choi') =>
  cskhNguon() === 'md' ? { cho_duyet: 'pending', da_duyet: 'approved', tu_choi: 'rejected' }[t] : t

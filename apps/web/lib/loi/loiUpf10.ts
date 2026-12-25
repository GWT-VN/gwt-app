import type { dataClient } from '@/lib/nen-tang/db'

/**
 * Hệ ECO (WH15A ECO, WH30A ECO) có HAI bộ UPF10, mỗi bộ MỘT lõi: bộ đầu dòng nước lõi PAC, bộ sau lõi PP (CEO 25/12 +
 * catalogue lọc tổng tờ 32). `v_core_forecast` tính cả hai lõi cho từng bộ → nhắc thay dư gấp đôi; các điều kiện dưới bỏ dòng dư.
 *
 * ponytail: dữ liệu không ghi bộ nào lắp lõi nào → bộ thứ nhất theo serial là PAC; đổi serial tạm sang serial thật có thể đảo
 * hai bộ. Đợt 4 dời lịch lõi về Masterdata thì ghi lõi theo từng bộ ngay trong view và bỏ file này.
 */
const BO = ['LX-PP-003-G', 'LX-PAC-001-G'] // lõi KHÔNG có ở bộ thứ nhất, bộ thứ hai

/** Nhóm `.or()` PostgREST bỏ lõi dư. HÀM THUẦN. */
export function dieuKienLoiUpf10(may: { serial: string; parent_serial: string | null }[]): string[] {
  const he = Map.groupBy(may.filter((m) => m.parent_serial), (m) => m.parent_serial)
  const du = [...he.values()].filter((ds) => ds.length === 2).map((ds) => ds.map((m) => m.serial).sort())
  return BO.flatMap((loi, n) => (du.length ? [`serial.not.in.(${du.map((ds) => JSON.stringify(ds[n])).sort().join(',')}),filter_code.neq.${loi}`] : []))
}

/** Đọc các bộ UPF10 đang lắp trong hệ rồi trả điều kiện cho mọi truy vấn `v_core_forecast`. */
export async function boLoiDuUpf10(db: ReturnType<typeof dataClient>): Promise<string[]> {
  const { data, error } = await db.from('installed_base').select('serial, parent_serial').eq('internal_code', 'GTEP-00X00').eq('status', 'active').not('parent_serial', 'is', null)
  if (error) throw new Error(error.message)
  return dieuKienLoiUpf10((data ?? []) as { serial: string; parent_serial: string | null }[])
}

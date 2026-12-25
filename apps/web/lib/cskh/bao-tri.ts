import 'server-only'
import { dataClient } from '@/lib/nen-tang/db'
import { bangCskh, cotCskh, tenCotCskh } from './bang'
import { mayMd } from './may'
import { cskhNguon } from './nguon'

/** Đánh dấu / bỏ đánh dấu một lượt bảo trì, kèm chỉ số nước (tên cột ST; trống = không đụng). `doi` = có dòng nào thật sự đổi. */
export async function ghiLuotDb(
  id: string, ngay: string | null, ketQua: Record<string, unknown> | null = null, chiKhiChuaXong = false,
): Promise<{ ok: true; doi: boolean } | { ok: false; error: string }> {
  if (cskhNguon() === 'md') {
    const r = await mayMd<boolean>('complete_visit', { p_visit: id, p_date: ngay, p_result: ketQua, p_only_open: chiKhiChuaXong })
    return r.ok ? { ok: true, doi: r.data } : r
  }
  let q = dataClient().from('maintenance_visit').update({ completed_at: ngay, ...ketQua }, { count: 'exact' }).eq('id', id)
  if (chiKhiChuaXong) q = q.is('completed_at', null)
  const { error, count } = await q
  return error ? { ok: false, error: error.message } : { ok: true, doi: !!count }
}

/** Ghi một lần thay lõi. Cùng máy + lõi + ngày đã có thì thôi (`them` = false): bấm lại / mở lại chuyến không đẻ dòng ma. */
export async function ghiThayLoiDb(
  serial: string, loi: string, ngay: string, ghiChu: string | null,
): Promise<{ ok: true; them: boolean } | { ok: false; error: string }> {
  if (cskhNguon() === 'md') {
    const r = await mayMd<string | null>('log_filter_replacement', { p_serial: serial, p_filter: loi, p_date: ngay, p_note: ghiChu })
    return r.ok ? { ok: true, them: !!r.data } : r
  }
  const db = dataClient()
  const { data, error } = await db.from('filter_replacement').select('id').eq('serial', serial).eq('filter_code', loi).eq('replaced_at', ngay).limit(1)
  if (error) return { ok: false, error: error.message }
  if (data?.length) return { ok: true, them: false }
  const { error: e } = await db.from('filter_replacement').insert({ serial, filter_code: loi, replaced_at: ngay, note: ghiChu })
  return e ? { ok: false, error: e.message } : { ok: true, them: true }
}

/** Trong các lượt đưa vào, lượt nào đang nằm ở chuyến kỹ thuật còn hiệu lực (chưa huỷ). */
export async function luotTrongChuyen(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set()
  const { data: viec, error } = await bangCskh('lich_ky_thuat_viec').select(cotCskh('lich_ky_thuat_viec', 'lich_id, ref'))
    .eq(tenCotCskh('lich_ky_thuat_viec', 'loai_viec'), 'bao_tri').in('ref', ids)
  if (error) throw new Error(error.message)
  const vv = (viec ?? []) as unknown as { lich_id: string; ref: string }[]
  if (!vv.length) return new Set()
  const { data: lich, error: e } = await bangCskh('lich_ky_thuat').select('id').in('id', [...new Set(vv.map((x) => x.lich_id))])
    .neq(tenCotCskh('lich_ky_thuat', 'trang_thai'), 'huy')
  if (e) throw new Error(e.message)
  const con = new Set(((lich ?? []) as { id: string }[]).map((x) => x.id))
  return new Set(vv.filter((x) => con.has(x.lich_id)).map((x) => x.ref))
}

'use server'
// Soát kênh CÓ Lọc ▸ trường + ⇅ (khuôn F). ponytail: bản sao `soatKenhKhach` (app/actions.ts) + lọc/sắp — vì actions.ts là
// file dùng chung, màn này không được sửa. Khi được sửa actions.ts: thêm `tuyChon { cot, chieu, loc }` vào soatKenhKhach
// rồi xoá file này.
import type { DongSoatKenh, NhomKenh } from '@/app/actions'
import { antoanChoOr, chuanHoaTuKhoa, mauDauTu, sapXepHopLe, type KetQuaTrang, type TuyChonDanhSach } from '@/bang'
import { docTatCa } from '@/bang/locTruong'
import { chon as locChon } from '@/bang/locDb'
import { MOI_TRANG } from '@/lib/danhSach'
import { dataClient } from '@/lib/nen-tang/db'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { requireStaff } from '@/lib/nen-tang/phien'
import { SAP_KENH, TRUONG_KENH } from './truong-kenh'

export async function soatKenh(
  nhom: NhomKenh,
  q = '',
  tuyChon: TuyChonDanhSach & { loc?: Record<string, string | undefined> } = {},
): Promise<KetQuaTrang<DongSoatKenh>> {
  await requireStaff()
  await doQuyen('cs.khach.xem')
  const db = dataClient()
  const moi = MOI_TRANG
  const trang = Math.max(1, tuyChon.trang ?? 1)
  const sx = sapXepHopLe(tuyChon.cot, tuyChon.chieu, Object.keys(SAP_KENH), { cot: 'ten', tang: true })

  let truyVan = db.from('cs_customers')
    .select('id, full_name, primary_phone, ma_kh, province, channel_id, channel_tu_dong', { count: 'exact' })
    .neq('trang_thai', 'da_xoa')
  truyVan = nhom === 'trong' ? truyVan.is('channel_id', null)
    : nhom === 'may' ? truyVan.not('channel_id', 'is', null).is('channel_tu_dong', true)
      : truyVan.not('channel_id', 'is', null).not('channel_tu_dong', 'is', true)

  const kw = antoanChoOr(chuanHoaTuKhoa(q))
  if (kw) truyVan = truyVan.or(`ten_kd.imatch.${mauDauTu(kw)},primary_phone.ilike.%${kw}%,ma_kh.ilike.%${kw}%`)
  // Lọc ▸ trường: mỗi điều kiện một nhóm `.or()`, nhiều nhóm = VÀ (như listKhachHang).
  for (const d of docTatCa(tuyChon.loc ?? {}, TRUONG_KENH)) {
    const cot = TRUONG_KENH.find((x) => x.id === d.truong)!.cot
    // channel_id là SỐ: "trống"/"có giá trị" của locChon so với "" → lỗi kiểu → chỉ xét null.
    const nhomOr = cot === 'channel_id' && (d.phep === 'trong' || d.phep === 'co')
      ? [d.phep === 'trong' ? 'channel_id.is.null' : 'channel_id.not.is.null']
      : locChon(cot, d)
    for (const g of nhomOr) truyVan = truyVan.or(g)
  }

  // id (khoá chính) làm khoá phụ → .range() không nhảy/lặp dòng giữa các trang.
  const { data, error, count } = await truyVan
    .order(SAP_KENH[sx.cot], { ascending: sx.tang, nullsFirst: false })
    .order('id', { ascending: true })
    .range((trang - 1) * moi, (trang - 1) * moi + moi - 1)
  if (error) throw new Error(error.message)

  const rows0 = (data ?? []) as {
    id: string; full_name: string | null; primary_phone: string | null; ma_kh: string | null
    province: string | null; channel_id: number | null; channel_tu_dong: boolean | null
  }[]

  // Tên kênh + số máy: tra theo LÔ cho đúng trang đang xem.
  const chIds = [...new Set(rows0.map((r) => r.channel_id).filter((x) => x != null))] as number[]
  const tenKenh = new Map<number, string>()
  if (chIds.length) {
    const { data: ch } = await db.from('dim_channel').select('id, channel_l1, channel_l2').in('id', chIds)
    for (const c of (ch ?? []) as { id: number; channel_l1: string; channel_l2: string | null }[])
      tenKenh.set(c.id, [c.channel_l1, c.channel_l2].filter(Boolean).join(' › '))
  }
  const soMay = new Map<string, number>()
  if (rows0.length) {
    const { data: ib } = await db.from('installed_base').select('customer_id').in('customer_id', rows0.map((r) => r.id))
    for (const m of (ib ?? []) as { customer_id: string | null }[])
      if (m.customer_id) soMay.set(m.customer_id, (soMay.get(m.customer_id) ?? 0) + 1)
  }

  const tong = count ?? 0
  return {
    rows: rows0.map((r) => ({
      id: r.id, ten: r.full_name, sdt: r.primary_phone, ma_kh: r.ma_kh, tinh: r.province,
      channel_id: r.channel_id, kenh: r.channel_id != null ? tenKenh.get(r.channel_id) ?? null : null,
      tu_dong: Boolean(r.channel_tu_dong), so_may: soMay.get(r.id) ?? 0,
    })),
    tong, trang, soTrang: Math.max(1, Math.ceil(tong / moi)), sapXep: sx,
  }
}

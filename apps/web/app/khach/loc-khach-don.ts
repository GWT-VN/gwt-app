'use server'
// Danh sách "Khách cần dọn" CÓ Lọc ▸ trường (khuôn F). ponytail: bản sao `listToFix` (app/actions.ts) + điều kiện lọc — vì
// actions.ts là file dùng chung, màn này không được sửa. Khi được sửa actions.ts: thêm `loc` vào listToFix/khoaTatCaKhach
// (như listKhachHang) rồi xoá file này. Danh sách + "chọn tất cả" đi CÙNG một hàm (gomKhoa) — không lệch số dòng.
import type { Customer } from '@/app/actions'
import { dieuKienTungTu, gomKhoa, sapXepHopLe, type KetQuaTrang, type ThamSoLoc, type TuyChonDanhSach } from '@/bang'
import { docTatCa, type DieuKienLoc } from '@/bang/locTruong'
import { chon as locChon } from '@/bang/locDb'
import { COT_KHACH, MOI_TRANG, TOI_DA_CHON } from '@/lib/danhSach'
import { dataClient } from '@/lib/nen-tang/db'
import { doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { requireStaff } from '@/lib/nen-tang/phien'
import { TRUONG_KHACH_DON } from './truong-khach-don'

/** `thieu` → nhóm `.or()` (nhiều nhóm = VÀ). "Là" = thiếu BẤT KỲ mục chọn; "không là" = không thiếu mục nào đã chọn. */
const THIEU: Record<string, { la: string; khong: string }> = {
  sdt: { la: 'needs_phone.is.true', khong: 'needs_phone.not.is.true' },
  dia_chi: { la: 'address.is.null', khong: 'address.not.is.null' },
}
function locThieu(d: DieuKienLoc): string[] {
  const g = d.giaTri.filter((x) => THIEU[x])
  if (d.phep === 'la') return g.length ? [g.map((x) => THIEU[x].la).join(',')] : []
  if (d.phep === 'khong-la') return g.map((x) => THIEU[x].khong)
  // Mọi khách ở đây đều thiếu ít nhất một mục: "trống" = không dòng nào, "có giá trị" = không lọc.
  return d.phep === 'trong' ? ['id.is.null'] : []
}

export async function listKhachDon(
  q = '',
  tuyChon: TuyChonDanhSach & { loc?: Record<string, string | undefined> } = {},
): Promise<KetQuaTrang<Customer & { machines: number }>> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  const db = dataClient()
  const sx = sapXepHopLe(tuyChon.cot, tuyChon.chieu, COT_KHACH, { cot: 'full_name', tang: true })
  const trang = Math.max(1, tuyChon.trang ?? 1)
  const moi = tuyChon.moiTrang ?? MOI_TRANG
  const tu = (trang - 1) * moi

  // Điều kiện cố định như listToFix; từ khoá mỗi TỪ một .or() (dieuKienTungTu) — các .or() AND với nhau.
  let truyVan = db.from('cs_customers').select('*', { count: 'exact' }).or('needs_phone.eq.true,address.is.null')
  for (const dk of dieuKienTungTu(q, ['ten_kd'], ['primary_phone'])) truyVan = truyVan.or(dk)
  for (const d of docTatCa(tuyChon.loc ?? {}, TRUONG_KHACH_DON)) {
    for (const g of d.truong === 'thieu' ? locThieu(d) : locChon('province', d)) truyVan = truyVan.or(g)
  }

  // id (khoá chính) làm khoá phụ → .range() không nhảy/lặp dòng giữa các trang.
  const { data, error, count } = await truyVan
    .order(sx.cot, { ascending: sx.tang, nullsFirst: false })
    .order('id', { ascending: true })
    .range(tu, tu + moi - 1)
  if (error) throw new Error(error.message)
  const customers = (data ?? []) as Customer[]

  const { data: ibs, error: e2 } = await db.from('installed_base').select('customer_id').in('customer_id', customers.map((c) => c.id))
  if (e2) throw new Error(e2.message)
  const dem = new Map<string, number>()
  for (const r of (ibs ?? []) as { customer_id: string }[]) dem.set(r.customer_id, (dem.get(r.customer_id) ?? 0) + 1)

  const tong = count ?? 0
  return {
    rows: customers.map((c) => ({ ...c, machines: dem.get(c.id) ?? 0 })),
    tong, trang, soTrang: Math.max(1, Math.ceil(tong / moi)), sapXep: sx,
  }
}

/** "Chọn tất cả khớp bộ lọc" — gọi lại ĐÚNG listKhachDon (cùng tìm + lọc + sắp). */
export async function khoaTatCaKhachDon(t: ThamSoLoc): Promise<string[]> {
  return gomKhoa(
    (trang, moiTrang) => listKhachDon(t.q ?? '', {
      trang, moiTrang, cot: t.cot, chieu: t.chieu, loc: Object.fromEntries(TRUONG_KHACH_DON.map((x) => [x.id, t[x.id]])),
    }),
    (r) => r.id,
    TOI_DA_CHON,
  )
}

'use server'

import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { bangCskh } from '@/lib/cskh/bang'
import { cskhNguon } from '@/lib/cskh/nguon'
import { vatMd, vatPhanSo } from '@/lib/cskh/vat'
import { goiSales } from '@/lib/sales/ghi'
import { coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { coQuyen } from '@/lib/nen-tang/kiem-quyen'
import type { Bac } from '../_ctkm'

const KHONG_DU_QUYEN = 'Bạn không có quyền làm việc này.'

async function chanXem() {
  await requireNhanSu()
  if (!(await coTheVaoSales())) redirect('/?loi=khong_du_quyen')
  if (!(await coQuyen('sales.ctkm.xem', 'NHANVIEN'))) redirect('/?loi=khong_du_quyen')
}

export type DongGia = {
  ma: string
  ten: string
  gia_vat: number
  vat_pct: number | null
  vat_loai: string | null
}

/** Bảng giá niêm yết — gương từ Masterdata, khu Sales chỉ ĐỌC. */
export async function bangGiaNiemYet(): Promise<DongGia[]> {
  await chanXem()
  const md = cskhNguon() === 'md'
  const [gia, cat] = await Promise.all([
    bangCskh('product_price').select('internal_code, gia_vat, vat_pct').eq('kenh', 'NIEM_YET'),
    bangCskh('catalog_item').select(`"Mã nội bộ","Tên ngắn gọn (đề xuất)",${md ? '"Mức VAT"' : 'vat_loai'}`),
  ])
  const meta = new Map<string, { ten: string; loai: string | null }>()
  for (const r of ((cat.data ?? []) as unknown as Array<Record<string, unknown>>)) {
    const ma = String(r['Mã nội bộ'] ?? '').trim()
    if (ma) meta.set(ma, { ten: String(r['Tên ngắn gọn (đề xuất)'] ?? ma).trim(), loai: md ? vatMd(r['Mức VAT'] as string | null).vat_loai : (r.vat_loai as string) ?? null })
  }
  return ((gia.data ?? []) as Array<Record<string, unknown>>)
    .map((g) => {
      const ma = g.internal_code as string
      const m = meta.get(ma)
      return {
        ma,
        ten: m?.ten ?? ma,
        gia_vat: Number(g.gia_vat) || 0,
        vat_pct: md ? vatPhanSo(g.vat_pct) : g.vat_pct == null ? null : Number(g.vat_pct),
        vat_loai: m?.loai ?? null,
      }
    })
    .sort((a, b) => b.gia_vat - a.gia_vat)
}

export type DongChinhSach = {
  ma: string
  ten: string
  niem_yet: number
  /** Theo bậc: { giam_pct, gia_ban, nhap_theo } — null nghĩa là chưa có chính sách. */
  bac: Record<Bac, { giam_pct: number | null; gia_ban: number | null; nhap_theo: 'PCT' | 'GIA' } | null>
}

/** Chính sách giá 3 bậc, gộp theo mã sản phẩm để hiện thành một bảng. */
export async function chinhSachGia(): Promise<DongChinhSach[]> {
  await chanXem()
  const [gia, cs] = await Promise.all([
    bangGiaNiemYet(),
    bangCskh('sales_chinh_sach_gia').select('*').eq('trang_thai', 'ban_hanh'),
  ])
  const theoMa = new Map<string, DongChinhSach>()
  for (const g of gia) {
    theoMa.set(g.ma, {
      ma: g.ma, ten: g.ten, niem_yet: g.gia_vat,
      bac: { NPP: null, DAI_LY: null, GIOI_THIEU: null },
    })
  }
  for (const r of ((cs.data ?? []) as Array<Record<string, unknown>>)) {
    const ma = r.internal_code as string
    const dong = theoMa.get(ma)
    if (!dong) continue // mã không còn giá niêm yết -> không hiện, tránh bảng có dòng chết
    dong.bac[r.bac as Bac] = {
      giam_pct: r.giam_pct == null ? null : Number(r.giam_pct),
      gia_ban: r.gia_ban == null ? null : Number(r.gia_ban),
      nhap_theo: (r.nhap_theo as 'PCT' | 'GIA') ?? 'PCT',
    }
  }
  return [...theoMa.values()]
}

type Kq = { ok: true } | { ok: false; error: string }

type DongLuu = { bac: Bac; internal_code: string; giam_pct: number | null; gia_ban: number | null; nhap_theo: 'PCT' | 'GIA' }

/** Mức nhập → dòng để lưu. `giaTri` trống = bỏ chính sách của mã đó. */
function dongLuu(bac: Bac, ma: string, nhapTheo: 'PCT' | 'GIA', giaTri: number | null, niemYet: number): DongLuu | string {
  if (giaTri == null || !Number.isFinite(giaTri)) return { bac, internal_code: ma, giam_pct: null, gia_ban: null, nhap_theo: nhapTheo }
  if (niemYet <= 0) return 'Mã này chưa có giá niêm yết nên không tính được.'
  const pct = nhapTheo === 'PCT' ? giaTri : Math.round((1 - giaTri / niemYet) * 1000) / 10
  const gia = nhapTheo === 'PCT' ? Math.round(niemYet * (1 - giaTri / 100)) : Math.round(giaTri)
  return gia < 0 ? 'Giá bán ra số âm — kiểm lại mức giảm.' : { bac, internal_code: ma, giam_pct: pct, gia_ban: gia, nhap_theo: nhapTheo }
}

/**
 * Ghi giá. KHÔNG xoá bản cũ — chuyển sang 'thay_the' và đóng ngày hiệu lực. CEO chốt 22/08: phải lưu lại các phiên bản để biết
 * đã đổi những gì, khi nào. Đơn cũ tra lại được chính sách áp lúc bán.
 */
async function luuDong(ds: DongLuu[]): Promise<Kq> {
  const nguoi = (await requireNhanSu()).email ?? null
  if (cskhNguon() === 'md') {
    try { await goiSales('set_prices', { p_rows: ds, p_by: nguoi }) } catch (e) { return { ok: false, error: (e as Error).message } }
  } else {
    const iso = ngayVNHomNay()
    for (const d of ds) {
      await bangCskh('sales_chinh_sach_gia').update({ trang_thai: 'thay_the', hieu_luc_den: iso })
        .eq('bac', d.bac).eq('internal_code', d.internal_code).eq('trang_thai', 'ban_hanh')
      if (d.giam_pct == null) continue
      const { error } = await bangCskh('sales_chinh_sach_gia').insert({ ...d, hieu_luc_tu: iso, trang_thai: 'ban_hanh', nguoi_dat: nguoi })
      if (error) return { ok: false, error: `${d.internal_code}: ${error.message}` }
    }
  }
  revalidatePath('/sales/gia/chinh-sach')
  return { ok: true }
}

/**
 * Lưu một ô chính sách. Ghi CẢ `giam_pct` LẪN `gia_ban` + `nhap_theo` — xem lý do
 * trong migration: giữ đúng con số người nhập thấy, khỏi lệch vài đồng do làm tròn.
 */
export async function luuOChinhSach(
  bac: Bac,
  internalCode: string,
  nhapTheo: 'PCT' | 'GIA',
  giaTri: number | null,
  niemYet: number
): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.soan', 'NHANVIEN'))) return { ok: false, error: KHONG_DU_QUYEN }
  const d = dongLuu(bac, internalCode, nhapTheo, giaTri, niemYet)
  return typeof d === 'string' ? { ok: false, error: d } : luuDong([d])
}

/**
 * SỬA HÀNG LOẠT — CEO chốt 22/08: các mã thường giống nhau nên phải đặt được một
 * lượt. Áp cùng một mức cho nhiều mã ở cùng một bậc.
 */
export async function luuHangLoat(
  bac: Bac,
  maList: string[],
  nhapTheo: 'PCT' | 'GIA',
  giaTri: number | null
): Promise<{ ok: true; so: number } | { ok: false; error: string }> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.soan', 'NHANVIEN'))) return { ok: false, error: KHONG_DU_QUYEN }
  if (!maList.length) return { ok: false, error: 'Chưa chọn sản phẩm nào.' }

  // Gõ theo GIÁ mà áp hàng loạt là vô nghĩa: mỗi mã một giá niêm yết khác nhau,
  // đặt chung một con số tiền sẽ ra mức giảm khác nhau hoàn toàn cho từng mã.
  if (nhapTheo === 'GIA' && giaTri != null)
    return { ok: false, error: 'Sửa hàng loạt chỉ đặt được theo %. Mỗi mã một giá niêm yết khác nhau nên đặt chung một số tiền sẽ lệch.' }

  const theoMa = new Map((await bangGiaNiemYet()).map((g) => [g.ma, g.gia_vat]))
  const ds: DongLuu[] = []
  for (const ma of maList) {
    const ny = theoMa.get(ma)
    if (!ny) continue
    const d = dongLuu(bac, ma, 'PCT', giaTri, ny)
    if (typeof d === 'string') return { ok: false, error: `${ma}: ${d}` }
    ds.push(d)
  }
  const kq = ds.length ? await luuDong(ds) : { ok: true as const }
  return kq.ok ? { ok: true, so: ds.length } : kq
}

export type DongLichSuGia = {
  ma: string
  ten: string
  bac: Bac
  giam_pct: number | null
  gia_ban: number | null
  hieu_luc_tu: string
  hieu_luc_den: string | null
  trang_thai: string
  boi: string | null
}

/** Lịch sử thay đổi chính sách giá — gồm cả bản đã thay thế. */
export async function lichSuChinhSach(): Promise<DongLichSuGia[]> {
  await chanXem()
  const [{ data }, gia] = await Promise.all([
    // CHỈ lấy bản ĐÃ THAY THẾ. Trước đây lấy tất cả nên mục "Lịch sử thay đổi" hiện
    // luôn cả chính sách ĐANG ÁP — nhìn như 35 dòng rác trong khi đó là bảng giá đang chạy.
    // CEO suýt bảo xoá sạch (31/08). Lịch sử phải là thứ ĐÃ QUA, không phải thứ đang dùng.
    bangCskh('sales_chinh_sach_gia').select('*').eq('trang_thai', 'thay_the')
      .order('cap_nhat_luc', { ascending: false }).limit(300),
    bangGiaNiemYet(),
  ])
  const ten = new Map(gia.map((g) => [g.ma, g.ten]))
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    ma: r.internal_code as string,
    ten: ten.get(r.internal_code as string) ?? (r.internal_code as string),
    bac: r.bac as Bac,
    giam_pct: r.giam_pct == null ? null : Number(r.giam_pct),
    gia_ban: r.gia_ban == null ? null : Number(r.gia_ban),
    hieu_luc_tu: r.hieu_luc_tu as string,
    hieu_luc_den: (r.hieu_luc_den as string) ?? null,
    trang_thai: r.trang_thai as string,
    boi: (r.nguoi_dat as string) ?? null,
  }))
}

export type DoiTac = {
  id: string
  customer_code: string
  ten: string | null
  bac: Bac
  hieu_luc_tu: string
  ghi_chu: string | null
}

export async function danhSachDoiTac(): Promise<DoiTac[]> {
  await chanXem()
  const { data } = await bangCskh('sales_bac_khach').select('*').is('hieu_luc_den', null).order('bac')
  const ds = (data ?? []) as Array<Record<string, unknown>>
  if (!ds.length) return []
  const ma = [...new Set(ds.map((r) => r.customer_code as string))]
  const { data: kh } = await bangCskh('customers').select('customer_code, name').in('customer_code', ma)
  const ten = new Map(((kh ?? []) as Array<Record<string, unknown>>).map((k) => [k.customer_code as string, (k.name as string) ?? null]))
  return ds.map((r) => ({
    id: r.id as string,
    customer_code: r.customer_code as string,
    ten: ten.get(r.customer_code as string) ?? null,
    bac: r.bac as Bac,
    hieu_luc_tu: r.hieu_luc_tu as string,
    ghi_chu: (r.ghi_chu as string) ?? null,
  }))
}

/** Gợi ý khách cho ô gán bậc — gõ tên/SĐT/mã để tìm, không dropdown (luật số 2). */
export async function timKhachChoBac(q: string): Promise<{ gt: string; nhan: string; phu?: string }[]> {
  await chanXem()
  const s = q.replace(/[,%()\\*]/g, ' ').trim().slice(0, 60)
  if (s.length < 2) return []
  const { data } = await bangCskh('customers')
    .select('customer_code, name, phone_chuan, province')
    .or(`name.ilike.%${s}%,phone_chuan.ilike.%${s}%,customer_code.ilike.%${s}%`)
    .limit(20)
  return ((data ?? []) as Array<Record<string, unknown>>).map((k) => ({
    gt: k.customer_code as string,
    nhan: (k.name as string) ?? (k.customer_code as string),
    // SĐT chỉ 4 số cuối như RecordPicker DS — ô gợi ý không lộ đủ số khách.
    phu: [k.phone_chuan && `SĐT •••${String(k.phone_chuan).slice(-4)}`, k.province].filter(Boolean).join(' · ') || undefined,
  }))
}

export async function ganBac(customerCode: string, bac: Bac, ghiChu: string | null, hieuLucTu?: string): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.soan', 'NHANVIEN'))) return { ok: false, error: KHONG_DU_QUYEN }
  if (!customerCode) return { ok: false, error: 'Chưa chọn khách.' }

  // Một khách chỉ có MỘT bậc đang hiệu lực. Gán bậc mới thì đóng bậc cũ lại thay vì
  // xoá — giữ lịch sử để tra được đơn cũ đã hưởng bậc nào.
  const iso = hieuLucTu && /^\d{4}-\d{2}-\d{2}$/.test(hieuLucTu) ? hieuLucTu : ngayVNHomNay()
  if (cskhNguon() === 'md') return luuBac(customerCode, { p_tier: bac, p_note: ghiChu, p_from: iso })
  await bangCskh('sales_bac_khach').update({ hieu_luc_den: iso }).eq('customer_code', customerCode).is('hieu_luc_den', null)

  const { error } = await bangCskh('sales_bac_khach').insert({
    customer_code: customerCode, bac, hieu_luc_tu: iso, ghi_chu: ghiChu,
    tao_boi: (await requireNhanSu()).email ?? null,
  })
  if (error) return { ok: false, error: error.message }
  revalidatePath('/sales/gia/doi-tac')
  return { ok: true }
}

/** Xếp / gỡ bậc ở Masterdata: đóng bậc cũ + thêm bậc mới trong một giao dịch. */
async function luuBac(ma: string, p: { p_tier: Bac | null; p_note?: string | null; p_from?: string }): Promise<Kq> {
  try { await goiSales('set_customer_tier', { p_code: ma, p_by: (await requireNhanSu()).email ?? null, ...p }) } catch (e) { return { ok: false, error: (e as Error).message } }
  revalidatePath('/sales/gia/doi-tac')
  return { ok: true }
}

/** Gỡ bậc = đóng lại từ hôm nay. Khách quay về KHÁCH LẺ, hưởng CTKM theo kênh. */
export async function goBac(customerCode: string): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.soan', 'NHANVIEN'))) return { ok: false, error: KHONG_DU_QUYEN }
  if (cskhNguon() === 'md') return luuBac(customerCode, { p_tier: null })
  const iso = ngayVNHomNay()
  const { error } = await bangCskh('sales_bac_khach')
    .update({ hieu_luc_den: iso })
    .eq('customer_code', customerCode)
    .is('hieu_luc_den', null)
  if (error) return { ok: false, error: error.message }
  revalidatePath('/sales/gia/doi-tac')
  return { ok: true }
}


export type LichSuBac = {
  customer_code: string
  ten: string | null
  bac: Bac
  hieu_luc_tu: string
  hieu_luc_den: string | null
  ghi_chu: string | null
}

/**
 * LỊCH SỬ bậc — gồm cả bậc đã gỡ. CEO chốt 22/08: gỡ rồi vẫn phải biết đối tác
 * từng là đại lý cấp nào, từ ngày nào tới ngày nào.
 */
export async function lichSuBac(): Promise<LichSuBac[]> {
  await chanXem()
  const { data } = await bangCskh('sales_bac_khach')
    .select('*')
    .not('hieu_luc_den', 'is', null)
    .order('hieu_luc_den', { ascending: false })
    .limit(200)
  const ds = (data ?? []) as Array<Record<string, unknown>>
  if (!ds.length) return []
  const ma = [...new Set(ds.map((r) => r.customer_code as string))]
  const { data: kh } = await bangCskh('customers').select('customer_code, name').in('customer_code', ma)
  const ten = new Map(((kh ?? []) as Array<Record<string, unknown>>).map((k) => [k.customer_code as string, (k.name as string) ?? null]))
  return ds.map((r) => ({
    customer_code: r.customer_code as string,
    ten: ten.get(r.customer_code as string) ?? null,
    bac: r.bac as Bac,
    hieu_luc_tu: r.hieu_luc_tu as string,
    hieu_luc_den: (r.hieu_luc_den as string) ?? null,
    ghi_chu: (r.ghi_chu as string) ?? null,
  }))
}

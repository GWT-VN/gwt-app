'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { bangCskh, type BangCskh } from '@/lib/cskh/bang'
import { cskhNguon } from '@/lib/cskh/nguon'
import { goiSales } from '@/lib/sales/ghi'
import { coTheVaoSales } from '@/lib/nen-tang/gac-cong'
import { requireNhanSu } from '@/lib/nen-tang/phien'
import { coQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { searchCustomersForPicker } from '../_db'
import { trangThaiCtkm, type KieuGiam, type NhomTru } from '../_ctkm'
import { boDau, chuanHoaTuKhoa } from '@/bang'
import { homNayVN } from '@/bang/locDb'
import { apLoc, type DieuKienLoc, type TruongDuLieu } from '@/bang/locTruong'

const KHONG_DU_QUYEN = 'Bạn không có quyền làm việc này.'

/**
 * Gác khu Sales + quyền XEM khuyến mãi.
 *
 * Tham số thứ hai của coQuyen là LUẬT CŨ đang gác chỗ này, không phải mức quyền.
 * Đây là tính năng MỚI nên luật cũ = "ai vào được khu Sales" -> 'NHANVIEN'.
 * Riêng DUYỆT dùng 'ADMIN': cầu dao ma trận còn tắt thì chỉ Toàn quyền duyệt được,
 * là mặc định an toàn và đúng ý CEO (tài khoản CEO đang mang vai admin).
 */
async function chanXem() {
  await requireNhanSu()
  if (!(await coTheVaoSales())) redirect('/?loi=khong_du_quyen')
  if (!(await coQuyen('sales.ctkm.xem', 'NHANVIEN'))) redirect('/?loi=khong_du_quyen')
}

export type CtkmRow = {
  id: string
  ma: string | null
  ten: string
  tu_ngay: string
  den_ngay: string | null
  kieu_giam: KieuGiam
  muc_chung: number | null
  giam_toi_da: number | null
  nhom_khach: string
  trang_thai: string
  so_kenh: number
  so_sp: number
  so_qua: number
  /** Nhãn kênh gộp sẵn để bảng khỏi phải tra lại. */
  kenh_nhan: string[]
}

/** Có hiệu lực ít nhất một ngày trong [tu, den] (đầu mút có thể bỏ trống)? den_ngay null = vô thời hạn. */
const giaoNhau = (r: { tu_ngay: string; den_ngay: string | null }, tu?: string, den?: string) =>
  (!den || r.tu_ngay <= den) && (!tu || !r.den_ngay || r.den_ngay >= tu)

/**
 * Danh sách chương trình — tìm (tên/mã) + Lọc ▸ trường (`truong-sales.ts` TRUONG_CTKM), lọc trong bộ nhớ (vài chục dòng).
 *
 * Lọc NGÀY theo phép GIAO NHAU hai khoảng, không phải "nằm gọn trong": chương trình
 * chạy vắt qua mốc lọc vẫn phải hiện, vì trong khoảng đó nó CÓ hiệu lực thật.
 * Lọc SẢN PHẨM: chương trình KHÔNG khai sản phẩm nào = áp cho MỌI sản phẩm -> "là X" vẫn khớp, "không là X" thì không,
 * "trống" = các chương trình áp mọi sản phẩm.
 */
export async function danhSachCtkm(q = '', dk: DieuKienLoc[] = []): Promise<CtkmRow[]> {
  await chanXem()

  const { data, error } = await bangCskh('sales_ctkm').select('*').order('tu_ngay', { ascending: false })
  if (error) throw new Error(error.message)
  const ds = (data ?? []) as Array<Record<string, unknown>>
  if (!ds.length) return []

  const ids = ds.map((r) => r.id as string)
  const [kenh, sp, qua, dim] = await Promise.all([
    bangCskh('sales_ctkm_kenh').select('ctkm_id, channel_id').in('ctkm_id', ids),
    bangCskh('sales_ctkm_sp').select('ctkm_id, internal_code').in('ctkm_id', ids),
    bangCskh('sales_ctkm_qua').select('ctkm_id').in('ctkm_id', ids),
    bangCskh('dim_channel').select('id, channel_l1, channel_l2'),
  ])
  const tenKenh = new Map<number, string>()
  for (const d of ((dim.data ?? []) as Array<Record<string, unknown>>)) {
    const l1 = String(d.channel_l1 ?? '').trim()
    const l2 = String(d.channel_l2 ?? '').trim()
    tenKenh.set(d.id as number, l2 ? `${l1} · ${l2}` : l1)
  }
  const cua = (rows: unknown, id: string) => ((rows ?? []) as Array<Record<string, unknown>>).filter((r) => r.ctkm_id === id)

  const homNay = homNayVN()
  const rows = ds.map((r) => {
    const id = r.id as string
    const cuaCT = cua(kenh.data, id)
    return {
      id,
      ma: (r.ma as string) ?? null,
      ten: r.ten as string,
      tu_ngay: r.tu_ngay as string,
      den_ngay: (r.den_ngay as string) ?? null,
      kieu_giam: r.kieu_giam as KieuGiam,
      muc_chung: r.muc_chung == null ? null : Number(r.muc_chung),
      giam_toi_da: r.giam_toi_da == null ? null : Number(r.giam_toi_da),
      nhom_khach: r.nhom_khach as string,
      trang_thai: trangThaiCtkm(r as Parameters<typeof trangThaiCtkm>[0], homNay),
      so_kenh: cuaCT.length,
      so_sp: cua(sp.data, id).length,
      so_qua: cua(qua.data, id).length,
      kenh_nhan: cuaCT.map((k) => tenKenh.get(k.channel_id as number) ?? `#${k.channel_id}`),
      kenh_id: cuaCT.map((k) => String(k.channel_id)),
      sp_ma: cua(sp.data, id).map((x) => x.internal_code as string),
    }
  })

  const tuKhoa = chuanHoaTuKhoa(q).split(' ').filter(Boolean)
  const dSp = dk.find((d) => d.truong === 'sp')
  const dNgay = dk.find((d) => d.truong === 'ngay')
  const truong: TruongDuLieu<(typeof rows)[number]>[] = [
    { id: 'tt', kieu: 'chon', lay: (r) => r.trang_thai },
    { id: 'kenh', kieu: 'chon', lay: (r) => r.kenh_id },
    { id: 'sp', kieu: 'chon', lay: (r) => (r.sp_ma.length ? r.sp_ma : (dSp?.giaTri ?? [])) },
  ]
  const [a, b] = dNgay?.giaTri ?? []
  return apLoc(rows, dk, truong)
    .filter((r) => tuKhoa.every((t) => boDau(`${r.ten} ${r.ma ?? ''}`).includes(t)))
    .filter((r) => {
      if (!dNgay) return true
      if (dNgay.phep === 'hom-nay') return giaoNhau(r, homNay, homNay)
      if (dNgay.phep === 'khoang') return giaoNhau(r, a, b)
      if (dNgay.phep === 'truoc') return r.tu_ngay < a
      if (dNgay.phep === 'sau') return giaoNhau(r, a)
      return false // "trống": chương trình luôn có ngày bắt đầu.
    })
}

/** Bộ cờ quyền cho giao diện — trang gọi một lần, truyền xuống để ẩn/hiện nút. */
export async function quyenCtkm(): Promise<{ soan: boolean; duyet: boolean }> {
  await chanXem()
  return {
    soan: await coQuyen('sales.ctkm.soan', 'NHANVIEN'),
    duyet: await coQuyen('sales.ctkm.duyet', 'ADMIN'),
  }
}

type Kq = { ok: true; id?: string } | { ok: false; error: string }

/** Lưu nháp ở Masterdata: chương trình + 5 bảng con trong một giao dịch, hỏng là không lưu gì. */
async function luuMd(p: Record<string, unknown>, nguoi: string | null): Promise<Kq> {
  try {
    const id = await goiSales<string>('save_promotion', { p, p_by: nguoi })
    revalidatePath('/sales/ctkm')
    return { ok: true, id }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/**
 * BAN HÀNH — chỉ người có quyền duyệt. CEO chốt 21/08: người soạn và người duyệt
 * là hai vai khác nhau, nên rào ở đây KHÁC rào của nút Lưu nháp.
 */
export async function banHanh(id: string): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.duyet', 'ADMIN'))) return { ok: false, error: KHONG_DU_QUYEN }

  const { data: ct } = await bangCskh('sales_ctkm').select('id, trang_thai, tu_ngay').eq('id', id).maybeSingle()
  if (!ct) return { ok: false, error: 'Không tìm thấy chương trình.' }
  if ((ct as { trang_thai: string }).trang_thai !== 'nhap')
    return { ok: false, error: 'Chỉ ban hành được bản nháp.' }

  // Chương trình phải có ít nhất một kênh, nếu không nó không áp cho đơn nào —
  // ban hành một thứ không bao giờ chạy là loại lỗi im lặng.
  const { count } = await bangCskh('sales_ctkm_kenh')
    .select('*', { count: 'exact', head: true })
    .eq('ctkm_id', id)
  if (!count) return { ok: false, error: 'Chưa chọn kênh nào — chương trình sẽ không áp cho đơn nào. Thêm kênh rồi ban hành.' }

  const { error } = await bangCskh('sales_ctkm')
    .update({ trang_thai: 'ban_hanh', cap_nhat_luc: new Date().toISOString() })
    .eq('id', id)
  if (error) return { ok: false, error: error.message }
  revalidatePath('/sales/ctkm')
  return { ok: true }
}

/** Kết thúc sớm — dừng từ hôm nay, KHÔNG xoá, để đơn cũ vẫn tra lại được. */
export async function ketThucSom(id: string): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.duyet', 'ADMIN'))) return { ok: false, error: KHONG_DU_QUYEN }
  const { data: c, error: e0 } = await bangCskh('sales_ctkm').select('trang_thai, tu_ngay, den_ngay').eq('id', id).maybeSingle()
  if (e0) return { ok: false, error: e0.message }
  if (!c) return { ok: false, error: 'Không thấy chương trình này.' }
  const homNay = homNayVN()
  const tt = trangThaiCtkm(c as Parameters<typeof trangThaiCtkm>[0], homNay)
  if (tt === 'het_han') return { ok: false, error: 'Chương trình đã hết hạn, không cần kết thúc sớm.' }
  if (tt !== 'ban_hanh' && tt !== 'sap_chay') return { ok: false, error: 'Chỉ kết thúc sớm được chương trình đang chạy hoặc sắp chạy.' }
  const { error } = await bangCskh('sales_ctkm')
    .update({ trang_thai: 'ket_thuc', den_ngay: tt === 'sap_chay' ? c.tu_ngay : homNay, cap_nhat_luc: new Date().toISOString() })
    .eq('id', id)
  if (error) return { ok: false, error: error.message }
  revalidatePath('/sales/ctkm')
  return { ok: true }
}

/**
 * Nhân bản một chương trình thành BẢN NHÁP mới, dời ngày sang tháng chỉ định.
 * Chép cả kênh, sản phẩm và quà — CEO chốt: tháng sau thường giống tháng trước,
 * chỉ chỉnh một chút.
 */
export async function nhanBan(id: string, thangMoi: string): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.soan', 'NHANVIEN'))) return { ok: false, error: KHONG_DU_QUYEN }
  if (!/^\d{4}-\d{2}$/.test(thangMoi)) return { ok: false, error: 'Tháng không hợp lệ.' }

  const { data: goc } = await bangCskh('sales_ctkm').select('*').eq('id', id).maybeSingle()
  if (!goc) return { ok: false, error: 'Không tìm thấy chương trình gốc.' }
  const g = goc as Record<string, unknown>

  // Giữ NGÀY trong tháng, chỉ dời tháng — "deal 9.9" sang tháng 10 thành 9/10.
  const doiThang = (d: string | null): string | null => {
    if (!d) return null
    const ngay = d.slice(8, 10)
    const cuoiThang = new Date(Number(thangMoi.slice(0, 4)), Number(thangMoi.slice(5, 7)), 0).getDate()
    const dd = Math.min(Number(ngay), cuoiThang)
    return `${thangMoi}-${String(dd).padStart(2, '0')}`
  }

  const than = {
    ten: `${g.ten as string} (bản sao)`,
    mo_ta_khach: g.mo_ta_khach, luu_y_noi_bo: g.luu_y_noi_bo,
    tu_ngay: doiThang(g.tu_ngay as string), den_ngay: doiThang((g.den_ngay as string) ?? null),
    nhom_khach: g.nhom_khach, kieu_giam: g.kieu_giam, muc_chung: g.muc_chung,
    giam_toi_da: g.giam_toi_da, don_toi_thieu: g.don_toi_thieu, sl_toi_thieu: g.sl_toi_thieu,
    cong_don: g.cong_don ?? false,
  }
  const [kenh, sp, qua, khach, truNhom] = await Promise.all([
    bangCskh('sales_ctkm_kenh').select('channel_id').eq('ctkm_id', id),
    bangCskh('sales_ctkm_sp').select('internal_code, muc').eq('ctkm_id', id),
    bangCskh('sales_ctkm_qua').select('internal_code_qua, so_luong, gia_tri_quy_doi, dieu_kien').eq('ctkm_id', id),
    bangCskh('sales_ctkm_khach').select('customer_code, loai').eq('ctkm_id', id),
    bangCskh('sales_ctkm_tru_nhom').select('loai, gia_tri').eq('ctkm_id', id),
  ])
  const nguoi = (await requireNhanSu()).email ?? null
  if (cskhNguon() === 'md') {
    const p = { ...than, kenh: (kenh.data ?? []).map((k) => k.channel_id), sp: sp.data ?? [], qua: qua.data ?? [], khach: khach.data ?? [], nhom_tru: truNhom.data ?? [] }
    return luuMd(p, nguoi)
  }
  const { data: moi, error } = await bangCskh('sales_ctkm').insert({ ...than, trang_thai: 'nhap', tao_boi: nguoi }).select('id').single()
  if (error) return { ok: false, error: error.message }
  const idMoi = (moi as { id: string }).id
  const chep = async (bang: BangCskh, rows: Array<Record<string, unknown>> | null) => {
    if (rows?.length) await bangCskh(bang).insert(rows.map((r) => ({ ...r, ctkm_id: idMoi })))
  }
  await chep('sales_ctkm_kenh', kenh.data)
  await chep('sales_ctkm_sp', sp.data)
  await chep('sales_ctkm_qua', qua.data)
  await chep('sales_ctkm_khach', khach.data)
  await chep('sales_ctkm_tru_nhom', truNhom.data)

  revalidatePath('/sales/ctkm')
  return { ok: true, id: idMoi }
}

export type CtkmInput = {
  id?: string
  ten: string
  mo_ta_khach: string | null
  luu_y_noi_bo: string | null
  tu_ngay: string
  den_ngay: string | null
  nhom_khach: string
  kieu_giam: KieuGiam
  muc_chung: number | null
  giam_toi_da: number | null
  don_toi_thieu: number
  sl_toi_thieu: number
  /** Được áp CHỒNG lên chương trình khác thay vì tranh nhau lấy một cái. */
  cong_don: boolean
  kenh: number[]
  sp: { internal_code: string; muc: number | null }[]
  qua: { internal_code_qua: string; so_luong: number; gia_tri_quy_doi: number | null; dieu_kien: string | null }[]
  /** Khách được chỉ định (đi cùng nhom_khach = 'CHI_DINH'). */
  khachGom: KhachCtkm[]
  /** Khách bị loại trừ — không được hưởng dù nhóm khách có bao họ. */
  khachTru: KhachCtkm[]
  /** Tập khách bị loại trừ: theo kênh / bậc đối tác / mới-đã mua. */
  nhomTru: NhomTru[]
}

export type KhachCtkm = { customer_code: string; ten: string | null; phone: string | null }

/**
 * Tìm khách cho hai ô "danh sách chỉ định" / "loại trừ" trong form chương trình.
 *
 * Dùng chung đúng hàm `sales_tim_khach` với ô chọn khách lúc lên đơn — gõ được kiểu nào
 * ở màn kia thì gõ được y hệt ở đây, không có hai luật tìm khác nhau trong cùng một khu.
 */
export async function timKhachChoCtkm(q: string): Promise<KhachCtkm[]> {
  await chanXem()
  return (await searchCustomersForPicker(q)).map((r) => ({ customer_code: r.customer_code, ten: r.name ?? null, phone: r.phone_chuan || r.phone || null }))
}

/** Nguồn cho form: danh mục kênh 2 cấp + sản phẩm có giá niêm yết. */
export async function nguonChoForm(): Promise<{
  kenh: { id: number; l1: string; l2: string }[]
  sp: { ma: string; ten: string; gia: number | null }[]
}> {
  await chanXem()
  const [dim, gia, cat] = await Promise.all([
    bangCskh('dim_channel').select('id, channel_l1, channel_l2').order('channel_l1').order('channel_l2'),
    bangCskh('product_price').select('internal_code, gia_vat').eq('kenh', 'NIEM_YET'),
    bangCskh('catalog_item').select('"Mã nội bộ","Tên ngắn gọn (đề xuất)"'),
  ])
  const ten = new Map<string, string>()
  for (const r of ((cat.data ?? []) as Array<Record<string, string | null>>)) {
    const ma = (r['Mã nội bộ'] ?? '').trim()
    if (ma) ten.set(ma, (r['Tên ngắn gọn (đề xuất)'] || ma).trim())
  }
  return {
    kenh: ((dim.data ?? []) as Array<Record<string, unknown>>).map((d) => ({
      id: d.id as number,
      l1: String(d.channel_l1 ?? '').trim(),
      l2: String(d.channel_l2 ?? '').trim(),
    })),
    // Chỉ sản phẩm CÓ giá niêm yết — không có giá thì không tính được mức giảm.
    sp: ((gia.data ?? []) as Array<Record<string, unknown>>)
      .map((g) => ({
        ma: g.internal_code as string,
        ten: ten.get(g.internal_code as string) ?? (g.internal_code as string),
        gia: g.gia_vat == null ? null : Number(g.gia_vat),
      }))
      .sort((a, b) => (b.gia ?? 0) - (a.gia ?? 0)),
  }
}

export async function chiTietCtkm(id: string): Promise<CtkmInput | null> {
  await chanXem()
  const { data } = await bangCskh('sales_ctkm').select('*').eq('id', id).maybeSingle()
  if (!data) return null
  const r = data as Record<string, unknown>
  const [kenh, sp, qua, khach, truNhom] = await Promise.all([
    bangCskh('sales_ctkm_kenh').select('channel_id').eq('ctkm_id', id),
    bangCskh('sales_ctkm_sp').select('internal_code, muc').eq('ctkm_id', id),
    bangCskh('sales_ctkm_qua').select('internal_code_qua, so_luong, gia_tri_quy_doi, dieu_kien').eq('ctkm_id', id),
    bangCskh('sales_ctkm_khach').select('customer_code, loai').eq('ctkm_id', id),
    bangCskh('sales_ctkm_tru_nhom').select('loai, gia_tri').eq('ctkm_id', id),
  ])
  // Kèm tên/SĐT để form hiện ra người thật, không bắt CEO đọc một cột mã KH trần.
  const maKhach = ((khach.data ?? []) as Array<{ customer_code: string }>).map((k) => k.customer_code)
  const hoSo = new Map<string, { ten: string | null; phone: string | null }>()
  if (maKhach.length) {
    const { data: kh } = await bangCskh('customers').select('customer_code, name, phone').in('customer_code', maKhach)
    for (const x of ((kh ?? []) as Array<Record<string, unknown>>)) {
      hoSo.set(x.customer_code as string, { ten: (x.name as string) ?? null, phone: (x.phone as string) ?? null })
    }
  }
  const locKhach = (loai: 'GOM' | 'TRU'): KhachCtkm[] =>
    ((khach.data ?? []) as Array<{ customer_code: string; loai: string }>)
      .filter((k) => k.loai === loai)
      .map((k) => ({
        customer_code: k.customer_code,
        ten: hoSo.get(k.customer_code)?.ten ?? null,
        phone: hoSo.get(k.customer_code)?.phone ?? null,
      }))
  return {
    id,
    ten: r.ten as string,
    mo_ta_khach: (r.mo_ta_khach as string) ?? null,
    luu_y_noi_bo: (r.luu_y_noi_bo as string) ?? null,
    tu_ngay: (r.tu_ngay as string) ?? '',
    den_ngay: (r.den_ngay as string) ?? null,
    nhom_khach: r.nhom_khach as string,
    kieu_giam: r.kieu_giam as KieuGiam,
    muc_chung: r.muc_chung == null ? null : Number(r.muc_chung),
    giam_toi_da: r.giam_toi_da == null ? null : Number(r.giam_toi_da),
    don_toi_thieu: Number(r.don_toi_thieu) || 0,
    sl_toi_thieu: Number(r.sl_toi_thieu) || 1,
    cong_don: !!r.cong_don,
    khachGom: locKhach('GOM'),
    khachTru: locKhach('TRU'),
    nhomTru: ((truNhom.data ?? []) as NhomTru[]),
    kenh: ((kenh.data ?? []) as Array<{ channel_id: number }>).map((k) => k.channel_id),
    sp: ((sp.data ?? []) as Array<Record<string, unknown>>).map((s) => ({
      internal_code: s.internal_code as string,
      muc: s.muc == null ? null : Number(s.muc),
    })),
    qua: ((qua.data ?? []) as Array<Record<string, unknown>>).map((q) => ({
      internal_code_qua: q.internal_code_qua as string,
      so_luong: Number(q.so_luong) || 1,
      gia_tri_quy_doi: q.gia_tri_quy_doi == null ? null : Number(q.gia_tri_quy_doi),
      dieu_kien: (q.dieu_kien as string) ?? null,
    })),
  }
}

/**
 * Lưu NHÁP. Luôn về trạng thái `nhap` — sửa một chương trình đang chạy thì nó
 * quay lại nháp và phải duyệt lại. Người soạn không tự đẩy thay đổi lên production.
 */
export async function luuNhap(input: CtkmInput): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.soan', 'NHANVIEN'))) return { ok: false, error: KHONG_DU_QUYEN }
  if (!input.ten?.trim()) return { ok: false, error: 'Chưa đặt tên chương trình.' }
  if (!input.tu_ngay) return { ok: false, error: 'Chưa chọn ngày bắt đầu.' }
  if (input.den_ngay && input.den_ngay < input.tu_ngay)
    return { ok: false, error: 'Ngày kết thúc đang trước ngày bắt đầu.' }
  // Chương trình không giảm giá mà cũng không tặng gì thì lưu về cũng chẳng làm gì —
  // đúng loại lỗi im lặng: có mặt trong danh sách, ban hành được, và vô hình khi lên đơn.
  if (input.kieu_giam === 'KHONG' && input.qua.length === 0)
    return { ok: false, error: 'Chương trình đang đặt “chỉ tặng quà” mà chưa có món quà nào. Thêm quà ở bước 5, hoặc chọn một kiểu giảm giá.' }

  const than = {
    ten: input.ten.trim(),
    mo_ta_khach: input.mo_ta_khach?.trim() || null,
    luu_y_noi_bo: input.luu_y_noi_bo?.trim() || null,
    tu_ngay: input.tu_ngay,
    den_ngay: input.den_ngay || null,
    nhom_khach: input.nhom_khach,
    kieu_giam: input.kieu_giam,
    // Chỉ tặng quà -> không có mức nào. Để lại số cũ là rác, và là mồi cho lần đọc sau
    // hiểu nhầm thành "có giảm".
    muc_chung: input.kieu_giam === 'KHONG' ? null : input.muc_chung,
    giam_toi_da: input.kieu_giam === 'PCT' ? input.giam_toi_da : null,
    don_toi_thieu: input.don_toi_thieu || 0,
    sl_toi_thieu: input.sl_toi_thieu || 1,
    cong_don: !!input.cong_don,
  }
  // Khoá chính (ctkm_id, customer_code) chặn một khách nằm cả hai bên. Gạch tên là
  // dứt khoát: khách bị TRỪ thì bỏ luôn khỏi danh sách GỒM, không để DB ném lỗi
  // trùng khoá rồi CEO phải đoán mình sai ở đâu.
  const maTru = new Set(input.khachTru.map((k) => k.customer_code))
  const khach = [
    ...input.khachGom.filter((k) => !maTru.has(k.customer_code)).map((k) => ({ customer_code: k.customer_code, loai: 'GOM' })),
    ...input.khachTru.map((k) => ({ customer_code: k.customer_code, loai: 'TRU' })),
  ]
  const nhom_tru = input.nhomTru.map((n) => ({ loai: n.loai, gia_tri: n.gia_tri }))
  const nguoi = (await requireNhanSu()).email ?? null
  if (cskhNguon() === 'md') return luuMd({ ...than, id: input.id ?? null, kenh: input.kenh, sp: input.sp, qua: input.qua, khach, nhom_tru }, nguoi)

  const nhap = { ...than, trang_thai: 'nhap', cap_nhat_luc: new Date().toISOString() }
  let id = input.id
  if (id) {
    const { error } = await bangCskh('sales_ctkm').update(nhap).eq('id', id)
    if (error) return { ok: false, error: error.message }
  } else {
    const { data, error } = await bangCskh('sales_ctkm')
      .insert({ ...nhap, tao_boi: nguoi })
      .select('id')
      .single()
    if (error) return { ok: false, error: error.message }
    id = (data as { id: string }).id
  }

  // Thay TOÀN BỘ bảng con: đơn giản và đúng, vì form luôn gửi trạng thái đầy đủ.
  await Promise.all([
    bangCskh('sales_ctkm_kenh').delete().eq('ctkm_id', id),
    bangCskh('sales_ctkm_sp').delete().eq('ctkm_id', id),
    bangCskh('sales_ctkm_qua').delete().eq('ctkm_id', id),
    bangCskh('sales_ctkm_khach').delete().eq('ctkm_id', id),
    bangCskh('sales_ctkm_tru_nhom').delete().eq('ctkm_id', id),
  ])
  const them = async (bang: BangCskh, rows: Record<string, unknown>[]) => {
    if (rows.length) {
      const { error } = await bangCskh(bang).insert(rows)
      if (error) throw new Error(error.message)
    }
  }
  try {
    await them('sales_ctkm_kenh', input.kenh.map((c) => ({ ctkm_id: id, channel_id: c })))
    await them('sales_ctkm_sp', input.sp.map((s) => ({ ctkm_id: id, ...s })))
    await them('sales_ctkm_qua', input.qua.map((q) => ({ ctkm_id: id, ...q })))
    await them('sales_ctkm_khach', khach.map((k) => ({ ctkm_id: id, ...k })))
    await them('sales_ctkm_tru_nhom', nhom_tru.map((n) => ({ ctkm_id: id, ...n })))
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }

  revalidatePath('/sales/ctkm')
  return { ok: true, id }
}

/**
 * XOÁ HẲN một chương trình — CHỈ bản nháp.
 *
 * Bản đã ban hành thì KHÔNG xoá, chỉ "kết thúc sớm": đơn cũ đã hưởng chương trình đó, xoá đi
 * là đơn mất dấu vết vì sao được giá đó. Bản nháp thì chưa đơn nào chạm tới, xoá sạch được.
 * CEO chốt 31/08 sau khi dọn mấy bản thử nghiệm.
 *
 * Kênh / sản phẩm / quà tự xoá theo nhờ khoá ngoại ON DELETE CASCADE.
 */
export async function xoaNhap(id: string): Promise<Kq> {
  await chanXem()
  if (!(await coQuyen('sales.ctkm.soan', 'NHANVIEN'))) return { ok: false, error: KHONG_DU_QUYEN }

  const { data } = await bangCskh('sales_ctkm').select('trang_thai, ten').eq('id', id).maybeSingle()
  const row = data as { trang_thai?: string; ten?: string } | null
  if (!row) return { ok: false, error: 'Không tìm thấy chương trình này.' }
  if (row.trang_thai !== 'nhap')
    return { ok: false, error: 'Chỉ xoá được bản NHÁP. Chương trình đã ban hành thì dùng "Kết thúc sớm" — đơn cũ cần giữ dấu vết vì sao được giá đó.' }

  const { error } = await bangCskh('sales_ctkm').delete().eq('id', id)
  if (error) return { ok: false, error: error.message }
  await ghiAudit('sales_xoa_ctkm_nhap', `ctkm:${id}`, { ten: row.ten })
  revalidatePath('/sales/ctkm')
  return { ok: true }
}

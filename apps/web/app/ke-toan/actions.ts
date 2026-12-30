'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { mauLuat, norm, type LoaiLuatApp } from '@/lib/ke-toan/chuan-hoa'
import { nhomSpCua } from '@/lib/ke-toan/dau-ra'
import { MA_MUA_HANG, tkNoCuaTinhChat } from '@/lib/ke-toan/dau-vao'
import type { Huong } from '@/lib/ke-toan/khoa-dong'
import type { DuLieuEngine, Luat } from '@/lib/ke-toan/kieu'
import type { DongXuat, MucDanhMucRa, MucDanhMucVao } from '@/lib/ke-toan/xuat-excel'
import { mdClient } from '@/lib/nen-tang/db'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { KHO_KE_TOAN, LoiKeToan, chanKeToan, goi, thu, type DongHoaDon, type KQ, type KyHoaDon } from './_gac'

const kho = () => mdClient().storage.from(KHO_KE_TOAN)
const doc = async <T>(q: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> => {
  const { data, error } = await q
  if (error) { console.error('[ke-toan] danh mục', error.message); throw new LoiKeToan('Chưa tải được danh mục mã. Thử lại sau ít phút.') }
  return (data ?? []) as T[]
}

const danhMucHang = async () => (await doc<Record<string, string | null>>(
  mdClient().from('catalog_item').select('"Mã nội bộ","Tên ngắn gọn (đề xuất)","Tính chất","Danh mục cấp 2","Danh mục cấp 3"'),
)).flatMap((c) => c['Mã nội bộ'] && c['Tên ngắn gọn (đề xuất)']
  ? [{ ma: c['Mã nội bộ'], ten: c['Tên ngắn gọn (đề xuất)'], tinhChat: c['Tính chất'] ?? '', capHai: c['Danh mục cấp 2'] ?? undefined, capBa: c['Danh mục cấp 3'] ?? undefined }] : [])
const danhMucChiPhi = async () => (await doc<Record<string, string | null>>(mdClient().from('expense_category').select('ma,ten,tk_no_default')))
  .map((k) => ({ ma: k.ma!, ten: k.ten ?? '', tkNoDefault: k.tk_no_default ?? '' }))

/** Mã chi phí người chọn được bằng tay. */
const maChiPhi = async () => [...(await danhMucChiPhi()), { ma: MA_MUA_HANG.ma, ten: MA_MUA_HANG.ten, tkNoDefault: MA_MUA_HANG.tkNo }]

/** Mọi thứ trình duyệt cần để đọc thư mục và gán mã: luật, danh mục, phần đã học, link tệp bìa. */
export async function napEngine(): Promise<KQ<{ engine: DuLieuEngine; bia: string | null }>> {
  await chanKeToan()
  return thu(async () => {
    const md = mdClient()
    const [luat, thongKe, catalog, kmcp, kenh, bia] = await Promise.all([
      goi<(Omit<Luat, 'targetCode'> & { target_code: string })[]>('luat_list'),
      goi<DuLieuEngine['thongKe']>('thong_ke_hoc'),
      danhMucHang(),
      danhMucChiPhi(),
      doc<Record<string, string | null>>(md.schema('sales').from('v_channels').select('mst,company_name,channel_l1,channel_l2').not('mst', 'is', null)),
      kho().createSignedUrl('_mau/nexia-bia.xlsx', 600),
    ])
    return {
      engine: {
        luat: luat.map((l) => ({ kind: l.kind, pattern: l.pattern, targetCode: l.target_code, condition: l.condition, priority: l.priority, origin: l.origin, active: l.active })),
        thongKe,
        catalog,
        kmcp,
        kenh: kenh.map((k) => ({ mst: k.mst!, companyName: k.company_name ?? '', channelL1: k.channel_l1 ?? '', channelL2: k.channel_l2 ?? '' })),
      },
      bia: bia.data?.signedUrl ?? null,
    }
  })
}

const laKy = (ky: unknown): ky is string => typeof ky === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(ky)

/** Link ký sẵn để trình duyệt tải tệp thẳng lên kho. Đường dẫn do server đặt; `goc` = tệp kế toán gửi, giữ để đối chiếu. */
export async function linkTaiLen(ky: string, teps: { ten: string; goc?: boolean }[]): Promise<KQ<{ links: { duong_dan: string; url: string }[] }>> {
  await chanKeToan()
  return thu(async () => {
    if (!laKy(ky) || !Array.isArray(teps) || !teps.length || teps.length > 20) throw new LoiKeToan('Danh sách tệp không hợp lệ.')
    return {
      links: await Promise.all(teps.map(async (t) => {
        const ten = norm(String(t.ten).replace(/\.xlsx$/i, '')).replace(/[^\w.-]+/g, '-').slice(0, 80) || 'tep'
        const duong_dan = `${ky}/${t.goc ? 'goc/' : ''}${randomUUID()}-${ten}.xlsx`
        const { data, error } = await kho().createSignedUploadUrl(duong_dan)
        if (error || !data) { console.error('[ke-toan] linkTaiLen', error?.message); throw new LoiKeToan('Không tạo được chỗ tải tệp. Thử lại.') }
        return { duong_dan, url: data.signedUrl }
      })),
    }
  })
}

export type KetQuaNhap = { period_id: number; inserted: number; updated: number; kept: number; missing: number; canh_bao: number }

/**
 * Ghi cả kỳ trong MỘT giao dịch. `rows` = JSON của `DongNhap[]` ở dạng CHUỖI, chuyển nguyên cho DB tách: đổi qua lại 408 dòng thành đối
 * tượng tốn 12–14 ms CPU, quá mức Cloudflare Free cho một lượt.
 */
export async function nhapKy(p: { ky: string; tenTep: string; duongDan: string; headers: Record<Huong, string[]>; rows: string }): Promise<KQ<{ ketQua: KetQuaNhap }>> {
  await chanKeToan()
  return thu(async () => {
    if (!laKy(p.ky) || typeof p.rows !== 'string' || typeof p.duongDan !== 'string' || !p.duongDan.startsWith(`${p.ky}/`)) throw new LoiKeToan('Dữ liệu nhập không hợp lệ.')
    const { data: co } = await kho().exists(p.duongDan)
    if (!co) throw new LoiKeToan('Tệp chưa tải lên xong. Thử lại.')
    const ketQua = await goi<KetQuaNhap>('nhap_ky', { p_ky: p.ky, p_file_name: p.tenTep, p_storage_path: p.duongDan, p_headers: p.headers, p_rows: p.rows })
    revalidatePath('/ke-toan', 'layout')
    return { ketQua }
  })
}

const docDong = async (lineId: number): Promise<DongHoaDon> => {
  const [d] = await doc<DongHoaDon>(mdClient().schema('accounting').from('invoice_lines').select('*').eq('id', lineId))
  if (!d) throw new LoiKeToan('Dòng hoá đơn này không còn. Tải lại trang.')
  return d
}

/**
 * Sửa mã và / hoặc ghi chú một dòng; trường không truyền thì DB giữ nguyên (hai người sửa hai trường không đè nhau). Không truyền gì = "đã xem, mã này đúng". Tên mã và TK lấy theo
 * danh mục: mua vào ghi TK Nợ của mã, TK Có 331; bán ra không ghi bút toán và chỉ nhận mã hàng.
 */
export async function suaDong(p: { lineId: number; code?: string | null; note?: string | null }): Promise<KQ> {
  await chanKeToan()
  return thu(async () => {
    const d = await docDong(p.lineId)
    const sua: Record<string, string | null> = {}
    if (p.note !== undefined) sua.note = p.note?.trim() || null
    if (p.code !== undefined) {
      const code = p.code?.trim() || null
      const ra = d.direction === 'ra'
      const k = code && !ra ? (await maChiPhi()).find((x) => x.ma === code) : null
      const c = code && !k && !code.startsWith('cp.') ? (await danhMucHang()).find((x) => x.ma === code) : undefined
      if (code && !k && !c) throw new LoiKeToan(`Mã "${code}" không có trong danh mục.`)
      Object.assign(sua, {
        code, code_name: k?.ten ?? c?.ten ?? null, tk_no: ra ? null : k?.tkNoDefault ?? (c ? tkNoCuaTinhChat(c.tinhChat) || null : null), tk_co: code && !ra ? '331' : null,
        product_group: ra ? nhomSpCua(c) || null : null,
      })
    }
    await goi('dong_sua', { p_line_id: p.lineId, p_sua: sua, p_seller_norm: norm(d.ten_ban), p_desc_norm: norm(d.ten_hang) })
    revalidatePath('/ke-toan', 'layout')
    return {}
  })
}

/** Đặt thành luật từ mã đang có của một dòng mua vào. `moi: false` = luật đã có từ trước. */
export async function datLuat(p: { lineId: number; kind: LoaiLuatApp }): Promise<KQ<{ id: number; moi: boolean }>> {
  await chanKeToan()
  return thu(async () => {
    const d = await docDong(p.lineId)
    const mau = mauLuat(p.kind, d)
    const r = await goi<{ id: number; moi: boolean }>('luat_them', { p_kind: p.kind, p_pattern: mau, p_target_code: d.code, p_condition: '' })
    await ghiAudit('ke_toan.dat_luat', d.code!, { loai: p.kind, mau, moi: r.moi })
    return r
  })
}

export async function tatLuat(id: number): Promise<KQ> {
  await chanKeToan()
  return thu(async () => {
    await goi('luat_tat', { p_id: id })
    await ghiAudit('ke_toan.go_luat', String(id))
    return {}
  })
}

const timKy = async (ky: string) => {
  const k = (await goi<KyHoaDon[]>('ky_list')).find((x) => x.ky === ky)
  if (!k) throw new LoiKeToan('Không có kỳ hoá đơn này.')
  return k
}

export async function danhDauDaGui(ky: string): Promise<KQ> {
  await chanKeToan()
  return thu(async () => {
    const r = await goi<{ so_canh_bao: number }>('ky_gui', { p_period_id: (await timKy(ky)).id })
    await ghiAudit('ke_toan.da_gui', ky, r)
    revalidatePath('/ke-toan', 'layout')
    return {}
  })
}

export type DuLieuXuat = { goc: string; vao: DongXuat[]; ra: DongXuat[]; danhMucRa: MucDanhMucRa[]; danhMucVao: MucDanhMucVao[] }

/** Dữ liệu để trình duyệt điền vào chính tệp kế toán gửi. Dòng không còn trong tệp mới nhất thì không gửi đi. */
export async function duLieuXuat(ky: string): Promise<KQ<DuLieuXuat>> {
  await chanKeToan()
  return thu(async () => {
    const { id } = await timKy(ky)
    const [nguon, vao, ra, catalog, kmcp] = await Promise.all([
      goi<{ storage_path: string } | null>('nguon_moi_nhat', { p_period_id: id }),
      goi<DongHoaDon[]>('dong_list', { p_period_id: id, p_direction: 'vao' }),
      goi<DongHoaDon[]>('dong_list', { p_period_id: id, p_direction: 'ra' }),
      danhMucHang(),
      maChiPhi(),
    ])
    const { data: link } = nguon ? await kho().createSignedUrl(nguon.storage_path, 300) : { data: null }
    if (!link) throw new LoiKeToan('Tệp kế toán gửi của kỳ này không còn. Nhập lại thư mục rồi tải Excel.')
    const chiPhi = new Set(kmcp.map((k) => k.ma)), hangHoa = new Set(catalog.filter((c) => c.tinhChat !== 'Dịch vụ').map((c) => c.ma))
    // Màu + ghi chú mặc định trong Excel theo mã ĐANG chốt, không theo mã máy gán lúc đầu.
    const loai = (d: DongHoaDon) => d.code === d.engine_code ? d.engine_kind
      : d.code === MA_MUA_HANG.ma ? 'muahang' : !d.code || chiPhi.has(d.code) || !hangHoa.has(d.code) ? 'kmcp' : 'goods'
    const xuat = (ds: DongHoaDon[]): DongXuat[] => ds.filter((d) => !d.missing_in_last_upload).map((d) => ({
      rowOrder: d.row_order, soHd: d.so_hd, code: d.code, codeName: d.code_name, tkNo: d.tk_no, tkCo: d.tk_co, vat1331: d.vat_1331, note: d.note_for_accountant,
      engineKind: loai(d), customerCode: d.customer_code, productGroup: d.product_group, channelL1: d.channel_l1, channelL2: d.channel_l2, dealerName: d.dealer_name,
    }))
    const hang = catalog.filter((c) => !c.ma.startsWith('cp.'))
    return {
      goc: link.signedUrl, vao: xuat(vao), ra: xuat(ra),
      danhMucRa: hang.map((c) => ({ ma: c.ma, ten: c.ten, loai: nhomSpCua(c) })),
      danhMucVao: [...kmcp.map((k) => ({ ma: k.ma, ten: k.ten, tkNo: k.tkNoDefault })), ...hang.map((c) => ({ ma: c.ma, ten: c.ten, tkNo: tkNoCuaTinhChat(c.tinhChat) }))],
    }
  })
}

/** Danh sách mã cho ô chọn của trang kỳ. */
export async function danhMucMa(): Promise<KQ<{ ma: { gt: string; nhan: string; phu?: string; anMa: boolean }[] }>> {
  await chanKeToan()
  return thu(async () => {
    const [kmcp, hang] = await Promise.all([maChiPhi(), danhMucHang()])
    // Danh mục hàng còn chép cả mã chi phí (cũ, trùng): mã `cp.*` chỉ lấy ở danh mục chi phí.
    return { ma: [
      ...kmcp.map((k) => ({ gt: k.ma, nhan: `${k.ma} · ${k.ten}`, phu: k.tkNoDefault ? `TK ${k.tkNoDefault}` : undefined, anMa: true })),
      ...hang.filter((c) => !kmcp.some((k) => k.ma === c.ma) && !c.ma.startsWith('cp.')).map((c) => ({ gt: c.ma, nhan: `${c.ma} · ${c.ten}`, phu: c.tinhChat || undefined, anMa: true })),
    ] }
  })
}

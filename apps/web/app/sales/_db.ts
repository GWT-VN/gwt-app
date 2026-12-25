import 'server-only'
import { bangCskh } from '@/lib/cskh/bang'
import { cskhNguon } from '@/lib/cskh/nguon'
import { vatMd } from '@/lib/cskh/vat'
import { dataClient } from '@/lib/nen-tang/db'
import { dauMaDon, dauMaKhach, goiSales } from '@/lib/sales/ghi'
import { deriveSourceTab, TAB_LETTER, phoneChuan, lineAmount, isMaintenance, yymmdd, nextSeqCode, oSheetBoSung } from './_calc'
import type { CatalogPick, ChannelOpt, CustomerInput, NewOrderInput, OrderFormInitial } from './_types'
import { vatMacDinh } from './_types'
import { maDaCap, type DongCoMa } from './_ma-khach'
import { dauTheoSheet, dongTheoSheet, phuBoSung, O_DAU_BO_SUNG } from './_sheet-uu-tien'
import { DON_MAC_DINH } from './_types'

// ───────────── Nguồn cho form ─────────────
export async function listCatalogForPicker(): Promise<CatalogPick[]> {
  const md = cskhNguon() === 'md'
  const { data, error } = await bangCskh('catalog_item')
    .select(`"Mã nội bộ","Tên ngắn gọn (đề xuất)","Danh mục cấp 1","Danh mục cấp 2","Mã cũ","Mã đối tác/Kho",${md ? '"Mức VAT"' : 'vat_pct,vat_loai'}`)
  if (error) throw error
  return ((data ?? []) as unknown as Array<Record<string, string | null>>)
    .map((r) => ({
      internal_code: (r['Mã nội bộ'] ?? '').trim(),
      name: (r['Tên ngắn gọn (đề xuất)'] || r['Mã nội bộ'] || '').trim(),
      category_l1: r['Danh mục cấp 1'],
      category_l2: r['Danh mục cấp 2'],
      ma_cu: r['Mã cũ'],
      ma_doitac: r['Mã đối tác/Kho'],
      ...(md
        ? vatMd(r['Mức VAT'])
        : { vat_pct: r.vat_pct == null ? null : Number(r.vat_pct), vat_loai: (r.vat_loai as 'VAT' | 'KCT' | 'KAD' | null) ?? null }),
    }))
    .filter((r) => r.internal_code)
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
}

export async function listChannels(): Promise<ChannelOpt[]> {
  const { data } = await bangCskh('dim_channel')
    .select('id, channel_l1, channel_l2')
    .order('sort_order', { ascending: true, nullsFirst: false })
  return (data ?? []) as ChannelOpt[]
}

/**
 * Tìm khách cho ô chọn khách lúc lên đơn.
 *
 * Gọi hàm `sales_tim_khach` dưới DB (migration 20260824120000) — xem file đó để biết
 * luật khớp. Tóm tắt: bỏ dấu · nhiều từ AND với nhau, không kể thứ tự · khớp đầu từ
 * trên tên/địa chỉ · khớp chuỗi con trên SĐT/mã KH · từ ≥3 ký tự còn được khớp gần
 * đúng để nuốt lỗi gõ.
 *
 * Vì sao KHÔNG lọc bằng `.or()` của PostgREST như trước: nó chỉ ghép được các điều kiện
 * bằng OR trên MỘT chuỗi, không diễn tả nổi "mọi từ đều phải khớp, mỗi từ ở một cột khác
 * nhau", và không gọi được `word_similarity()`.
 *
 * Cắt 80 ký tự cho câu gõ — hàm dưới DB tự chuẩn hoá phần còn lại, nhưng không việc gì
 * phải đẩy cả đoạn văn xuống mạng.
 */
type KhachGoiY = {
  customer_code: string
  name: string | null
  phone: string | null
  phone_chuan: string | null
  province: string | null
  province_moi: string | null
}
export async function searchCustomersForPicker(q: string): Promise<KhachGoiY[]> {
  const s = q.trim().slice(0, 80)
  if (!s) return []
  if (cskhNguon() === 'md') return (await goiSales<KhachGoiY[] | null>('search_customers', { q: s, gioi_han: 20 })) ?? []
  const { data, error } = await dataClient().rpc('sales_tim_khach', { q: s, gioi_han: 20 })
  if (error) throw error
  return (data ?? []) as KhachGoiY[]
}

// ───────────── Sinh mã đơn (không đụng cả 2 bảng) ─────────────
async function nextOrderCode(ymd: string, letter: string): Promise<string> {
  const prefix = `${ymd}-${letter}`
  const [a, b] = await Promise.all([
    bangCskh('sales_orders').select('order_code').ilike('order_code', `${prefix}%`),
    bangCskh('sales_order_lines').select('order_code').ilike('order_code', `${prefix}%`),
  ])
  const codes = [...(a.data ?? []), ...(b.data ?? [])].map((r) => (r as { order_code: string }).order_code)
  return nextSeqCode(codes, prefix)
}

function buildItems(input: NewOrderInput, orderId?: string) {
  return input.items.map((it, idx) => {
    const qty = Number(it.quantity) || 0
    const price = Number(it.unit_price_vat) || 0
    return {
      ...(orderId ? { order_id: orderId } : {}),
      line_no: idx + 1,
      internal_code: it.internal_code || null,
      product_name: it.product_name || null,
      category_l1: it.category_l1 || null,
      category_l2: it.category_l2 || null,
      quantity: qty,
      unit_price_vat: price,
      amount_vat: lineAmount(qty, price, !!it.is_gift),
      is_gift: !!it.is_gift,
      is_maintenance: isMaintenance(it.internal_code),
      ...vatMacDinh(it.vat_pct, it.vat_loai), // chốt chặn cuối: dòng không VAT → 8%
      note: it.note || null,
      ctkm_id: it.ctkm_id || null,
    }
  })
}

/** Đầu đơn — mọi ô trừ tổng tiền (tạo và sửa ghi cùng một bộ ô). */
function dauDon(input: NewOrderInput, source_tab: string) {
  return {
    source_tab,
    customer_code: input.customer_code || null,
    phone: input.phone || null,
    customer_name: input.customer_name || null,
    address: input.address || null,
    province: input.province || null,
    order_date: input.order_date,
    channel_id: input.channel_id || null,
    partner_order_code: input.partner_order_code || null,
    status: input.status || null,
    payment_status: input.payment_status || null,
    payment_method: input.payment_method || null,
    shipping_code: input.shipping_code || null,
    install_date: input.install_date || null,
    ...oSheetBoSung(input),
    note: input.note || null,
  }
}

// ───────────── Tạo đơn ─────────────

export async function createSalesOrder(
  input: NewOrderInput,
  createdBy: string | null
): Promise<{ order_code: string }> {
  if (!input.items.length) throw new Error('Đơn phải có ít nhất 1 sản phẩm.')
  const source_tab = deriveSourceTab(input.items)
  if (cskhNguon() === 'md') {
    const p = { ...dauDon(input, source_tab), created_by: createdBy }
    return { order_code: await goiSales<string>('save_order', { p, p_items: buildItems(input), p_prefix: dauMaDon() }) }
  }
  const letter = TAB_LETTER[source_tab] ?? 'O'
  const ymd = yymmdd(input.order_date)
  const items = buildItems(input)
  const total = items.reduce((s, i) => s + i.amount_vat, 0)

  for (let attempt = 0; attempt < 6; attempt++) {
    const order_code = await nextOrderCode(ymd, letter)
    const { data: ord, error } = await bangCskh('sales_orders')
      .insert({
        order_code,
        ...dauDon(input, source_tab),
        total_vat: total,
        created_by: createdBy,
      })
      .select('order_id, order_code')
      .single()
    if (error) {
      if ((error as { code?: string }).code === '23505') continue // đua mã -> thử lại
      throw error
    }
    const rows = items.map((it) => ({ ...it, order_id: ord.order_id }))
    const { error: e2 } = await bangCskh('sales_order_items').insert(rows)
    if (e2) {
      await bangCskh('sales_orders').delete().eq('order_id', ord.order_id) // tránh mồ côi
      throw e2
    }
    return { order_code: ord.order_code }
  }
  throw new Error('Không sinh được mã đơn (đụng mã liên tục). Thử lại.')
}

// ───────────── Sửa đơn ─────────────
export async function updateSalesOrder(orderCode: string, input: NewOrderInput): Promise<{ order_code: string }> {
  if (!input.items.length) throw new Error('Đơn phải có ít nhất 1 sản phẩm.')
  if (cskhNguon() === 'md') {
    await goiSales('save_order', { p: dauDon(input, deriveSourceTab(input.items)), p_items: buildItems(input), p_code: orderCode, p_prefix: dauMaDon() })
    return { order_code: orderCode }
  }
  const { data: existing } = await bangCskh('sales_orders').select('order_id').eq('order_code', orderCode).maybeSingle()
  if (!existing) throw new Error('Không tìm thấy đơn để sửa (chỉ sửa được đơn tạo từ app).')
  const orderId = (existing as { order_id: string }).order_id
  const source_tab = deriveSourceTab(input.items)
  const items = buildItems(input, orderId)
  const total = items.reduce((s, i) => s + i.amount_vat, 0)

  const { error: eU } = await bangCskh('sales_orders')
    .update({
      ...dauDon(input, source_tab),
      total_vat: total,
      updated_at: new Date().toISOString(),
    })
    .eq('order_id', orderId)
  if (eU) throw eU

  await bangCskh('sales_order_items').delete().eq('order_id', orderId) // thay toàn bộ dòng
  const { error: eI } = await bangCskh('sales_order_items').insert(items)
  if (eI) throw eI
  return { order_code: orderCode }
}

export async function deleteSalesOrder(orderCode: string): Promise<void> {
  if (cskhNguon() === 'md') return goiSales('delete_order', { p_code: orderCode, p_prefix: dauMaDon() })
  const { data: existing } = await bangCskh('sales_orders').select('order_id').eq('order_code', orderCode).maybeSingle()
  if (!existing) throw new Error('Chỉ xoá được đơn tạo từ app (đơn từ Google Sheet không xoá ở đây).')
  const orderId = (existing as { order_id: string }).order_id
  await bangCskh('sales_order_items').delete().eq('order_id', orderId)
  const { error } = await bangCskh('sales_orders').delete().eq('order_id', orderId)
  if (error) throw error
}

/** Đọc đơn app -> dữ liệu điền form sửa. Null nếu không phải đơn app. */
/** Tới ngày v2 chạy thật, đơn app cũ ở đây chỉ xem: lần chép sau sẽ đè mất chỗ vừa sửa. */
export const donSuaDuoc = (ma: string) => cskhNguon() !== 'md' || ma.startsWith(dauMaDon())

export async function getOrderForEdit(orderCode: string): Promise<OrderFormInitial | null> {
  if (!donSuaDuoc(orderCode)) return null
  const { data: h } = await bangCskh('sales_orders').select('*').eq('order_code', orderCode).maybeSingle()
  if (!h) return null
  const header = h as Record<string, unknown>
  const { data: items } = await bangCskh('sales_order_items')
    .select('*')
    .eq('order_id', header.order_id as string)
    .order('line_no', { ascending: true })
  // Đơn đã lên Google Sheet → form lấy theo bản Sheet cho những ô Sheet có (Sheet là nguồn chuẩn — _sheet-uu-tien.ts).
  // Kênh giữ theo app (form chọn theo mã kênh, Sheet chỉ lưu chữ).
  const { data: banSheet } = await bangCskh('sales_order_lines')
    .select('order_date, customer_name, province, channel, channel_detail, fulfillment_status, payment_status, partner_order_code, note, internal_code, product_name, category_l1, category_l2, quantity, unit_price_vat, vat_pct, vat_loai')
    .eq('order_code', orderCode)
    .order('id', { ascending: true })
  const ms = (banSheet ?? []) as Array<Record<string, unknown>>
  const sh = ms.length ? dauTheoSheet(ms[0]) : null
  // Ô bổ sung trên Sheet (SĐT, địa chỉ, cọc, ô POE…) — bảng sales_order_sheet_bo_sung; chưa có bảng / lỗi → giữ bản app.
  let bs: Record<string, unknown> | null = null
  if (ms.length) {
    const { data: b, error: eB } = await bangCskh('sales_order_sheet_bo_sung').select('data').eq('order_code', orderCode).maybeSingle()
    if (!eB && b) bs = (b as { data: Record<string, unknown> }).data ?? null
  }
  const itemsApp: OrderFormInitial['items'] = ((items ?? []) as Array<Record<string, unknown>>).map((it) => ({
    internal_code: (it.internal_code as string) ?? '',
    product_name: (it.product_name as string) ?? '',
    category_l1: (it.category_l1 as string) ?? null,
    category_l2: (it.category_l2 as string) ?? null,
    quantity: Number(it.quantity) || 0,
    unit_price_vat: Number(it.unit_price_vat) || 0,
    is_gift: !!it.is_gift,
    vat_pct: it.vat_pct == null ? null : Number(it.vat_pct),
    vat_loai: (it.vat_loai as 'VAT' | 'KCT' | 'KAD' | null) ?? null,
    note: (it.note as string) ?? null,
  }))
  const itemsForm = ms.length
    ? dongTheoSheet(ms, itemsApp, (r, laQua) => ({
        internal_code: (r.internal_code as string) ?? '',
        product_name: (r.product_name as string) ?? '',
        category_l1: (r.category_l1 as string) ?? null,
        category_l2: (r.category_l2 as string) ?? null,
        quantity: Number(r.quantity) || 0,
        unit_price_vat: Number(r.unit_price_vat) || 0,
        is_gift: laQua,
        vat_pct: r.vat_pct == null ? null : Number(r.vat_pct),
        vat_loai: (r.vat_loai as 'VAT' | 'KCT' | 'KAD' | null) ?? null,
        note: null,
      }))
    : itemsApp
  const banApp: OrderFormInitial = {
    customer_code: (header.customer_code as string) ?? null,
    phone: (header.phone as string) ?? null,
    customer_name: sh ? sh.customer_name : (header.customer_name as string) ?? null,
    address: (header.address as string) ?? null,
    province: sh ? sh.province : (header.province as string) ?? null,
    order_date: ((sh?.order_date ?? (header.order_date as string)) ?? '').slice(0, 10),
    channel_id: (header.channel_id as number) ?? null,
    partner_order_code: sh ? sh.partner_order_code : (header.partner_order_code as string) ?? null,
    status: sh ? sh.status : (header.status as string) ?? null,
    payment_status: sh ? sh.payment_status : (header.payment_status as string) ?? null,
    payment_method: (header.payment_method as string) ?? null,
    shipping_code: (header.shipping_code as string) ?? null,
    install_date: ((header.install_date as string) ?? '')?.slice(0, 10) || null,
    channel_detail: (header.channel_detail as string) ?? null,
    qua_tang: (header.qua_tang as string) ?? null,
    su_dung_qua_tang: (header.su_dung_qua_tang as string) ?? null,
    tracking_url: (header.tracking_url as string) ?? null,
    kich_hoat_bh: !!header.kich_hoat_bh,
    email: (header.email as string) ?? null,
    tien_coc: header.tien_coc == null ? null : Number(header.tien_coc),
    gui_hdsd: !!header.gui_hdsd,
    xuat_hoa_don: !!header.xuat_hoa_don,
    da_doi_soat: !!header.da_doi_soat,
    ngay_doi_soat: ((header.ngay_doi_soat as string) ?? '')?.slice(0, 10) || null,
    so_hd: (header.so_hd as string) ?? null,
    ten_goi_khach: (header.ten_goi_khach as string) ?? null,
    ten_folder: (header.ten_folder as string) ?? null,
    ten_khach_theo_doi: (header.ten_khach_theo_doi as string) ?? null,
    tien_se_thu: header.tien_se_thu == null ? null : Number(header.tien_se_thu),
    bien_ban_xac_nhan: !!header.bien_ban_xac_nhan,
    bao_cao_lap_dat: !!header.bao_cao_lap_dat,
    tien_do_lap_dat: (header.tien_do_lap_dat as string) ?? null,
    ngay_hoan_thanh_lap: ((header.ngay_hoan_thanh_lap as string) ?? '')?.slice(0, 10) || null,
    tu_dien: (header.tu_dien as string) ?? null,
    version: (header.version as string) ?? null,
    nghe_nghiep: (header.nghe_nghiep as string) ?? null,
    ngay_sinh: ((header.ngay_sinh as string) ?? '')?.slice(0, 10) || null,
    gioi_tinh: (header.gioi_tinh as string) ?? null,
    do_tuoi: (header.do_tuoi as string) ?? null,
    loai_nha: (header.loai_nha as string) ?? null,
    tinh_trang_nha: (header.tinh_trang_nha as string) ?? null,
    cong_ty_xuat_hd: (header.cong_ty_xuat_hd as string) ?? null,
    mst: (header.mst as string) ?? null,
    dia_chi_xuat_hd: (header.dia_chi_xuat_hd as string) ?? null,
    note: sh ? sh.note : (header.note as string) ?? null,
    items: itemsForm,
  }
  return phuBoSung(banApp, bs, [...O_DAU_BO_SUNG, ...Object.keys(DON_MAC_DINH)])
}

// ───────────── Khách app-owned (mã KA) ─────────────
export const APP_CUSTOMER_PREFIX = 'KA'
export function isAppCustomer(code: string | null | undefined): boolean {
  return !!code && code.toUpperCase().startsWith(APP_CUSTOMER_PREFIX)
}

const CUST_COLS =
  'customer_code, name, phone, phone_chuan, address, province, province_moi, company_invoice, tax_code, note, channel_id, email, ngay_sinh, dia_chi_cty, sdt_cty, email_cty, nguoi_dai_dien, chuc_vu_dai_dien, sales_owner'

export async function findCustomerByPhone(phone: string): Promise<{ customer_code: string; name: string | null } | null> {
  const p = phoneChuan(phone)
  if (!p) return null
  const { data } = await bangCskh('customers').select('customer_code, name').eq('phone_chuan', p).limit(1).maybeSingle()
  return (data as { customer_code: string; name: string | null } | null) ?? null
}

export async function getCustomerForEdit(code: string): Promise<CustomerInput | null> {
  const { data } = await bangCskh('customers').select(CUST_COLS).eq('customer_code', code).maybeSingle()
  if (!data) return null
  const c = data as Record<string, unknown>
  return {
    name: (c.name as string) ?? null,
    phone: (c.phone_chuan as string) || (c.phone as string) || null,
    address: (c.address as string) ?? null,
    province: (c.province_moi as string) || (c.province as string) || null,
    company_invoice: (c.company_invoice as string) ?? null,
    tax_code: (c.tax_code as string) ?? null,
    note: (c.note as string) ?? null,
    channel_id: (c.channel_id as number) ?? null,
    email: (c.email as string) ?? null,
    ngay_sinh: (c.ngay_sinh as string) ?? null,
    dia_chi_cty: (c.dia_chi_cty as string) ?? null,
    sdt_cty: (c.sdt_cty as string) ?? null,
    email_cty: (c.email_cty as string) ?? null,
    nguoi_dai_dien: (c.nguoi_dai_dien as string) ?? null,
    chuc_vu_dai_dien: (c.chuc_vu_dai_dien as string) ?? null,
    sales_owner: (c.sales_owner as string) ?? null,
  }
}

async function nextCustomerCode(): Promise<string> {
  const { data } = await bangCskh('customers')
    .select('customer_code')
    .ilike('customer_code', 'KA%')
    .order('customer_code', { ascending: false })
    .limit(1)
  const last = (data?.[0] as { customer_code: string } | undefined)?.customer_code
  return nextSeqCode(last ? [last] : [], APP_CUSTOMER_PREFIX, 5)
}

function cleanCustomer(input: CustomerInput) {
  return {
    name: input.name?.trim() || null,
    phone: phoneChuan(input.phone),
    address: input.address?.trim() || null,
    province: input.province?.trim() || null,
    company_invoice: input.company_invoice?.trim() || null,
    tax_code: input.tax_code?.trim() || null,
    note: input.note?.trim() || null,
    ...cleanCustomerAppFields(input),
  }
}

/** Chỉ những ô Apps Script KHÔNG đụng tới — sửa được ngay cả với khách từ Sheet. */
function cleanCustomerAppFields(input: CustomerInput) {
  return {
    channel_id: input.channel_id ?? null,
    email: input.email?.trim() || null,
    ngay_sinh: input.ngay_sinh?.trim() || null,
    dia_chi_cty: input.dia_chi_cty?.trim() || null,
    sdt_cty: input.sdt_cty?.trim() || null,
    email_cty: input.email_cty?.trim() || null,
    nguoi_dai_dien: input.nguoi_dai_dien?.trim() || null,
    chuc_vu_dai_dien: input.chuc_vu_dai_dien?.trim() || null,
    sales_owner: input.sales_owner?.trim() || null,
  }
}

/** Mã khách hệ mới cho người sắp tạo — tra SĐT trước, hết cách mới cấp số mới. */
async function maKhachMoi(phone: string | null): Promise<string | null> {
  const [cs, sales] = await Promise.all([
    bangCskh('cs_customers').select('primary_phone, ma_kh').not('ma_kh', 'is', null).limit(5000),
    bangCskh('customers').select('phone, ma_kh').not('ma_kh', 'is', null).limit(5000),
  ])
  const doi = (ds: unknown, cot: string): DongCoMa[] =>
    ((ds ?? []) as Array<Record<string, unknown>>).map((r) => ({
      sdt: (r[cot] as string) ?? null,
      ma_kh: (r.ma_kh as string) ?? null,
    }))

  const cu = maDaCap(doi(cs.data, 'primary_phone'), doi(sales.data, 'phone'), phone)
  if (cu) return cu

  // Người mới thật -> bộ cấp số dùng chung (có khoá, hai khu bấm cùng lúc không đụng mã).
  const { data } = await dataClient().rpc('cap_ma_kh')
  return (data as string) ?? null
}

export async function createCustomer(input: CustomerInput): Promise<{ customer_code: string }> {
  const fields = cleanCustomer(input)
  if (cskhNguon() === 'md') return { customer_code: await goiSales<string>('save_customer', { p: fields, p_prefix: dauMaKhach() }) }
  const ma_kh = await maKhachMoi(input.phone)
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = await nextCustomerCode()
    const { error } = await bangCskh('customers').insert({ customer_code: code, ma_kh, ...fields })
    if (error) {
      if ((error as { code?: string }).code === '23505') continue
      throw error
    }
    return { customer_code: code }
  }
  throw new Error('Không sinh được mã khách (đụng mã liên tục). Thử lại.')
}

/**
 * Sửa khách. HAI đường, tuỳ khách đến từ đâu:
 *
 * - Khách app (`KA…`): app làm chủ mọi ô -> ghi hết.
 * - Khách Sheet (`KH…`): Apps Script dựng lại tên/SĐT/địa chỉ/tỉnh/công ty/MST/ghi chú
 *   từ đơn mỗi lần chạy `buildKhachHang`. Ghi mấy ô đó là **mất công lặng lẽ** — lần sync
 *   sau bị đè. Nên chỉ ghi những ô Sheet không đụng.
 *
 * Không ném lỗi với khách Sheet nữa (CEO 22/08: hồ sơ phải sửa được). Ràng buộc nằm ở
 * chỗ GHI, không nằm ở chỗ chặn — giao diện khoá sẵn mấy ô kia và nói rõ vì sao.
 * Bỏ được sau chặng B của `docs/sales/LO-TRINH-BO-APPSCRIPT.md`.
 */
export async function updateCustomer(code: string, input: CustomerInput): Promise<void> {
  const fields = isAppCustomer(code) ? cleanCustomer(input) : cleanCustomerAppFields(input)
  if (cskhNguon() === 'md') { await goiSales('save_customer', { p: fields, p_code: code }); return }
  const { error } = await bangCskh('customers').update(fields).eq('customer_code', code)
  if (error) throw error
}

export async function deleteCustomer(code: string): Promise<void> {
  if (!isAppCustomer(code)) throw new Error('Chỉ xoá được khách tạo từ app (mã KA).')
  if (cskhNguon() === 'md') return goiSales('delete_customer', { p_code: code, p_prefix: dauMaKhach() })
  const [orders, cs] = await Promise.all([
    bangCskh('customer_purchases').select('*', { count: 'exact', head: true }).eq('customer_code', code),
    bangCskh('cs_customers').select('*', { count: 'exact', head: true }).eq('customer_code', code),
  ])
  if ((orders.count ?? 0) > 0 || (cs.count ?? 0) > 0)
    throw new Error('Khách này đang có đơn / hồ sơ CS liên kết — gỡ liên kết trước khi xoá.')
  const { error } = await bangCskh('customers').delete().eq('customer_code', code)
  if (error) throw error
}

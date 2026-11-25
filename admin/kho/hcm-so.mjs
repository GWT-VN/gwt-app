// Kho HCM (Eton CCP) → dòng sổ wh_master, gom tin Discord, quyết định báo lỗi. Thuần, không IO.
// Dòng `dong` CHỈ mang đúng tên cột wh_master (REST từ chối cột lạ).
import { chuanTen } from '../../shopee/kho-nx-doc.mjs'

export const TINH_TRANG_BIET = ['Hàng mới', '[Client] Hư hộp', 'Hàng chờ xử lý', '[Client] Hư 1 phần']

export const chungTu = (x) => x.ObjectCode || x.TransType
export const khoaEton = (x) => `${chungTu(x)}|${x.Sku}|${x.TransType}|${x.ConditionType}`

export function loaiCua(x) {
  if (x.ObjectType === 'AdjustInventory' || x.TransType === 'Other') return 'Điều chỉnh'
  return x.ActualQty < 0 ? 'Xuất' : 'Nhập'
}

const tachToken = (s) => String(s ?? '').split(/[^A-Za-z0-9-]+/).filter(Boolean)

/** (sku, client, rawName) → {ma, cach} | null. Thứ tự 5.4: mã nội bộ → token Mã đối tác/Kho → alias sản phẩm → wh_alias. */
export function taoGhepMa({ catalog = [], aliasSp = [], whAlias = [] }) {
  const noiBo = new Set(catalog.map((c) => c['Mã nội bộ']))
  const theoToken = new Map()   // token → Set(mã nội bộ)
  for (const c of catalog) for (const t of tachToken(c['Mã đối tác/Kho'])) {
    if (!theoToken.has(t)) theoToken.set(t, new Set())
    theoToken.get(t).add(c['Mã nội bộ'])
  }
  const theoAlias = new Map()
  for (const a of aliasSp) {
    if (!theoAlias.has(a.alias)) theoAlias.set(a.alias, new Set())
    theoAlias.get(a.alias).add(a.internal_code)
  }
  const theoTen = new Map()
  for (const a of whAlias) {
    if (!theoTen.has(a.raw_norm)) theoTen.set(a.raw_norm, new Set())
    theoTen.get(a.raw_norm).add(a.internal_code)
  }
  const mot = (set) => (set?.size === 1 ? [...set][0] : null)
  return (sku, client, rawName) => {
    for (const s of [sku, client]) {
      if (!s) continue
      if (noiBo.has(s)) return { ma: s, cach: 'ma_noi_bo' }
      const k = mot(theoToken.get(s)); if (k) return { ma: k, cach: 'ma_kho' }
      const a = mot(theoAlias.get(s)); if (a) return { ma: a, cach: 'alias_sp' }
    }
    const w = mot(theoTen.get(chuanTen(rawName)))
    return w ? { ma: w, cach: 'wh_alias' } : null
  }
}

export function dongSo(x, ghep, { luc }) {
  const loai = loaiCua(x), raw_name = `${x.Sku} ${x.ProductName}`
  const g = ghep(x.Sku, x.ClientPrivateSKU, raw_name)
  const key = khoaEton(x)
  const dong = {
    warehouse: 'HCM', eton_key: key, discord_msg_id: 'eton:' + key, line_no: 1,
    ngay: x.TransDate.slice(0, 10), loai, internal_code: g?.ma ?? null, raw_name,
    qty: loai === 'Điều chỉnh' ? x.ActualQty : Math.abs(x.ActualQty),
    condition_raw: x.ConditionTypeName, condition_group: 'moi',
    kenh_xuat: x.TransType === 'SO_PACKED' ? 'khach' : /TRANSFER/.test(x.TransType) ? 'noi_bo' : null,
    purpose: x.TransDesc ?? null,
    note: x.ObjectExternalCode && x.ObjectExternalCode !== x.ObjectCode ? `đơn ${x.ObjectExternalCode}` : null,
    keeper: 'Eton', map_status: g ? 'auto' : 'pending', review_status: g ? 'approved' : 'need_review',
    reviewed_by: g ? 'bot:eton' : null, source_ts: luc,
  }
  const canh_bao = TINH_TRANG_BIET.includes(x.ConditionTypeName) ? null : `Tình trạng lạ: ${x.ConditionTypeName}`
  return { dong, canh_bao }
}

/** Cùng khoá Eton → cộng ActualQty, giữ dòng đầu. Trả {items, trung: [khoá bị gộp]} để lượt ghi cảnh báo. */
export function gopTrungKhoa(items) {
  const m = new Map(), trung = new Set()
  for (const it of items) {
    const k = khoaEton(it)
    if (m.has(k)) { m.get(k).ActualQty += it.ActualQty; trung.add(k) }
    else m.set(k, { ...it })
  }
  return { items: [...m.values()], trung: [...trung] }
}

const GIOI_HAN = 1900

export function tinThongBao(dongs, tenMa) {
  const nhom = new Map()
  for (const d of dongs) {
    const ct = d.eton_key.split('|')[0]
    if (!nhom.has(ct)) nhom.set(ct, [])
    nhom.get(ct).push(d)
  }
  return [...nhom].map(([chung_tu, ds]) => {
    const loais = [...new Set(ds.map((d) => d.loai.toLowerCase()))].join(' · ')
    const dau = `${ds[0].ngay.slice(8, 10)}/${ds[0].ngay.slice(5, 7)} kho HCM ${loais}`
    const dong = ds.map((d) => {
      const don = d.note?.startsWith('đơn ') ? ` (${d.note})` : ''
      const tt = d.condition_raw && d.condition_raw !== 'Hàng mới' ? ` (${d.condition_raw})` : ''
      return `${(d.internal_code && tenMa.get(d.internal_code)) || d.raw_name} : ${d.qty}${don}${tt}${d.internal_code ? '' : ' ⏳'}`
    })
    let noi_dung = [dau, ...dong].join('\n')
    if (noi_dung.length > GIOI_HAN) {
      let n = dong.length
      const ghep = () => [dau, ...dong.slice(0, n), `… (+${dong.length - n} dòng)`].join('\n')
      while (n > 0 && ghep().length > GIOI_HAN) n--
      noi_dung = ghep()
    }
    return { chung_tu, noi_dung }
  })
}

const NHAN_DANG_NHAP = 'Kho HCM: CCP hết phiên. Mở VNC Mac mini (user gwtai), chạy `node admin/kho/hcm-chay.mjs dang-nhap`, đăng nhập, đóng cửa sổ.'
const NHAN_LOI = {
  eton_loi: 'Kho HCM: Eton lỗi', bi_chan: 'Kho HCM: URL bị chặn, có thể Eton đổi giao diện', ghi_loi: 'Kho HCM: ghi sổ/Discord lỗi',
  cau_hinh: 'Kho HCM: lỗi cấu hình',
}

/** Chống lặp báo lỗi. luc chỉ để ghi mốc mở lỗi (mặc định giờ hiện tại). */
export function quyetBaoLoi(trangThai, ketQua, luc = new Date().toISOString()) {
  const mo = { ...(trangThai?.mo ?? {}) }
  if (!ketQua.loi) {
    // lỗi eton_loi mới đếm 1 lượt chưa từng nhắn → không có gì để "chạy lại"
    const daNhan = Object.entries(mo).some(([l, o]) => l !== 'eton_loi' || o.dem >= 2)
    return { nhan: daNhan ? 'Kho HCM chạy lại bình thường.' : null, trangThai: { ...trangThai, mo: {} } }
  }
  const { loai, chi_tiet } = ketQua.loi
  const dem = (mo[loai]?.dem ?? 0) + 1
  mo[loai] = { tu: mo[loai]?.tu ?? luc, dem }
  const nhanLan = loai === 'eton_loi' ? dem === 2 : dem === 1
  const nhan = !nhanLan ? null
    : loai === 'dang_nhap' ? NHAN_DANG_NHAP
      : `${NHAN_LOI[loai] ?? `Kho HCM: ${loai}`}${chi_tiet ? ` — ${chi_tiet}` : ''}`
  return { nhan, trangThai: { ...trangThai, mo } }
}

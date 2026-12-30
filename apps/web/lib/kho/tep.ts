/**
 * Đọc tệp Excel người dùng thả vào khu Kho (thuần: nhận bảng ô đã tách, không đụng thư viện → test bằng mảng).
 *  - Báo cáo tồn kho Viettel Post (`VTP_bao_cao_ton_kho_partner_<dd_mm_yyyy_HH_MM_SS>.xlsx`) → số tồn theo mã của kho.
 *  - Sheet kiểm kho Bắp ghi (Tệp › Tải xuống › Excel, tab TONG_HOP; khuôn ở apps/bap/admin/kho/kiem-kho.mjs) → số đã đếm.
 * Tệp không đúng khuôn → ném câu nói rõ cách sửa. Mã của kho → mã nội bộ do DB ghép (`wh_app_ghep_ma`), không đoán ở đây.
 */
type Bang = unknown[][]
export type DongBaoCaoVtp = { sp: string; ten: string; ton: number }
export type BaoCaoVtp = { tep: string; xuat_luc: string; items: DongBaoCaoVtp[] }
export type GhepMa = { sp: string; ma: string | null; ten: string | null }

const chu = (x: unknown) => String(x ?? '').trim()
const so = (x: unknown) => (typeof x === 'number' ? x : chu(x) === '' ? NaN : Number(chu(x).replace(/,/g, '')))

export function docBaoCaoVtp(tep: string, bang: Bang): BaoCaoVtp {
  const dau = bang.findIndex((h) => h.some((o) => /^Product code/i.test(chu(o))) && h.some((o) => /^Inventory\s*\(/i.test(chu(o))))
  if (dau < 0) throw new Error('Tệp này không phải báo cáo tồn kho của Viettel Post (tên tệp dạng VTP_bao_cao_ton_kho_partner_…)')
  const g = /(\d{2})_(\d{2})_(\d{4})[_ ](\d{2})_(\d{2})_(\d{2})/.exec(tep)
  if (!g) throw new Error('Tên tệp thiếu ngày giờ xuất. Dùng lại tệp gốc tải từ Viettel Post, đừng đổi tên')
  const cot = (re: RegExp) => bang[dau].findIndex((o) => re.test(chu(o)))
  const [sp, ten, ton] = [cot(/^Product code/i), cot(/^Product name/i), cot(/^Inventory\s*\(/i)]
  // Hàng có mã và số tồn mà thiếu số thứ tự: bỏ lặng lẽ thì mã đó thành "xuất hết" → báo.
  const la = bang.slice(dau + 1).find((h) => chu(h[sp]) && !Number.isFinite(so(h[0])) && Number.isFinite(so(h[ton])) && !/^(tổng|total)/i.test(chu(h[sp])))
  if (la) throw new Error(`Dòng ${chu(la[sp])} trong báo cáo thiếu số thứ tự. Dùng lại tệp gốc tải từ Viettel Post`)
  const items = bang.slice(dau + 1).filter((h) => chu(h[sp]) && Number.isFinite(so(h[0]))).map((h) => {
    const n = so(h[ton])
    if (!Number.isFinite(n)) throw new Error(`Số tồn của ${chu(h[sp])} trong báo cáo không đọc được: “${chu(h[ton])}”`)
    return { sp: chu(h[sp]), ten: chu(h[ten]), ton: n }
  })
  if (!items.length) throw new Error('Báo cáo không có dòng hàng nào')
  return { tep, xuat_luc: `${g[3]}-${g[2]}-${g[1]}T${g[4]}:${g[5]}:${g[6]}+07:00`, items }
}

/** `dem` null = chưa đếm. `chuaKhop` = số cái Bắp đã đọc được nhưng chưa khớp mã nào (Sheet tự cộng) — phải xử lý ở Sheet, không vào sổ. */
export function docSheetKiem(bang: Bang): { dong: { sp: string; dem: number | null }[]; chuaKhop: number } {
  const dau = bang.findIndex((h) => chu(h[1]) === 'Mã hàng' && chu(h[5]) === 'Tồn kho')
  if (dau < 0) throw new Error('Tệp này không phải Sheet kiểm kho. Mở Sheet, chọn Tệp › Tải xuống › Excel rồi thả vào đây')
  const than = bang.slice(dau + 1)
  const dong = than.filter((h) => chu(h[1]) && Number.isFinite(so(h[0]))).map((h) => ({ sp: chu(h[1]), dem: Number.isFinite(so(h[5])) ? so(h[5]) : null }))
  if (!dong.some((d) => d.dem !== null)) throw new Error('Sheet kiểm kho chưa có số đếm nào')
  const x = than.find((h) => chu(h[1]).startsWith('Đã đếm nhưng chưa khớp mã'))
  return { dong, chuaKhop: x ? so(x[5]) || 0 : 0 }
}

/** Số đếm theo mã của kho → theo mã nội bộ (hai mã kho cùng một mã nội bộ thì cộng: GTEF-15A01-G + 15A02-G; mới đếm một mã thì để trống, nêu ở `thieu`). */
export function gopKiem(dong: { sp: string; dem: number | null }[], ghep: GhepMa[]) {
  const theo = new Map(ghep.map((x) => [x.sp, x]))
  const dem: Record<string, number> = {}, ten: Record<string, string | null> = {}, chuaCoMa: { sp: string; dem: number }[] = [], trong: Record<string, string[]> = {}
  for (const d of dong) {
    const g = theo.get(d.sp)
    if (!g?.ma) { if (d.dem !== null) chuaCoMa.push({ sp: d.sp, dem: d.dem }); continue }
    if (d.dem === null) { (trong[g.ma] ??= []).push(d.sp); continue }
    dem[g.ma] = (dem[g.ma] ?? 0) + d.dem
    ten[g.ma] = g.ten
  }
  const thieu = Object.keys(trong).filter((ma) => ma in dem).map((ma) => ({ ma, sp: trong[ma] }))
  for (const { ma } of thieu) { delete dem[ma]; delete ten[ma] }
  return { dem, ten, chuaCoMa, thieu }
}

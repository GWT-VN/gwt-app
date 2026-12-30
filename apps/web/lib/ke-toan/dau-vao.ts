import { norm, sd, hard, boTuNgoac } from './chuan-hoa'
import type { DoTinCay, KetQuaDauVao, Luat, MucCatalog, MucKmcp, ThongKeHoc } from './kieu'
import { taoGoiYMaNoiBo } from './ma-noi-bo'

/**
 * Gán mã hoá đơn MUA VÀO. Xét lần lượt, khớp tầng nào dừng ở đó:
 *   hàng hoá trong danh mục → luật đặt trên app → luật chốt tay → luật bên bán (khớp dài nhất) → luật từ khoá → học từ sửa tay.
 * `condition` của luật app có nghĩa cấu trúc:
 *   'kw:<x>'          → chỉ áp khi diễn giải chứa x (tách một bên bán thành nhiều mã)
 *   'khong_phai_hang' → bỏ qua tầng hàng hoá (nhà hàng: "lẩu vị muối" không phải muối viên)
 * Hàm thuần: không DB, không React.
 */
const MA_DICH_VU_KHONG_PHAI_HANG = ['DVVC', 'DVBT', 'DVLD', 'DVSC'] as const
const TINH_CHAT_TK: Record<string, string> = { 'Hàng hóa': '1561', 'Thành phẩm': '1561', 'Nguyên vật liệu': '152', 'Công cụ dụng cụ': '153' }
const TK_NHAN: Record<string, string> = { '1561': 'HÀNG HOÁ', '152': 'VẬT TƯ (NVL)', '153': 'CCDC' }
const TK_HANG_MAC_DINH = '1561'
/** Mã mua hàng nhập khẩu: không nằm trong danh mục chi phí, máy gán thẳng. */
export const MA_MUA_HANG = { ma: 'cp.muahang', ten: 'CP mua hàng nhập khẩu', tkNo: '156' }
/** TK Nợ theo tính chất catalog, khi người chọn mã bằng tay. Dịch vụ không phải hàng hoá → để trống cho kế toán. */
export function tkNoCuaTinhChat(tinhChat: string | null | undefined): string { return tinhChat === 'Dịch vụ' ? '' : TINH_CHAT_TK[tinhChat ?? ''] ?? TK_HANG_MAC_DINH }

export function taoEngineDauVao(input: { luat: Luat[]; catalog: MucCatalog[]; kmcp: MucKmcp[]; thongKe?: ThongKeHoc }) {
  const L = input.luat.filter((l) => l.active)
  const byPri = (a: Luat, b: Luat) => a.priority - b.priority
  const ovSup = L.filter((l) => l.origin === 'override_json' && l.kind === 'supplier').sort(byPri)
  const ovKw = L.filter((l) => l.origin === 'override_json' && l.kind === 'keyword').sort(byPri)
  const ruleSup = L.filter((l) => l.origin === 'rule_excel' && l.kind === 'supplier').sort(byPri)
  const ruleKw = L.filter((l) => l.origin === 'rule_excel' && l.kind === 'keyword').sort(byPri)
  const appSup = L.filter((l) => l.origin === 'app' && l.kind === 'supplier').sort(byPri)
  const appKw = L.filter((l) => l.origin === 'app' && l.kind === 'keyword').sort(byPri)
  // Luật đặt ở v2 mang priority âm: mới nhất trước, đứng trên mọi luật cũ. Luật cũ giữ nguyên thứ tự: bên bán rồi từ khoá.
  const app = [...[...appSup, ...appKw].filter((l) => l.priority < 0).sort(byPri), ...appSup.filter((l) => l.priority >= 0), ...appKw.filter((l) => l.priority >= 0)]
  const kwCua = (l: Luat) => (l.condition?.startsWith('kw:') ? l.condition.slice(3) : null)
  const thongKe: ThongKeHoc = input.thongKe ?? { ncc: {}, prefix: {} }
  const tienTo = (desc: unknown, n = 5) => norm(desc).split(' ').slice(0, n).join(' ')
  const goiYMaNoiBo = taoGoiYMaNoiBo(L)
  const kmTen = new Map(input.kmcp.map((k) => [k.ma, k.ten])); const kmTk = new Map(input.kmcp.map((k) => [k.ma, k.tkNoDefault]))

  // catalog: khớp đúng (sd) / khớp cứng (hard); bỏ mã dịch vụ & mã cp.*
  const catExact = new Map<string, MucCatalog>(); const catHard = new Map<string, MucCatalog>(); const catTc = new Map<string, string>()
  for (const c of input.catalog) {
    if (c.ma.startsWith('cp.') || c.tinhChat === 'Dịch vụ') continue
    if (!catExact.has(sd(c.ten))) catExact.set(sd(c.ten), c)
    if (!catHard.has(hard(c.ten))) catHard.set(hard(c.ten), c)
    catTc.set(c.ma, c.tinhChat)
  }
  function catalogLookup(name: string): MucCatalog | null {
    const s = sd(name); if (catExact.has(s)) return catExact.get(s)!
    const h = hard(name); if (h && catHard.has(h)) return catHard.get(h)!
    const s2 = boTuNgoac(s); if (s2 && catExact.has(s2)) return catExact.get(s2)!
    const h2 = hard(s2); if (h2 && catHard.has(h2)) return catHard.get(h2)!
    return null
  }
  function laHangHoa(desc: unknown): { ma: string; tk: string; nhan: string } | null {
    const s = sd(desc)
    if (['phi ', 'phi(', 'dich vu', 'cuoc', 'hoa hong'].some((w) => s.includes(w))) return null
    const cat = catalogLookup(String(desc ?? ''))
    if (cat && !(MA_DICH_VU_KHONG_PHAI_HANG as readonly string[]).includes(cat.ma)) {
      const tk = TINH_CHAT_TK[cat.tinhChat] ?? TK_HANG_MAC_DINH; return { ma: cat.ma, tk, nhan: TK_NHAN[tk] ?? 'HÀNG HOÁ' }
    }
    const g = goiYMaNoiBo(desc)
    if (g.ma && (g.conf === 'cao' || g.conf === 'trung binh') && !['SHIP', 'DVVC', 'BT'].includes(g.ma)) {
      const tk = TINH_CHAT_TK[catTc.get(g.ma) ?? 'Hàng hóa'] ?? TK_HANG_MAC_DINH; return { ma: g.ma, tk, nhan: TK_NHAN[tk] ?? 'HÀNG HOÁ' }
    }
    return null
  }

  function suggest(seller: unknown, desc: unknown): { kmcp: string; conf: DoTinCay; reason: string; nguon: string } {
    const p = norm(seller), d = norm(desc)
    for (const l of app) {
      if (l.kind === 'keyword') { if (l.pattern && d.includes(l.pattern)) return { kmcp: l.targetCode, conf: 'cao', reason: `Luật CEO: diễn giải chứa "${l.pattern}" → ${l.targetCode}`, nguon: 'app_kw' }; continue }
      const kw = kwCua(l)
      if (l.pattern && p.includes(l.pattern) && (!kw || d.includes(kw))) return { kmcp: l.targetCode, conf: 'cao', reason: `Luật CEO: tên NCC chứa "${l.pattern}"${kw ? ` và diễn giải chứa "${kw}"` : ''} → ${l.targetCode}`, nguon: 'app_ncc' }
    }
    for (const l of ovSup) if (l.pattern && p.includes(l.pattern)) return { kmcp: l.targetCode, conf: 'cao', reason: `Luật chốt tay: tên NCC chứa "${l.pattern}" → ${l.targetCode}`, nguon: 'override_ncc' }
    for (const l of ovKw) if (l.pattern && d.includes(l.pattern)) return { kmcp: l.targetCode, conf: 'cao', reason: `Luật chốt tay: diễn giải chứa "${l.pattern}" → ${l.targetCode}`, nguon: 'override_kw' }
    let best: { len: number; l: Luat } | null = null
    for (const l of ruleSup) {
      if (l.pattern.length < 5) continue
      if (p.includes(l.pattern) || (p.length >= 8 && l.pattern.includes(p))) if (!best || l.pattern.length > best.len) best = { len: l.pattern.length, l }
    }
    if (best) { const dk = best.l.condition ?? ''; return { kmcp: best.l.targetCode, conf: dk ? 'trung binh' : 'cao', reason: `Rule Excel: tên NCC khớp "${best.l.pattern}"` + (dk ? ` — điều kiện tách: ${dk.slice(0, 50)}` : ''), nguon: 'rule_ncc' } }
    for (const l of ruleKw) if (l.pattern && d.includes(l.pattern)) { const nl = l.condition ?? ''; return { kmcp: l.targetCode, conf: nl ? 'can review' : 'trung binh', reason: `Rule Excel: diễn giải chứa "${l.pattern}" → ${l.targetCode}` + (nl ? ` (ngoại lệ: ${nl.slice(0, 50)})` : ''), nguon: 'rule_kw' } }
    if (p.length >= 6 && thongKe.ncc[p]) return { kmcp: thongKe.ncc[p], conf: 'trung binh', reason: `Lịch sử sửa tay: NCC này ≥70% vào '${thongKe.ncc[p]}'`, nguon: 'hoc_ncc' }
    const pref = tienTo(desc); if (pref && thongKe.prefix[pref]) return { kmcp: thongKe.prefix[pref], conf: 'trung binh', reason: `Lịch sử sửa tay: diễn giải "${pref}…" ≥80% vào '${thongKe.prefix[pref]}'`, nguon: 'hoc_prefix' }
    return { kmcp: '', conf: 'khong ro', reason: 'Không khớp luật nào — cần gán tay', nguon: '' }
  }

  function phanLoai(seller: unknown, desc: unknown, thue: number | null): KetQuaDauVao {
    const vat = thue && thue > 0 ? '1331' : ''
    const p = norm(seller)
    const boQuaHang = appSup.some((l) => l.condition === 'khong_phai_hang' && p.includes(l.pattern))
    const hh = boQuaHang ? null : laHangHoa(desc)
    if (hh) return { kind: 'goods', code: hh.ma, codeName: hh.nhan, tkNo: hh.tk, tkCo: '331', vat1331: vat, conf: 'cao', reason: 'Mua vào (mã nội bộ) — không phải chi phí', nguon: 'goods' }
    const sg = suggest(seller, desc)
    if (sg.kmcp === MA_MUA_HANG.ma) return { kind: 'muahang', code: MA_MUA_HANG.ma, codeName: MA_MUA_HANG.ten, tkNo: MA_MUA_HANG.tkNo, tkCo: '331', vat1331: vat, conf: sg.conf, reason: sg.reason, nguon: sg.nguon }
    // Luật / phần học trỏ tới mã hàng: lấy tên, TK theo tính chất hàng. Mã không thuộc danh mục nào thì không được tự coi là chắc.
    const tc = catTc.get(sg.kmcp)
    if (sg.kmcp && !kmTen.has(sg.kmcp) && tc !== undefined) {
      const tk = tkNoCuaTinhChat(tc); return { kind: 'goods', code: sg.kmcp, codeName: TK_NHAN[tk] ?? 'HÀNG HOÁ', tkNo: tk, tkCo: '331', vat1331: vat, conf: sg.conf, reason: sg.reason, nguon: sg.nguon }
    }
    if (sg.kmcp) return { kind: 'kmcp', code: sg.kmcp, codeName: kmTen.get(sg.kmcp) ?? '', tkNo: kmTk.get(sg.kmcp) ?? '', tkCo: '331', vat1331: vat, conf: kmTen.has(sg.kmcp) ? sg.conf : 'can review', reason: sg.reason, nguon: sg.nguon }
    return { kind: 'unknown', code: '', codeName: '', tkNo: '', tkCo: '', vat1331: vat, conf: 'khong ro', reason: sg.reason, nguon: '' }
  }

  return { phanLoai }
}

import type { SanPham } from './kieu'

/** Từ giữ nguyên chữ khi hạ tiêu đề VIẾT HOA CẢ DÒNG xuống chữ thường. Từ có chữ số (USH10, A4, N1) tự giữ. */
const GIU: Record<string, string> = Object.fromEntries(
  ['CSKH', 'HDSD', 'GWT', 'KOL', 'GE', 'TDS', 'UV', 'NF', 'PCFB', 'RO', 'CEO', 'PKB', 'NSX', 'VN', 'TÜV', 'CTA', 'G+', 'APP:app', 'LIFE:Life']
    .map((x) => x.split(':')).map(([a, b]) => [a, b ?? a]),
)

/** `NGÀY ĐẦU TIÊN — SAU KHI LẮP XONG` → `Ngày đầu tiên — sau khi lắp xong`. Dòng không viết hoa cả thì giữ nguyên. */
export function chuThuong(s: string): string {
  const chu = s.replace(/[^\p{L}]/gu, '')
  if (!chu || [...chu].filter((c) => c === c.toUpperCase()).length < chu.length * 0.7) return s
  let dau = true
  return s.replace(/[\p{L}\p{N}]+\+?/gu, (w) => {
    if (/^\p{N}+$/u.test(w)) return w
    const giu = /\p{N}/u.test(w) ? w : GIU[w]
    const ra = giu ?? w.toLowerCase()
    if (!dau) return ra
    dau = false
    return ra[0].toUpperCase() + ra.slice(1)
  })
}

export type CauHoi = { neo: string; hoi: string; md: string }
export type NhomHoi = { ten: string; cau: CauHoi[] }

const bo = (s: string) => s.replace(/(\n\s*---\s*)+$/, '').trim()

/**
 * Bộ hỏi–đáp (`## NHÓM n — X` › `### Q1. …`) → nhóm câu hỏi để hiện dạng bấm mở. Mục `##` không có câu hỏi (cách dùng, bảng
 * cấm nói, phụ lục) cũng thành dòng bấm mở: gom vào "Đọc trước" nếu đứng trước nhóm câu hỏi đầu, không thì "Tra nhanh". `slug` = hàm đặt id tiêu đề, để link `#q26-…` cũ vẫn nhảy đúng.
 */
export function tachHoiDap(md: string, slug: (s: string) => string): NhomHoi[] {
  const ra: NhomHoi[] = []
  for (const doan of md.split(/^(?=## )/m)) {
    const [dau, ...cau] = doan.split(/^(?=### Q\d+\.)/m)
    const goc = dau.match(/^## (.+?)\s*$/m)?.[1]
    if (cau.length === 0) {
      const than = bo(dau.replace(/^## .+$/m, ''))
      if (!than) continue
      const ten = ra.some((n) => n.ten !== 'Đọc trước') ? 'Tra nhanh' : 'Đọc trước'
      const dong = { neo: slug(goc ?? 'cach-dung'), hoi: goc ?? 'Cách dùng bộ hỏi đáp', md: than }
      const cu = ra.find((n) => n.ten === ten)
      if (cu) cu.cau.push(dong)
      else ra.push({ ten, cau: [dong] })
      continue
    }
    const ten = (goc ?? '').replace(/^nhóm \d+ — /i, '')
    ra.push({
      ten: ten.charAt(0).toUpperCase() + ten.slice(1),
      cau: cau.map((c) => {
        const [, tieuDe] = c.match(/^### (.+?)\s*$/m)!
        return {
          neo: slug(tieuDe),
          hoi: tieuDe.replace(/^Q\d+\.\s*/, '').replace(/[*`]/g, ''),
          // Mã nguồn cuối dòng (`F-A02` `F-A06`) là việc của người soạn; tra ở tab Tra số liệu.
          md: bo(c.slice(c.indexOf('\n'))).replace(/(?:[ \t]*`F-[A-Z]\d+`)+[ \t]*$/gm, ''),
        }
      }),
    })
  }
  return ra
}

export type MaMay = { ma: string; nghia: string; loai: 'thuong' | 'tu-xu-ly' | 'ky-thuat' }

/** Mã hiện trên vòi (3 bảng `### 1.1/1.2/1.3` đầu phần Lỗi): bình thường · khách tự thử trước · luôn cử kỹ thuật. */
export function bangMa(sp: Pick<SanPham, 'phan'>): MaMay[] {
  const md = sp.phan.find((p) => p.slug === 'loi-xu-ly')?.noiDung ?? ''
  return md.split(/^(?=### )/m).flatMap((doan) => {
    const muc = doan.match(/^### 1\.([12])/)?.[1]
    if (!muc) return []
    return [...doan.matchAll(/^\|\s*`([A-Z][A-Z0-9])`\s*\|\s*([^|]+?)\s*\|\s*[^|]*\|\s*([^|]*?)\s*\|/gm)].map(([, ma, nghia, khiNao]) => ({
      ma, nghia: nghia.replace(/\*\*/g, '').replace(/\s—\s.*$/, ''),
      loai: muc === '1' ? 'thuong' as const : /luôn/i.test(khiNao) ? 'ky-thuat' as const : 'tu-xu-ly' as const,
    }))
  })
}

/**
 * Dọn phần đầu một bài tài liệu để hiện lên trang (file `.md` giữ nguyên): bỏ `# Tên bài` (trang đã có tên), bỏ khối cảnh báo
 * "Hạng D" (trang có dòng cảnh báo riêng), bỏ mục lục thô sót lại từ Google Sites = dòng chữ trơn trùng tên một tiêu đề phía dưới, và
 * tiêu đề rỗng đứng ngay trên tiêu đề cùng tên.
 */
export function donBai(md: string, slug: (s: string) => string): string {
  const ten = (s: string) => slug(s).replace(/^\d+-/, '')
  const than = md.replace(/^\s*> ### ⚠️ Hạng D[^\n]*\n(?:>[^\n]*\n)*/, '').replace(/^\s*# .+\n/, '').replace(/^# /gm, '## ')
    .replace(/^#{2,4} (.+)\n+(?=#{2,4} (.+)$)/gm, (goc, a, b) => (ten(a) === ten(b) ? '' : goc))
  const moc = than.search(/^## /m)
  if (moc < 0) return than.trim()
  const tieuDe = new Set([...than.matchAll(/^#{2,4} (.+)$/gm)].map((m) => ten(m[1])))
  const dau = than.slice(0, moc).split('\n')
  if (dau.filter((d) => d.trim() && tieuDe.has(ten(d))).length < 2) return than.trim()
  // Đã chắc là mục lục → bỏ cả những dòng ngắn không dấu câu đi cùng (tên mục viết lệch tiêu đề vài chữ).
  return (dau.filter((d) => !d.trim() || d.length > 90 || !tieuDe.has(ten(d)) && /[.!?:]\s*$/.test(d)).join('\n') + than.slice(moc)).replace(/\n{3,}/g, '\n\n').trim()
}

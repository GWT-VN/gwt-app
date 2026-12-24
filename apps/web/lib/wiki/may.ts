import type { SanPham } from './kieu'

/** Một dòng `catalog_item` (chỉ cột cần). */
export type DongDanhMuc = { ma: string; ten: string; cap3: string | null }
/** Một thẻ trong thư viện sản phẩm. Máy cùng tên khác màu gộp một thẻ (`mau`). */
export type TheMay = { ma: string; ten: string; mau: string[]; loai: string; anh?: string; href?: string }

/** Loại máy trên thư viện ← "Danh mục cấp 3" của catalog. Cấp lạ rơi vào "Khác". */
export const LOAI_MAY: { ma: string; ten: string; cap3: string[] }[] = [
  { ma: 'de-ban', ten: 'Để bàn', cap3: ['Countertop'] },
  { ma: 'am-tu', ten: 'Âm tủ bếp', cap3: ['Undersink'] },
  { ma: 'loc-tong', ten: 'Hệ lọc tổng', cap3: ['System'] },
  { ma: 'thiet-bi', ten: 'Thiết bị của hệ', cap3: ['Prefilter', 'Filtration', 'Softener'] },
  { ma: 'khac', ten: 'Khác', cap3: [] },
]

/**
 * Danh mục máy đang bán → thẻ thư viện. Máy có hồ sơ (PKB) lên đầu, rồi máy có ảnh. Máy có hồ sơ mà catalog chưa có
 * (hoặc catalog lỗi: `dong` rỗng) vẫn hiện, không để hồ sơ biến mất khỏi màn.
 */
export function gomMay(dong: DongDanhMuc[], sanPham: Pick<SanPham, 'ma' | 'ten' | 'maNoiBo'>[], anhCo: string[]): TheMay[] {
  const co = new Set(dong.map((d) => d.ma))
  const du = [...dong, ...sanPham.filter((s) => !co.has(s.maNoiBo)).map((s) => ({ ma: s.maNoiBo, ten: s.ten, cap3: null }))]
  const theo = new Map<string, TheMay>()
  for (const d of du) {
    const mau = d.ten.match(/\(màu ([^)]+)\)/i)?.[1]
    const ten = d.ten.replace(/\s*\(màu [^)]+\)/i, '').trim()
    const hoSo = sanPham.find((s) => s.maNoiBo === d.ma)
    const anh = anhCo.includes(d.ma) ? `/wiki/may/${d.ma}.webp` : undefined
    const cu = theo.get(ten)
    if (cu) {
      if (mau) cu.mau.push(mau)
      cu.anh ??= anh
      cu.href ??= hoSo && `/wiki/san-pham/${hoSo.ma}`
      continue
    }
    theo.set(ten, {
      ma: d.ma, ten, mau: mau ? [mau] : [], anh, href: hoSo && `/wiki/san-pham/${hoSo.ma}`,
      loai: LOAI_MAY.find((l) => l.cap3.includes(d.cap3 ?? ''))?.ma ?? 'khac',
    })
  }
  const diem = (t: TheMay) => (t.href ? 0 : t.anh ? 1 : 2)
  return [...theo.values()].sort((a, b) => diem(a) - diem(b) || a.ten.localeCompare(b.ten, 'vi', { numeric: true }))
}

/** Tranh minh hoạ (`public/wiki/tranh`) theo bài. Không có thì thẻ dùng biểu tượng (`components/wiki/bieu-tuong.tsx`). */
export const TRANH: Record<string, string> = {
  '/wiki/cskh/training-ctv-fanpage': 'nhan-tin',
  '/wiki/kien-thuc-nen/chat-luong-nguon-nuoc': 'can-nha',
  '/wiki/kien-thuc-nen/clo-du': 'voi-sen',
  '/wiki/kien-thuc-nen/nuoc-cung': 'am-can',
  '/wiki/kien-thuc-nen/nuoc-mem-muoi-na-cao': 'am-sach',
  '/wiki/kien-thuc-nen/vi-nhua': 'ly-nuoc',
  '/wiki/kien-thuc-nen/cong-nghe-loc-dau-nguon': 'cot-loc',
  '/wiki/kien-thuc-nen/thu-vien-deep-research': 'binh-nong-lanh',
}
export const tranh = (khoa: string) => (TRANH[khoa] ? `/wiki/tranh/${TRANH[khoa]}.webp` : undefined)

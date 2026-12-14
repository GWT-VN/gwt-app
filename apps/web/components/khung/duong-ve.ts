// Dấu vết trang trước trong app — cho đường dẫn "Nơi vừa đến / Bản ghi" ở đầu trang chi tiết (học hành vi Notion: breadcrumb
// về chỗ cha; app mình lấy chỗ VỪA ĐẾN thật, vì một khách mở được từ Khách hàng, Ticket, Máy…). Thuần, không đụng DOM.
import { mucCuaDuong, type IdKhu, type KhuBanDo, type MucBanDo } from '@/lib/khung/ban-do-menu'

export type Trang = { path: string; url: string }
export type DauVet = { truoc: Trang | null; hien: Trang }

const chaCua = (path: string) => path.replace(/\/[^/]+$/, '')

/**
 * Đi sang trang mới → trang đang đứng thành "trước". Cùng đường dẫn (F5, đổi ?lọc / ?tab) → chỉ cập nhật url hiện tại.
 * Sang bản ghi CÙNG LOẠI (cùng cha: `/khach/a` → `/khach/b`, như chọn trong menu "View") → giữ "trước" cũ = danh sách gốc,
 * để mục "Khách hàng" vẫn về danh sách chứ không về khách vừa xem. Trang vừa rời là DANH SÁCH trong menu (`laDanhSach`, vd
 * `/khach/kenh` → `/khach/<id>` cùng cha `/khach`) thì không phải bản ghi cùng loại — nó thành "trước" (CEO 14/12).
 */
export function buocDi(cu: DauVet | null, hien: Trang, laDanhSach: (path: string) => boolean = () => false): DauVet {
  if (!cu) return { truoc: null, hien }
  if (cu.hien.path === hien.path) return { truoc: cu.truoc, hien }
  const cha = chaCua(hien.path)
  if (cha && cha === chaCua(cu.hien.path) && cu.truoc && !laDanhSach(cu.hien.path)) return { truoc: cu.truoc, hien }
  return { truoc: cu.hien, hien }
}

/** Đọc dấu vết đã lưu; hỏng / không đọc được (chế độ riêng tư) → null. */
export function docDauVet(raw: string | null): DauVet | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as DauVet
    return v && typeof v.hien?.path === 'string' && typeof v.hien?.url === 'string' ? v : null
  } catch {
    return null
  }
}

/** Một cấp của đường dẫn: khu → mục menu. `iconId` = id dùng tra ICON_KHU / ICON_MUC (mục con thì lấy icon nhóm). */
export type Cap = { ten: string; href: string; iconId: string }

/** Khu + mục menu chứa `path` (như Notion: gốc → trang cha). Không thuộc menu nào → null. Khu `href` = trang đầu của khu. */
export function capCua(path: string, khu: KhuBanDo[]): { khu: Cap & { id: IdKhu }; muc: Cap } | null {
  for (const k of khu) {
    if (k.sapCo) continue
    const m = mucCuaDuong(path, k.menu)
    if (!m?.href) continue
    const nhom = k.menu.find((x) => x.con?.some((c) => c.id === m.id))
    const dau: MucBanDo | undefined = k.menu[0]?.con?.[0] ?? k.menu[0]
    return {
      khu: { id: k.id, ten: k.ten, href: dau?.href ?? m.href, iconId: k.id },
      muc: { ten: m.ten, href: m.href, iconId: nhom ? nhom.id : m.id },
    }
  }
  return null
}

/**
 * Mục "‹ Về" của trang chi tiết: về NƠI VỪA ĐẾN nếu đó là một danh sách trong menu (CEO 14/12 "back về đỡ bị sai địa điểm" —
 * thay luật 09/12 "cố định theo KH": mở khách từ Khách cần dọn thì về Khách cần dọn, ticket từ bảng Ticket về Ticket), giữ
 * nguyên url có lọc / sắp. Không có dấu vết (mở link thẳng, tab mới) hoặc vừa rời một bản ghi khác → danh sách cố định
 * `macDinh`. Trang đứng CHÍNH trên url danh sách (vd so sánh hồ sơ `/khach/gop?giu=…`) luôn về danh sách đó.
 */
export function noiVe(
  macDinh: { nhan: string; href: string },
  truoc: Trang | null,
  path: string,
  khu: KhuBanDo[],
): { url: string; tenDs: string } {
  const goc = capCua(macDinh.href, khu)
  const dsHref = goc?.muc.href ?? macDinh.href
  const coDinh = { url: macDinh.href, tenDs: goc?.muc.ten ?? macDinh.nhan }
  if (!truoc || truoc.path === path || path === dsHref || path === macDinh.href) return coDinh
  if (truoc.path === dsHref || truoc.path === macDinh.href) return { url: truoc.url, tenDs: coDinh.tenDs }
  // Chỉ nhận trang vừa rời khi nó ĐÚNG là một mục menu (danh sách), không phải bản ghi con của mục đó (`/khach/<id>`).
  const vua = capCua(truoc.path, khu)
  return vua && vua.muc.href === truoc.path ? { url: truoc.url, tenDs: vua.muc.ten } : coDinh
}

/** Một bản ghi trong menu chuyển bản ghi của đường dẫn. */
export type BanGhi = { href: string; ten: string }

/**
 * Bản ghi CÙNG KIỂU với liên kết vừa bấm, theo thứ tự hiện trên màn: cùng đường dẫn cha (`/khach/<id>` ↔ `/khach/<id khác>`),
 * bỏ ?query, bỏ trùng, bỏ liên kết không chữ; tối đa 100. Liên kết khác kiểu trong cùng bảng (vd `/ticket/…`) bị loại.
 */
export function dsCungDanhSach(bam: string, cac: BanGhi[]): BanGhi[] {
  const cha = (h: string) => h.split('?')[0].replace(/\/[^/]+$/, '')
  const goc = cha(bam)
  if (!goc) return []
  const ra = new Map<string, string>()
  for (const x of cac) {
    const h = x.href.split('?')[0]
    if (cha(h) === goc && h !== goc && x.ten && !ra.has(h)) ra.set(h, x.ten)
  }
  return [...ra].slice(0, 100).map(([href, ten]) => ({ href, ten }))
}

/**
 * Nhãn + tiện ích hiển thị cho khu Kho (sổ số lượng kho v2). Thuần, không đụng DB → component client import được.
 */
const TRANG_THAI: Record<string, string> = { approved: 'đã vào sổ', need_review: 'chờ duyệt mã', rejected: 'bỏ qua', none: '' }
export const nhanTrangThai = (x: string | null | undefined) => (x ? TRANG_THAI[x] ?? x : '')

const CANH_BAO: Record<string, string> = { sap_het: 'Sắp hết', am: 'Âm — kiểm lại' }
export const nhanCanhBao = (x: string | null | undefined) => (x ? CANH_BAO[x] ?? x : '')

/** Kênh Discord kho Nguyễn Xiển — bot Bắp đọc tin ở đây. */
export const KENH_KHO_NX = '1484056527173062737'
const GUILD = '1484009253831315456'
export function linkTinDiscord(id: string | null | undefined, kenh = KENH_KHO_NX): string | null {
  return id && /^\d{15,22}$/.test(id) ? `https://discord.com/channels/${GUILD}/${kenh}/${id}` : null
}

/** Dòng sổ từ Eton: discord_msg_id = 'eton:<chứng từ>|<SKU>|…' → mã chứng từ; còn lại null. */
export function chungTuEton(id: string | null): string | null {
  return id?.startsWith('eton:') ? id.slice(5).split('|')[0] || null : null
}

export const LOAI = ['Nhập', 'Xuất', 'Điều chỉnh'] as const
/**
 * Các kho của sổ. `ton` = mở màn Tồn kho cho kho này. NX, HCM: CEO 24/12 ẩn tới khi kiểm kê lại cả kho một lượt → kiểm xong đổi thành true
 * (NX đổi cùng lúc `da_chot_dau_ky` ở kenh/kho-nx.json). Kim Giang (kho Viettel Post, CEO 29/12) mở luôn: tồn ở đó CHỈ có từ số đã đếm.
 */
export const KHO = [
  { ma: 'NX', ten: 'Kho Nguyễn Xiển', ton: false },
  { ma: 'HCM', ten: 'Kho HCM', ton: false },
  { ma: 'KG', ten: 'Kho Kim Giang', ton: true },
] as const
export type MaKho = (typeof KHO)[number]['ma']
export const tenKho = (ma: string) => KHO.find((k) => k.ma === ma)?.ten ?? ma
/** ?kho= hợp lệ, mặc định NX. */
export const khoTu = (x?: string | null): MaKho => KHO.find((k) => k.ma === x)?.ma ?? 'NX'
export const coTon = (ma: string): boolean => KHO.some((k) => k.ma === ma && k.ton)

/** Sheet kiểm kho Kim Giang Bắp ghi từ Discord — đổi Sheet thì sửa ở apps/bap/kenh/kiem-kho.json (sheet_id) VÀ ở đây. */
export const LINK_SHEET_KIEM_KG = 'https://docs.google.com/spreadsheets/d/1dvDg72zeja8MrF41jJETsR9Y8ZT6N7IwUflfZAsD3tY'

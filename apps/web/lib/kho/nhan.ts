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
export const KHO = [{ ma: 'NX', ten: 'Kho Nguyễn Xiển' }, { ma: 'HCM', ten: 'Kho HCM' }] as const
export const tenKho = (ma: string) => KHO.find((k) => k.ma === ma)?.ten ?? ma

/**
 * Công tắc màn Tồn kho. CEO 24/12: ẩn tới khi kiểm kê lại cả kho một lượt, sau đó để Bắp tự cập nhật theo tin nhập / xuất.
 * Kiểm kê xong → đổi thành true: mục menu hiện lại, /kho mở bảng tồn (đổi cùng lúc `da_chot_dau_ky` ở kenh/kho-nx.json).
 */
export const TON_DA_CHOT: boolean = false

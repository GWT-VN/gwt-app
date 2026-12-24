import { kiemTraVaoNenTang, layNguoiDung } from '@/lib/nen-tang/phien'
import { conNoDoiMatKhau } from '@/lib/nen-tang/vao-cua'

/** Email người đang đăng nhập nếu là nhân sự hoạt động; null = từ chối. Route trả 401 thay vì chuyển hướng như `requireNhanSu`. */
export async function emailNguoiHoi(): Promise<string | null> {
  const u = await layNguoiDung()
  if (!u?.email || conNoDoiMatKhau(u.user_metadata)) return null
  return (await kiemTraVaoNenTang(u.email)).duocVao ? u.email : null
}

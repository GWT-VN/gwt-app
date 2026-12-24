import type { User } from '@supabase/supabase-js'
import type { authClient } from './db'
import { ghiNhanNhanVienMoi, kiemTraVaoCua, kiemTraVaoNenTang } from './phien'
import { DUONG_DOI_MAT_KHAU, chuanHoaEmail, conNoDoiMatKhau } from './vao-cua'

/**
 * Vừa xác thực xong thì đi đâu — luật vào cửa DÙNG CHUNG cho đường Google (/auth/callback) và đường mật khẩu (/auth/vao-cua),
 * để hai đường không cho hai kết quả khác nhau. Trả đường dẫn trong app.
 *
 * Xét luật NỀN TẢNG, không xét luật khu CS: CTV lắp đặt, Sales thuần, Kho… vẫn vào được khu Việc (mở cho mọi nhân sự);
 * vào rồi thì từng khu tự gác tiếp.
 */
export async function dichSauDangNhap(supabase: Awaited<ReturnType<typeof authClient>>, user: User): Promise<string> {
  const email = chuanHoaEmail(user.email)
  const kq = await kiemTraVaoNenTang(email)
  if (!kq.duocVao) {
    // Người @gwt.vn lần đầu -> tạo hồ sơ CHỜ DUYỆT (inactive) để admin thấy + bật.
    if (kq.lyDo === 'cho_duyet') await ghiNhanNhanVienMoi(email)
    // Dọn session ngay: xác thực được nhưng không có quyền vào.
    // KHÔNG kèm email vào URL — dữ liệu cá nhân không đưa lên query string.
    await supabase.auth.signOut()
    return `/login?loi=${kq.lyDo}`
  }
  if (conNoDoiMatKhau(user.user_metadata)) return DUONG_DOI_MAT_KHAU
  // Người không thuộc CSKH vào thẳng khu Việc — vào '/' chỉ để bị đá tiếp.
  return (await kiemTraVaoCua(email)).duocVao ? '/' : '/work'
}

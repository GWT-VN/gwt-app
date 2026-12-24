'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { authClient, dataClient } from '@/lib/nen-tang/db'
import { layNguoiDung } from '@/lib/nen-tang/phien'

/**
 * Thoát khỏi app: xoá session Supabase rồi về trang đăng nhập.
 *
 * Phải chịu được ca cookie CÒN mà phiên đã CHẾT (Supabase huỷ phiên khi đổi mật
 * khẩu). Lúc đó signOut() ném lỗi, và nếu để lỗi bay lên thì cookie không bao giờ
 * bị xoá — người dùng kẹt vĩnh viễn ở màn đổi mật khẩu, không nút nào ra được.
 * Đã dính thật khi thử tay 21/08.
 */
export async function dangXuat() {
  try {
    await (await authClient()).auth.signOut()
  } catch {
    // nuốt có chủ đích — dọn tay ở dưới
  }
  // Dọn tay cho chắc: mọi cookie sb-* đều là của Supabase Auth.
  const store = await cookies()
  for (const c of store.getAll()) if (c.name.startsWith('sb-')) store.delete(c.name)
  redirect('/login')
}

/**
 * Đổi mật khẩu cho ca BẮT BUỘC — mật khẩu admin cấp, đăng nhập lần đầu.
 *
 * Làm ở server bằng service_role thay vì để trình duyệt tự gọi updateUser vì hai
 * việc phải đi CÙNG NHAU: đặt mật khẩu mới và hạ cờ phai_doi_mat_khau. Tách ra
 * thì đổi được mật khẩu mà cờ vẫn treo (kẹt vòng lặp), hoặc tệ hơn: hạ cờ mà mật
 * khẩu vẫn là cái admin biết.
 *
 * Ca "quên mật khẩu" KHÔNG đi đường này — link recovery chỉ tạo phiên tạm ở
 * trình duyệt, server không thấy, nên nó vẫn dùng supabase.auth.updateUser.
 */
export async function doiMatKhauBatBuoc(matKhau: string) {
  const user = await layNguoiDung()
  if (!user) return { ok: false as const, error: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại.' }
  if (matKhau.length < 8) return { ok: false as const, error: 'Mật khẩu tối thiểu 8 ký tự.' }

  const { error } = await dataClient().auth.admin.updateUserById(user.id, {
    password: matKhau,
    user_metadata: { ...user.user_metadata, phai_doi_mat_khau: false },
  })
  if (error) return { ok: false as const, error: error.message }
  return { ok: true as const }
}

import { NextResponse, type NextRequest } from 'next/server'
import { authClient } from '@/lib/nen-tang/db'
import { dichSauDangNhap } from '@/lib/nen-tang/dich-sau-dang-nhap'

/**
 * Trang đăng nhập chuyển tới đây ngay sau khi đúng MẬT KHẨU (bản tương đương /auth/callback của Google).
 * Là địa chỉ cố định chứ KHÔNG phải Server Action: mã action đổi theo mỗi bản đẩy, trang mở từ bản cũ sẽ bị trả 409.
 */
export async function GET(request: NextRequest) {
  const supabase = await authClient()
  const { data } = await supabase.auth.getUser()
  const dich = data.user ? await dichSauDangNhap(supabase, data.user) : '/login?loi=het_han'
  return NextResponse.redirect(request.nextUrl.origin + dich)
}

import { NextResponse, type NextRequest } from 'next/server'
import { authClient } from '@/lib/nen-tang/db'
import { dichSauDangNhap } from '@/lib/nen-tang/dich-sau-dang-nhap'

/**
 * Google (và magic link / đặt lại mật khẩu) gọi ngược về đây sau khi xác thực.
 *
 * LƯU Ý: lúc này session CHƯA tồn tại -> proxy.ts phải bỏ qua /auth, không thì
 * vòng đăng nhập không bao giờ khép được (đá về /login trước khi kịp đổi code).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const code = searchParams.get('code')

  // Người dùng bấm Huỷ ở màn Google, hoặc Google trả lỗi cấu hình
  if (searchParams.get('error') || !code) {
    return NextResponse.redirect(`${origin}/login?loi=google`)
  }

  const supabase = await authClient()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error || !data.user) return NextResponse.redirect(`${origin}/login?loi=google`)

  return NextResponse.redirect(origin + (await dichSauDangNhap(supabase, data.user)))
}

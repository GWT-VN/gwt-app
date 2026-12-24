import { DoiMatKhau } from '@/components/DoiMatKhau'
import { dangXuat } from '@/app/auth/actions'
import { layNguoiDung } from '@/lib/nen-tang/phien'
import { conNoDoiMatKhau } from '@/lib/nen-tang/vao-cua'
import Link from 'next/link'
import { KhungDangNhap } from '@/components/khung/KhungDangNhap'
import { Button } from '@/components/ui/button'

/**
 * Một trang, HAI ca:
 *
 *  1. Quên mật khẩu — mở từ link trong email. Link recovery của Supabase tạo phiên
 *     tạm ngay khi mở trang nên updateUser đổi được ngay.
 *  2. Đổi mật khẩu lần đầu — người vừa được admin cấp mật khẩu ban đầu. Họ bị
 *     proxy.ts và requireStaff() lùa về đây, không đi đâu khác được cho tới khi đổi.
 *
 * Phân biệt bằng cờ phai_doi_mat_khau trên tài khoản chứ không bằng query string:
 * query thì người dùng sửa được, cờ thì không.
 */
export default async function DatLaiMatKhauPage() {
  const user = await layNguoiDung()
  const batBuoc = conNoDoiMatKhau(user?.user_metadata)

  return (
    <KhungDangNhap
      tieuDe={batBuoc ? 'Đặt mật khẩu của riêng bạn' : 'Đặt lại mật khẩu'}
      moTa={batBuoc
        ? <>Mật khẩu bạn vừa dùng là do <b>quản trị cấp</b>, người cấp cũng biết. Đặt mật khẩu mới (tối thiểu 8 ký tự) để vào các màn khác.</>
        : 'Nhập mật khẩu mới cho tài khoản của bạn.'}
    >
      <DoiMatKhau nhan={batBuoc ? 'Lưu và vào hệ thống' : 'Lưu mật khẩu mới'} batBuoc={batBuoc} trangRieng />

        {/*
          Lối ra luôn phải là ĐĂNG XUẤT chứ không phải link tới /login, ở cả hai ca:
           · ca bắt buộc — proxy thấy còn phiên là đá thẳng vào trong rồi requireStaff
             đá ngược về đây, người dùng chỉ thấy trang nhấp nháy;
           · ca cookie còn mà phiên đã chết (đổi mật khẩu xong Supabase huỷ phiên cũ) —
             link thường không dọn được cookie hỏng, người dùng kẹt lại đây mãi.
          dangXuat() xoá cookie sb-* kể cả khi signOut lỗi, nên luôn thoát được.
        */}
        {batBuoc || !user ? (
          <form action={dangXuat}>
            <Button type="submit" variant="outline" className="w-full">
              {batBuoc ? 'Không phải bạn? Đăng xuất' : 'Về trang đăng nhập'}
            </Button>
          </form>
        ) : (
          <Button asChild variant="outline" className="w-full"><Link href="/login">Về trang đăng nhập</Link></Button>
        )}
    </KhungDangNhap>
  )
}

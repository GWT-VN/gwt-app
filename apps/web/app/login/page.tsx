'use client'

import { createBrowserClient } from '@supabase/ssr'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { KhungDangNhap } from '@/components/khung/KhungDangNhap'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

const THONG_BAO_LOI: Record<string, string> = {
  bi_khoa: 'Tài khoản của bạn đã bị khoá quyền vào hệ thống CSKH. Liên hệ quản trị.',
  cho_duyet: 'Tài khoản @gwt.vn của bạn đã được tạo và đang CHỜ quản trị duyệt. Liên hệ admin để được kích hoạt.',
  ngoai_danh_sach: 'Tài khoản này chưa được cấp quyền vào hệ thống CSKH. Liên hệ quản trị.',
  ngoai_cs: 'Tài khoản này không có vai trò CSKH (chỉ Sales, hoặc chưa được gán vai trò CS). Liên hệ quản trị.',
  google: 'Đăng nhập Google không thành công. Thử lại hoặc dùng email + mật khẩu.',
  het_han: 'Phiên đăng nhập đã hết hạn hoặc không còn hợp lệ. Đăng nhập lại.',
}

function taoClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

function FormDangNhap() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [thongBao, setThongBao] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const searchParams = useSearchParams()

  const maLoi = searchParams.get('loi') ?? ''
  const loiTuUrl = THONG_BAO_LOI[maLoi] ?? null
  // Vừa đổi mật khẩu ban đầu xong -> phiên cũ bị huỷ, phải đăng nhập lại. Không
  // nói ra thì người dùng tưởng đổi hỏng và gõ lại mật khẩu cũ.
  const vuaDoiMatKhau = searchParams.get('doi_mk') === 'ok'

  // Bị luật vào cửa từ chối thì session cũ phải dọn. Không dọn thì người dùng
  // vẫn "đang đăng nhập", mỗi lần mở app lại bị đá về đây mà không hiểu vì sao.
  useEffect(() => {
    // 'het_han' PHẢI nằm trong danh sách này: đó chính là ca cookie ma. Không dọn
    // thì proxy vẫn tưởng còn phiên và app khoá chết bằng vòng lặp chuyển hướng.
    if (
      maLoi === 'bi_khoa' || maLoi === 'ngoai_danh_sach' || maLoi === 'cho_duyet'
      || maLoi === 'ngoai_cs' || maLoi === 'het_han'
    ) {
      taoClient().auth.signOut()
    }
  }, [maLoi])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    // try/catch quanh TOÀN BỘ thân hàm: chỉ cần một lời gọi ném lỗi là setBusy(false)
    // không bao giờ chạy và nút đứng vĩnh viễn ở "Đang vào…" — người dùng tưởng hỏng
    // rồi bấm lại, dù phiên đã tạo xong. Đúng bài học của nút Gộp treo hôm 20/08.
    try {
      await vaoApp()
    } catch {
      setErr('Không kết nối được máy chủ. Thử lại.')
      setBusy(false)
    }
  }

  async function vaoApp() {
    const { error } = await taoClient().auth.signInWithPassword({ email, password })
    if (error) {
      setErr('Email hoặc mật khẩu không đúng.')
      setBusy(false)
      return
    }

    // Xác thực xong chưa đủ — còn phải qua luật vào cửa, giống hệt đường Google. /auth/vao-cua xét rồi tự chuyển tới đúng
    // chỗ (trang chủ / khu Việc / đổi mật khẩu / về đây kèm ?loi=).
    //
    // Hard navigation CỐ Ý (không router.push): điều hướng bằng App Router hay kẹt — layout gốc bọc /login không
    // re-render nên nút cứ "Đang vào…". Tải lại nguyên trang thì server dựng trang với đúng session, hết đường treo.
    window.location.assign('/auth/vao-cua')
  }

  async function quenMatKhau() {
    setErr(null); setThongBao(null)
    if (!email) { setErr('Nhập email rồi bấm "Quên mật khẩu?".'); return }
    setBusy(true)
    const { error } = await taoClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/doi-mat-khau`,
    })
    setBusy(false)
    if (error) { setErr(error.message); return }
    setThongBao('Đã gửi email đặt lại mật khẩu (nếu email có tài khoản). Kiểm tra hộp thư + spam.')
  }

  async function dangNhapGoogle() {
    setBusy(true)
    setErr(null)
    const { error } = await taoClient().auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // Buộc Google hỏi chọn tài khoản mỗi lần. Không có dòng này thì sau khi
        // Đăng xuất, bấm Google là vào thẳng bằng tài khoản cũ (phiên Google của
        // trình duyệt vẫn còn) — máy dùng chung sẽ vào nhầm người.
        queryParams: { prompt: 'select_account' },
      },
    })
    if (error) {
      setErr(THONG_BAO_LOI.google)
      setBusy(false)
    }
    // Thành công thì trình duyệt tự chuyển sang Google, không cần làm gì thêm
  }

  const loi = err ?? loiTuUrl
  const tin = thongBao ?? (vuaDoiMatKhau ? 'Đã đổi mật khẩu. Đăng nhập lại bằng mật khẩu MỚI của bạn.' : null)

  return (
    <KhungDangNhap tieuDe="Đăng nhập GWT" moTa="Dùng tài khoản nhân viên">
      {tin && <Alert color="success"><AlertDescription>{tin}</AlertDescription></Alert>}
      {loi && <Alert color="danger"><AlertDescription>{loi}</AlertDescription></Alert>}
      <form onSubmit={submit}>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
          </Field>
          <Field>
            <div className="flex items-center justify-between gap-2 border-none border-current">
              <FieldLabel htmlFor="mat-khau">Mật khẩu</FieldLabel>
              {/* Chữ thường, không xanh (CEO 23/12 "phát sinh textlink màu xanh"). */}
              <Button type="button" variant="link" onClick={quenMatKhau} disabled={busy}
                className="text-[12px] leading-[20px] font-normal text-muted-foreground in-data-[theme=dark]:text-muted-foreground">
                Quên mật khẩu?
              </Button>
            </div>
            <Input id="mat-khau" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          <Button type="submit" loading={busy} className="w-full">{busy ? 'Đang vào…' : 'Đăng nhập'}</Button>
          <FieldSeparator>hoặc</FieldSeparator>
          <Button type="button" variant="outline" onClick={dangNhapGoogle} disabled={busy} className="w-full">Đăng nhập bằng Google</Button>
          <FieldDescription>Chưa có tài khoản? Liên hệ quản trị để được cấp.</FieldDescription>
        </FieldGroup>
      </form>
    </KhungDangNhap>
  )
}

export default function Login() {
  // useSearchParams buộc phải nằm trong Suspense, không thì next build lỗi
  return (
    <Suspense>
      <FormDangNhap />
    </Suspense>
  )
}

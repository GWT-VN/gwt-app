import { headers } from 'next/headers'

/**
 * Gộp mọi lần gọi trong CÙNG một request thành một lượt — thay `cache()` của React cho các hàm "ai đang đăng nhập, có quyền gì".
 *
 * Vì sao không dùng `cache()`: nó chỉ gộp lúc VẼ trang, trong Server Action thì chạy lại từ đầu mỗi lần gọi. Đo 24/12/2026: action
 * đọc hồ sơ khách hỏi lại đăng nhập + nhân viên + quyền 40 lượt trên tổng 56 lệnh → vượt mức 50 lệnh/request của Cloudflare gói
 * Free, supabase-js chờ 1+2+4 giây thử lại, trang ticket mất 8 giây.
 *
 * Khoá là chính đối tượng headers của request (Next trả cùng một đối tượng suốt request) trong WeakMap: request khác không bao giờ
 * dùng chung kết quả, xong request là tự dọn. Tham số đầu là khoá phụ. Ngoài request → chạy thẳng, không giữ.
 */
export function gopTheoYeuCau<A extends [khoa?: string], T>(doc: (...a: A) => Promise<T>): (...a: A) => Promise<T> {
  const kho = new WeakMap<object, Map<string | undefined, Promise<T>>>()
  return async (...a) => {
    let yeuCau: object
    try {
      yeuCau = await headers()
    } catch {
      return doc(...a)
    }
    let cua = kho.get(yeuCau)
    if (!cua) kho.set(yeuCau, (cua = new Map()))
    let p = cua.get(a[0])
    if (!p) cua.set(a[0], (p = doc(...a)))
    return p
  }
}

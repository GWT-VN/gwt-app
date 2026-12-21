import { thongBao } from '@/components/ui/sonner'

/**
 * Chép chữ vào bộ nhớ tạm; trả false khi trình duyệt chặn. `navigator.clipboard` trước, không được (trang http không phải
 * localhost, khung nhúng — đo: khung Browser của app Claude chặn writeText) → cách cũ `execCommand('copy')`.
 */
export async function chepChu(chu: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(chu)
    return true
  } catch {
    const nut = document.activeElement as HTMLElement | null
    const o = Object.assign(document.createElement('textarea'), { value: chu })
    document.body.append(o)
    try {
      o.select()
      return document.execCommand('copy')
    } catch {
      return false
    } finally {
      o.remove()
      nut?.focus() // select() kéo focus đi — trả về nút để bàn phím không lạc
    }
  }
}

/** Sao chép + toast kết quả (menu chuột phải dòng, nút sao chép). Bị chặn → toast lỗi thay vì im lặng. */
export async function saoChep(chu: string) {
  if (await chepChu(chu)) thongBao.xong('Đã sao chép')
  else thongBao.loi('Không sao chép được — trình duyệt chặn bộ nhớ tạm')
}

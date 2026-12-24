'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { xoaKhach } from '@/app/actions'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { thongBao } from '@/components/ui/sonner'

/** Nút Xoá khách ở chân form sửa khách CSKH (khuôn `CustomerActions` của Sales). Admin → ẩn ngay; còn lại → vào hàng chờ duyệt. */
export function XoaKhach({ id, ten, dong }: { id: string; ten: string; dong: () => void }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)

  async function xoa() {
    setLoi(null)
    const r = await xoaKhach(id)
    if (!r.ok) {
      setLoi(r.error)
      throw new Error(r.error)
    }
    if (!r.applied) {
      thongBao.xong('Đã gửi yêu cầu xoá, chờ duyệt')
      dong()
      return
    }
    thongBao.xong(`Đã xoá khách ${ten}`)
    router.push('/khach-hang')
    router.refresh()
  }

  return (
    <>
      <Button type="button" variant="destructive" onClick={() => { setLoi(null); setMo(true) }}>
        Xoá khách
      </Button>
      <ConfirmDialog
        open={mo}
        onOpenChange={setMo}
        color="danger"
        pha
        tieuDe={`Xoá khách ${ten}?`}
        moTa="Hồ sơ sẽ ẩn khỏi danh sách. Máy và ticket của khách vẫn giữ."
        nutXacNhan="Xoá khách"
        loi={loi}
        onXacNhan={xoa}
      />
    </>
  )
}

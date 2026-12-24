'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { taoHoSoTuSales } from '@/app/actions'
import { Button } from '@/components/ui/button'
import { thongBao } from '@/components/ui/sonner'

/**
 * Đưa một khách Sales sang CSKH bằng tay (CEO 23/12: tự động khi giao máy; nút này cho khách thiếu SĐT hoặc cần làm trước).
 * Trùng SĐT với hồ sơ CSKH có sẵn → nối, không tạo thêm. Ca lấp lửng → báo lý do, không tự chọn hộ.
 * `moHoSo`: xong thì mở hồ sơ vừa có; không thì tải lại màn đang đứng.
 */
export function NutTaoHoSoCskh({ maSales, moHoSo }: { maSales: string; moHoSo?: boolean }) {
  const router = useRouter()
  const [dang, chay] = useTransition()
  return (
    <Button
      size="sm"
      variant="outline"
      loading={dang}
      onClick={() =>
        chay(async () => {
          const kq = await taoHoSoTuSales(maSales)
          if (!kq.ok) {
            thongBao.loi(kq.error)
            return
          }
          thongBao.xong(kq.noi ? 'Đã nối với hồ sơ CSKH có sẵn' : 'Đã tạo hồ sơ CSKH')
          if (moHoSo) router.push(`/khach/${kq.id}`)
          else router.refresh()
        })
      }
    >
      Tạo hồ sơ CSKH
    </Button>
  )
}

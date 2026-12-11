'use client'

import type { ReactNode } from 'react'
import { DuongVe } from '@/components/khung/DuongVe'

/**
 * Đường về của trang chưa dựng khung chi tiết: CÙNG kiểu đường dẫn phẳng "‹ Danh sách / bản ghi" với trang chi tiết v2 (CEO
 * 09/12 "quy về dạng này hết cho thống nhất" — thay nút "← Quay lại" gạch chân cũ). "‹ Danh sách" = danh sách mẹ CỐ ĐỊNH
 * `macDinh` (tên theo menu, không có → `nhan`); vừa rời đúng danh sách đó thì về url có lọc / sắp (`DuongVe`).
 */
export function NutQuayLai({
  macDinh,
  nhan = 'Trang chủ',
  giua,
  hienTai,
}: {
  macDinh: string
  nhan?: string
  /** Mục giữa (`MucGiua`, vd khách của máy). */
  giua?: ReactNode
  hienTai?: ReactNode
}) {
  return (
    <DuongVe phang macDinh={{ nhan, href: macDinh }} hienTai={hienTai}>
      {giua}
    </DuongVe>
  )
}

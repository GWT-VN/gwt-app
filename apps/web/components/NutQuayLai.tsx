'use client'

import type { ReactNode } from 'react'
import { DuongVe } from '@/components/khung/DuongVe'

/**
 * Đường về của trang chưa dựng khung chi tiết: CÙNG kiểu đường dẫn phẳng "‹ Danh sách / bản ghi" với trang chi tiết v2 (CEO
 * 09/12 "quy về dạng này hết cho thống nhất" — thay nút "← Quay lại" gạch chân cũ). Vẫn không đoán trang cha: "‹ Danh sách" =
 * trang vừa rời nếu thuộc menu (giữ lọc / sắp — `DuongVe`); mở thẳng link / tab mới → `macDinh` (tên theo menu, không có → `nhan`).
 */
export function NutQuayLai({ macDinh, nhan = 'Trang chủ', hienTai }: { macDinh: string; nhan?: string; hienTai?: ReactNode }) {
  return <DuongVe phang macDinh={{ nhan, href: macDinh }} hienTai={hienTai} />
}

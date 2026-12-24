'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { nenLamMoi } from '@/lib/kho/tu-lam-moi'

/**
 * Tự làm mới trang Kho mỗi `giay` giây (mặc định 20) — sổ kho đổi liên tục: bot đọc tin Discord + ô sửa trên Google Sheet mỗi ~20 giây,
 * người khác sửa trên app. `router.refresh()` chỉ tải lại dữ liệu server, GIỮ nguyên trạng thái client (ô đang gõ, bộ lọc).
 * Chạy ngầm, không vẽ gì (soát 24/12): nhãn "⟳ tự cập nhật · 14:35:22" chỉ khu Kho có và dài thêm sau 20 giây, đẩy thanh công cụ rớt hàng.
 * KHÔNG làm mới khi: tab đang ẩn, đang gõ trong ô nhập, đang mở hộp sửa / huỷ (role=dialog hoặc <dialog open>).
 */
export function TuLamMoi({ giay = 20 }: { giay?: number }) {
  const router = useRouter()
  useEffect(() => {
    const h = setInterval(() => {
      const el = document.activeElement
      if (!nenLamMoi({
        hien: document.visibilityState === 'visible',
        dangGo: !!el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName),
        coHop: !!document.querySelector('[role="dialog"], dialog[open]'),
      })) return
      router.refresh()
    }, giay * 1000)
    return () => clearInterval(h)
  }, [router, giay])
  return null
}

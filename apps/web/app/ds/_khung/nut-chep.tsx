'use client'

import { useState } from 'react'
import { Check, Copy } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { chepChu } from '@/lib/sao-chep'

/**
 * Nút chép tên biến (vd `--primary`) vào clipboard. Tooltip là mô tả thêm, không lặp aria-label (luật NGUON.md).
 * Kết quả đọc qua vùng aria-live riêng — có sẵn từ đầu, chỉ đổi chữ.
 */
export function NutChep({ bien }: { bien: string }) {
  const [ketQua, setKetQua] = useState('')
  async function chep() {
    const duoc = await chepChu(bien)
    setKetQua(duoc ? `Đã chép ${bien}` : 'Trình duyệt chặn clipboard — chọn chữ để chép tay')
    setTimeout(() => setKetQua(''), 1500)
  }
  return (
    <>
      <TooltipNhanh content={ketQua || 'Vào clipboard'}>
        <Button variant="ghost" size="icon-sm" aria-label={`Chép ${bien}`} onClick={chep}>
          {ketQua.startsWith('Đã') ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        </Button>
      </TooltipNhanh>
      <span className="sr-only" aria-live="polite">
        {ketQua}
      </span>
    </>
  )
}

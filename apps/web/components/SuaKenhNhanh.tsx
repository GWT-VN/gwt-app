'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ganKenh, type Kenh } from '@/app/actions'
import { ChonKenh } from '@/components/ChonKenh'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * Nút sửa kênh NGAY TRÊN DÒNG ở màn soát kênh — nằm ở cột Thao tác cuối dòng, tên kênh hiện ở cột Kênh riêng
 * (CEO 14/12 "cho action ở cuối"). Ô chọn kênh chỉ mở (popup) khi bấm "Đổi": soát 113 dòng mà mỗi dòng một ô chọn
 * mở sẵn thì trang nặng và mắt không lướt được. Khác `GanKenh` (hồ sơ khách) ở chỗ gọn theo chiều cao một dòng bảng.
 */
export function SuaKenhNhanh({
  customerId, channelId, tuDong, kenh,
}: {
  customerId: string; channelId: number | null; tuDong: boolean; kenh: Kenh[]
}) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function doi(v: string) {
    setBusy(true); setMsg(null)
    const r = await ganKenh(customerId, v ? Number(v) : null)
    setBusy(false)
    if (!r.ok) { setMsg(r.error); return }
    setMo(false); router.refresh()
  }

  /**
   * "Đúng rồi" — ghi lại CHÍNH giá trị đang có, chỉ để hạ cờ `channel_tu_dong`.
   * `ganKenh` luôn đặt `channel_tu_dong = false`, nên gọi lại với đúng kênh cũ là đủ;
   * không cần hàm riêng. (Cùng cách `GanKenh` ở hồ sơ khách đang làm.)
   */
  async function dungRoi() {
    setBusy(true); setMsg(null)
    const r = await ganKenh(customerId, channelId)
    setBusy(false)
    if (!r.ok) { setMsg(r.error); return }
    router.refresh()
  }

  return (
    // Máy điền: "Đúng rồi" là việc chính (primary), "Đổi" phụ (secondary); kênh do người điền / còn trống chỉ có
    // "Đổi" (CEO 14/12 "action rõ ràng thành button, primary secondary rõ ràng").
    <span className="flex items-center gap-1.5">
        {msg && !mo && <span className="text-xs text-(--color-text-danger)">{msg}</span>}
        {/* Ô chọn kênh (2 cấp) mở trong popup nổi cạnh nút — đặt thẳng trong ô thì nong cột, cả bảng trượt ngang và mất
            đầu cột (đo 14/12). Esc / bấm ra ngoài là huỷ. */}
        <Popover open={mo} onOpenChange={(v) => { setMo(v); if (!v) setMsg(null) }}>
          <PopoverTrigger asChild>
            <Button type="button" variant="secondary" size="sm" disabled={busy}>Đổi</Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-96">
            <ChonKenh kenh={kenh} value={channelId != null ? String(channelId) : ''} onChange={doi} />
            {msg && <p className="mt-2 text-xs text-(--color-text-danger)">{msg}</p>}
          </PopoverContent>
        </Popover>
        {/* Chỉ nhóm "máy điền" mới cần nút này — nó hạ cờ tự-động chứ không đổi giá trị. */}
        {tuDong && (
          <Button type="button" size="sm" onClick={dungRoi} disabled={busy}>Đúng rồi</Button>
        )}
    </span>
  )
}

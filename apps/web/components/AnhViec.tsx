'use client'

import { useRef, useState } from 'react'
import { Camera, X } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'

type TepXem = { url: string; ten: string; video: boolean }

/**
 * KHUNG upload ảnh/video cho 1 chuyến (yêu cầu #2). Hiện chỉ CHỌN + XEM TRƯỚC ở máy —
 * CHƯA lưu lên đâu (sẽ đẩy về Google Drive khi có cấu hình service account).
 * Giữ chuyenId để nối lưu trữ sau này. Nút / khung theo DS (Button, token màu) — trước là `<button>` trần + màu slate cứng.
 */
export function AnhViec({ chuyenId }: { chuyenId: string }) {
  const [mo, setMo] = useState(false)
  const [teps, setTeps] = useState<TepXem[]>([])
  const oTep = useRef<HTMLInputElement>(null)

  function chon(e: React.ChangeEvent<HTMLInputElement>) {
    const fs = Array.from(e.target.files ?? [])
    setTeps((cur) => [...cur, ...fs.map((f) => ({ url: URL.createObjectURL(f), ten: f.name, video: f.type.startsWith('video') }))])
    e.target.value = ''
  }
  function xoa(i: number) {
    setTeps((cur) => { const t = cur[i]; if (t) URL.revokeObjectURL(t.url); return cur.filter((_, j) => j !== i) })
  }

  if (!mo) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setMo(true)}>
        <Camera aria-hidden="true" />
        Ảnh/video hiện trường
      </Button>
    )
  }

  return (
    <div data-chuyen={chuyenId} className="space-y-2 rounded-(--radius-lg) border border-(--border) bg-muted p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => oTep.current?.click()}>Chọn ảnh/video</Button>
        <input ref={oTep} type="file" accept="image/*,video/*" multiple onChange={chon} hidden aria-label="Chọn ảnh/video hiện trường" />
        <Button variant="ghost" size="sm" onClick={() => setMo(false)}>Đóng</Button>
      </div>
      {teps.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {teps.map((t, i) => (
            <div key={i} className="relative">
              {t.video
                ? <video src={t.url} className="size-20 rounded-(--radius-md) border border-(--border) object-cover" muted />
                // eslint-disable-next-line @next/next/no-img-element -- xem trước blob cục bộ, không tối ưu qua next/image
                : <img src={t.url} alt={t.ten} className="size-20 rounded-(--radius-md) border border-(--border) object-cover" />}
              <Button
                variant="outline"
                size="icon-xs"
                aria-label={`Bỏ ${t.ten}`}
                onClick={() => xoa(i)}
                className="absolute -top-1.5 -right-1.5 rounded-full bg-(--card) text-destructive"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-(--color-text-warning)">Khung thử — chưa lưu lên hệ thống. Sẽ đẩy về Google Drive khi cấu hình xong.</p>
    </div>
  )
}

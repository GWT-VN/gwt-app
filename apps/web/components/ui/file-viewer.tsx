'use client'

import { useState, type KeyboardEvent } from 'react'
import { ArrowSquareOut, CaretLeft, CaretRight } from '@phosphor-icons/react/ssr'
import { Button } from './button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './dialog'

export type TepXem = { id: string; ten: string; loai: string; url: string }

/**
 * FileViewer — xem ảnh / video / PDF ngay trong app, chuyển qua lại giữa các tệp. Ghép `Dialog` + `Button` của DS; thường
 * mở từ `AttachmentTrigger`.
 * - `mo` = id tệp đang xem, null = đóng. Bên gọi giữ state; chỉ truyền tệp có `url`.
 * - ← / → đổi tệp, hết thì vòng lại (nút không bao giờ tắt → focus không rơi mất). Đang focus trong video thì ← / → là tua.
 * - Khung cao cố định → đổi tệp hộp không nhảy cỡ. Tệp không hiện được (hết hạn link, HEIC…) → câu báo, vẫn còn "Mở tab mới". PDF nhúng
 *   bằng trình xem của trình duyệt; máy không có (Chrome Android) → câu báo luôn.
 */
export function FileViewer({ teps, mo, onMo }: { teps: TepXem[]; mo: string | null; onMo: (id: string | null) => void }) {
  const i = teps.findIndex((t) => t.id === mo)
  const t = teps[i]
  const nhieu = teps.length > 1
  const doi = (buoc: number) => onMo(teps[(i + buoc + teps.length) % teps.length].id)
  const phim = (e: KeyboardEvent) => {
    const buoc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!buoc || !nhieu || e.target instanceof HTMLVideoElement) return
    e.preventDefault()
    doi(buoc)
  }
  return (
    <Dialog open={!!t} onOpenChange={(v) => !v && onMo(null)}>
      {t && (
        <DialogContent data-slot="file-viewer" className="flex h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[1200px] flex-col overflow-hidden" onKeyDown={phim}>
          <DialogHeader>
            <DialogTitle className="truncate" title={t.ten}>{t.ten}</DialogTitle>
            <DialogDescription className="tabular-nums" aria-live="polite">{nhieu ? `Tệp ${i + 1} / ${teps.length}` : 'Tệp đính kèm'}</DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-(--radius-lg) border-none border-current bg-muted">
            <Than key={t.id} t={t} />
          </div>
          <div className="mt-4 flex items-center gap-2 border-none border-current">
            {nhieu && (
              <>
                <Button variant="outline" size="icon" aria-label="Tệp trước (←)" onClick={() => doi(-1)}>
                  <CaretLeft aria-hidden="true" />
                </Button>
                <Button variant="outline" size="icon" aria-label="Tệp sau (→)" data-autofocus onClick={() => doi(1)}>
                  <CaretRight aria-hidden="true" />
                </Button>
              </>
            )}
            <Button variant="outline" className="ml-auto" asChild>
              <a href={t.url} target="_blank" rel="noopener noreferrer" data-autofocus={nhieu ? undefined : true}>
                <ArrowSquareOut aria-hidden="true" />
                Mở tab mới
              </a>
            </Button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}

function Than({ t }: { t: TepXem }) {
  const [loi, setLoi] = useState(false)
  const pdfTat = !/^(image|video)\//.test(t.loai) && navigator.pdfViewerEnabled === false
  if (loi || pdfTat)
    return (
      <p role="alert" className="m-0 px-4 text-center text-[14px] leading-[20px] text-muted-foreground">
        {pdfTat ? 'Trình duyệt này không xem được PDF tại đây. Bấm “Mở tab mới”.' : 'Không hiện được tệp này. Tải lại trang rồi thử lại, hoặc bấm “Mở tab mới”.'}
      </p>
    )
  if (t.loai.startsWith('image/'))
    // eslint-disable-next-line @next/next/no-img-element -- link ký sẵn của kho, hết hạn sau 1 giờ: không qua next/image
    return <img src={t.url} alt={t.ten} className="max-h-full max-w-full object-contain" onError={() => setLoi(true)} />
  if (t.loai.startsWith('video/'))
    return <video src={t.url} controls playsInline aria-label={t.ten} className="max-h-full max-w-full" onError={() => setLoi(true)} />
  return <iframe src={t.url} title={t.ten} className="size-full border-0" />
}

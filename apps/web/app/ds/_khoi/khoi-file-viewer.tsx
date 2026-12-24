'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { FileViewer, type TepXem } from '@/components/ui/file-viewer'
import { BienThe, KhoiHang } from '../_khung/tam'

/** Demo không PII: ảnh có sẵn trong public/wiki; tệp cuối cố ý hỏng để thấy câu báo. */
const TEPS: TepXem[] = [
  { id: 'a', ten: 'cts20.webp', loai: 'image/webp', url: '/wiki/may/CTS20NG.webp' },
  { id: 'b', ten: 'kich-thuoc.webp', loai: 'image/webp', url: '/wiki/ush10/kich-thuoc.webp' },
  { id: 'c', ten: 'tep-hong.png', loai: 'image/png', url: '/wiki/khong-co.png' },
]

function CacBienThe() {
  const [mo, setMo] = useState<string | null>(null)
  return (
    <BienThe ten="Nhiều tệp" moTa="← / → đổi tệp, vòng lại ở hai đầu. Tệp không hiện được → câu báo + Mở tab mới.">
      <Button variant="outline" aria-haspopup="dialog" onClick={() => setMo('a')}>Xem 3 tệp</Button>
      <FileViewer teps={TEPS} mo={mo} onMo={setMo} />
    </BienThe>
  )
}

/** #file-viewer trần (/ds/tron). Chưa có trong artifact → không có cổng so khớp riêng (ghép Dialog + Button). */
export function KhoiFileViewer() {
  return (
    <section id="file-viewer" className="scroll-mt-6">
      <h2 className="mb-4 [font:var(--text-heading-xs)]">
        <a href="#file-viewer">FileViewer</a>
      </h2>
      <div className="divide-y divide-(--border)">
        <CacBienThe />
      </div>
    </section>
  )
}

/** #file-viewer dạng hàng (/ds). */
export function KhoiFileViewerHang() {
  return (
    <KhoiHang neo="file-viewer">
      <CacBienThe />
    </KhoiHang>
  )
}

'use client'

import { Wallet } from '@phosphor-icons/react/ssr'
import { Badge } from '@/components/ui/badge'
import { MediaCard } from '@/components/ui/media-card'
import { BienThe, KhoiHang } from '../_khung/tam'

/** Demo không PII: ảnh máy và tranh dùng chung với khu Wiki. */
function CacBienThe() {
  return (
    <>
      <BienThe ten="Ảnh sản phẩm" moTa="Ảnh vuông phông studio, phủ kín ô. Có link thì cả thẻ bấm được.">
        <div className="w-52"><MediaCard anh="/wiki/may/CTS20NG.webp" tiLe={1} href="#media-card" tieuDe="Máy lọc nước GE CTS20" moTa="CTS20NG" phu={<Badge variant="soft" color="success">Có hồ sơ</Badge>} /></div>
      </BienThe>
      <BienThe ten="Hình vẽ nét" moTa="Hình HDSD nét đen: nền trắng cố định.">
        <div className="w-52"><MediaCard anh="/wiki/ush10/kich-thuoc.webp" vua="net" href="#media-card" tieuDe="Kích thước" moTa="Đo tủ trước khi chốt" /></div>
      </BienThe>
      <BienThe ten="Tranh phủ kín" moTa="Tranh, ảnh chụp minh hoạ bài viết.">
        <div className="w-52"><MediaCard anh="/wiki/tranh/am-can.webp" href="#media-card" tieuDe="Nước cứng" moTa="Ảnh hưởng tới da, tóc và thiết bị" /></div>
      </BienThe>
      <BienThe ten="Biểu tượng" moTa="Bài chưa có tranh: icon to trên nền xanh nhạt cố định ở cả hai theme.">
        <div className="w-52"><MediaCard vua="contain" tiLe={2} bieuTuong={<Wallet weight="duotone" aria-hidden="true" className="size-14" />} href="#media-card" tieuDe="Hoàn ứng" moTa="Hồ sơ và thời hạn" /></div>
      </BienThe>
      <BienThe ten="Thiếu ảnh, không link" moTa="Ô ảnh giữ nguyên cỡ; thẻ tĩnh, không đổi khi rê.">
        <div className="w-52"><MediaCard vua="contain" tiLe={1} tieuDe="SPK45" moTa="Chưa có hồ sơ" /></div>
      </BienThe>
    </>
  )
}

export function KhoiMediaCard() {
  return (
    <section id="media-card" className="scroll-mt-6">
      <h2 className="mb-4 [font:var(--text-heading-xs)]"><a href="#media-card">MediaCard</a></h2>
      <div className="divide-y divide-(--border)"><CacBienThe /></div>
    </section>
  )
}
export function KhoiMediaCardHang() {
  return <KhoiHang neo="media-card"><CacBienThe /></KhoiHang>
}

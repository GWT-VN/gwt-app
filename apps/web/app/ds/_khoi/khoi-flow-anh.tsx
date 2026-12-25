import { FlowAnh, FlowAnhBuoc } from '@/components/ui/flow-anh'
import { BienThe, KhoiHang } from '../_khung/tam'

/* Demo dùng chung cho /ds/tron và /ds. FlowAnh chưa có trên artifact. */
const buoc = (anh: string | undefined, ten: string, thay: string) => (
  <FlowAnhBuoc anh={anh}>
    <span className="ds-text-sm block font-semibold">{ten}</span>
    <span className="ds-text-xs block text-muted-foreground">{thay}</span>
  </FlowAnhBuoc>
)
const HE = (
  <FlowAnh aria-label="Đường nước hệ 30A">
    {buoc('/thiet-bi/tien-loc.webp', 'Tiền lọc', 'Thay bộ lọc · 1 năm/lần')}
    {buoc('/thiet-bi/loc-30a.webp', 'Lọc trung tâm', 'Thay lõi lọc · 5 năm/lần')}
    {buoc('/thiet-bi/mem-30a.webp', 'Làm mềm', 'Thay lõi lọc · 7 năm/lần')}
  </FlowAnh>
)
const THIEU = (
  <FlowAnh aria-label="Đường nước, thiếu ảnh">
    {buoc('/thiet-bi/loi-pac.webp', 'Lọc PAC', 'Thay lõi PAC · 3-6 tháng/lần')}
    {buoc(undefined, 'Thiết bị khác', 'Chưa có lịch thay')}
  </FlowAnh>
)

export function KhoiFlowAnh() {
  return (
    <section id="flow-anh" className="scroll-mt-6">
      <h2 className="mb-4 [font:var(--text-heading-xs)]">
        <a href="#flow-anh">FlowAnh</a>
      </h2>
      <div className="flex max-w-[1000px] flex-col gap-6">
        {HE}
        <div className="max-w-90">{THIEU}</div>
      </div>
    </section>
  )
}

export function KhoiFlowAnhHang() {
  return (
    <KhoiHang neo="flow-anh">
      <BienThe ten="Ngang" moTa="Khung rộng từ 440. Mỗi bước một thẻ có ảnh, trái sang phải theo thứ tự.">{HE}</BienThe>
      <BienThe ten="Dọc · thiếu ảnh" moTa="Khung hẹp thì xếp dọc. Bước chưa có ảnh vẫn giữ chỗ.">
        <div className="max-w-90">{THIEU}</div>
      </BienThe>
    </KhoiHang>
  )
}

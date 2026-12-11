import { Meter } from '@/components/ui/meter'
import { khongVien } from '@/components/ui/feedback-styles'
import { BienThe, KhoiHang } from '../_khung/tam'

/* Demo dùng chung cho KhoiMeter (/ds/tron) và KhoiMeterHang (/ds) — dữ liệu demo. Artifact chưa có Meter (học Kumo). */

const PHAN_TRAM = <Meter nhan="Dung lượng tệp đính kèm" value={64} />
const TUY_CHU = <Meter nhan="Bảo hành máy" value={8} max={12} giaTri="còn 4 tháng" />
const SAP_HET = <Meter nhan="Bảo hành máy" value={10} max={12} giaTri="còn 2 tháng" color="warning" />
const HET = <Meter nhan="Bảo hành máy" value={12} max={12} giaTri="Hết bảo hành" color="danger" />
const AN_CHU = <Meter nhan="Hạn mức công nợ" value={45} anGiaTri />

/** #meter — cột tối đa 480, các thanh cách 16. */
export function KhoiMeter() {
  return (
    <section id="meter" className="scroll-mt-6">
      <h2 className="mb-4 [font:var(--text-heading-xs)]">
        <a href="#meter">Meter</a>
      </h2>
      <div className={`${khongVien} flex max-w-[480px] flex-col gap-4`}>
        {PHAN_TRAM}
        {TUY_CHU}
        {SAP_HET}
        {HET}
        {AN_CHU}
      </div>
    </section>
  )
}

/** #meter dạng hàng cho /ds. */
export function KhoiMeterHang() {
  return (
    <KhoiHang neo="meter">
      <BienThe ten="Phần trăm" moTa="Mặc định. Một giá trị trong khoảng đã biết, chữ bên phải là %.">
        <div className="max-w-[480px]">{PHAN_TRAM}</div>
      </BienThe>
      <BienThe ten="Chữ tuỳ chỉnh" moTa={'giaTri thay %, vd "còn 4 tháng" hay "750 / 1.000".'}>
        <div className="max-w-[480px]">{TUY_CHU}</div>
      </BienThe>
      <BienThe ten="Màu" moTa="Bên gọi chọn màu theo nghĩa: warning khi sắp hết, danger khi đã hết.">
        <div className="flex max-w-[480px] flex-col gap-4">
          {SAP_HET}
          {HET}
        </div>
      </BienThe>
      <BienThe ten="Ẩn giá trị" moTa="anGiaTri ẩn chữ; trình đọc màn hình vẫn đọc giá trị.">
        <div className="max-w-[480px]">{AN_CHU}</div>
      </BienThe>
    </KhoiHang>
  )
}

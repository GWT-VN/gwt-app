/**
 * THỰC NHẬN theo kênh bán: bán một máy qua kênh đó thì GWT còn lại bao nhiêu. Hàm THUẦN, không đụng DB.
 *
 * ⚠️ Repo này CÔNG KHAI → file này chỉ có CÔNG THỨC. Giá, % giảm, tỷ lệ phí, hoa hồng nằm ở Google Sheet
 * "GWT Sales Tracking", tab GIA_THUC_NHAN. Đừng chép số thật vào code, test hay commit.
 *
 * Một công thức dùng cho mọi kênh, khác nhau ở tham số:
 *  · Facebook, GWT bán      → mọi tham số = 0 (nhận đúng giá sau giảm)
 *  · Facebook, đối tác bán  → chỉ có `hoaHong`
 *  · Shopee, GWT bán        → `phiSan` + `phiMoiDon`
 *  · Shopee, đối tác bán    → đủ cả ba
 *
 * Thử VAT đổi mức (vd 8% → 10%): `giaGiuConLai(giaBan, thamSo, 0.08, 0.1, voucher)` ra giá bán mới để
 * tiền còn lại của GWT không đổi.
 */
import { chuanVat, tachVat } from './_calc'

/** Tỷ lệ là PHÂN SỐ: 0.05 = 5%. */
export type ThamSoKenh = {
  /** Tổng phí sàn tính theo giá bán (phí cố định + phí giao dịch). */
  phiSan: number
  /** Phí cố định mỗi đơn, đồng. */
  phiMoiDon: number
  /** Hoa hồng đối tác, chưa gồm VAT; tính trên số KHÁCH TRẢ (giá bán − voucher của sàn). */
  hoaHong: number
}

/**
 * Tiền GWT nhận về. `giaBan` = giá sau giảm, đã gồm VAT. VAT trên hoa hồng tính là chi phí.
 * Voucher của sàn do sàn chịu nên không trừ vào tiền nhận, chỉ làm hoa hồng nhỏ đi.
 * CHƯA trừ VAT bán ra phải nộp, xem `conLaiSauVat`.
 */
export function thucNhan(giaBan: number, k: ThamSoKenh, vat: number, voucher = 0): number {
  const hoaHongGomVat = k.hoaHong * (1 + (chuanVat(vat) ?? 0))
  return Math.round(giaBan * (1 - k.phiSan) - k.phiMoiDon - hoaHongGomVat * (giaBan - voucher))
}

/** Thực nhận trừ tiếp VAT bán ra nằm trong giá: số để so sánh khi thuế suất đổi. */
export function conLaiSauVat(giaBan: number, k: ThamSoKenh, vat: number, voucher = 0): number {
  return thucNhan(giaBan, k, vat, voucher) - tachVat(giaBan, vat).vat
}

/**
 * Giá bán mới để `conLaiSauVat` giữ nguyên khi VAT đổi từ `vatCu` sang `vatMoi` (phí, hoa hồng, voucher không đổi).
 * `null` = phí + hoa hồng + VAT ăn hết giá bán, không giá nào bù được.
 */
export function giaGiuConLai(
  giaBan: number, k: ThamSoKenh, vatCu: number, vatMoi: number, voucher = 0
): number | null {
  // Tiền còn lại là hàm bậc nhất của giá: giá × conLaiMoiDong − phần không phụ thuộc giá.
  const tinh = (vat: number) => {
    const v = chuanVat(vat) ?? 0
    const hh = k.hoaHong * (1 + v)
    return { conLaiMoiDong: 1 - k.phiSan - hh - v / (1 + v), coDinh: hh * voucher - k.phiMoiDon }
  }
  const cu = tinh(vatCu)
  const moi = tinh(vatMoi)
  if (moi.conLaiMoiDong <= 0) return null
  return Math.round((giaBan * cu.conLaiMoiDong + cu.coDinh - moi.coDinh) / moi.conLaiMoiDong)
}

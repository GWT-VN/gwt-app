import { describe, it, expect } from 'vitest'
import { conLaiSauVat, giaGiuConLai, thucNhan, type ThamSoKenh } from './_thuc-nhan'

// SỐ GIẢ, tròn cho dễ nhẩm. Repo công khai: đừng thay bằng giá, phí hay hoa hồng thật.
const KHONG_PHI: ThamSoKenh = { phiSan: 0, phiMoiDon: 0, hoaHong: 0 }
const DU_PHI: ThamSoKenh = { phiSan: 0.1, phiMoiDon: 50_000, hoaHong: 0.2 }

describe('thucNhan', () => {
  it('bán thẳng, không phí: nhận đúng giá bán', () => {
    expect(thucNhan(10_000_000, KHONG_PHI, 0.1)).toBe(10_000_000)
  })
  it('trừ phí sàn theo giá bán, phí mỗi đơn, hoa hồng kèm VAT theo số khách trả', () => {
    // 10tr − 1tr − 50k − 20% × 1,1 × (10tr − 1tr voucher)
    expect(thucNhan(10_000_000, DU_PHI, 0.1, 1_000_000)).toBe(6_970_000)
  })
  it('voucher của sàn không trừ vào tiền shop khi không có hoa hồng', () => {
    const p = { ...DU_PHI, hoaHong: 0 }
    expect(thucNhan(10_000_000, p, 0.1, 1_000_000)).toBe(thucNhan(10_000_000, p, 0.1))
  })
  it('VAT gõ 10 hay 0.1 đều ra một số', () => {
    expect(thucNhan(10_000_000, DU_PHI, 10)).toBe(thucNhan(10_000_000, DU_PHI, 0.1))
  })
})

describe('conLaiSauVat', () => {
  it('trừ tiếp VAT bán ra nằm trong giá', () => {
    expect(conLaiSauVat(11_000_000, KHONG_PHI, 0.1)).toBe(10_000_000)
  })
})

describe('giaGiuConLai', () => {
  it('không phí: giá tăng đúng theo tỷ lệ VAT', () => {
    expect(giaGiuConLai(10_800_000, KHONG_PHI, 0.08, 0.1)).toBe(11_000_000)
  })
  it('đủ phí, hoa hồng, voucher: giá mới giữ nguyên tiền còn lại (sai số làm tròn ≤ 2đ)', () => {
    const moi = giaGiuConLai(10_000_000, DU_PHI, 0.08, 0.1, 1_000_000)!
    expect(moi).toBeGreaterThan(10_000_000)
    const lech = conLaiSauVat(moi, DU_PHI, 0.1, 1_000_000) - conLaiSauVat(10_000_000, DU_PHI, 0.08, 1_000_000)
    expect(Math.abs(lech)).toBeLessThanOrEqual(2)
  })
  it('VAT không đổi thì giá không đổi', () => {
    expect(giaGiuConLai(10_000_000, DU_PHI, 0.1, 0.1, 1_000_000)).toBe(10_000_000)
  })
  it('phí ăn hết giá bán thì không giá nào bù được: trả null', () => {
    expect(giaGiuConLai(10_000_000, { ...DU_PHI, phiSan: 0.95 }, 0.08, 0.1)).toBeNull()
  })
})

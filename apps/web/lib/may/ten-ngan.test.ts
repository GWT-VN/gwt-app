import { describe, expect, it } from 'vitest'
import { maLoiNgan, maMayNgan, tenLoiNgan } from './ten-ngan'

// Tên lấy đúng dạng product_name trên prod (đo 26/11, v_installed_base).
describe('maMayNgan', () => {
  it.each([
    ['Máy lọc nước GE GN610', 'GPUN-4000XEN-G', 'GN610'],
    ['Máy lọc nước GE CTS10 (màu trắng)', 'CTS10NW', 'CTS10'],
    ['Máy lọc nước GE CTS20', 'CTS20NG', 'CTS20'],
    ['Thiết bị tiền lọc GE GTEP-50A01-G', 'GTEP-50A01-G', 'GTEP-50A01-G'],
    ['Máy lạ không theo mẫu', 'X1', 'X1'],
    [null, null, ''],
  ])('%s → %s', (product_name, internal_code, mong) => {
    expect(maMayNgan({ product_name, internal_code })).toBe(mong)
  })
})

// Tên lấy đúng dạng danh mục loại lỗi (customer_care.issue_codes, đo 30/11 trên MD local).
describe('tenLoiNgan — bỏ tiền tố máy trong ô bảng', () => {
  it.each([
    ['CTS20: rò nước dưới đáy máy (đổ mồ hôi lạnh)', 'Rò nước dưới đáy máy (đổ mồ hôi lạnh)'],
    ['CTD50: báo lỗi E4 / không nhận bình 2L', 'Báo lỗi E4 / không nhận bình 2L'],
    ['GTUN-8600HP-G: báo lỗi E5 – bất thường gia nhiệt', 'Báo lỗi E5 – bất thường gia nhiệt'],
    ['POE: main / màn hình đơ, sọc, không cảm ứng', 'Main / màn hình đơ, sọc, không cảm ứng'],
    ['Máy để bàn: bốc khói', 'Bốc khói'],
    ['Máy để bàn: báo lỗi E1 / E3 / E7, đun nóng liên tục', 'Báo lỗi E1 / E3 / E7, đun nóng liên tục'],
    // Không tiền tố → giữ nguyên.
    ['Hỏng bơm', 'Hỏng bơm'],
    ['Chưa phân loại', 'Chưa phân loại'],
    // Dấu hai chấm trong câu, không phải mã / nhóm máy → giữ nguyên.
    ['Chất lượng nước: chỉ tiêu vượt chuẩn', 'Chất lượng nước: chỉ tiêu vượt chuẩn'],
    ['Rò rỉ nước (máy khác, chưa rõ vị trí): xem tại chỗ', 'Rò rỉ nước (máy khác, chưa rõ vị trí): xem tại chỗ'],
    // Mã lỗi / chỉ tiêu / linh kiện — không phải mẫu máy → giữ nguyên.
    ['E4: không nhận bình', 'E4: không nhận bình'],
    ['TDS: vượt 50 ppm', 'TDS: vượt 50 ppm'],
    ['Bộ nguồn: chết hẳn', 'Bộ nguồn: chết hẳn'],
    ['Thiết bị tiền lọc: nghẹt', 'Thiết bị tiền lọc: nghẹt'],
    // Mẫu máy khác cùng khuôn → bỏ.
    ['CTS10: rò nước khay', 'Rò nước khay'],
    ['USH10: kêu to', 'Kêu to'],
  ])('%s → %s', (vao, ra) => {
    expect(tenLoiNgan(vao)).toBe(ra)
  })
})

it('maLoiNgan: chữ sau "GE" trong tên lõi; không khớp → mã lõi (CEO 08/12 thẻ lõi)', () => {
  expect(maLoiNgan({ filter_name: 'Bộ lọc GE PCF cho máy CTS20', filter_code: 'LX-PCF-005-G' })).toBe('PCF')
  expect(maLoiNgan({ filter_name: 'Lõi lọc thiết bị làm mềm nước trung tâm GE GTEC-15A01', filter_code: 'GTEC-15A01-LOI' })).toBe('GTEC-15A01')
  expect(maLoiNgan({ filter_name: null, filter_code: 'L1' })).toBe('L1')
})

import { describe, expect, it } from 'vitest'
import { cotBaoTri, cotLapMay, cotLoiTheoMay, cotLoiTheoThang, mayHayLoi, nhanThang, type CaDash } from './dashboard'

const ca = (p: Partial<CaDash>): CaDash => ({
  ticket_code: 'T1', loi_code: 'L1', loi_ten: 'Rò van', nhom: 'RO-RI-NUOC', nhom_ten: 'Rò rỉ nước',
  internal_code: 'GN610', may: 'S1', ngay_bao: '2026-11-02', thang: '2026-11', install_date: null, state: 'Open',
  trang_thai: 'dang_xu_ly', ...p,
})

describe('dashboard Tổng quan', () => {
  const ds = [
    ca({ ticket_code: 'T1' }),
    ca({ ticket_code: 'T2', trang_thai: 'da_xu_ly', thang: '2026-12' }),
    ca({ ticket_code: 'T3', loi_code: 'L2', loi_ten: 'Áp yếu', nhom: 'MAIN' }),
    ca({ ticket_code: 'T4', internal_code: 'WH30A', loi_code: 'L2', loi_ten: 'Áp yếu', nhom: 'MAIN' }),
    ca({ ticket_code: 'T5', nhom: 'KHONG-PHAI-LOI' }), // không phải lỗi → không đếm
  ]

  it('lỗi theo máy: đếm ticket theo nhóm chính, nhiều trước', () => {
    expect(cotLoiTheoMay(ds)).toEqual([
      { sku: 'GN610', MAIN: 1, 'RO-RI-NUOC': 2, 'CHAT-LUONG-NUOC': 0, APP: 0 },
      { sku: 'WH30A', MAIN: 1, 'RO-RI-NUOC': 0, 'CHAT-LUONG-NUOC': 0, APP: 0 },
    ])
  })

  it('ticket lỗi mỗi tháng: đủ mọi tháng kể cả tháng trống', () => {
    expect(cotLoiTheoThang(ds, ['2026-10', '2026-11', '2026-12'])).toEqual([
      { thang: '2026-10', MAIN: 0, 'RO-RI-NUOC': 0, 'CHAT-LUONG-NUOC': 0, APP: 0 },
      { thang: '2026-11', MAIN: 2, 'RO-RI-NUOC': 1, 'CHAT-LUONG-NUOC': 0, APP: 0 },
      { thang: '2026-12', MAIN: 0, 'RO-RI-NUOC': 1, 'CHAT-LUONG-NUOC': 0, APP: 0 },
    ])
  })

  it('máy hay lỗi: lỗi nhiều nhất + hướng chuẩn + đã xử lý + 3 ghi chú mới nhất', () => {
    const dm = [{ code: 'L1', huong_xu_ly: ' Thay van áp ', huong_duyet: false }, { code: 'L2', huong_xu_ly: null }]
    const gc = [
      { ticket_code: 'T1', xu_ly: 'cũ', ngay: '2026-11-01' },
      { ticket_code: 'T2', xu_ly: 'mới', ngay: '2026-12-01' },
      { ticket_code: 'T3', xu_ly: 'lỗi khác', ngay: '2026-12-02' },
      { ticket_code: 'T1', xu_ly: '  ', ngay: '2026-12-03' },
    ]
    const [gn, wh] = mayHayLoi(ds, dm, gc)
    expect(gn).toEqual({
      sku: 'GN610', tongTicket: 3, loiCode: 'L1', loiTen: 'Rò van', lan: 2,
      huong: 'Thay van áp', huongDuyet: false, daXuLy: 1, ghiChu: ['mới', 'cũ'],
    })
    expect(wh).toMatchObject({ sku: 'WH30A', loiCode: 'L2', lan: 1, huong: null, huongDuyet: false, daXuLy: 0, ghiChu: [] })
  })

  it('bảo trì theo tháng hẹn: đã làm · quá hạn · chưa tới', () => {
    const luot = [
      { due_date: '2026-11-03', completed_at: '2026-11-04', tinh_trang: 'đã xong' },
      { due_date: '2026-11-20', completed_at: null, tinh_trang: 'QUÁ HẠN' },
      { due_date: '2026-12-20', completed_at: null, tinh_trang: 'sắp đến hạn (≤30 ngày)' },
      { due_date: null, completed_at: null, tinh_trang: null },
    ]
    expect(cotBaoTri(luot, ['2026-11', '2026-12'])).toEqual([
      { thang: '2026-11', daLam: 1, quaHan: 1, chuaToi: 0 },
      { thang: '2026-12', daLam: 0, quaHan: 0, chuaToi: 1 },
    ])
  })

  it('máy lắp mới theo tháng, bỏ máy chưa có ngày lắp', () => {
    expect(cotLapMay([{ install_date: '2026-11-03' }, { install_date: '2026-11-30' }, { install_date: null }], ['2026-11', '2026-12']))
      .toEqual([{ thang: '2026-11', so: 2 }, { thang: '2026-12', so: 0 }])
  })

  it('nhãn tháng ngắn', () => expect(nhanThang('2026-03')).toBe('T3/26'))
})

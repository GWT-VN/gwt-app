import { describe, expect, it } from 'vitest'
import { buocTicket } from './quyTrinhTicket'

const tt = (x: ReturnType<typeof buocTicket>) => x.map((b) => `${b.nhan}:${b.trangThai}`)

describe('buocTicket', () => {
  it('mới mở, chưa giao → đang ở bước Giao người', () => {
    expect(tt(buocTicket({ nhom: 'Open', nguoi: null, ngayBao: '01/12', soLan: 1 }))).toEqual([
      'Tiếp nhận:xong', 'Giao người:dang', 'Xử lý:cho', 'Đóng:cho',
    ])
  })
  it('đã giao, đang mở → đang Xử lý, kèm số lần lỗi và tên người', () => {
    const b = buocTicket({ nhom: 'Open', nguoi: 'Lan', ngayBao: '01/12', soLan: 2 })
    expect(tt(b)).toEqual(['Tiếp nhận:xong', 'Giao người:xong', 'Xử lý:dang', 'Đóng:cho'])
    expect(b[1].moTa).toBe('Lan')
    expect(b[2].moTa).toBe('2 lần lỗi')
  })
  it('đã xong → mọi bước xong', () => {
    expect(tt(buocTicket({ nhom: 'Done', nguoi: 'Lan', ngayBao: null, soLan: 1 }))).toEqual([
      'Tiếp nhận:xong', 'Giao người:xong', 'Xử lý:xong', 'Đã xong:xong',
    ])
  })
  it('huỷ khi chưa giao → giao + xử lý bỏ qua, cuối là Đã huỷ', () => {
    expect(tt(buocTicket({ nhom: 'Cancel', nguoi: null, ngayBao: null, soLan: 1 }))).toEqual([
      'Tiếp nhận:xong', 'Giao người:tat', 'Xử lý:tat', 'Đã huỷ:xong',
    ])
  })
})

import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { boNgoac, boTuNgoac, hard, norm, sd } from './chuan-hoa'
import { ganKhoaDong, khoaDong } from './khoa-dong'
import type { DongTho } from './nexia'

describe('chuẩn hoá chữ', () => {
  it('norm: bỏ dấu, đ thành d; sd: bỏ dấu, giữ đ; hard: chỉ chữ và số', () => {
    expect(norm('  CÔNG TY   Ví Dụ Đông Á ')).toBe('cong ty vi du dong a')
    expect(sd('Chếch 25mm (màu đen )')).toBe('chech 25mm (mau đen )')
    expect(hard('Chếch 25mm (màu đen )')).toBe('chech25mmmauen')
    expect([norm(null), sd(undefined), norm(12.5)]).toEqual(['', '', '12.5'])
  })
  it('bỏ ngoặc: từng cặp / từ dấu mở tới hết', () => {
    expect(boNgoac('vòi (hồng) xịn (2nd)')).toBe('vòi  xịn')
    expect(boTuNgoac('cút 25mm (màu đen')).toBe('cút 25mm')
  })
})

const dong = (rowOrder: number, tenHang: string, thanhTien: number): DongTho => ({
  rowOrder, raw: [],
  truong: { kyHieu: 'C26', soHd: '1', ngayLap: null, mccqt: '', tenBan: '', mstBan: '', tenMua: '', mstMua: '', tenHang, dvt: '', soLuong: null, donGia: null, thueSuat: '', thanhTien, tienThue: 0, tongThanhToan: null, trangThai: '', tinhChat: '' },
})

describe('khoá dòng hoá đơn', () => {
  it('trùng giá trị sha1 của node:crypto (408 dòng cũ đang mang khoá này)', async () => {
    expect(await khoaDong('vao', 'C26', '1', 'a', 2, 0)).toBe(createHash('sha1').update('vao|C26|1|a|2|0', 'utf8').digest('hex'))
    expect(await khoaDong('vao', 'C26', ' 487', 'Má giòn', 87000)).toBe(await khoaDong('vao', 'C26', '487', 'MÁ GIÒN ', 87000.4, 0))
    expect(await khoaDong('ra', 'C26', '487', 'Má giòn', 87000)).not.toBe(await khoaDong('vao', 'C26', '487', 'Má giòn', 87000))
  })
  it('món gọi nhiều lần trong một hoá đơn → mỗi dòng một khoá, chạy lại vẫn vậy', async () => {
    const ds = [dong(1, 'Trà đá', 5000), dong(2, 'Cơm', 40000), dong(3, 'Trà đá', 5000), dong(4, 'Trà đá', 5000)]
    const k = await ganKhoaDong(ds, 'vao')
    expect(new Set(k).size).toBe(4)
    expect(k[2]).toBe(await khoaDong('vao', 'C26', '1', 'Trà đá', 5000, 1))
    expect(await ganKhoaDong(ds, 'vao')).toEqual(k)
  })
})

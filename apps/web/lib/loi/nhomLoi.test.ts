import { describe, expect, it } from 'vitest'
import { lamSachNhom, lyDoChanBo, maNhomTuTen, MAU_KHONG_KHOP, NHOM_HE_THONG } from './nhomLoi'

describe('maNhomTuTen', () => {
  it('bỏ dấu, in hoa, gạch nối giữa các chữ', () => {
    expect(maNhomTuTen('Rò rỉ nước')).toBe('RO-RI-NUOC')
    expect(maNhomTuTen('  Điện / bơm  ')).toBe('DIEN-BOM')
    expect(maNhomTuTen('App & Wifi 2.0')).toBe('APP-WIFI-2-0')
  })
  it('cắt còn tối đa 40 ký tự, không để gạch cuối', () => {
    const m = maNhomTuTen('a'.repeat(39) + ' b')
    expect(m.length).toBeLessThanOrEqual(40)
    expect(m.endsWith('-')).toBe(false)
  })
})

describe('lamSachNhom', () => {
  it('nhóm mới: mã tự sinh từ tên, mô tả trống thành null, thứ tự mặc định 100', () => {
    expect(lamSachNhom({ ten: ' Lỗi điện ', mo_ta: '  ' })).toEqual({ ok: true, row: { code: 'LOI-DIEN', ten: 'Lỗi điện', mo_ta: null, thu_tu: 100 } })
  })
  it('sửa nhóm: giữ đúng mã đang có (không sinh lại từ tên mới)', () => {
    const r = lamSachNhom({ code: 'MAIN', ten: 'Main (phần cứng)', mo_ta: 'điện, bơm', thu_tu: '1' })
    expect(r).toEqual({ ok: true, row: { code: 'MAIN', ten: 'Main (phần cứng)', mo_ta: 'điện, bơm', thu_tu: 1 } })
  })
  it('chặn tên trống, tên không ra được mã, tên/mô tả quá dài, thứ tự lạ', () => {
    expect(lamSachNhom({ ten: '   ' }).ok).toBe(false)
    expect(lamSachNhom({ ten: '!!!' }).ok).toBe(false)
    expect(lamSachNhom({ ten: 'x'.repeat(121) }).ok).toBe(false)
    expect(lamSachNhom({ ten: 'Main', mo_ta: 'x'.repeat(501) }).ok).toBe(false)
    expect(lamSachNhom({ ten: 'Main', thu_tu: 'abc' }).ok).toBe(false)
    expect(lamSachNhom({ ten: 'Main', thu_tu: -1 }).ok).toBe(false)
  })
  it('mã gửi lên sai dạng → chặn (không tin client)', () => {
    expect(lamSachNhom({ code: 'drop table', ten: 'Main' }).ok).toBe(false)
  })
})

describe('lyDoChanBo — xoá / ngừng dùng nhóm', () => {
  it('nhóm hệ thống "Không phải lỗi" không xoá / ngừng được', () => {
    expect(lyDoChanBo(NHOM_HE_THONG, 0, 0)).toMatch(/hệ thống/)
  })
  it('còn mã lỗi thuộc nhóm → bắt chuyển trước', () => {
    expect(lyDoChanBo('MAIN', 3, 0)).toMatch(/3 mã lỗi/)
  })
  it('còn ticket gán tay vào nhóm (cách cũ) → chặn', () => {
    expect(lyDoChanBo('MAIN', 0, 2)).toMatch(/2 ticket/)
  })
  it('không còn gì trỏ tới → cho phép', () => {
    expect(lyDoChanBo('LOI-DIEN', 0, 0)).toBeNull()
  })
})

describe('MAU_KHONG_KHOP', () => {
  it('không khớp chuỗi có chữ (cách nhận diện cũ bằng regex bỏ qua nhóm tạo mới)', () => {
    expect(new RegExp(MAU_KHONG_KHOP).test('máy rò nước ')).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { chungTuEton, coTon, khoTu, tenKho } from './nhan'

describe('chungTuEton', () => {
  it('lấy mã chứng từ từ eton_key', () => expect(chungTuEton('eton:SOGWTN6GGYPSN|CTD50NG|SO_PACKED|1')).toBe('SOGWTN6GGYPSN'))
  it('id Discord số → null', () => expect(chungTuEton('1484056527173062737')).toBeNull())
  it('kiemke → null', () => expect(chungTuEton('kiemke:abc-123')).toBeNull())
  it('null → null', () => expect(chungTuEton(null)).toBeNull())
})

describe('ba kho', () => {
  it('khoTu nhận NX, HCM, KG; lạ hoặc trống → NX', () => expect(['KG', 'HCM', 'NX', 'XX', undefined].map(khoTu)).toEqual(['KG', 'HCM', 'NX', 'NX', 'NX']))
  it('tên kho Kim Giang', () => expect(tenKho('KG')).toBe('Kho Kim Giang'))
  it('Tồn kho chỉ mở cho kho đã có số đếm làm gốc: Kim Giang; NX và HCM ẩn tới khi kiểm kê (CEO 24/12)', () => expect(['NX', 'HCM', 'KG'].filter(coTon)).toEqual(['KG']))
})

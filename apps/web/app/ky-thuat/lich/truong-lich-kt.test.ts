import { expect, test } from 'vitest'
import type { LichKyThuatRow } from '@/app/actions'
import { apLoc, docTatCa } from '@/bang/locTruong'
import { docDang, DU_LIEU_LICH_KT, linkNgayDanhSach, TRUONG_LICH_KT } from './truong-lich-kt'

const r = (id: string, x: Partial<LichKyThuatRow>) => ({ id, ngay: '2026-11-24', ky_thuat_id: null, tinh: null, trang_thai: 'hen', viec: [], ...x }) as LichKyThuatRow
const rows = [
  r('a', { ky_thuat_id: 'k1', tinh: ' Hà Nội ', viec: [{ loai_viec: 'bao_tri' }, { loai_viec: 'thu_tien' }] as never }),
  r('b', { tinh: 'Hà Tĩnh', trang_thai: 'xong', ngay: '2026-11-30' }),
]
const loc = (q: string) => apLoc(rows, docTatCa(new URLSearchParams(q), TRUONG_LICH_KT), DU_LIEU_LICH_KT).map((x) => x.id)

test('URL cũ `kt` / `tinh` / `loai` một giá trị vẫn lọc như trước (tỉnh của CHUYẾN, có ít nhất một việc loại đó)', () => {
  expect(loc('kt=k1')).toEqual(['a'])
  expect(loc('tinh=Hà Nội')).toEqual(['a'])
  expect(loc('loai=thu_tien')).toEqual(['a'])
  expect(loc('kt=trong~')).toEqual(['b'])
  expect(loc('tt=xong')).toEqual(['b'])
  expect(loc('ngay=khoang~2026-11-29..2026-11-30')).toEqual(['b'])
})

test('dạng xem đọc tham số `dang`, URL cũ `view=board|calendar` vẫn vào đúng dạng; link ngày về Danh sách', () => {
  // Mặc định = Điều phối (CEO 16/12); URL có tham số riêng của Danh sách (bookmark cũ) vẫn vào Danh sách.
  expect(docDang(undefined, undefined)).toBe('dieu-phoi')
  expect(docDang(undefined, undefined, true)).toBe('danh-sach')
  expect(docDang('danh-sach', undefined)).toBe('danh-sach')
  expect(docDang(undefined, 'board')).toBe('dieu-phoi')
  expect(docDang(undefined, 'calendar')).toBe('lich-thang')
  // `view` cũng là tham số tab cố định của bảng (vd view=hen) → vẫn là Danh sách.
  expect(docDang(undefined, 'hen')).toBe('danh-sach')
  expect(new URLSearchParams(linkNgayDanhSach('2026-11-24', { kt: 'k1' }).split('?')[1]).get('ngay')).toBe('khoang~2026-11-24..2026-11-24')
  expect(new URLSearchParams(linkNgayDanhSach('2026-11-24').split('?')[1]).get('dang')).toBe('danh-sach')
})

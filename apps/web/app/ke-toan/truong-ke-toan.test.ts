import { expect, test } from 'vitest'
import { TAB_DONG, mucChac, tenKy } from './truong-ke-toan'

type D = { missing_in_last_upload: boolean; code: string | null; edited_at: string | null; engine_conf: string | null }
// Đúng luật accounting.can_xem trong DB: thiếu mã, hoặc máy chưa chắc mà chưa ai động vào; dòng không còn trong tệp thì thôi.
const canXem = (x: D) => !x.missing_in_last_upload && (!x.code || (!x.edited_at && !['cao', 'trung binh'].includes(x.engine_conf ?? '')))

test('tab "Cần xem" lọc đúng các dòng DB đếm là cần xem', () => {
  const muc = TAB_DONG[1].loc.replace('muc=', '').split(',')
  for (const missing_in_last_upload of [true, false]) for (const code of [null, 'cp.vc']) for (const edited_at of [null, '2026-09-01'])
    for (const engine_conf of ['cao', 'trung binh', 'can review', 'can gan tay', 'khong ro', null]) {
      const x = { missing_in_last_upload, code, edited_at, engine_conf }
      expect(muc.includes(mucChac(x)), JSON.stringify(x)).toBe(canXem(x))
    }
})
test('tên kỳ', () => expect(tenKy('2026-09')).toBe('Tháng 9/2026'))

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ngayVNHomNay } from './loi/ngayTicket'

const GOC = join(__dirname, '..')

it('ngày hôm nay lấy giờ Việt Nam: 01:00 sáng 24/12 ở VN = 18:00 UTC 23/12', () => {
  expect(ngayVNHomNay(new Date('2026-12-23T18:00:00Z'))).toBe('2026-12-24')
})

/** Ngày / tháng cắt thẳng từ `new Date()`, hoặc qua hàm `iso` tự viết trong file có lấy `new Date()` làm mốc hôm nay. */
const layTheoUtc = (s: string) =>
  /new Date\(\)\.toISOString\(\)\.slice\(0, ?(7|10)\)/.test(s) ||
  (/const iso = \(d: Date\) => d\.toISOString\(\)\.slice\(0, ?10\)/.test(s) && /= new Date\(\)/.test(s))

// Trước 7 giờ sáng, `new Date().toISOString()` còn là hôm qua → ngày mặc định ở form lùi một ngày (24/12).
it('không chỗ nào lấy ngày hôm nay theo UTC — dùng ngayVNHomNay()', () => {
  const sai = ['app', 'components', 'lib', 'bang'].flatMap((thu) =>
    readdirSync(join(GOC, thu), { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
      .filter((f) => layTheoUtc(readFileSync(join(GOC, thu, f), 'utf8')))
      .map((f) => `${thu}/${f.replaceAll('\\', '/')}`),
  )
  expect(sai).toEqual([])
})

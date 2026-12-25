import { existsSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'
import { ANH_MAY } from '@/lib/wiki/data/san-pham'
import { anhCatLop, anhMay, MA_CO_ANH } from './anh'

const coTep = (duong?: string) => !!duong && existsSync(path.join(process.cwd(), 'public', duong))

test('anhMay: khớp bộ ảnh Wiki, tệp có thật; mã chưa có ảnh (CTS10 đen) → không mượn ảnh máy khác màu', () => {
  expect([...MA_CO_ANH].sort()).toEqual([...ANH_MAY].sort())
  expect(coTep(anhMay('CTS20NG'))).toBe(true)
  expect(anhMay('CTS10NB')).toBeUndefined()
  expect(anhMay(null)).toBeUndefined()
})

test('anhCatLop: đúng cỡ hệ 15A / 30A; UPF10 theo loại lõi; đời không có ảnh → không có', () => {
  const ds = [['GTEP-50A01-G'], ['GTEF-30A01-G'], ['GTEC-30A01-G'], ['GTEF-15A01-G'], ['GTEC-15A01-G'], ['GTEP-00X00', 'LX-PAC-001-G'], ['GTEP-00X00', 'LX-PP-003-G']] as const
  const anh = ds.map(([ma, loi]) => anhCatLop(ma, loi))
  expect(anh.map((a) => a?.replace(/.*\/|\.webp/g, ''))).toEqual(['tien-loc', 'loc-30a', 'mem-30a', 'loc-15a', 'mem-15a', 'loi-pac', 'loi-pp'])
  expect(anh.every(coTep)).toBe(true)
  expect(anhCatLop('GTEC-20A01')).toBeUndefined()
  expect(anhCatLop('GTEP-00X00')).toBeUndefined()
})

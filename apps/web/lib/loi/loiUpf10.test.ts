import { expect, test } from 'vitest'
import { dieuKienLoiUpf10 } from './loiUpf10'

test('hệ ECO: bộ UPF10 thứ nhất giữ lõi PAC, bộ thứ hai giữ lõi PP — mỗi hệ một nhịp riêng', () => {
  expect(
    dieuKienLoiUpf10([
      { serial: 'B2', parent_serial: 'HE-B' },
      { serial: 'A1', parent_serial: 'HE-A' },
      { serial: 'B1', parent_serial: 'HE-B' },
      { serial: 'A2', parent_serial: 'HE-A' },
    ]),
  ).toEqual(['serial.not.in.("A1","B1"),filter_code.neq.LX-PP-003-G', 'serial.not.in.("A2","B2"),filter_code.neq.LX-PAC-001-G'])
})

test('UPF10 bán lẻ hoặc hệ mới có một bộ: không biết lắp lõi nào → không bỏ dòng nào', () => {
  expect(dieuKienLoiUpf10([{ serial: 'L1', parent_serial: null }, { serial: 'L2', parent_serial: null }, { serial: 'C1', parent_serial: 'HE-C' }])).toEqual([])
})

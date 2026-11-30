import { describe, expect, test } from 'vitest'
import { mauBadge } from './mau'
import { mucTrangThai, TT_CU, trangThaiHieuLuc, type OptionTT } from './trang-thai'

const o = (id: string, nhan: string, nhom: OptionTT['nhom'], macDinh = false, an = false): OptionTT => ({
  id, nhan, mau: 'gray', nhom, macDinh, nguongNgay: null, an,
})

describe('trangThaiHieuLuc (Ruling 2, bản JS)', () => {
  test('trangThaiHieuLuc: option lệch nhóm state → mặc định của nhóm state', () => {
    const ds = [o('a', 'Chờ khách', 'Open'), o('d', 'Đã sửa xong', 'Done', true), o('m', 'Mới tiếp nhận', 'Open', true)]
    expect(trangThaiHieuLuc('Done', 'a', ds).nhan).toBe('Đã sửa xong')
    expect(trangThaiHieuLuc('Open', 'a', ds).nhan).toBe('Chờ khách')
    expect(trangThaiHieuLuc('Open', null, ds).nhan).toBe('Mới tiếp nhận')
  })
  test('mặc định đã ẩn không được chọn làm mặc định; option đã lưu dù ẩn vẫn hiện', () => {
    const ds = [o('x', 'Cũ', 'Open', true, true), o('m', 'Mới', 'Open', true), o('h', 'Ẩn', 'Open', false, true)]
    expect(trangThaiHieuLuc('Open', null, ds).id).toBe('m')
    expect(trangThaiHieuLuc('Open', 'h', ds).id).toBe('h')
  })
  test('nhóm không có option nào → trạng thái cũ của nhóm (không vỡ)', () => {
    expect(trangThaiHieuLuc('Cancel', null, []).nhan).toBe('Đã huỷ')
  })
})

describe('mucTrangThai', () => {
  test('bỏ option ẩn, giữ thứ tự, nhãn nhóm Open/Done/Cancel, màu qua mauBadge', () => {
    const ds = [o('m', 'Mới', 'Open', true), o('h', 'Ẩn', 'Open', false, true), o('d', 'Xong', 'Done', true)]
    expect(mucTrangThai(ds)).toEqual([
      { gt: 'm', nhan: 'Mới', color: mauBadge('gray'), nhom: 'Đang mở' },
      { gt: 'd', nhan: 'Xong', color: mauBadge('gray'), nhom: 'Đã xong' },
    ])
  })
})

describe('mauBadge', () => {
  test('10 màu Notion đều ra một màu Badge DS; mặc định 3 trạng thái cũ giữ màu như hôm nay', () => {
    for (const m of ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const)
      expect(mauBadge(m)).toBeTruthy()
    expect(TT_CU.map((x) => mauBadge(x.mau))).toEqual(['warning', 'success', 'secondary'])
  })
})

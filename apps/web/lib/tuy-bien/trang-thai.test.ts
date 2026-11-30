import { describe, expect, test } from 'vitest'
import { mauBadge } from './mau'
import { nhanChip } from '@/bang/locTruong'
import { macDinhTao, MUC_TT_CU, mucTrangThai, sapTheoTrangThai, TT_CU, trangThaiHieuLuc, trangThaiKhiTao, tuyChonLocTT, type OptionTT } from './trang-thai'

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

describe('lọc / sắp / tạo theo option (md)', () => {
  const ds = [
    o('m', 'Mới tiếp nhận', 'Open', true), o('k', 'Chờ khách', 'Open'), o('h', 'Cũ', 'Open', false, true),
    o('d', 'Đã sửa xong', 'Done', true), o('c', 'Đã huỷ', 'Cancel', true),
  ]
  test('tuyChonLocTT: tiêu đề nhóm (giá trị = nhóm) rồi option của nhóm; option ẩn chỉ khi đang được lọc', () => {
    expect(tuyChonLocTT(ds).map((x) => [x.giaTri, x.nhan, x.nhom])).toEqual([
      ['Open', 'Đang mở', true], ['m', 'Mới tiếp nhận', false], ['k', 'Chờ khách', false],
      ['Done', 'Đã xong', true], ['d', 'Đã sửa xong', false],
      ['Cancel', 'Đã huỷ', true], ['c', 'Đã huỷ', false],
    ])
    expect(tuyChonLocTT(ds, ['h']).find((x) => x.giaTri === 'h')?.nhan).toBe('Cũ (đã ẩn)')
  })
  test('chip lọc ghi TÊN option (hoặc tên nhóm khi chọn cả nhóm), không ghi id', () => {
    const ten = (g: string) => tuyChonLocTT(ds).find((x) => x.giaTri === g)?.nhan ?? g
    expect(nhanChip({ phep: 'la', giaTri: ['k'] }, 'Trạng thái', ten)).toEqual({ truoc: 'Trạng thái:', giaTri: 'Chờ khách' })
    expect(nhanChip({ phep: 'la', giaTri: ['Done', 'k'] }, 'Trạng thái', ten).giaTri).toBe('Đã xong, Chờ khách')
  })
  test('sapTheoTrangThai: nhóm Open → Done → Cancel rồi thứ tự option; giảm thì ngược; khẩn lên đầu', () => {
    const r = (ticket_code: string, state: 'Open' | 'Done' | 'Cancel', tt: string | null, khan = false) =>
      ({ ticket_code, state, khan, trang_thai: tt ? ds.find((x) => x.id === tt) : undefined })
    const rows = [r('A', 'Cancel', null), r('B', 'Open', 'k'), r('C', 'Done', null), r('D', 'Open', null), r('E', 'Open', 'k', true)]
    expect(sapTheoTrangThai(rows, ds, true).map((x) => x.ticket_code)).toEqual(['E', 'D', 'B', 'C', 'A'])
    expect(sapTheoTrangThai(rows, ds, false, false).map((x) => x.ticket_code)).toEqual(['A', 'C', 'B', 'E', 'D'])
  })
  test('tạo ticket: mặc định = "Mới tiếp nhận"; option không mặc định → phải ghi thêm ticket_extras', () => {
    expect(macDinhTao(ds).nhan).toBe('Mới tiếp nhận')
    expect(trangThaiKhiTao('m', ds)).toEqual({ state: 'Open', ghiThem: null })
    expect(trangThaiKhiTao('k', ds)).toEqual({ state: 'Open', ghiThem: ds[1] })
    expect(trangThaiKhiTao('d', ds)).toEqual({ state: 'Done', ghiThem: null })
  })
  test('MUC_TT_CU (st) giữ nhãn + màu + nhóm menu như trước', () => {
    expect(MUC_TT_CU).toEqual([
      { gt: 'Open', nhan: 'Đang mở', color: 'warning', nhom: 'Đang mở' },
      { gt: 'Done', nhan: 'Đã xong', color: 'success', nhom: 'Đã đóng' },
      { gt: 'Cancel', nhan: 'Đã huỷ', color: 'secondary', nhom: 'Đã đóng' },
    ])
  })
})

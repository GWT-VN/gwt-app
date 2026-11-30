import { describe, expect, test } from 'vitest'
import { mauBadge } from './mau'
import { chipLoc } from '@/bang/locTruong'
import { macDinhTao, mucTaoTicket, MUC_TT_CU, mucTrangThai, sapTheoTrangThai, trangThaiHieuLuc, trangThaiKhiTao, tuyChonLocTT, type OptionTT } from './trang-thai'

const o = (id: string, nhan: string, nhom: OptionTT['nhom'], macDinh = false, an = false): OptionTT => ({
  id, nhan, mau: 'gray', nhom, macDinh, nguongNgay: null, an, khachThay: null, baoKhach: false,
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
      { gt: 'm', nhan: 'Mới', color: 'gray', nhom: 'Đang mở' },
      { gt: 'd', nhan: 'Xong', color: 'gray', nhom: 'Đã xong' },
    ])
  })
  test('option có tên khách thấy → dòng phụ "Khách thấy: …"; không có → không dòng phụ', () => {
    const ds = [{ ...o('l', 'Chờ linh kiện / hãng', 'Open'), khachThay: 'Đang chờ linh kiện' }, o('k', 'Chờ khách', 'Open')]
    expect(mucTrangThai(ds).map((m) => m.phu)).toEqual(['Khách thấy: Đang chờ linh kiện', undefined])
  })
})

describe('mauBadge', () => {
  test('mỗi màu Notion ra đúng màu Badge cùng tên (1:1, không gộp); màu lạ → default', () => {
    for (const m of ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const)
      expect(mauBadge(m)).toBe(m)
    expect(mauBadge('cam' as never)).toBe('default')
  })
})

describe('lọc / sắp / tạo theo option (md)', () => {
  const ds = [
    o('m', 'Mới tiếp nhận', 'Open', true), o('k', 'Chờ khách', 'Open'), o('h', 'Cũ', 'Open', false, true),
    o('d', 'Đã sửa xong', 'Done', true), o('c', 'Đã huỷ', 'Cancel', true),
  ]
  test('tuyChonLocTT: option (màu Badge 1:1) + 3 nhóm 2 tầng (giá trị nhóm = Open|Done|Cancel, con = id option theo thứ tự)', () => {
    const { tuyChon, nhom } = tuyChonLocTT(ds)
    expect(tuyChon.map((x) => [x.giaTri, x.nhan, x.mau])).toEqual([
      ['m', 'Mới tiếp nhận', 'gray'], ['k', 'Chờ khách', 'gray'], ['d', 'Đã sửa xong', 'gray'], ['c', 'Đã huỷ', 'gray'],
    ])
    expect(nhom).toEqual([
      { giaTri: 'Open', nhan: 'Đang mở', con: ['m', 'k'] },
      { giaTri: 'Done', nhan: 'Đã xong', con: ['d'] },
      { giaTri: 'Cancel', nhan: 'Đã huỷ', con: ['c'] },
    ])
    expect(tuyChonLocTT(ds, ['h']).tuyChon.find((x) => x.giaTri === 'h')?.nhan).toBe('Cũ (đã ẩn)')
    expect(tuyChonLocTT(ds, ['h']).nhom[0].con).toEqual(['m', 'k', 'h'])
  })
  test('chip lọc tt=Open / 2 option: chữ chip = "Trạng thái" (CEO 30/11); aria đủ câu bằng TÊN option / nhóm, không id', () => {
    const { tuyChon, nhom } = tuyChonLocTT(ds)
    const ten = (g: string) => tuyChon.find((x) => x.giaTri === g)?.nhan ?? nhom.find((x) => x.giaTri === g)?.nhan ?? g
    expect(chipLoc({ phep: 'la', giaTri: ['Open'] }, 'Trạng thái', ten)).toEqual({ chu: 'Trạng thái', du: 'Trạng thái là Đang mở' })
    expect(chipLoc({ phep: 'la', giaTri: ['k', 'm'] }, 'Trạng thái', ten)).toEqual({ chu: 'Trạng thái', du: 'Trạng thái là Chờ khách, Mới tiếp nhận' })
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

describe('mucTaoTicket — tạo ticket chỉ vào nhóm Open (spec quyết định 8: Done phải qua kiểm xử lý)', () => {
  test('bỏ option nhóm Done / Cancel và option đã ẩn', () => {
    const ds = [o('moi', 'Mới', 'Open'), o('an', 'Ẩn', 'Open', false, true), o('xong', 'Xong', 'Done'), o('huy', 'Huỷ', 'Cancel')]
    expect(mucTaoTicket(ds).map((m) => m.gt)).toEqual(['moi'])
  })
})

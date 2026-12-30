import { describe, expect, it } from 'vitest'
import { docBaoCaoVtp, docSheetKiem, gopKiem } from './tep'

const TEP = 'VTP_bao_cao_ton_kho_partner_29_12_2026_18_07_05.xlsx'
const DAU = ['NO.\n(STT)', null, 'Product code\n(Mã sản phẩm)', 'Partner product code\n(Mã sản phẩm đối tác)', 'Product name\n(Tên sản phẩm) ', 'Product condition\n(Tình trạng)', 'Inventory\n(Tồn kho)', 'Available\n(Khả Dụng)', 'Inventory of base UOM\n(Tồn kho ĐVT cơ bản)']
const vtp = (...dong: unknown[][]) => [[], ['VIETTEL GROUP'], [], DAU, ...dong]

describe('docBaoCaoVtp', () => {
  it('đọc mã, mã đối tác, tên, tồn và giờ xuất trong tên tệp (giờ VN)', () => {
    expect(docBaoCaoVtp(TEP, vtp(['1.0', null, 'CTD50NG', 'F00000341', 'Máy lọc nước GE CTD50', 'NEW', '1,082.0', '82.0', '1'], [2, null, 'MuoiAD', '', 'Muối', 'NEW', 19, 19, 19], [null, null, 'Tổng'])))
      .toEqual({ tep: TEP, xuat_luc: '2026-12-29T18:07:05+07:00', items: [
        { sp: 'CTD50NG', ten: 'Máy lọc nước GE CTD50', ton: 1082 }, { sp: 'MuoiAD', ten: 'Muối', ton: 19 }] })
  })
  it('tệp tải lần hai "(1)" vẫn đọc được giờ; đổi tên mất giờ thì báo cách sửa', () => {
    expect(docBaoCaoVtp(TEP.replace('.xlsx', ' (1).xlsx'), vtp([1, null, 'A', '', 'x', 'NEW', 1])).xuat_luc).toBe('2026-12-29T18:07:05+07:00')
    expect(() => docBaoCaoVtp('ton kho.xlsx', vtp([1, null, 'A', '', 'x', 'NEW', 1]))).toThrow(/Tên tệp/)
  })
  it('không phải báo cáo tồn kho, không có dòng, hoặc số tồn hỏng → báo, không đoán', () => {
    expect(() => docBaoCaoVtp(TEP, [['No.', 'Product code', 'Open (Tồn trước)', 'Close (Tồn sau)'], [1, 'A', 1, 2]])).toThrow(/không phải báo cáo tồn kho/)
    expect(() => docBaoCaoVtp(TEP, vtp())).toThrow(/không có dòng hàng/)
    expect(() => docBaoCaoVtp(TEP, vtp([1, null, 'CTD50NG', '', 'x', 'NEW', 'n/a']))).toThrow(/CTD50NG/)
    expect(() => docBaoCaoVtp(TEP, vtp([1, null, 'A', '', 'x', 'NEW', 1], [null, null, 'CTS20NG', '', 'x', 'NEW', 76]))).toThrow(/CTS20NG.*số thứ tự/)
  })
})

describe('docSheetKiem (tab TONG_HOP của Sheet kiểm kho)', () => {
  const hang = (stt: unknown, ma: unknown, ton: unknown) => [stt, ma, '', 'Tên', 'Cái', ton]
  it('lấy từng mã, giữ số 0, mã chưa đếm = null, bỏ hàng nhóm + hàng tổng', () => {
    expect(docSheetKiem([['KIỂM KHO'], [], [], [], ['STT', 'Mã hàng', 'Mã mới', 'Tên sản phẩm', 'ĐVT', 'Tồn kho'], hang('I', 'MÁY', 12), hang(1, 'CTD50NG', 12), hang(2, 'CTS20NG', ''), hang(3, 'UE3-F8W', 0),
      hang('', 'TỔNG CỘNG', 12), ['', 'Đã đếm nhưng chưa khớp mã (phải = 0)', '', '', '', 4]])).toEqual({ dong: [{ sp: 'CTD50NG', dem: 12 }, { sp: 'CTS20NG', dem: null }, { sp: 'UE3-F8W', dem: 0 }], chuaKhop: 4 })
  })
  it('tệp khác → báo rõ cần Sheet nào', () => expect(() => docSheetKiem([['a']])).toThrow(/Sheet kiểm kho/))
  it('Sheet chưa ai đếm → báo', () => expect(() => docSheetKiem([['STT', 'Mã hàng', '', '', '', 'Tồn kho'], hang(1, 'A', '')])).toThrow(/chưa có số đếm/))
})

it('gopKiem: hai mã kho cùng một mã nội bộ thì cộng, mã không ghép được thì tách riêng', () => {
  expect(gopKiem([{ sp: 'GTEF-15A01-G', dem: 1 }, { sp: 'GTEF-15A02-G', dem: 6 }, { sp: 'PET_Bottle', dem: 42 }],
    [{ sp: 'GTEF-15A01-G', ma: 'GTEF-15A01-G', ten: 'x' }, { sp: 'GTEF-15A02-G', ma: 'GTEF-15A01-G', ten: 'x' }, { sp: 'PET_Bottle', ma: null, ten: null }]))
    .toEqual({ dem: { 'GTEF-15A01-G': 7 }, ten: { 'GTEF-15A01-G': 'x' }, chuaCoMa: [{ sp: 'PET_Bottle', dem: 42 }], thieu: [] })
})

it('gopKiem: mới đếm một trong hai mã kho thì không điền tổng thiếu, nêu mã kho còn lại', () => {
  const ghep = ['A1', 'A2', 'B', 'LA'].map((sp) => ({ sp, ma: sp === 'LA' ? null : sp[0], ten: null }))
  expect(gopKiem([{ sp: 'A1', dem: 1 }, { sp: 'A2', dem: null }, { sp: 'B', dem: null }, { sp: 'LA', dem: null }], ghep))
    .toEqual({ dem: {}, ten: {}, chuaCoMa: [], thieu: [{ ma: 'A', sp: ['A2'] }] })
})

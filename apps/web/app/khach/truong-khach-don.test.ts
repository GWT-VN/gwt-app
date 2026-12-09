import { expect, test } from 'vitest'
import { dieuKienKhachDon } from './truong-khach-don'
import { dieuKienKenh } from './kenh/truong-kenh'

// Hai hàm lọc thuần mà listToFix / soatKenhKhach (app/actions.ts) dùng — dời từ hai file truy vấn chép tạm (09/12).
test('Khách cần dọn: "là" = thiếu BẤT KỲ mục; "không là" = không thiếu mục nào; tỉnh qua chon()', () => {
  expect(dieuKienKhachDon({ truong: 'thieu', phep: 'la', giaTri: ['sdt', 'dia_chi'] }))
    .toEqual(['needs_phone.is.true,address.is.null'])
  expect(dieuKienKhachDon({ truong: 'thieu', phep: 'khong-la', giaTri: ['sdt'] })).toEqual(['needs_phone.not.is.true'])
  expect(dieuKienKhachDon({ truong: 'thieu', phep: 'la', giaTri: ['la-gi'] })).toEqual([])
  expect(dieuKienKhachDon({ truong: 'tinh', phep: 'la', giaTri: ['Hà Nội'] })).toEqual(['province.in.("Hà Nội")'])
})

test('Soát kênh: channel_id là số → trống/có giá trị chỉ xét null', () => {
  expect(dieuKienKenh({ truong: 'kenh', phep: 'trong', giaTri: [] })).toEqual(['channel_id.is.null'])
  expect(dieuKienKenh({ truong: 'kenh', phep: 'co', giaTri: [] })).toEqual(['channel_id.not.is.null'])
  expect(dieuKienKenh({ truong: 'kenh', phep: 'la', giaTri: ['3'] })).toEqual(['channel_id.in.("3")'])
  expect(dieuKienKenh({ truong: 'la-gi', phep: 'la', giaTri: ['x'] })).toEqual([])
})

import { describe, expect, it } from 'vitest'
import { antoanChoOr, boDau, chuanHoaTuKhoa, locMucChon, mauDauTu, sapXepHopLe, soSanh, xepTheoTen } from './timkiem'

describe('soSanh', () => {
  it('trống luôn xuống cuối dù tăng hay giảm; chuỗi theo tiếng Việt; số theo trị', () => {
    const ds = [{ v: null }, { v: 'b' }, { v: 'Ă' }, { v: 'a' }] as { v: string | null }[]
    expect([...ds].sort(soSanh((r) => r.v, true)).map((r) => r.v)).toEqual(['a', 'Ă', 'b', null])
    expect([...ds].sort(soSanh((r) => r.v, false)).map((r) => r.v)).toEqual(['b', 'Ă', 'a', null])
    expect([{ n: 2 }, { n: 10 }].sort(soSanh((r) => r.n, true)).map((r) => r.n)).toEqual([2, 10])
  })
})

describe('boDau', () => {
  it('bỏ dấu tiếng Việt và về chữ thường', () => {
    expect(boDau('Nguyễn Thị Hương')).toBe('nguyen thi huong')
    expect(boDau('Hưng Yên')).toBe('hung yen')
  })

  it('chữ đ phải thành d — NFD không tách được U+0111', () => {
    expect(boDau('Đoàn Văn Đức')).toBe('doan van duc')
    expect(boDau('đ')).toBe('d')
  })

  it('chuỗi đã không dấu thì giữ nguyên', () => {
    expect(boDau('nguyen van a')).toBe('nguyen van a')
  })

  it('chuỗi rỗng và khoảng trắng', () => {
    expect(boDau('')).toBe('')
    expect(boDau('  ')).toBe('  ')
  })
})

describe('chuanHoaTuKhoa', () => {
  it('bỏ dấu, cắt khoảng trắng thừa hai đầu', () => {
    expect(chuanHoaTuKhoa('  Hương  ')).toBe('huong')
  })

  it('gộp khoảng trắng giữa các từ', () => {
    expect(chuanHoaTuKhoa('Hưng    Yên')).toBe('hung yen')
  })
})

describe('sapXepHopLe — chốt chặn injection', () => {
  const CHO_PHEP = ['install_date', 'serial', 'customer_name'] as const
  const MAC_DINH = { cot: 'install_date', tang: false }
  const ROI_VE_MAC_DINH = { ...MAC_DINH, macDinh: true }

  it('cột hợp lệ thì dùng', () => {
    expect(sapXepHopLe('serial', 'asc', CHO_PHEP, MAC_DINH))
      .toEqual({ cot: 'serial', tang: true, macDinh: false })
  })

  it('cột LẠ bị bỏ qua, rơi về mặc định', () => {
    expect(sapXepHopLe('mat_khau', 'asc', CHO_PHEP, MAC_DINH)).toEqual(ROI_VE_MAC_DINH)
  })

  it('chuỗi tấn công cũng rơi về mặc định', () => {
    expect(sapXepHopLe('id; drop table cs_customers', 'asc', CHO_PHEP, MAC_DINH))
      .toEqual(ROI_VE_MAC_DINH)
  })

  it('thiếu tham số thì dùng mặc định', () => {
    expect(sapXepHopLe(undefined, undefined, CHO_PHEP, MAC_DINH)).toEqual(ROI_VE_MAC_DINH)
  })

  it('chiều chỉ nhận asc/desc, khác đi coi như desc', () => {
    expect(sapXepHopLe('serial', 'lung tung', CHO_PHEP, MAC_DINH))
      .toEqual({ cot: 'serial', tang: false, macDinh: false })
  })
})

describe('sapXepHopLe — cờ macDinh quyết định có hiện nút "bỏ sắp xếp" hay không', () => {
  const CHO_PHEP = ['install_date', 'serial'] as const
  const MAC_DINH = { cot: 'install_date', tang: false }

  it('bấm ĐÚNG về thứ tự gốc thì tính là mặc định, không cần nút bỏ', () => {
    // Bấm vòng quanh rồi quay lại install_date giảm dần = y hệt lúc chưa đụng gì.
    // Nếu chỉ xét "URL có ?cot= hay không" thì ca này ra macDinh=false, nút bỏ hiện
    // ra nhưng bấm vào không thấy gì đổi -> người dùng tưởng nút hỏng.
    expect(sapXepHopLe('install_date', 'desc', CHO_PHEP, MAC_DINH).macDinh).toBe(true)
  })

  it('đúng cột mặc định nhưng NGƯỢC chiều thì KHÔNG phải mặc định', () => {
    expect(sapXepHopLe('install_date', 'asc', CHO_PHEP, MAC_DINH).macDinh).toBe(false)
  })

  it('cột khác thì không phải mặc định', () => {
    expect(sapXepHopLe('serial', 'asc', CHO_PHEP, MAC_DINH).macDinh).toBe(false)
  })

  it('cột lạ bị loại -> về mặc định, KHÔNG hiện nút bỏ', () => {
    expect(sapXepHopLe('mat_khau', 'asc', CHO_PHEP, MAC_DINH).macDinh).toBe(true)
  })
})

describe('antoanChoOr — chốt chặn phá cú pháp .or() của PostgREST', () => {
  it('bỏ ký tự phá cú pháp .or() của PostgREST', () => {
    expect(antoanChoOr('a,b(c)%d')).toBe('a b c d')
  })

  it('gộp khoảng trắng phát sinh sau khi bỏ ký tự, cắt hai đầu', () => {
    expect(antoanChoOr('  a,,b((c))  ')).toBe('a b c')
  })

  it('chuỗi không có ký tự nguy hiểm thì giữ nguyên', () => {
    expect(antoanChoOr('huong')).toBe('huong')
  })

  it('chuỗi rỗng vẫn trả về rỗng', () => {
    expect(antoanChoOr('')).toBe('')
  })
})

describe('mauDauTu — khớp theo đầu từ, hết nhiễu Phương/Thương', () => {
  // Postgres không có trong test nên mô phỏng: \m (mốc đầu từ của Postgres) tương
  // đương \b đứng trước ký tự chữ trong JS. Đủ để chốt Ý ĐỊNH của mẫu regex;
  // hành vi thật trên PostgREST đã đo riêng trên DB (41 dòng -> 20 dòng).
  const khop = (kw: string, ten: string) =>
    new RegExp(mauDauTu(kw).replace(/^\\m/, '\\b'), 'i').test(ten)

  it('sinh đúng mẫu có mốc đầu từ', () => {
    expect(mauDauTu('huong')).toBe('\\mhuong')
  })

  it('ăn tên có ĐÚNG chữ Hương', () => {
    expect(khop('huong', 'nguyen thi huong')).toBe(true)
    expect(khop('huong', 'huong giang')).toBe(true)
    expect(khop('huong', 'vu huong tra my')).toBe(true)
  })

  it('KHÔNG ăn Phương / Phượng / Thương / Thường — 21 dòng sai của cách cũ', () => {
    expect(khop('huong', 'chi minh phuong')).toBe(false)
    expect(khop('huong', 'chi phuong anh')).toBe(false)
    expect(khop('huong', 'chi thuong')).toBe(false)
    expect(khop('huong', 'nguyen hai thuong')).toBe(false)
    expect(khop('huong', 'cong ty co phan dau tu thuong mai va san xuat xanh xanh')).toBe(false)
  })

  it('vẫn gõ được một phần tên — mốc chỉ ràng buộc chỗ bắt đầu', () => {
    expect(khop('le thi', 'chi le thi thu huong - ocean park')).toBe(true)
    expect(khop('huon', 'nguyen thi huong')).toBe(true)     // gõ dở tới đâu lọc tới đó
  })

  it('thoát ký tự regex — gõ "[" phải ra mẫu HỢP LỆ, không làm PostgREST trả 400', () => {
    expect(mauDauTu('a[b')).toBe('\\ma\\[b')
    for (const xau of ['[', 'a(b', 'a+b', 'a|b', 'a.b', 'a\\b', '?', '{2,']) {
      expect(() => new RegExp(mauDauTu(xau).replace(/^\\m/, '\\b'))).not.toThrow()
    }
  })

  it('dấu chấm là chữ THẬT chứ không phải ký tự đại diện', () => {
    expect(khop('a.b', 'axb')).toBe(false)
    expect(khop('a.b', 'a.b')).toBe(true)
  })
})

describe('locMucChon', () => {
  const TINH = [
    { gt: '01', nhan: 'Hà Nội' },
    { gt: '02', nhan: 'Hồ Chí Minh' },
    { gt: '03', nhan: 'Đà Nẵng', phu: 'miền Trung' },
    { gt: '10', nhan: 'Bạc Liêu' },
  ]

  it('khớp không dấu ở cả hai đầu: "ha noi" ra "Hà Nội"', () => {
    expect(locMucChon(TINH, 'ha noi', 30)).toEqual({ ds: [TINH[0]], tong: 1 })
    expect(locMucChon(TINH, 'HÀ NỘI', 30).ds).toEqual([TINH[0]])
  })

  it('khớp theo mã: "01" ra mã 01', () => {
    expect(locMucChon(TINH, '01', 30).ds).toEqual([TINH[0]])
  })

  it('khớp theo phu, và "đ" gõ thành "d"', () => {
    expect(locMucChon(TINH, 'mien trung', 30).ds).toEqual([TINH[2]])
    expect(locMucChon(TINH, 'da nang', 30).ds).toEqual([TINH[2]])
  })

  it('từ khoá rỗng/khoảng trắng → cả danh sách', () => {
    expect(locMucChon(TINH, '  ', 30)).toEqual({ ds: TINH, tong: 4 })
  })

  it('toiDa cắt danh sách, tong = số mục khớp trước khi cắt', () => {
    expect(locMucChon(TINH, '', 2)).toEqual({ ds: TINH.slice(0, 2), tong: 4 })
    expect(locMucChon(TINH, '0', 1)).toEqual({ ds: [TINH[0]], tong: 4 })
  })

  it('không khớp gì → rỗng, tong 0', () => {
    expect(locMucChon(TINH, 'zzz', 30)).toEqual({ ds: [], tong: 0 })
  })
})

it('xepTheoTen: đúng tên lên đầu, "ha anh" không để "Anh Hà" đứng trước "Hà Anh"', () => {
  const ds = ['Anh Hà', 'Anh Hải', 'Chị Hà Anh', 'Hà Anh', 'Hà Anh Tuấn', 'Hà Ánh']
  expect(xepTheoTen(ds, 'ha anh', (x) => x)).toEqual(['Hà Anh', 'Hà Ánh', 'Hà Anh Tuấn', 'Chị Hà Anh', 'Anh Hà', 'Anh Hải'])
})

import { describe, expect, test } from 'vitest'
import { lanMoiTruoc, lyDoChuaDong, mocCuaLan, mocGop, viecMo, type MocLoi } from './moc'

const m = (id: string, lan: number, kieu: MocLoi['kieu'], luc: string, xongLuc: string | null = null): MocLoi => ({
  id,
  lan,
  reportId: `r${lan}`,
  kieu,
  vai: kieu === 'khach_bao' || kieu === 'gop_khach' ? 'khach' : 'cskh',
  nguoi: null,
  noiDung: id,
  luc,
  xongLuc,
})

describe('dòng thời gian lần lỗi', () => {
  test('lần mới → cũ (5→1)', () => {
    expect(lanMoiTruoc([1, 3, 2, 5, 4].map((so) => ({ id: `r${so}`, so }))).map((l) => l.so)).toEqual([5, 4, 3, 2, 1])
  })

  test('mốc trong một lần cũ → mới; Việc tiếp chưa xong không vào dòng, xong thì xếp theo giờ xong', () => {
    const moc = [
      m('xu-ly', 2, 'xu_ly', '2026-11-13T09:40:00+07:00'),
      m('khach', 2, 'khach_bao', '2026-11-13T09:15:00+07:00'),
      m('viec-mo', 2, 'viec', '2026-11-13T09:00:00+07:00'),
      m('viec-xong', 2, 'viec', '2026-11-13T08:00:00+07:00', '2026-11-13T10:00:00+07:00'),
      m('lan-khac', 1, 'xu_ly', '2026-11-13T09:20:00+07:00'),
    ]
    expect(mocCuaLan(moc, 2).map((x) => x.id)).toEqual(['khach', 'xu-ly', 'viec-xong'])
    expect(viecMo(moc).map((x) => x.id)).toEqual(['viec-mo'])
  })

  test('dữ liệu cũ (customer_said / handling) → 2 mốc gộp; ô trống / chỉ khoảng trắng → không mốc', () => {
    const r = { id: 'r1', report_no: 1, reported_on: '2026-06-02', created_at: '2026-06-03T02:00:00Z', customer_said: 'Chảy chậm', handling: 'Thay lõi' }
    const g = mocGop(r)
    expect(g.map((x) => [x.kieu, x.vai, x.noiDung, x.luc, x.lan, x.reportId])).toEqual([
      ['gop_khach', 'khach', 'Chảy chậm', '2026-06-02', 1, 'r1'],
      ['gop_xu_ly', 'cskh', 'Thay lõi', '2026-06-02', 1, 'r1'],
    ])
    expect(mocGop({ ...r, customer_said: '  ', handling: null }).length).toBe(0)
    // Không ngày khách báo → ngày tạo lần lỗi.
    expect(mocGop({ ...r, reported_on: null, handling: null })[0].luc).toBe('2026-06-03T02:00:00Z')
    // Hai mốc gộp cùng ngày: khách báo đứng trước xử lý.
    expect(mocCuaLan(g, 1).map((x) => x.kieu)).toEqual(['gop_khach', 'gop_xu_ly'])
  })

  test('luật đóng: mỗi lần cần ≥ 1 mốc của CSKH/KT (gộp cũ tính, Việc tiếp chưa xong không tính)', () => {
    const lan = [1, 2].map((so) => ({ id: `r${so}`, so }))
    expect(lyDoChuaDong(lan, [m('a', 1, 'gop_xu_ly', '2026-01-01'), m('b', 2, 'khach_bao', '2026-01-02')])).toBe('Lần 2 chưa có mốc xử lý của CSKH/KT.')
    expect(lyDoChuaDong(lan, [m('a', 1, 'xu_ly', '2026-01-01'), m('c', 2, 'viec', '2026-01-02')])).toBe('Lần 2 chưa có mốc xử lý của CSKH/KT.')
    expect(lyDoChuaDong(lan, [m('a', 1, 'xu_ly', '2026-01-01'), m('c', 2, 'viec', '2026-01-02', '2026-01-03')])).toBeNull()
  })

  test('luật đóng khớp MD: lần "không lỗi" không cần xử lý; ticket 0 lần → chưa đóng được', () => {
    const lan = [{ id: 'r1', so: 1, status: 'da_xu_ly' as const }, { id: 'r2', so: 2, status: 'khong_loi' as const }]
    expect(lyDoChuaDong(lan, [m('a', 1, 'xu_ly', '2026-01-01'), m('b', 2, 'khach_bao', '2026-01-02')])).toBeNull()
    expect(lyDoChuaDong([], [])).toBe('Chưa có lần lỗi nào ghi xử lý.')
  })
})

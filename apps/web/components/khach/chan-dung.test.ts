import { describe, expect, it } from 'vitest'
import { tinhChanDung, tuoi, type DauVaoCD, type LoiCD, type MayCD, type OCD } from './chan-dung'
import type { DoNuoc } from '@/lib/nuoc'

const HOM_NAY = '2026-12-03'
const may = (p: Partial<MayCD> = {}): MayCD => ({
  serial: 'S1', product_name: 'Máy lọc nước GE GN610', internal_code: 'GN610', warranty_activated: true, warranty_full_end: null,
  install_date: '2025-06-01', ...p,
})
const loi = (p: Partial<LoiCD>): LoiCD => ({
  serial: 'S1', product_name: 'Máy lọc nước GE GN610', internal_code: 'GN610', filter_code: 'L1', filter_name: 'Lõi PP',
  han_som: '2026-11-01', han_muon: '2026-11-01', tinh_trang: 'còn hạn', ...p,
})
const RONG: DauVaoCD = {
  khach: { sdt: '0900000001', tinh: null, maSales: null },
  kenh: null, may: [], tickets: [], dongLoi: [], baoTri: [], lienHe: [],
  them: { loi: [], sales: null, taoLuc: null },
}
const tinh = (p: Partial<DauVaoCD> = {}) => tinhChanDung({ ...RONG, ...p }, HOM_NAY)
const o = (ds: OCD[], id: string) => ds.find((x) => x.id === id)!
const chu = (x: OCD) => (x.dong ?? []).map((d) => d.chu)

describe('tinhChanDung', () => {
  it('thứ tự ô = lưới kín 3 cột và 2 cột: 2+1 · 1+1+1 · 1+1+1 · 1+2', () => {
    const ds = tinh()
    expect(ds.map((x) => x.id)).toEqual(['khach-la-ai', 'can-chu-y', 'giai-doan', 'may', 'loi-loc', 'mua-hang', 'bao-tri', 'lien-he', 'co-hoi', 've-khach'])
    expect(ds.reduce((n, x) => n + (x.rong ?? 1), 0) % 6).toBe(0)
  })

  it('ca rỗng (không máy, không ticket): mỗi ô câu trống, không số 0', () => {
    const ds = tinh()
    expect(ds.every((x) => !x.so)).toBe(true)
    expect(o(ds, 'may').trong).toBe('Chưa có máy')
    expect(chu(o(ds, 'may'))).toEqual([])
    expect(chu(o(ds, 'can-chu-y'))).toEqual([])
    expect(o(ds, 'loi-loc').trong).toBe('Chưa có lịch thay lõi')
    expect(o(ds, 'mua-hang').trong).toBe('Chưa nối mã Sales')
    expect(chu(o(ds, 'co-hoi'))).toEqual([])
    expect(o(ds, 'giai-doan').chip).toEqual({ nhan: 'Đang sales', color: 'discovery' })
    expect(chu(o(ds, 'khach-la-ai'))).toEqual(['Khách Sales · Cá nhân'])
  })

  it('1. Khách là ai: CSKH · DN · tỉnh · kênh tự nhận · khách từ = min(đơn đầu, ngày lắp, ngày tạo)', () => {
    const ds = tinh({
      khach: { sdt: '1', tinh: 'Hà Nội', maSales: 'KH1', cty: { ten: 'Cty A', mst: '01', daiDien: null, chucVu: null } },
      kenh: { ten: 'Online · Facebook', tuDong: true },
      may: [may({ install_date: '2025-06-01' })],
      them: { loi: [], sales: { soDon: 1, soDonQua: 0, donDau: '2025-03-10', donCuoi: '2025-03-10' }, taoLuc: '2025-08-01T03:00:00Z' },
    })
    expect(chu(o(ds, 'khach-la-ai'))).toEqual(['Khách CSKH · Doanh nghiệp · Cty A', 'Hà Nội', 'Kênh Online · Facebook · tự nhận', 'Khách từ 03/2025'])
  })

  it('2. Giai đoạn: Mới mua (≤ 90 ngày) · Còn BH · Hết BH · Ngủ (> 12 tháng) + N ngày chưa liên hệ', () => {
    expect(o(tinh({ may: [may({ install_date: '2026-10-01' })] }), 'giai-doan').chip?.nhan).toBe('Mới mua')
    const conBh = tinh({ may: [may()], tickets: [{ ticket_code: 'T1', state: 'Done', created_at: '2026-11-23T02:00:00Z' }] })
    expect(o(conBh, 'giai-doan').chip?.nhan).toBe('Còn BH')
    expect(chu(o(conBh, 'giai-doan'))).toEqual(['10 ngày chưa liên hệ'])
    expect(o(tinh({ may: [may({ warranty_full_end: '2026-06-01' })], tickets: [{ ticket_code: 'T1', state: 'Done', created_at: '2026-11-23T02:00:00Z' }] }), 'giai-doan').chip?.nhan).toBe('Hết BH')
    const ngu = tinh({ may: [may({ install_date: '2024-01-01' })] })
    expect(o(ngu, 'giai-doan').chip?.nhan).toBe('Ngủ')
  })

  it('3. Máy: số đang dùng (bỏ máy đã dời), danh mục, máy cũ nhất + tuổi, chưa kích hoạt / chờ serial', () => {
    const ds = tinh({
      may: [
        may({ category_l2: 'Âm tủ', install_date: '2023-10-01' }),
        may({ serial: 'S2', category_l2: 'Để bàn', warranty_activated: false, cho_serial: true, install_date: '2026-11-30' }),
        may({ serial: 'S3', status: 'moved' }),
      ],
    })
    const m = o(ds, 'may')
    expect(m.so).toEqual({ nhan: 'Đang dùng', giaTri: 2, donVi: 'máy' })
    expect(chu(m)).toEqual(['Âm tủ · Để bàn', 'Cũ nhất GN610 · 3 năm 2 tháng', '1 máy chưa kích hoạt BH', '1 máy chờ serial'])
  })

  it('4. Cần chú ý: ticket mở + tuổi cũ nhất · lỗi lặp · bảo trì quá hạn · BH hết ≤ 60 ngày · thiếu SĐT', () => {
    const dong = (ma: string, state: 'Open' | 'Done' | 'Cancel' = 'Done') => ({
      ticket_code: ma, state, serial: 'S1', internal_code: 'GN610', product_name: null, loi_code: 'E1', loi_ten: 'Áp yếu', ngay: '2026-11-01',
    })
    const ds = tinh({
      khach: { sdt: null, tinh: null, maSales: null },
      may: [may({ warranty_full_end: '2026-12-23' })],
      tickets: [
        { ticket_code: 'T1', state: 'Open', created_at: '2026-11-28T02:00:00Z' },
        { ticket_code: 'T2', state: 'Open', created_at: '2026-12-01T02:00:00Z' },
      ],
      dongLoi: [dong('T1'), dong('T2'), dong('T3', 'Cancel')],
      baoTri: [{ lan: 1, ngay: '2026-11-20', xong: null, boMay: 'GN610' }],
    })
    expect(chu(o(ds, 'can-chu-y'))).toEqual([
      '2 ticket đang mở · cũ nhất 5 ngày',
      'Lỗi lặp: Áp yếu · GN610 (2 lần)',
      '1 lượt bảo trì quá hạn',
      'BH GN610 hết sau 20 ngày',
      'Thiếu số điện thoại',
    ])
  })

  it('5. Lõi lọc: lõi quá hạn / sắp hạn (sớm trước), lõi còn hạn không kể; null = chưa đọc được', () => {
    const ds = tinh({
      may: [may()],
      them: {
        loi: [
          loi({ filter_code: 'L4', filter_name: 'Màng RO', han_som: '2026-12-20', han_muon: '2027-01-10', tinh_trang: 'sắp đến hạn (≤30 ngày)' }),
          loi({ tinh_trang: 'QUÁ HẠN' }),
          loi({ filter_code: 'L5', han_som: '2027-05-01', tinh_trang: 'còn hạn' }),
        ],
        sales: null,
        taoLuc: null,
      },
    })
    const l = o(ds, 'loi-loc')
    expect(l.so?.giaTri).toBe(2)
    expect(chu(l)).toEqual(['Lõi PP · GN610 · quá hạn từ 01/11/26', 'Màng RO · GN610 · hạn 20/12/26–10/01/27'])
    expect(o(ds, 'co-hoi').dong?.[0].chu).toBe('Thay 2 lõi tới hạn')
    expect(chu(o(tinh({ them: { loi: [loi({})], sales: null, taoLuc: null } }), 'loi-loc'))).toEqual(['Mọi lõi còn hạn (1 lõi)'])
    expect(o(tinh({ them: { loi: null, sales: null, taoLuc: null } }), 'loi-loc').trong).toBe('Chưa đọc được lịch lõi')
  })

  it('6. Mua hàng: số đơn · đơn đầu · gần nhất · đơn quà; tổng chi "chưa có dữ liệu"', () => {
    const ds = tinh({ khach: { sdt: '1', tinh: null, maSales: 'KH1' }, them: { loi: [], sales: { soDon: 3, soDonQua: 1, donDau: '2025-03-10', donCuoi: '2026-11-01' }, taoLuc: null } })
    const m = o(ds, 'mua-hang')
    expect(m.so).toEqual({ nhan: 'Số đơn', giaTri: 3, donVi: 'đơn' })
    expect(chu(m)).toEqual(['Đơn đầu 10/03/25', 'Đơn gần nhất 01/11/26', '1 đơn quà tặng', 'Tổng chi: chưa có dữ liệu'])
    expect(o(tinh({ khach: { sdt: '1', tinh: null, maSales: 'KH1' } }), 'mua-hang').trong).toBe('Chưa có đơn Sales')
  })

  it('7. Bảo trì: đã làm / tổng · kỳ tới · gói', () => {
    const ds = tinh({
      baoTri: [
        { lan: 1, ngay: '2026-08-01', xong: '2026-08-02T03:00:00Z', boMay: 'GN610' },
        { lan: 2, ngay: '2026-12-12', xong: null, boMay: 'GN610' },
        { lan: 3, ngay: '2027-06-01', xong: null, boMay: 'GN610' },
      ],
    })
    expect(chu(o(ds, 'bao-tri'))).toEqual(['Đã làm 1/3 lượt', 'Kỳ tới 12/12/26 · còn 9 ngày', 'Gói: GN610'])
  })

  it('7b. Bảo trì: dòng nước = lần đo GẦN NHẤT có số (bỏ lượt không đo, bỏ chỉ số trống)', () => {
    const nuoc = (x: Partial<DoNuoc>): DoNuoc => ({
      tds_truoc: null, tds_sau: null, ph_truoc: null, ph_sau: null, do_cung_truoc: null, do_cung_sau: null, clo_truoc: null, clo_sau: null,
      ket_qua_ghi_chu: null, ...x,
    })
    const ds = tinh({
      baoTri: [
        { lan: 1, ngay: '2026-03-01', xong: '2026-03-02', boMay: 'WH30A', doNuoc: nuoc({ tds_truoc: 400, tds_sau: 20 }) },
        { lan: 2, ngay: '2026-06-01', xong: '2026-06-03', boMay: 'WH30A', doNuoc: nuoc({ tds_truoc: 320, tds_sau: 15, ph_sau: 7.2 }) },
        { lan: 3, ngay: '2026-09-01', xong: '2026-09-02', boMay: 'WH30A', doNuoc: nuoc({}) },
      ],
    })
    expect(chu(o(ds, 'bao-tri')).at(-1)).toBe('Nước đo 03/06/26 · TDS 320 → 15 · pH — → 7,2')
    expect(chu(o(tinh({ baoTri: [{ lan: 1, ngay: '2026-03-01', xong: '2026-03-02', boMay: null }] }), 'bao-tri'))).toEqual(['Đã làm 1/1 lượt'])
  })

  it('8. Liên hệ: người chính + vai trò · Zalo · ghi chú nguyên văn · người khác · đại diện DN', () => {
    const ds = tinh({
      khach: { sdt: '1', tinh: null, maSales: null, cty: { ten: 'Cty A', mst: null, daiDien: 'Nguyễn An', chucVu: 'Giám đốc' } },
      lienHe: [
        { ten: 'Chị Hoa', vaiTro: 'Quản lý', chinh: false },
        { ten: 'Anh An', vaiTro: 'Chủ nhà', chinh: true, zalo: true, ghiChu: ' gọi sau 18h ' },
      ],
    })
    expect(chu(o(ds, 'lien-he'))).toEqual(['Anh An · Chủ nhà · liên hệ chính', 'Dùng Zalo', 'gọi sau 18h', '1 người liên hệ khác', 'Đại diện DN: Nguyễn An · Giám đốc'])
  })

  it('9. Cơ hội: bán gói bảo trì cho máy hết / sắp hết BH khi chưa có lượt bảo trì sắp tới', () => {
    const coMay = { may: [may({ warranty_full_end: '2027-01-10' }), may({ serial: 'S2', warranty_full_end: '2026-10-01' }), may({ serial: 'S3', warranty_full_end: '2028-01-01' })] }
    expect(chu(o(tinh(coMay), 'co-hoi'))).toEqual(['Bán gói bảo trì GN610 · BH hết sau 38 ngày', 'Bán gói bảo trì GN610 · BH đã hết 01/10/26'])
    expect(chu(o(tinh({ ...coMay, baoTri: [{ lan: 1, ngay: '2027-01-01', xong: null, boMay: null }] }), 'co-hoi'))).toEqual([])
  })

  it('tuoi: năm + tháng, dưới 1 tháng', () => {
    expect(tuoi('2023-10-01', '2026-12-03')).toBe('3 năm 2 tháng')
    expect(tuoi('2026-11-20', '2026-12-03')).toBe('dưới 1 tháng')
    expect(tuoi('2025-12-03', '2026-12-03')).toBe('1 năm')
  })
})

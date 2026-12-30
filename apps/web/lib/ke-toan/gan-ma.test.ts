import { describe, expect, it } from 'vitest'
import { nhomSpCua, taoEngineDauRa } from './dau-ra'
import { taoEngineDauVao, tkNoCuaTinhChat } from './dau-vao'
import type { Luat, MucCatalog } from './kieu'
import { taoGoiYMaNoiBo } from './ma-noi-bo'

const luat = (kind: Luat['kind'], pattern: string, targetCode: string, origin: Luat['origin'], condition: string | null = null, priority = 0): Luat =>
  ({ kind, pattern, targetCode, condition, priority, origin, active: true })
const catalog: MucCatalog[] = [
  { ma: 'TE25', ten: 'Tê nhựa 25mm', tinhChat: 'Nguyên vật liệu' },
  { ma: 'MAYBAN', ten: 'Máy để bàn', tinhChat: 'Hàng hóa', capHai: 'POU', capBa: 'Countertop' },
  { ma: 'MUOI', ten: 'Muối viên', tinhChat: 'Hàng hóa', capHai: 'POE Filters', capBa: 'Salt' },
]
const kmcp = [{ ma: 'cp.a', ten: 'Chi phí A', tkNoDefault: '6427' }, { ma: 'cp.b', ten: 'Chi phí B', tkNoDefault: '6417' }, { ma: 'cp.muahang', ten: 'Mua hàng', tkNoDefault: '' }]
const vao = (ds: Luat[], thongKe?: Parameters<typeof taoEngineDauVao>[0]['thongKe']) => taoEngineDauVao({ luat: ds, catalog, kmcp, thongKe })

describe('gán mã mua vào', () => {
  it('hàng trong danh mục → mã hàng, TK theo tính chất; có chữ "phí" thì không phải hàng', () => {
    expect(vao([]).phanLoai('X', 'Tê nhựa 25mm', 100)).toMatchObject({ kind: 'goods', code: 'TE25', tkNo: '152', tkCo: '331', vat1331: '1331', conf: 'cao' })
    expect(vao([]).phanLoai('X', 'Phí tê nhựa 25mm', 0)).toMatchObject({ kind: 'unknown', code: '', vat1331: '', conf: 'khong ro' })
  })
  it('thứ tự: luật đặt trên app → chốt tay → luật bên bán → luật từ khoá → học', () => {
    const app = luat('supplier', 'vi du a', 'cp.b', 'app'), ov = luat('supplier', 'vi du a', 'cp.a', 'override_json')
    const ncc = luat('supplier', 'cong ty vi du', 'cp.a', 'rule_excel'), kw = luat('keyword', 'quang cao', 'cp.b', 'rule_excel')
    const hoc = { ncc: { 'cong ty vi du a': 'cp.b' }, prefix: { 'thue may chu thang nay': 'cp.a' } }
    const ten = 'Công ty Ví Dụ A'
    expect(vao([app, ov, ncc, kw], hoc).phanLoai(ten, 'quảng cáo', 0)).toMatchObject({ code: 'cp.b', nguon: 'app_ncc', conf: 'cao' })
    expect(vao([ov, ncc, kw], hoc).phanLoai(ten, 'quảng cáo', 0)).toMatchObject({ code: 'cp.a', nguon: 'override_ncc', tkNo: '6427', codeName: 'Chi phí A' })
    expect(vao([ncc, kw], hoc).phanLoai(ten, 'quảng cáo', 0)).toMatchObject({ code: 'cp.a', nguon: 'rule_ncc' })
    expect(vao([kw], hoc).phanLoai(ten, 'quảng cáo', 0)).toMatchObject({ code: 'cp.b', nguon: 'rule_kw', conf: 'trung binh' })
    expect(vao([], hoc).phanLoai(ten, 'việc khác', 0)).toMatchObject({ code: 'cp.b', nguon: 'hoc_ncc', conf: 'trung binh' })
    expect(vao([], hoc).phanLoai('Bên khác', 'Thuê máy chủ tháng này gói 2', 0)).toMatchObject({ code: 'cp.a', nguon: 'hoc_prefix' })
  })
  it('luật vừa đặt ở v2 (priority âm) thắng mọi luật cũ, mới nhất trước, không phân biệt loại', () => {
    const cu = luat('supplier', 'vi du', 'cp.a', 'app', null, 5), kw = luat('keyword', 'lau nuong', 'cp.b', 'app', null, -1), moi = luat('supplier', 'vi du a', 'cp.muahang', 'app', null, -2)
    expect(vao([cu, kw]).phanLoai('Ví Dụ A', 'Lẩu nướng', 0)).toMatchObject({ code: 'cp.b', nguon: 'app_kw' })
    expect(vao([cu, kw, moi]).phanLoai('Ví Dụ A', 'Lẩu nướng', 0).code).toBe('cp.muahang')
    expect(vao([cu, { ...kw, priority: 1 }]).phanLoai('Ví Dụ A', 'Lẩu nướng', 0).code).toBe('cp.a')
  })
  it('luật hoặc phần học trỏ tới mã hàng → tên, TK của hàng; dịch vụ ngoài danh mục chi phí → TK trống, phải xem lại', () => {
    expect(vao([luat('supplier', 'vi du a', 'TE25', 'app')]).phanLoai('Ví Dụ A', 'việc khác', 0)).toMatchObject({ kind: 'goods', code: 'TE25', tkNo: '152', conf: 'cao' })
    expect(vao([], { ncc: { 'cong ty vi du a': 'MAYBAN' }, prefix: {} }).phanLoai('Công ty Ví Dụ A', 'việc khác', 0)).toMatchObject({ kind: 'goods', code: 'MAYBAN', tkNo: '1561', conf: 'trung binh' })
    expect(vao([luat('supplier', 'vi du a', 'MALA', 'app')]).phanLoai('Ví Dụ A', 'việc khác', 0)).toMatchObject({ code: 'MALA', tkNo: '', conf: 'can review' })
  })
  it('luật tắt thì không dùng; luật có ngoại lệ thì chưa chắc', () => {
    expect(vao([{ ...luat('supplier', 'vi du a', 'cp.a', 'app'), active: false }]).phanLoai('Ví Dụ A', 'x', 0).code).toBe('')
    expect(vao([luat('keyword', 'quang cao', 'cp.b', 'rule_excel', 'trừ tiền cọc')]).phanLoai('Bên khác', 'quảng cáo', 0).conf).toBe('can review')
  })
  it('luật app có điều kiện: kw: tách một bên bán; khong_phai_hang chặn nhận nhầm hàng hoá', () => {
    const tach = vao([luat('supplier', 'van tai vi du', 'cp.b', 'app', 'kw:cho hang'), luat('supplier', 'van tai vi du', 'cp.a', 'app', null, 1)])
    expect([tach.phanLoai('Vận tải Ví Dụ', 'Cước chở hàng', 0).code, tach.phanLoai('Vận tải Ví Dụ', 'Đi lại', 0).code]).toEqual(['cp.b', 'cp.a'])
    expect(vao([]).phanLoai('Nhà hàng Ví Dụ', 'Muối viên', 0).code).toBe('MUOI')
    expect(vao([luat('supplier', 'nha hang vi du', 'cp.a', 'app', 'khong_phai_hang')]).phanLoai('Nhà hàng Ví Dụ', 'Muối viên', 0).code).toBe('cp.a')
  })
  it('mua hàng nhập khẩu vào 156; TK theo tính chất, mặc định 1561', () => {
    expect(vao([luat('supplier', 'vi du a', 'cp.muahang', 'app')]).phanLoai('Ví Dụ A', 'x', 0)).toMatchObject({ kind: 'muahang', tkNo: '156' })
    expect([tkNoCuaTinhChat('Nguyên vật liệu'), tkNoCuaTinhChat('Công cụ dụng cụ'), tkNoCuaTinhChat(null)]).toEqual(['152', '153', '1561'])
  })
})

describe('gán mã bán ra', () => {
  const ra = taoEngineDauRa({ luat: [luat('product_name', 'may đe ban', 'MAYBAN', 'history')], catalog, kenh: [{ mst: 'MST-VI-DU', companyName: 'X', channelL1: 'Đại lý', channelL2: 'Ví Dụ' }] })
  it('mã hàng + nhóm; khách lẻ KHL, Shopee KHSP, công ty theo MST → kênh và đại lý', () => {
    expect(ra.phanLoaiRa('Máy để bàn', '', 'Nguyễn Văn A')).toMatchObject({ code: 'MAYBAN', conf: 'cao', productGroup: 'POU - Countertop', customerCode: 'KHL', channelL1: '' })
    expect(ra.phanLoaiRa('x', '', 'A (shopee)')).toMatchObject({ customerCode: 'KHSP', channelL1: 'Ecom', channelL2: 'Shopee' })
    expect(ra.phanLoaiRa('x', 'MST-VI-DU', 'CÔNG TY X')).toMatchObject({ customerCode: 'MST-VI-DU', channelL1: 'Đại lý', dealerName: 'Ví Dụ' })
  })
  it('nhóm: hệ lọc tổng POE, máy POU, còn lại Others, không có thì trống', () => {
    const c = (capHai: string, capBa = '') => nhomSpCua({ ma: 'M', ten: '', tinhChat: '', capHai, capBa })
    expect([c('POE'), c('POU', 'Undersink'), c('POU', 'Countertop'), c('POU Filters'), c('POE Filters', 'Salt'), nhomSpCua(undefined)]).toEqual(['POE', 'POU - Undersink', 'POU - Countertop', 'Others', 'Others', ''])
  })
  it('gợi ý mã: theo màu, vận chuyển; tên rỗng / lạ thì chờ gán tay', () => {
    const g = taoGoiYMaNoiBo([])
    expect([g('Máy lọc nước GE CTS10 (Trắng)').ma, g('Vòi sen Aromatherapy (Hồng)').ma, g('Dịch vụ vận chuyển').ma, g('').conf, g('abc xyz').conf]).toEqual(['CTS10NW', 'GEUS-00X06', 'DVVC', 'trong', 'can gan tay'])
  })
})

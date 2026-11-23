import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docFileHO, maySP, tinhTrangSo, phangHO, maKeTiep, timTrenSo, fileCanDoc, idSheet, chayHannah, tinDonMoi, ngayHO, khungQuet, denLuot } from './hannah.mjs'
import { docTab } from './ghi-sheet.mjs'

// Dữ liệu GIẢ (khuôn đúng file GE ORDER MIX 11.2026 của HO, tên/SĐT bịa).
const TD_HO = ['Ngày đặt hàng', 'Tên người nhận', 'Số điện thoại', 'Email', 'Shipping Street', 'Phường/Xã nhận hàng', 'Quận/Huyện nhận hàng',
  'Tỉnh/TP nhận hàng', 'Phương thức thanh toán', 'Mã đơn hàng', 'Hãng', 'Mã sản phẩm *', 'Tên sản phẩm', 'Số lượng', 'Giá sản phẩm', 'Số tiền giảm',
  'Tên Camp', 'Ghi chú', 'Total GMV', 'GMV SAU VOUCHER (IFANY)', 'BRAND INPUT\nTình trạng lên đơn', 'BRAND INPUT\nMÃ VẬN ĐƠN', 'BRAND INPUT\nNote', 'CS NOTE']
const dongHO = (ngay, ten, sdt, ma, sp, gia, tt, ghiChu = '', note = '', vd = '') => [ngay, ten, sdt, '', 'Số 1 Phố Thử', 'Phường A', 'Quận B', 'Hà Nội',
  'Thanh toán khi giao hàng (COD)', ma, 'GE', 'GE_11/26_1', sp, '1', gia, '0', 'MIX - 11/2026', ghiChu, gia.replace(/,/g, ''), gia, tt, vd, note]
const CTD50 = 'MÁY LỌC NƯỚC ĐỂ BÀN GE CTD50 - HAI CHẾ ĐỘ: NÓNG & THƯỜNG - DEAL 01'
const CTS20 = 'MÁY LỌC NƯỚC ĐỂ BÀN GE CTS20 NỐI TRỰC TIẾP NGUỒN NƯỚC - DEAL 06'
const GN610 = 'MÁY LỌC NƯỚC MINI ÂM TỦ BẾP GE GN610 - GIỮ 8 KHOÁNG - DEAL 07'
const FILE_HO = [
  ['', '', '', '', '', '', '', '', '', '', '', '', '', '4', '', '', '', '', '', '95,890,000'], TD_HO,
  dongHO('05/11/2026 09:28:00', 'Khách Huỷ', '900000001', 'HO1000001', GN610, '11,017,500', 'YÊU CẦU HỦY'),
  dongHO('12/11/2026 13:37:00', 'Khách Một', '900000002', 'HO1000002', CTD50, '16,957,500', 'ĐÃ GIAO'),
  dongHO('12/11/2026 19:26:00', 'Khách Hai', '900000003', 'HO1000003', CTS20, '33,957,500', 'ĐÃ GIAO', '', 'Khách chuyển sang mua CTD50'),
  dongHO('15/11/2026 18:02:00', 'Khách Ba', '900000004', 'HO1000004', CTS20, '33,957,500', 'ĐANG GIAO', 'Giao giờ hành chính'),
  dongHO('18/11/2026 10:00:00', 'Khách Bốn', '900000005', 'HO1000005', CTD50, '16,957,500', 'CHƯA XỬ LÝ'),
  dongHO('18/11/2026 11:00:00', 'Khách Năm', '900000006', 'HO1000006', CTD50, '16,957,500', 'ĐANG ĐÓNG GÓI'),
  ['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '0'],
]
const TD_SO = ['Mã đơn nội bộ', 'Mã đơn đối tác', 'Ngày nhận đơn', 'Kênh', 'Chi tiết kênh', 'Khách hàng', 'SĐT', 'Địa chỉ', 'Tỉnh/Thành', 'Mã SP', 'Mã chuẩn',
  'Tên SP', 'Số lượng', 'Đơn giá sau VAT', 'VAT %', 'Đơn giá trước VAT', 'Thành tiền sau VAT', 'Thành tiền trước VAT', 'Tình trạng hàng',
  'Tình trạng thanh toán', 'Tháng báo cáo', 'Ghi chú', 'Mã vận đơn', 'Link Tracking', 'Ngày lắp đặt', 'Kích hoạt BH', 'Gửi HDSD (CTD50/CTS10)',
  'Quà tặng', 'Sử dụng quà tặng', 'Hình thức thanh toán', 'Số tiền đã cọc', 'Còn cần thu', 'Xuất hóa đơn', 'Đã đối soát', 'Đã nhận COD', 'Ngày nhận đối soát', 'Email']
const dongSo = (ma, doiTac, ngaySerial, chiTiet, ten, sdt, maSp, tt) => { const r = Array(TD_SO.length).fill(''); Object.assign(r, { 0: ma, 1: doiTac, 2: ngaySerial, 3: 'KOL', 4: chiTiet, 5: ten, 6: sdt, 9: maSp, 18: tt }); return r }
// 13/11/2026 = 46339 (số ngày Google Sheets)
const SO_POU = () => [TD_SO,
  dongSo('261113-U001', '', 46339, 'HANNAH', 'Khách Hai (nhập tay)', '0900000003', 'CTD50NG', 'Đang giao'),
  dongSo('261113-U002', '', 46339, 'HANNAH', 'Khách Một (nhập tay)', '0900000002', 'CTD50NG', 'Đang giao'),
  dongSo('261116-U001', 'HO1000004', 46342, 'HANNAH', 'Khách Ba', '0900000004', 'CTS20NG', 'Đang giao'),
  dongSo('261118-U001', '', 46344, '', 'Khách khác', '0900000005', 'CTD50NG', 'Mới'),
]

function ioGia(so) {
  const ghi = []
  return {
    ghi_lai: ghi, so,
    docVung: async (id, range) => {
      if (id === 'LINK') return [['Tháng', 'Link'], ['11/2026', 'https://docs.google.com/spreadsheets/d/FILEHO1111111111111111111/edit#gid=1']]
      if (id === 'FILEHO1111111111111111111') return FILE_HO
      const tab = range.match(/^'(.+)'!/)[1]
      return so[tab] ?? [TD_SO]
    },
    tabDau: async () => 'ORDER',
    themDong: async () => {},
    ghi: async (id, data) => {
      ghi.push(...data)
      for (const d of data) {                                            // áp vào bảng giả để lượt sau đọc lại thấy
        const m = d.range.match(/^'(.+)'!([A-Z]+)(\d+):/); const c0 = [...m[2]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1
        const t = (so[m[1]] ??= [TD_SO]); const r = (t[Number(m[3]) - 1] ??= Array(TD_SO.length).fill(''))
        d.values[0].forEach((v, i) => { r[c0 + i] = v })
      }
    },
  }
}
const CH = { bat: true, sheet_link: 'LINK', sheet_dich: 'DICH', kenh_bao: 'K', bao_don_cu: true, cach_tin_ms: 0 }
const LUC = new Date('2026-11-19T05:00:00Z')

test('đọc file HO: bỏ dòng tổng, gộp theo mã, số + ngày + SĐT chuẩn', () => {
  const ds = docFileHO(FILE_HO)
  assert.equal(ds.length, 6)
  const d = ds.find((x) => x.ma === 'HO1000004')
  assert.equal(d.ngay, '2026-11-15'); assert.equal(d.gio, '18:02'); assert.equal(d.sdt, '0900000004')
  assert.equal(d.trang_thai, 'ĐANG GIAO'); assert.equal(d.dong[0].gia, 33957500); assert.equal(d.ghi_chu, 'Giao giờ hành chính')
  assert.equal(d.dia_chi, 'Số 1 Phố Thử, Phường A, Quận B')
  assert.deepEqual(ngayHO('5/1/2026'), { iso: '2026-01-05', gio: '' })
})

test('máy + tình trạng: ĐÃ GIAO máy cần lắp → chờ lắp, máy để bàn không lắp → hoàn thành', () => {
  assert.equal(maySP(CTD50).ma, 'CTD50NG'); assert.equal(maySP(GN610).ma, 'GPUN-4000XEN-G')
  assert.equal(maySP('Hệ thống lọc tổng GE WH30A ECO').ma, 'WH30AECO'); assert.equal(maySP('GE WH30A').tab, 'DON_POE')
  assert.equal(maySP('Máy GE CTS10 màu trắng').ma, 'CTS10NW'); assert.equal(maySP('Máy GE CTS10').mo_ho, true)
  assert.equal(maySP('Bình giữ nhiệt').ma, '')
  assert.equal(tinhTrangSo('ĐÃ GIAO', true), 'Đã giao chờ lắp'); assert.equal(tinhTrangSo('ĐÃ GIAO', false), 'Hoàn thành (Không lắp)')
  assert.equal(tinhTrangSo('ĐANG ĐÓNG GÓI', false), 'Chuẩn bị hàng'); assert.equal(tinhTrangSo('CHƯA XỬ LÝ', false), null); assert.equal(tinhTrangSo('YÊU CẦU HỦY', false), null)
})

test('phẳng đơn HO → trường sổ: kênh KOL · HANNAH, mã đối tác, COD, VAT 8%', () => {
  const d = docFileHO(FILE_HO).find((x) => x.ma === 'HO1000006')
  const p = phangHO(d)
  assert.equal(p.tab, 'DON_POU'); assert.equal(p.truong.kenh, 'KOL'); assert.equal(p.truong.kenh_chi_tiet, 'HANNAH')
  assert.equal(p.truong.partner_order_code, 'HO1000006'); assert.equal(p.truong.payment_method, 'COD'); assert.equal(p.truong.status, 'Chuẩn bị hàng')
  assert.deepEqual(p.dong, [{ ma: 'CTD50NG', sl: 1, gia: 16957500, vat: 0.08 }])
  assert.match(p.truong.note, /\[Bot\] từ file Hannah Olala/)
})

test('mã nội bộ kế tiếp theo ngày + tab', () => {
  assert.equal(maKeTiep(['261118-U001', '261118-U003', '261118-E009'], '2026-11-18', 'DON_POU'), '261118-U004')
  assert.equal(maKeTiep([], '2026-11-18', 'DON_POE'), '261118-E001')
})

test('tìm trên sổ: theo mã HO trước, rồi SĐT + kênh HANNAH + chưa có mã + ngày gần', () => {
  const bang = { DON_POU: docTab(SO_POU()), DON_POE: docTab([TD_SO]), DON_OTHERS: docTab([TD_SO]) }
  const ds = docFileHO(FILE_HO)
  assert.deepEqual(timTrenSo(ds.find((x) => x.ma === 'HO1000004'), bang), { tab: 'DON_POU', hang: [4], ma_noi_bo: '261116-U001', cach: 'ma' })
  assert.deepEqual(timTrenSo(ds.find((x) => x.ma === 'HO1000003'), bang), { tab: 'DON_POU', hang: [2], ma_noi_bo: '261113-U001', cach: 'sdt' })
  assert.equal(timTrenSo(ds.find((x) => x.ma === 'HO1000006'), bang), null)
})

test('file cần đọc: mọi campaign tháng này; tháng trước chỉ 5 ngày đầu, mỗi ngày một lần; link hoặc id trần', () => {
  const v = [['Tháng (MM/YYYY)', 'Tên campaign', 'Link file HO', 'Ghi chú'],
    ['10/2026', 'MIX T10', 'https://docs.google.com/spreadsheets/d/AAAAAAAAAAAAAAAAAAAAAAAAA/edit', ''],
    ['11/2026', 'MIX T11', 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB', ''],
    ['T11/2026', 'Black Friday', 'https://docs.google.com/spreadsheets/d/DDDDDDDDDDDDDDDDDDDDDDDDD/edit', ''],
    ['9/2026', 'MIX T9', 'https://docs.google.com/spreadsheets/d/CCCCCCCCCCCCCCCCCCCCCCCCC/edit', '']]
  const f = fileCanDoc(v, LUC)                                            // 19/11: chỉ tháng 11, đủ 2 campaign
  assert.deepEqual(f.files.map((x) => `${x.thang} ${x.camp}`), ['11/2026 MIX T11', '11/2026 Black Friday'])
  assert.equal(f.co_thang_nay, true); assert.equal(f.ra_cu, false)
  const d5 = new Date('2026-12-05T02:00:00Z')                             // 05/12 9h VN: rà tháng 11 (2 file)
  assert.deepEqual(fileCanDoc(v, d5).files.map((x) => x.camp), ['MIX T11', 'Black Friday'])
  assert.equal(fileCanDoc(v, d5).co_thang_nay, false); assert.equal(fileCanDoc(v, d5).ra_cu, true)
  assert.deepEqual(fileCanDoc(v, d5, { daRaCu: true }).files, [])        // hôm nay rà rồi
  assert.deepEqual(fileCanDoc(v, new Date('2026-12-06T02:00:00Z')).files, [])   // ngày 6: thôi rà
  const cu = fileCanDoc([['Tháng', 'Link'], ['11/2026', 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB']], LUC)   // bảng 2 cột kiểu cũ vẫn đọc được
  assert.deepEqual(cu.files.map((x) => [x.thang, x.camp, x.id]), [['11/2026', '', 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB']])
  assert.equal(idSheet('https://docs.google.com/spreadsheets/d/1_Z17hKk_fFQbDx2BG3jVZNBVl-y_4r7Ixs9RdYrPizY/edit?gid=1'), '1_Z17hKk_fFQbDx2BG3jVZNBVl-y_4r7Ixs9RdYrPizY')
})

test('lượt đầy đủ với 6 đơn tháng 11: báo, ghi, điền mã, không đụng đơn tay; chạy lại không trùng', async () => {
  const io = ioGia({ DON_POU: SO_POU() }), tin = []
  let tt = null
  const chay = () => chayHannah({ ch: CH, io, gui: async (s) => tin.push(s), doc: () => tt, luu: (o) => { tt = JSON.parse(JSON.stringify(o)) }, bayGio: LUC })
  const kq = await chay()
  assert.deepEqual(kq.bao, ['HO1000001', 'HO1000002', 'HO1000003', 'HO1000004', 'HO1000005', 'HO1000006'])
  assert.deepEqual(kq.ghi.map((g) => [g.ho, g.ma, g.dong]), [['HO1000006', '261118-U002', '6']])  // CHƯA XỬ LÝ + YÊU CẦU HỦY không ghi
  assert.deepEqual(kq.dien_ma.map((g) => [g.ho, g.ma]), [['HO1000002', '261113-U002'], ['HO1000003', '261113-U001']])
  const pou = io.so.DON_POU
  assert.equal(pou[1][1], 'HO1000003'); assert.equal(pou[2][1], 'HO1000002')               // chỉ điền mã đối tác
  assert.equal(pou[1][18], 'Đang giao'); assert.equal(pou[1][9], 'CTD50NG')                // không đè tình trạng / máy của Hiền
  const moi = pou[5]
  assert.deepEqual([moi[0], moi[1], moi[3], moi[4], moi[6], moi[9], moi[12], moi[13], moi[14], moi[18], moi[20], moi[29]],
    ['261118-U002', 'HO1000006', 'KOL', 'HANNAH', '0900000006', 'CTD50NG', 1, 16957500, 0.08, 'Chuẩn bị hàng', '2026-11', 'COD'])
  assert.ok(kq.canh_bao.some((x) => /HO1000003.*GE CTS20.*CTD50NG.*Khách chuyển sang mua CTD50/.test(x)))
  assert.ok(kq.canh_bao.some((x) => /HO1000002.*ĐÃ GIAO.*Đang giao/.test(x)))
  assert.ok(tin.some((x) => x.startsWith('**Đơn Hannah Olala → sổ Sales**')))
  // Lượt 2: không báo lại, không ghi lại, không cảnh báo lại
  const so1 = tin.length, ghi1 = io.ghi_lai.length
  const kq2 = await chay()
  assert.deepEqual([kq2.bao, kq2.ghi, kq2.dien_ma, kq2.canh_bao], [[], [], [], []])
  assert.equal(tin.length, so1); assert.equal(io.ghi_lai.length, ghi1)
})

test('dòng bot ghi: HO đổi tình trạng + có mã vận đơn → cập nhật; ô đã sửa tay → chỉ cảnh báo', async () => {
  const io = ioGia({ DON_POU: SO_POU() })
  let tt = null
  const chay = () => chayHannah({ ch: CH, io, gui: async () => {}, doc: () => tt, luu: (o) => { tt = JSON.parse(JSON.stringify(o)) }, bayGio: LUC })
  await chay()
  const r = FILE_HO.findIndex((x) => x[9] === 'HO1000006')
  const goc = [...FILE_HO[r]]
  FILE_HO[r][20] = 'ĐÃ GIAO'; FILE_HO[r][21] = 'VD123'
  try {
    const kq = await chay()
    assert.deepEqual(kq.cap_nhat, ['HO1000006 (261118-U002): Chuẩn bị hàng → Hoàn thành (Không lắp)', 'HO1000006 (261118-U002): mã vận đơn VD123'])
    assert.equal(io.so.DON_POU[5][18], 'Hoàn thành (Không lắp)'); assert.equal(io.so.DON_POU[5][22], 'VD123')
    io.so.DON_POU[5][18] = 'Đã lắp đặt'                                  // Hiền sửa tay
    FILE_HO[r][20] = 'HOÀN HÀNG'
    const kq3 = await chay()
    assert.deepEqual(kq3.cap_nhat, []); assert.ok(kq3.canh_bao.some((x) => /HO1000006.*HOÀN HÀNG.*Đã lắp đặt.*không đè/.test(x)))
    assert.equal(io.so.DON_POU[5][18], 'Đã lắp đặt')
  } finally { FILE_HO[r] = goc }
})

test('lần đầu không có bao_don_cu: chỉ ghi nhớ, không báo dồn; ngày 3 chưa có link tháng mới → nhắc một lần', async () => {
  const io = ioGia({ DON_POU: SO_POU() }), tin = []
  let tt = null
  const kq = await chayHannah({ ch: { ...CH, bao_don_cu: false }, io, gui: async (s) => tin.push(s), doc: () => tt, luu: (o) => { tt = o }, bayGio: LUC })
  assert.deepEqual(kq.bao, []); assert.equal(Object.keys(tt.da_bao).length, 6)
  const dec = new Date('2026-12-03T05:00:00Z')
  const t0 = tin.length
  await chayHannah({ ch: CH, io, gui: async (s) => tin.push(s), doc: () => tt, luu: (o) => { tt = o }, bayGio: dec })
  await chayHannah({ ch: CH, io, gui: async (s) => tin.push(s), doc: () => tt, luu: (o) => { tt = o }, bayGio: dec })
  assert.equal(tin.slice(t0).filter((x) => x.includes('Chưa có link file đơn Hannah Olala tháng 12/2026')).length, 1)
})

test('khung giờ quét 9h, 11h, 15h, 17h giờ VN; mỗi khung một lượt', async () => {
  assert.equal(khungQuet({}, new Date('2026-11-20T02:05:00Z')), '2026-11-20 9h')
  assert.equal(khungQuet({}, new Date('2026-11-20T03:00:00Z')), null)                     // 10h
  assert.equal(khungQuet({}, new Date('2026-11-20T10:59:00Z')), '2026-11-20 17h')
  assert.equal(khungQuet({ gio_quet: [8] }, new Date('2026-11-20T01:30:00Z')), '2026-11-20 8h')
  const luc = new Date('2026-11-19T04:10:00Z')                                              // 11h
  assert.equal(denLuot({}, luc, () => null), '2026-11-19 11h')
  let tt = null
  await chayHannah({ ch: CH, io: ioGia({ DON_POU: SO_POU() }), gui: async () => {}, doc: () => tt, luu: (o) => { tt = JSON.parse(JSON.stringify(o)) }, bayGio: luc, luot: '2026-11-19 11h' })
  assert.equal(denLuot({}, luc, () => tt), null)
})

test('tin đơn mới đủ thông tin', () => {
  const d = docFileHO(FILE_HO).find((x) => x.ma === 'HO1000004')
  const s = tinDonMoi(d, { thang: '11/2026', camp: 'GE ORDER MIX', url: 'https://x' })
  assert.match(s, /Đơn Hannah Olala mới\*\* · HO1000004/); assert.match(s, /15\/11\/2026 18:02 · Khách Ba · 0900000004 · Hà Nội/)
  assert.match(s, /GE CTS20 × 1 · 33\.957\.500đ/); assert.match(s, /COD · Tình trạng trên file HO: ĐANG GIAO/); assert.match(s, /Giao giờ hành chính/); assert.match(s, /Mở file HO 11\/2026 · GE ORDER MIX/)
})

test('Discord chặn 429: chờ rồi gửi lại; hỏng hẳn thì không dừng lượt, vẫn ghi sổ, lượt sau gửi bù không lặp', async () => {
  const io = ioGia({ DON_POU: SO_POU() }), tin = []
  let tt = null, lan = 0, hong = false
  const gui = async (s) => {
    lan++
    if (lan === 2) throw new Error('gửi Discord 429: {"message": "You are being rate limited.", "retry_after": 0.01, "global": false}')
    if (hong && s.includes('HO1000003')) throw new Error('gửi Discord 500: lỗi')
    tin.push(s)
  }
  hong = true
  const kq = await chayHannah({ ch: CH, io, gui, doc: () => tt, luu: (o) => { tt = JSON.parse(JSON.stringify(o)) }, bayGio: LUC })
  assert.equal(kq.bao.length, 5)                                         // 429 được gửi lại; HO1000003 hỏng hẳn
  assert.ok(!kq.bao.includes('HO1000003')); assert.ok(kq.loi.some((x) => /500/.test(x)))
  assert.equal(kq.ghi.length, 1)                                         // vẫn ghi sổ
  hong = false
  const kq2 = await chayHannah({ ch: CH, io, gui, doc: () => tt, luu: (o) => { tt = JSON.parse(JSON.stringify(o)) }, bayGio: LUC })
  assert.deepEqual(kq2.bao, ['HO1000003']); assert.deepEqual(kq2.ghi, [])
  assert.equal(tin.filter((x) => x.includes('Đơn Hannah Olala mới** · HO1000001')).length, 1)
})

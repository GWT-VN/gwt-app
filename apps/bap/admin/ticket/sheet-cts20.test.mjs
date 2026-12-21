// Đồng bộ Sheet lỗi CTS20 ↔ ticket (admin/ticket/sheet-cts20.mjs): hàm thuần + một lượt chạy trên Sheet giả / DB giả.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  kiemSerial, tachGhiChu, ghiChuDb, ghiChuThieu, dongSheetTuGhiChu, soTuIso, isoTuSo, ngayVN, docChiTiet, keHoachChiTiet, serialSai, viTriChen,
  cacThang, cacLoai, keHoachTanSuat, suaBieuDo, keHoachSongNgu, thoiGianChay, goiGhiTicket, dongTuTicket, boQuaTicket, khoangCach, chayCts20,
  CHUA_GHI_LOAI, LOAI_MAC_DINH, dauDong, dongGanTrung, chuanGhiChu, locGhiChuGui, dongCungCa, sapXepO, chenDongTheoNgay, ghiChuCoNgay, keHoachSapXep,
} from './sheet-cts20.mjs'

const CH = { bat: true, sheet: 'S', tu: '2026-10-26', loai: { 'Rò nước đáy': 'Rò rỉ nước' }, mau: { 'Rò nước đáy': 'rò|rỉ|chảy|leak' },
  loai_bo_qua: ['Yêu cầu thay lõi lọc', 'Tra cứu thông tin'] }
const F = (h) => `=IF(D${h}="";"";ROUND((E${h}-D${h})/30,44;1))`
// Bản thu gọn của Sheet thật (tên khách giả): tiêu đề hàng 3, 4 dòng dữ liệu, dòng 3 serial "(không có)", dòng 4 serial thừa 1 số.
const chiTiet = () => [
  ['CHI TIẾT 3 MÁY CTS20 (sắp theo ngày báo lỗi)'], [],
  ['STT', 'Khách hàng', 'Serial', 'Ngày mua', 'Ngày báo lỗi', 'Thời gian chạy\ntrước khi lỗi (tháng)', 'Cách lần\nbáo trước (ngày)', 'Tình trạng', 'Hướng xử lý'],
  [1, 'Khách A', 'F00000266V9400030093', 46037, 46150, F(4), '—', 'Máy chảy nước dưới đáy'],
  [2, 'Khách B', 'F00000266V9400030015', 46057, 46187, F(5), '=E5-E4', 'Chảy nước dưới đáy', '8/11: Máy đổi tiếp tục chảy nước.'],
  [3, 'Khách C', '(không có)', 46076, 46289, F(6), '=E6-E5', 'Rò nước lâu'],
  [4, 'Khách D', 'F00000266V94000300660', '', 46319, F(7), '=E7-E6'],
]
const tanSuat = () => {
  const v = [
    ['', 'ISSUE FREQUENCY'], ['', 'Period 05/2026 – 10/2026 | 11 units | Updated 26/10/2026 - Giai đoạn 05/2026 – 10/2026 | 11 máy | Cập nhật 26/10/2026\n'],
    ['', 'TOTAL ISSUES'], ['', 'Metric', 'Value'],
    ['', 'Total reported units\nTổng số máy báo lỗi', "=COUNT('Chi tiết máy'!$E$4:$E$14)", 'Auto'],
    ['', 'CTS20 units sold', 116], ['', 'CTS20 units imported', 298], ['', '% sold', '=x'], ['', '% imported', '=y'], [], [],
    ['', 'MONTHLY REPORTED ISSUES\nSỐ CA BÁO LỖI THEO THÁNG'], ['', 'Month\nTháng', 'Cases\nSố ca', 'Chart\nBiểu đồ'],
  ]
  for (const [i, m] of [5, 6, 7, 8, 9, 10].entries()) {
    const r = 14 + i
    v.push(['', `${['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'][i]} 2026\nTháng ${m}/2026`, `=COUNTIFS('Chi tiết máy'!$E$4:$E$14;">="&DATE(2026;${m};1);'Chi tiết máy'!$E$4:$E$14;"<"&DATE(2026;${m + 1};1))`, `=REPT("█";C${r})`])
  }
  v.push(['', 'Total\nTổng số', '=SUM(C14:C19)'], [], [], [])
  v.push(['→ Issues surged sharply in Sep 2026'], ['Below are charts…'])
  v.push(['STT', 'Customer\nKhách hàng', 'Machine Serial\nSerial máy', 'Purchase Date', 'Report Date', 'Run time', 'Recorded condition'])
  v.push([1, 'Khách A', 'F00000266V9400030093', 46037, 46150, '3.7 months\n3,7 tháng', 'Bottom water leak\nChảy nước dưới đáy'])
  v.push([2, 'Khách B', 'F00000266V9400030015', 46057, 46187, '4.3 months\n4,3 tháng', 'Unit replaced\nĐã đổi máy'])
  v.push([3, 'Khách C', '*(None)*\n*(Không có)*', 46076, 46289, '7.0 months\n7,0 tháng', 'Leak worsening\nRò ngày càng nhiều'])
  return v
}

// ───── hàm thuần ─────
test('serial: 20 ký tự đúng dạng CTS20; "(không có)" / thừa ký tự → sai, có lý do', () => {
  assert.deepEqual(kiemSerial(' f00000266v9400030093 '), { hop_le: true, serial: 'F00000266V9400030093' })
  assert.equal(kiemSerial('F00000446W7T00010123').hop_le, true)
  assert.equal(kiemSerial('(không có)').ly_do, 'không có serial')
  assert.equal(kiemSerial('').ly_do, 'không có serial')
  assert.match(kiemSerial('F00000266V94000300660').ly_do, /sai độ dài \(21 ký tự/)
  assert.match(kiemSerial('F0000026XV9400030093').ly_do, /sai dạng/)
})

test('ngày: số ngày Sheet ↔ ISO, giờ VN', () => {
  assert.equal(isoTuSo(46150), '2026-05-08'); assert.equal(soTuIso('2026-05-08'), 46150)
  assert.equal(ngayVN('2026-11-08T18:30:00Z'), '2026-11-09')
})

test('tách "Hướng xử lý": nhiều mục mỗi ô, dòng không ngày nối vào mục trước, dd/mm/yyyy, "|" ngăn mục, năm sau', () => {
  const o = '7/10: Mang máy về kiểm tra\n16/10: Sơn gel xong\n20/10: Máy chảy nước đục\nHẹn khách chậm nhất 26/12 sẽ sửa dứt điểm'
  assert.deepEqual(tachGhiChu(o, '2026-09-17'), [
    { ngay: '2026-10-07', noi_dung: 'Mang máy về kiểm tra' }, { ngay: '2026-10-16', noi_dung: 'Sơn gel xong' },
    { ngay: '2026-10-20', noi_dung: 'Máy chảy nước đục\nHẹn khách chậm nhất 26/12 sẽ sửa dứt điểm' }])
  assert.deepEqual(tachGhiChu('Ghi chú đầu\n02/11/2026: chuyển máy backup | 05/11: khách nhận', '2026-10-01'),
    [{ ngay: null, noi_dung: 'Ghi chú đầu' }, { ngay: '2026-11-02', noi_dung: 'chuyển máy backup' }, { ngay: '2026-11-05', noi_dung: 'khách nhận' }])
  assert.deepEqual(tachGhiChu('05/01: thay bơm', '2026-12-20'), [{ ngay: '2027-01-05', noi_dung: 'thay bơm' }])
  assert.deepEqual(tachGhiChu('31/02: sai ngày', '2026-01-01'), [{ ngay: null, noi_dung: '31/02: sai ngày' }])
  assert.deepEqual(tachGhiChu('', null), [])
  assert.equal(ghiChuDb({ ngay: '2026-11-08', noi_dung: 'x' }), '08/11/2026: x'); assert.equal(ghiChuDb({ ngay: null, noi_dung: 'x' }), 'x')
})

test('ghi chú app → Sheet: "dd/mm: …"; chỉ nối dòng còn thiếu (so bỏ ngày, không phân biệt hoa thường)', () => {
  assert.equal(dongSheetTuGhiChu({ noi_dung: '08/11/2026: Máy đổi tiếp tục chảy nước.', created_at: '2026-11-09T01:00:00Z' }), '08/11: Máy đổi tiếp tục chảy nước.')
  assert.equal(dongSheetTuGhiChu({ noi_dung: 'gọi lại khách', created_at: '2026-11-08T18:00:00Z' }), '09/11: gọi lại khách')
  const o = '8/11: Máy đổi tiếp tục chảy nước.'
  assert.deepEqual(ghiChuThieu(o, [{ noi_dung: '08/11/2026: máy đổi tiếp tục  chảy nước.', created_at: '2026-11-09T01:00:00Z' },
    { noi_dung: '10/11/2026: hẹn kỹ thuật', created_at: '2026-11-10T01:00:00Z' }], '2026-06-14'), ['10/11: hẹn kỹ thuật'])
})

test('đọc tab chi tiết: tìm cột theo tiêu đề; thêm Loại lỗi + Mã ticket ở cuối, điền "Rò nước đáy", sửa tiêu đề số máy, không đụng công thức đúng', () => {
  const v = chiTiet(), ct = docChiTiet(v)
  assert.equal(ct.hang_td, 3); assert.equal(ct.dong.length, 4); assert.equal(ct.cot.huong, 8); assert.equal(ct.cot.loai, undefined)
  assert.equal(ct.dong[3].mua, null); assert.equal(ct.dong[1].huong, '8/11: Máy đổi tiếp tục chảy nước.')
  const k = keHoachChiTiet(v, ct)
  assert.deepEqual(k.cot_moi, [9, 10]); assert.equal(k.dien_loai, 4)
  assert.deepEqual(k.o, [[3, 9, 'Loại lỗi'], [4, 9, LOAI_MAC_DINH], [5, 9, LOAI_MAC_DINH], [6, 9, LOAI_MAC_DINH], [7, 9, LOAI_MAC_DINH], [3, 10, 'Mã ticket'],
    [1, 0, 'CHI TIẾT 4 MÁY CTS20 (sắp theo ngày báo lỗi)']])
  // chạy lại sau khi đã thêm → không ghi gì
  const v2 = v.map((r) => [...r]); for (const [r, c, x] of k.o) { v2[r - 1] ??= []; v2[r - 1][c] = x }
  assert.deepEqual(keHoachChiTiet(v2, docChiTiet(v2)).o, [])
})

test('cột định thêm đang có chữ / công thức F bị gõ tay → DỪNG, không ghi', () => {
  const v = chiTiet(); v[4][9] = 'ghi chú riêng'
  assert.match(keHoachChiTiet(v, docChiTiet(v)).loi, /cột J .*hàng 5/)
  const v2 = chiTiet(); v2[4][5] = '4,3'
  assert.match(keHoachChiTiet(v2, docChiTiet(v2)).loi, /ô F5 có chữ gõ tay/)
})

test('serial sai → danh sách dòng; vị trí chèn theo ngày báo lỗi', () => {
  const ct = docChiTiet(chiTiet())
  assert.deepEqual(serialSai(ct), [{ hang: 6, ly_do: 'không có serial' }, { hang: 7, ly_do: 'sai độ dài (21 ký tự, chuẩn 20)' }])
  assert.equal(viTriChen(ct, 46200), 6); assert.equal(viTriChen(ct, 46400), 8); assert.equal(viTriChen(ct, 46000), 4); assert.equal(viTriChen(ct, 46289), 7)
})

const ctDaThem = () => { const v = chiTiet(); const k = keHoachChiTiet(v, docChiTiet(v)); for (const [r, c, x] of k.o) v[r - 1][c] = x; return docChiTiet(v) }

test('tháng: từ tháng báo lỗi đầu tiên tới tháng hiện tại; loại lỗi theo số ca + "(Chưa ghi loại lỗi)"', () => {
  const ct = ctDaThem()
  assert.deepEqual(cacThang(ct, '2026-11-09').map((t) => `${t.m}/${t.y}`), ['5/2026', '6/2026', '7/2026', '8/2026', '9/2026', '10/2026', '11/2026'])
  assert.deepEqual(cacThang(ct, '2027-01-02').length, 9)
  assert.deepEqual(cacLoai(ct), [LOAI_MAC_DINH])
  ct.dong[0].loai = ''; ct.dong[1].loai = 'Máy kêu to'
  assert.deepEqual(cacLoai(ct), [LOAI_MAC_DINH, 'Máy kêu to', CHUA_GHI_LOAI])
})

test('tần suất: thiếu chỗ → chèn hàng trước đoạn chữ "→"; đủ chỗ → C5 cả cột, tháng tới 11/2026, Tổng, bảng loại lỗi, biểu đồ, phụ đề', () => {
  const ct = ctDaThem(), v = tanSuat()
  assert.deepEqual(keHoachTanSuat(v, ct, '2026-11-09'), { chen: { truoc: 24, so: 3 } })
  v.splice(23, 0, [], [], [])                                                      // giả lập chèn 3 hàng
  const k = keHoachTanSuat(v, ct, '2026-11-09')
  const o = Object.fromEntries(k.o.map(([r, c, x]) => [`${'ABCDE'[c]}${r}`, x]))
  assert.equal(o.C5, "=COUNT('Chi tiết máy'!$E$4:$E)")
  assert.equal(o.C14, `=COUNTIFS('Chi tiết máy'!$E$4:$E;">="&DATE(2026;5;1);'Chi tiết máy'!$E$4:$E;"<"&DATE(2026;6;1))`)
  assert.equal(o.B20, 'Nov 2026\nTháng 11/2026'); assert.equal(o.C20, `=COUNTIFS('Chi tiết máy'!$E$4:$E;">="&DATE(2026;11;1);'Chi tiết máy'!$E$4:$E;"<"&DATE(2026;12;1))`)
  assert.equal(o.D20, '=REPT("█";C20)'); assert.equal(o.B21, 'Total\nTổng số'); assert.equal(o.C21, '=SUM(C14:C20)')
  assert.match(o.B23, /THEO LOẠI LỖI/); assert.equal(o.B24, 'Issue type\nLoại lỗi'); assert.equal(o.B25, LOAI_MAC_DINH); assert.equal(o.C25, "=COUNTIF('Chi tiết máy'!$J$4:$J;B25)")
  assert.equal(o.B26, undefined)
  assert.equal(o.B2, 'Period 05/2026 – 11/2026 | 4 units | Updated 09/11/2026 - Giai đoạn 05/2026 – 11/2026 | 4 máy | Cập nhật 09/11/2026\n')
  assert.deepEqual(k.bieu_do, { tu: 13, den: 20 })
  assert.equal(k.dinh_dang.tu, 14); assert.equal(k.dinh_dang.den, 26); assert.deepEqual(k.dinh_dang.mau, { thang: 14, tong: 20, td: 12, cot: 13, trong: 11 })
  assert.deepEqual(k.dinh_dang.gop, [23])
  // áp xong chạy lại → không còn gì để ghi, không đổi định dạng (chạy lại vô hại)
  for (const [r, c, x] of k.o) { v[r - 1] ??= []; v[r - 1][c] = x }
  const k2 = keHoachTanSuat(v, ct, '2026-11-09')
  assert.deepEqual(k2.o, []); assert.equal(k2.dinh_dang, null)
  // tháng sau: thiếu 1 hàng → chèn trước "→" (giờ ở hàng 27)
  assert.deepEqual(keHoachTanSuat(v, ct, '2026-12-01'), { chen: { truoc: 27, so: 1 } })
})

test('tần suất: chữ lạ ngay dưới khối → không ghi đè (thành mốc, chèn hàng trước nó); C5 bị gõ số → dừng', () => {
  const ct = ctDaThem(), v = tanSuat()
  v[20] = ['', 'ghi chú tay của chị Như']
  assert.deepEqual(keHoachTanSuat(v, ct, '2026-11-09'), { chen: { truoc: 21, so: 6 } })
  const v2 = tanSuat(); v2[4][2] = 12
  assert.match(keHoachTanSuat(v2, ct, '2026-11-09').loi, /C5 không phải công thức/)
})

test('biểu đồ theo tháng: nối lại vùng khi thêm tháng; biểu đồ khác không đụng', () => {
  const ch = (id, r0, r1, c) => ({ chartId: id, spec: { basicChart: { domains: [{ domain: { sourceRange: { sources: [{ sheetId: 9, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c, endColumnIndex: c + 1 }] } } }],
    series: [{ series: { sourceRange: { sources: [{ sheetId: 9, startRowIndex: r0, endRowIndex: r1, startColumnIndex: c + 1, endColumnIndex: c + 2 }] } } }] } } })
  const rq = suaBieuDo([ch(1, 4, 7, 1), ch(2, 12, 19, 1)], 9, { tu: 13, den: 20 })
  assert.equal(rq.length, 1); assert.equal(rq[0].updateChartSpec.chartId, 2)
  assert.equal(rq[0].updateChartSpec.spec.basicChart.domains[0].domain.sourceRange.sources[0].endRowIndex, 20)
  assert.equal(rq[0].updateChartSpec.spec.basicChart.series[0].series.sourceRange.sources[0].endRowIndex, 20)
  assert.deepEqual(suaBieuDo([ch(2, 12, 20, 1)], 9, { tu: 13, den: 20 }), [])
})

test('bảng song ngữ: giữ bản dịch của máy đã có, thêm máy mới (tình trạng tiếng Việt), thời gian chạy tính lại', () => {
  const ct = ctDaThem(), v = tanSuat()
  const k = keHoachSongNgu(v, ct)
  assert.equal(k.them, 1); assert.deepEqual(k.hang_moi, [30]); assert.equal(k.mau, 29); assert.equal(k.thua, 0)
  assert.deepEqual(k.o, [[30, 0, 4], [30, 1, 'Khách D'], [30, 2, 'F00000266V94000300660'], [30, 3, '*(Pending)*\n*(Chưa có)*'], [30, 4, 46319],
    [30, 5, '*(Unknown)*\n*(Chưa rõ)*'], [30, 6, '—']])
  assert.equal(thoiGianChay(46037, 46150), '3.7 months\n3,7 tháng'); assert.equal(thoiGianChay(45898, 46294), '13.0 months\n13,0 tháng')
})

test('gói gửi DB từ một dòng: khoá theo serial + ngày báo lỗi, loại ticket theo cấu hình, ghi chú có ngày', () => {
  const ct = ctDaThem()
  const p = goiGhiTicket(ct.dong[1], CH, ['TK-1'])
  assert.deepEqual(p, { khoa: 'sheet-cts20:F00000266V9400030015:2026-06-14', serial: 'F00000266V9400030015', ticket_type: 'Rò rỉ nước', mau: 'rò|rỉ|chảy|leak',
    tranh: ['TK-1'], description: 'Chảy nước dưới đáy', ngay_tao: '2026-06-14', ghi_chu: ['08/11/2026: Máy đổi tiếp tục chảy nước.'], tac_gia: 'Sheet CTS20' })
  assert.equal(goiGhiTicket({ ...ct.dong[1], ma: 'TK-2606-001', loai: 'Máy kêu to' }, CH).ticket_code, 'TK-2606-001')
  assert.equal(goiGhiTicket({ ...ct.dong[1], loai: 'Máy kêu to' }, CH).mau, 'Máy kêu to')
  assert.equal(dauDong({ ...p, tranh: ['x'] }), dauDong(p))
})

test('ticket → dòng mới: ngày báo lỗi = ngày tạo (giờ VN), bỏ dòng [Bot] trong mô tả, ghi chú "dd/mm: …", loại ngược', () => {
  const t = { ticket_code: 'TK-2611-007', serial: 'F00000446W7T00010023', ticket_type: 'Rò rỉ nước', description: 'Máy chảy nước\n[Bot] Chưa gắn khách — tin ghi: X · 0900000000',
    created_at: '2026-11-06T17:30:00Z', ten_khach: 'Khách E', install_date: '2026-09-28',
    ghi_chu: [{ noi_dung: '07/11/2026: KT qua kiểm tra', created_at: '2026-11-07T02:00:00Z' }, { noi_dung: 'chờ linh kiện', created_at: '2026-11-08T02:00:00Z' }] }
  const r = dongTuTicket(t, CH)
  assert.equal(r.bao, soTuIso('2026-11-07'))
  assert.deepEqual(r.gia_tri, { khach: 'Khách E', serial: 'F00000446W7T00010023', mua: soTuIso('2026-09-28'), bao: r.bao, tinh_trang: 'Máy chảy nước',
    huong: '07/11: KT qua kiểm tra\n08/11: chờ linh kiện', loai: 'Rò nước đáy', ma: 'TK-2611-007' })
  assert.equal(boQuaTicket({ ticket_type: 'Yêu cầu thay lõi lọc' }, CH), true)
  assert.equal(boQuaTicket({ ticket_type: 'Rò rỉ nước', description: '[THỬ — Kho test] x' }, CH), true)
  assert.equal(boQuaTicket({ ticket_type: 'Rò rỉ nước', description: 'x' }, CH), false)
  assert.equal(khoangCach('F00000266V94000300660', 'F00000266V9400030066'), 1)
})

// ───── một lượt trên Sheet giả ─────
function sheetGia() {
  const tab = { 'Chi tiết máy': chiTiet(), 'Tần suất báo lỗi': tanSuat() }
  const id = { 'Chi tiết máy': 1, 'Tần suất báo lỗi': 2 }, ten = { 1: 'Chi tiết máy', 2: 'Tần suất báo lỗi' }
  const nen = {}                                                          // `${sheetId}:${r}:${c}` → màu
  const charts = [{ chartId: 7, spec: { basicChart: { domains: [{ domain: { sourceRange: { sources: [{ sheetId: 2, startRowIndex: 12, endRowIndex: 19, startColumnIndex: 1, endColumnIndex: 2 }] } } }],
    series: [{ series: { sourceRange: { sources: [{ sheetId: 2, startRowIndex: 12, endRowIndex: 19, startColumnIndex: 2, endColumnIndex: 3 }] } } }] } } }]
  const nhat = [], ngay = []
  const a1 = (s) => { const m = s.match(/^'(.+)'!([A-Z]+)(\d+)$/); return [m[1], Number(m[3]), m[2].split('').reduce((x, ch) => x * 26 + ch.charCodeAt(0) - 64, 0) - 1] }
  const api = { spreadsheets: {
    get: async ({ ranges }) => {
      if (ranges) {
        const m = ranges[0].match(/^'(.+)'!([A-Z])(\d+):([A-Z])(\d+)$/), sh = id[m[1]], c1 = m[2].charCodeAt(0) - 65
        const rowData = []
        for (let r = Number(m[3]); r <= Number(m[5]); r++) rowData.push({ values: [0, 1].map((k) => ({ userEnteredFormat: { backgroundColor: nen[`${sh}:${r}:${c1 + k}`] } })) })
        return { data: { sheets: [{ data: [{ rowData }] }] } }
      }
      return { data: { sheets: Object.keys(tab).map((t) => ({ properties: { sheetId: id[t], title: t }, charts: id[t] === 2 ? charts : [] })) } }
    },
    values: {
      get: async ({ range }) => ({ data: { values: tab[range.match(/^'(.+)'!/)[1]].map((r) => [...r]) } }),
      batchUpdate: async ({ requestBody }) => {
        for (const d of requestBody.data) { const [t, r, c] = a1(d.range); tab[t][r - 1] ??= []; for (let i = tab[t].length; i < r; i++) tab[t][i] ??= []; tab[t][r - 1][c] = d.values[0][0] }
        nhat.push(['values', requestBody.data.length])
      },
    },
    batchUpdate: async ({ requestBody }) => {
      for (const q of requestBody.requests) {
        const k = Object.keys(q)[0]; nhat.push([k])
        if (k === 'insertDimension') { const g = q.insertDimension.range; tab[ten[g.sheetId]].splice(g.startIndex, 0, ...Array.from({ length: g.endIndex - g.startIndex }, () => [])) }
        if (k === 'repeatCell') {
          const g = q.repeatCell.range, f = q.repeatCell.cell.userEnteredFormat
          if (f.backgroundColor) nen[`${g.sheetId}:${g.startRowIndex + 1}:${g.startColumnIndex}`] = f.backgroundColor
          if (f.numberFormat) ngay.push(`${g.sheetId}:${g.startRowIndex + 1}:${g.startColumnIndex}-${g.endColumnIndex - 1}`)
        }
        if (k === 'updateChartSpec') charts[0].spec = q.updateChartSpec.spec
      }
    },
  } }
  return { api, tab, nen, nhat, charts, ngay }
}

test('lượt chạy KHÔNG có hàm DB: chỉ cập nhật Sheet (cột mới, Loại lỗi, tần suất, song ngữ, tô serial sai); chạy lại không ghi thêm', async () => {
  const g = sheetGia()
  const db = { coHam: async () => false, doc: async () => assert.fail('không được gọi'), ghi: async () => assert.fail('không được gọi') }
  const { kq, tt } = await chayCts20({ ch: CH, api: g.api, db, homNay: '2026-11-09' })
  assert.equal(kq.loi, undefined); assert.equal(kq.chua_ap_db, true)
  const ct = g.tab['Chi tiết máy'], ts = g.tab['Tần suất báo lỗi']
  assert.equal(ct[2][9], 'Loại lỗi'); assert.equal(ct[2][10], 'Mã ticket'); assert.equal(ct[3][9], 'Rò nước đáy'); assert.equal(ct[6][9], 'Rò nước đáy')
  assert.equal(ct[3][5], F(4)); assert.equal(ct[4][6], '=E5-E4')                       // công thức giữ nguyên
  assert.equal(ts[4][2], "=COUNT('Chi tiết máy'!$E$4:$E)"); assert.equal(ts[5][2], 116); assert.equal(ts[6][2], 298)
  assert.equal(ts[19][1], 'Nov 2026\nTháng 11/2026'); assert.equal(ts[20][2], '=SUM(C14:C20)'); assert.equal(ts[24][1], LOAI_MAC_DINH)
  assert.match(ts[26][0], /^→ Issues/)                                                    // đoạn chữ của người viết bị đẩy xuống, không mất
  assert.equal(ts[29 + 3 - 1 + 1][1], 'Khách D')                                           // song ngữ: dòng 4 mới (hàng 33)
  assert.equal(g.charts[0].spec.basicChart.domains[0].domain.sourceRange.sources[0].endRowIndex, 20)
  assert.deepEqual(kq.serial_sai.map((x) => x.hang), [6, 7])
  assert.deepEqual(g.nen['1:6:2'], { red: 1, green: 1, blue: 0 }); assert.deepEqual(g.nen['1:7:2'], { red: 1, green: 1, blue: 0 })
  assert.equal(g.nen['1:4:2'], undefined)
  assert.deepEqual(g.ngay, ['2:33:3-4'])                                                  // ô ngày dòng song ngữ mới: dd/mm/yyyy
  // lượt 2 → không ghi gì
  g.nhat.length = 0
  const r2 = await chayCts20({ ch: CH, api: g.api, db, tt, homNay: '2026-11-09' })
  assert.deepEqual(g.nhat, []); assert.deepEqual(r2.kq.viec, [])
})

test('chạy thử (--thu): không ghi gì lên Sheet', async () => {
  const g = sheetGia()
  const { kq } = await chayCts20({ ch: CH, api: g.api, db: null, homNay: '2026-11-09', thu: true })
  assert.deepEqual(g.nhat, []); assert.ok(kq.viec.some((x) => x.startsWith('[thử]')))
  assert.deepEqual(g.tab['Chi tiết máy'], chiTiet())
})

test('lượt chạy CÓ hàm DB: dòng serial đúng → ticket + mã ghi lại; ticket CTS20 mới → chèn dòng đúng ngày; ghi chú mới nối vào ô; lượt sau bỏ qua dòng không đổi', async () => {
  const g = sheetGia(), goi = []
  let so = 0
  const db = {
    coHam: async () => ({ co: true, v2: true }),
    ghi: async (p) => { goi.push(p); return { ticket_code: p.ticket_code ?? `TK-26XX-00${++so}`, moi: !p.ticket_code, lien_ket: p.ticket_code ? 'ma' : 'tao', them_ghi_chu: p.ticket_code ? 0 : p.ghi_chu.length, phien_ban: 2 } },
    doc: async () => ({ luc: '2026-11-09T07:00:00Z', doi: [
      { ticket_code: 'TK-26XX-002', serial: 'F00000266V9400030015', ticket_type: 'Rò rỉ nước', created_at: '2026-06-14T02:00:00Z', ghi_chu: [
        { noi_dung: '08/11/2026: Máy đổi tiếp tục chảy nước.', created_at: '2026-11-09T06:00:00Z' }, { noi_dung: 'hẹn KT 12/11', created_at: '2026-11-09T06:30:00Z' }] },
      { ticket_code: 'TK-2610-050', serial: 'F00000266V9400030047', ticket_type: 'Rò rỉ nước', description: 'Chảy nước đáy', created_at: '2026-07-01T02:00:00Z',
        ten_khach: 'Khách F', install_date: '2026-02-01', ghi_chu: [{ noi_dung: '[Nhập từ file tổng hợp] Ngày báo lỗi 01/07', created_at: '2026-11-08T02:00:00Z' }] },
      { ticket_code: 'TK-2611-060', serial: 'F00000266V9400030066', ticket_type: 'Rò rỉ nước', created_at: '2026-11-01T02:00:00Z', ghi_chu: [] },
      { ticket_code: 'TK-2611-070', serial: 'F00000266V9400030011', ticket_type: 'Yêu cầu thay lõi lọc', created_at: '2026-11-01T02:00:00Z', ghi_chu: [] },
    ] }),
  }
  const { kq, tt } = await chayCts20({ ch: CH, api: g.api, db, homNay: '2026-11-09' })
  assert.equal(kq.loi, undefined); assert.equal(kq.chua_ap_db, undefined)
  assert.deepEqual(goi.map((p) => p.serial), ['F00000266V9400030093', 'F00000266V9400030015'])   // dòng serial sai không gửi
  const ct = g.tab['Chi tiết máy']
  assert.equal(ct[3][10], 'TK-26XX-001'); assert.equal(ct[4][10], 'TK-26XX-002')
  assert.equal(ct[4][8], '8/11: Máy đổi tiếp tục chảy nước.\n09/11: hẹn KT 12/11')               // chữ cũ giữ nguyên, nối dòng thiếu
  // TK-2610-050 (01/07) chèn giữa dòng 15/06 và 03/10 → hàng 6; STT + công thức F/G viết lại
  assert.equal(ct[5][10], 'TK-2610-050'); assert.equal(ct[5][0], 3); assert.equal(ct[5][4], soTuIso('2026-07-01')); assert.equal(ct[5][9], 'Rò nước đáy')
  assert.equal(ct[5][5], F(6)); assert.equal(ct[5][6], '=E6-E5'); assert.equal(ct[6][6], '=E7-E6'); assert.equal(ct[6][0], 4); assert.equal(ct[7][0], 5)
  assert.ok(g.ngay.includes('1:6:3-3') && g.ngay.includes('1:6:4-4'))           // ô Ngày mua / Ngày báo lỗi dòng chèn: dd/mm/yyyy
  assert.equal(ct.length, 8)                                                     // TK-2611-060 (gần trùng dòng serial sai) + thay lõi: không thêm
  assert.ok(kq.canh_bao.some((x) => /TK-2611-060: có thể trùng dòng 7/.test(x)))
  assert.equal(tt.moc, '2026-11-09T07:00:00Z')
  assert.equal(g.tab['Tần suất báo lỗi'][1][1].includes('| 5 units |'), true)
  // lượt 2: dòng không đổi → không gọi DB ghi; mốc mới → không có ticket mới
  goi.length = 0
  const r2 = await chayCts20({ ch: CH, api: g.api, db, tt, homNay: '2026-11-09' })
  // dòng vừa nối ghi chú từ app + dòng mới chèn từ app: gửi lại một lần để lưu dấu — nhưng KHÔNG mang ghi chú gốc từ app về lại app
  assert.deepEqual(goi.map((p) => p.ticket_code), ['TK-26XX-002', 'TK-2610-050'])
  assert.deepEqual(goi.map((p) => p.ghi_chu), [[], []])
  goi.length = 0
  await chayCts20({ ch: CH, api: g.api, db, tt: r2.tt, homNay: '2026-11-09' })
  assert.deepEqual(goi, [])
})

test('gần trùng: CHỈ khi dòng Sheet có serial SAI (thiếu / sai độ dài) lệch ≤1 ký tự; hai serial đúng 20 ký tự không bao giờ coi là trùng', () => {
  const ct = docChiTiet(chiTiet())
  assert.equal(dongGanTrung(ct, 'F00000266V9400030066')?.hang, 7)              // dòng 7: 21 ký tự …0300660 → cảnh báo
  assert.equal(dongGanTrung(ct, 'F00000266V9400030095'), null)                 // lệch 1 số với dòng 4 (…030093, đúng dạng) → máy khác
  assert.equal(dongGanTrung(ct, 'F00000266V9400030041'), null)
  const v = chiTiet(); v[3][10] = 'TK-1'; v[2][10] = 'Mã ticket'
  assert.equal(dongGanTrung(docChiTiet(v), 'F00000266V9400030066')?.hang, 7)
  v[6][10] = 'TK-2'                                                              // dòng sai serial đã có mã ticket → không cảnh báo
  assert.equal(dongGanTrung(docChiTiet(v), 'F00000266V9400030066'), null)
  assert.equal(dongGanTrung(ct, null), null)
})

test('chuẩn hoá ghi chú: bỏ ngày đầu (dd/mm, dd/mm/yyyy, "Ngày dd/mm[/yyyy]"), chữ thường, NFC, gộp khoảng trắng, bỏ dấu câu cuối', () => {
  const goc = '[Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/09/2026. Nước chảy'
  const c = chuanGhiChu(goc)
  for (const x of ['16/09: [Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/09/2026. Nước chảy.', '16/09/2026: [nhập từ  file tổng hợp CTS20] ngày báo lỗi 14/09/2026. Nước chảy',
    'Ngày 16/9: [Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/09/2026. Nước chảy…', 'ngày 16/09/2026 - [Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/09/2026. Nước chảy;',
    '+ 16/09: [Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/09/2026. Nước chảy'.normalize('NFD')]) assert.equal(chuanGhiChu(x), c, x)
  assert.equal(c, '[nhập từ file tổng hợp cts20] ngày báo lỗi 14/09/2026. nước chảy')
  assert.notEqual(chuanGhiChu('Ngày báo lỗi 14/09'), chuanGhiChu('14/09'))
})

test('ghi chú gửi lên app: bỏ mục đã có trên ticket (so chuẩn hoá) và mục gốc từ app (theo dõi nguồn)', () => {
  const tren = [{ noi_dung: 'Đã gọi khách.', created_at: '2026-06-15T02:00:00Z' }]
  const gui = ['15/06/2026: đã gọi khách', '16/09/2026: [Nhập từ file] ngày báo lỗi 14/09', '20/10/2026: Máy chảy nước đục']
  assert.deepEqual(locGhiChuGui(gui, tren, [chuanGhiChu('[Nhập từ file] Ngày báo lỗi 14/09')]), ['20/10/2026: Máy chảy nước đục'])
  assert.deepEqual(locGhiChuGui(gui, [], []), gui)
  assert.deepEqual(locGhiChuGui(['a', 'A.'], [], []), ['a'])
})

test('ticket → Sheet: ticket cùng serial, ngày tạo trong ±7 ngày của "Ngày báo lỗi" một dòng có sẵn = cùng ca → không thêm dòng', () => {
  const ct = docChiTiet(chiTiet())                                              // dòng 5: …030015, báo lỗi 14/06/2026 (46187)
  assert.equal(dongCungCa(ct, { serial: 'F00000266V9400030015', created_at: '2026-06-14T02:42:00Z' })?.hang, 5)
  assert.equal(dongCungCa(ct, { serial: 'F00000266V9400030015', created_at: '2026-06-20T20:00:00Z' })?.hang, 5)   // 21/06 giờ VN = +7
  assert.equal(dongCungCa(ct, { serial: 'F00000266V9400030015', created_at: '2026-06-22T02:00:00Z' }), null)      // +8 ngày → ca khác
  assert.equal(dongCungCa(ct, { serial: 'F00000266V9400030016', created_at: '2026-06-14T02:00:00Z' }), null)
})

test('CHƯA có hàm v2 (DB chưa áp bot-dong-bo-cts20-v2.sql): KHÔNG gửi dòng chưa có mã ticket (không thể tạo ticket); dòng có mã vẫn đồng bộ ghi chú', async () => {
  const g = sheetGia(), goi = []
  g.tab['Chi tiết máy'][2][9] = 'Loại lỗi'; g.tab['Chi tiết máy'][2][10] = 'Mã ticket'
  for (const r of [3, 4, 5, 6]) g.tab['Chi tiết máy'][r][9] = 'Rò nước đáy'
  g.tab['Chi tiết máy'][4][10] = 'GWT-260033'
  const db = { coHam: async () => ({ co: true, v2: false }), doc: async () => ({ luc: '2026-11-09T07:00:00Z', doi: [] }),
    ghi: async (p) => { goi.push(p); return { ticket_code: p.ticket_code, moi: false, lien_ket: 'ma', them_ghi_chu: 0 } } }
  const { kq } = await chayCts20({ ch: CH, api: g.api, db, homNay: '2026-11-09' })
  assert.deepEqual(goi.map((p) => p.ticket_code), ['GWT-260033'])
  assert.equal(goi[0].cho_tao, false)
  assert.ok(kq.canh_bao.some((x) => /v2/.test(x)))
})

// ───── ngày ghi chú (09/11: Hiệp nhờ sửa ngày) ─────
test('dòng app → Sheet: "dd/mm" hai chữ số; thêm "/yyyy" khi khác năm báo lỗi (hoặc sớm hơn ngày báo lỗi quá 60 ngày)', () => {
  assert.equal(dongSheetTuGhiChu({ noi_dung: '7/10/2026: Mang máy về', created_at: '2026-11-09T01:00:00Z' }, '2026-09-14'), '07/10: Mang máy về')
  assert.equal(dongSheetTuGhiChu({ noi_dung: 'gọi lại', created_at: '2027-01-05T01:00:00Z' }, '2026-12-20'), '05/01/2027: gọi lại')
  assert.equal(dongSheetTuGhiChu({ noi_dung: '01/03/2026: mua máy', created_at: '2026-11-09T01:00:00Z' }, '2026-06-14'), '01/03/2026: mua máy')
  assert.deepEqual(ghiChuThieu('', [{ noi_dung: '7/10/2026: x', created_at: '2026-11-09T01:00:00Z' }], '2026-09-14'), ['07/10: x'])
})

test('sắp xếp ô "Hướng xử lý" theo ngày: không đổi chữ dòng nào; dòng không ngày đi theo dòng có ngày đứng trước; dòng không ngày ở đầu giữ ở đầu', () => {
  assert.equal(sapXepO('8/11: Máy đổi tiếp tục chảy nước.\n14/06: KT gọi hướng dẫn\n15/06: Gọi lại khách\n16/09: Đăng ký máy đổi', '2026-06-14'),
    '14/06: KT gọi hướng dẫn\n15/06: Gọi lại khách\n16/09: Đăng ký máy đổi\n8/11: Máy đổi tiếp tục chảy nước.')
  assert.equal(sapXepO('7/10: Mang máy về\n16/10: Sơn gel\n20/10: Chảy nước đục\nHẹn khách chậm nhất 26/12 sẽ sửa\n16/09: [Nhập từ file] a\n16/09: Đã tạo hồ sơ', '2026-09-14'),
    '16/09: [Nhập từ file] a\n16/09: Đã tạo hồ sơ\n7/10: Mang máy về\n16/10: Sơn gel\n20/10: Chảy nước đục\nHẹn khách chậm nhất 26/12 sẽ sửa')
  assert.equal(sapXepO('Ghi chú đầu\n20/10: b\n05/10: a', '2026-09-01'), 'Ghi chú đầu\n05/10: a\n20/10: b')
  assert.equal(sapXepO('05/01/2027: c\n20/12: b', '2026-12-10'), '20/12: b\n05/01/2027: c')
  assert.equal(sapXepO('', '2026-09-01'), '')
})

test('chèn dòng mới đúng chỗ theo ngày giữa các dòng có sẵn (dòng cũ giữ nguyên thứ tự và chữ)', () => {
  assert.equal(chenDongTheoNgay('7/10: a\n20/10: c\nHẹn khách', ['16/10: b', '16/09: z', '02/11: d'], '2026-09-14'), '16/09: z\n7/10: a\n16/10: b\n20/10: c\nHẹn khách\n02/11: d')
  assert.equal(chenDongTheoNgay('8/11: x\n14/06: y', ['15/06: z'], '2026-06-14'), '8/11: x\n14/06: y\n15/06: z')   // ô cũ chưa sắp → không tự đảo dòng cũ
  assert.equal(chenDongTheoNgay('', ['15/06: z'], '2026-06-14'), '15/06: z')
  assert.equal(chenDongTheoNgay('Ghi chú đầu', ['15/06: z'], '2026-06-14'), 'Ghi chú đầu\n15/06: z')
})

test('ghi chú gửi app (v3): đối tượng { noi_dung, ngay } — ngày lấy từ đầu nội dung', () => {
  assert.deepEqual(ghiChuCoNgay(['07/10/2026: Mang máy về', 'không ngày']), [{ noi_dung: '07/10/2026: Mang máy về', ngay: '2026-10-07' }, { noi_dung: 'không ngày', ngay: null }])
})

test('DB v3: gửi ghi chú dạng đối tượng có ngày; v2 vẫn gửi chuỗi', async () => {
  for (const [v3, kieu] of [[true, 'object'], [false, 'string']]) {
    const g = sheetGia(), goi = []
    g.tab['Chi tiết máy'][2][9] = 'Loại lỗi'; g.tab['Chi tiết máy'][2][10] = 'Mã ticket'
    for (const r of [3, 4, 5, 6]) g.tab['Chi tiết máy'][r][9] = 'Rò nước đáy'
    g.tab['Chi tiết máy'][4][10] = 'GWT-260033'
    const db = { coHam: async () => ({ co: true, v2: true, v3 }), doc: async () => ({ luc: '2026-11-09T07:00:00Z', doi: [] }),
      ghi: async (p) => { goi.push(p); return { ticket_code: p.ticket_code ?? 'TK-X', moi: false, lien_ket: 'ma', them_ghi_chu: 0 } } }
    await chayCts20({ ch: CH, api: g.api, db, homNay: '2026-11-09' })
    const p = goi.find((x) => x.ticket_code === 'GWT-260033')
    assert.equal(typeof p.ghi_chu[0], kieu)
    if (v3) assert.deepEqual(p.ghi_chu, [{ noi_dung: '08/11/2026: Máy đổi tiếp tục chảy nước.', ngay: '2026-11-08' }])
  }
})

test('sắp xếp một lần: chỉ các dòng có serial được chọn, chỉ ô đổi; giữ đủ các dòng chữ (đổi chỗ, không đổi chữ)', () => {
  const v = chiTiet()
  v[4][8] = '8/11: Máy đổi tiếp tục chảy nước.\n14/06: KT gọi\n15/06: gọi lại'
  v[3][8] = '20/10: b\n05/10: a'                                                 // dòng không được chọn → không đụng
  const k = keHoachSapXep(docChiTiet(v), ['F00000266V9400030015', 'F00000266V9400030093'.replace('93', '99')])
  assert.deepEqual(k, [{ hang: 5, cot: 8, cu: v[4][8], moi: '14/06: KT gọi\n15/06: gọi lại\n8/11: Máy đổi tiếp tục chảy nước.' }])
  assert.deepEqual(keHoachSapXep(docChiTiet(v), ['F00000266V9400030093']), [{ hang: 4, cot: 8, cu: '20/10: b\n05/10: a', moi: '05/10: a\n20/10: b' }])
  v[4][8] = '14/06: a\n15/06: b'
  assert.deepEqual(keHoachSapXep(docChiTiet(v), ['F00000266V9400030015']), [])
})

// ───── ticket thử / Cancel (09/11: TK-2609-001 là dữ liệu thử) ─────
test('bo_qua_ticket: dòng mang mã đó không gửi ghi chú; ticket đó không thêm / cập nhật dòng; không dùng để so trùng; mã đó nằm trong "tranh" để DB không nối. Ticket Cancel không thêm dòng; dòng đã nối với ticket vừa Cancel giữ nguyên, báo một lần', async () => {
  const ch = { ...CH, bo_qua_ticket: ['TK-2609-001'] }
  assert.equal(boQuaTicket({ ticket_code: 'TK-2609-001', ticket_type: 'Rò rỉ nước' }, ch), true)
  assert.equal(boQuaTicket({ ticket_code: 'TK-2609-002', ticket_type: 'Rò rỉ nước' }, ch), false)
  const g = sheetGia(), goi = []
  const t = g.tab['Chi tiết máy']
  t[2][9] = 'Loại lỗi'; t[2][10] = 'Mã ticket'
  for (const r of [3, 4, 5, 6]) t[r][9] = 'Rò nước đáy'
  t[3][10] = 'TK-2609-001'; t[3][8] = '17/10: ghi chú thử'                         // dòng 4: ticket thử
  t[4][10] = 'GWT-260033'                                                          // dòng 5: ticket sẽ thành Cancel
  const doi = [
    { ticket_code: 'TK-2609-001', serial: 'F00000266V9400030093', ticket_type: 'Rò rỉ nước', state: 'Open', created_at: '2026-05-08T02:00:00Z', ghi_chu: [{ noi_dung: 'thử mới', created_at: '2026-11-09T05:00:00Z' }] },
    { ticket_code: 'GWT-260033', serial: 'F00000266V9400030015', ticket_type: 'Rò rỉ nước', state: 'Cancel', created_at: '2026-06-14T02:00:00Z', ghi_chu: [{ noi_dung: 'huỷ', created_at: '2026-11-09T05:00:00Z' }] },
    { ticket_code: 'TK-2611-090', serial: 'F00000266V9400030047', ticket_type: 'Rò rỉ nước', state: 'Cancel', created_at: '2026-11-01T02:00:00Z', ghi_chu: [] },
    // ticket thật cùng serial ±7 ngày với dòng của ticket thử → KHÔNG bị coi là trùng (dòng thử không tính) → được thêm
    { ticket_code: 'TK-2605-050', serial: 'F00000266V9400030093', ticket_type: 'Rò rỉ nước', state: 'Open', created_at: '2026-05-09T02:00:00Z', ghi_chu: [{ noi_dung: 'KT kiểm tra', created_at: '2026-11-09T05:00:00Z' }] },
  ]
  const db = { coHam: async () => ({ co: true, v2: true, v3: false }), doc: async () => ({ luc: '2026-11-09T07:00:00Z', doi }),
    ghi: async (p) => { goi.push(p); return { ticket_code: p.ticket_code ?? 'TK-X', moi: false, lien_ket: 'ma', them_ghi_chu: 0 } } }
  const r1 = await chayCts20({ ch, api: g.api, db, homNay: '2026-11-09' })
  assert.ok(!goi.some((p) => p.ticket_code === 'TK-2609-001'))
  assert.ok(goi.every((p) => p.tranh.includes('TK-2609-001')))
  const ct = docChiTiet(g.tab['Chi tiết máy'])
  const ma = ct.dong.map((d) => d.ma)
  assert.equal(ma.filter((x) => x === 'TK-2609-001').length, 1); assert.equal(ct.dong.find((d) => d.ma === 'TK-2609-001').huong, '17/10: ghi chú thử')
  assert.ok(!ma.includes('TK-2611-090')); assert.ok(ma.includes('TK-2605-050'))
  assert.equal(ct.dong.find((d) => d.ma === 'GWT-260033').huong, '8/11: Máy đổi tiếp tục chảy nước.')   // Cancel: giữ nguyên, không nối ghi chú
  assert.equal(r1.kq.canh_bao.filter((x) => /GWT-260033.*Cancel/.test(x)).length, 1)
  const r2 = await chayCts20({ ch, api: g.api, db, tt: { ...r1.tt, moc: undefined }, homNay: '2026-11-09' })
  assert.equal(r2.kq.canh_bao.filter((x) => /GWT-260033.*Cancel/.test(x)).length, 0)  // chỉ báo một lần
})

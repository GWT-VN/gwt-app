// Sổ kho NX trên Google Sheet (admin/kho/nx-sheet.mjs): dựng dòng các tab từ dữ liệu sổ wh_master + đọc ô người dùng gõ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TAB_NX, dongTon, dongNhatKy, dongChoDuyet, dongKiemKe, dongBaoCao, dongDanhMuc, docMaDuyet, docSoDem, nhatKyTheoThang, dongSerialTheoMa, dongLichSuMay, oLink, tachLinkGhiChu, docSuaNhatKy, anhChupNhatKy, truocSau, dongLichSuSua, NK, dauTab, tabCanGhi, nguoiSua, tomTatKho, dongTomTat } from './nx-sheet.mjs'

test('đủ các tab sổ cố định (Nhật ký tách theo tháng, dựng riêng), đúng tên mà tab Hướng dẫn nhắc tới', () => {
  assert.deepEqual(Object.values(TAB_NX).map((t) => t.ten), ['Tồn — Nguyễn Xiển', 'Chờ duyệt', 'Kiểm kê', 'Báo cáo tháng', 'Danh mục mã'])
  for (const t of Object.values(TAB_NX)) assert.ok(t.cot.length > 0)
})

test('Tồn: số nguyên, cảnh báo khi dưới tồn tối thiểu, ngày dd/mm/yyyy, sắp theo mã', () => {
  const d = dongTon([
    { internal_code: 'PRE', name: 'Lõi pre', category_l2: 'Filter', don_vi: 'Cái', tong_nhap: '6', tong_xuat: '5', ton_cuoi: '1', ton_toi_thieu: '2', cap_nhat_gan_nhat: '2026-10-30' },
    { internal_code: 'CTD50NG', name: 'CTD50', category_l2: 'POU', don_vi: null, tong_nhap: '6', tong_xuat: '0', ton_cuoi: '6', ton_toi_thieu: null, cap_nhat_gan_nhat: '2026-06-24' },
  ])
  assert.deepEqual(d[0], ['CTD50NG', 'CTD50', 'POU', '', 6, 0, 6, '', '', '24/06/2026'])
  assert.deepEqual(d[1].slice(6, 9), [1, 2, 'Sắp hết'])
})

test('Nhật ký: mới nhất trước, trạng thái tiếng Việt, link tin Discord từ discord_msg_id', () => {
  const d = dongNhatKy([
    { ngay: '2026-08-05', loai: 'Xuất', internal_code: 'GT-PCF10-F02G', name: 'PCF GN610', raw_name: 'Pcf610', qty: '1', purpose: 'vtp', note: null, keeper: 'Ngọc Bình', review_status: 'approved', discord_msg_id: '1500000000000000001', created_at: '2026-08-05T03:00:00Z' },
    { ngay: '2026-08-06', loai: 'Nhập', internal_code: null, name: null, raw_name: 'Pre', qty: '6', purpose: null, note: 'x', keeper: 'DPLinh', review_status: 'need_review', discord_msg_id: 'seed-1', created_at: '2026-08-06T03:00:00Z' },
  ])
  assert.equal(d[0][0], '06/08/2026'); assert.equal(d[0][9], 'chờ duyệt mã'); assert.equal(d[0][10], '')
  assert.equal(d[1][9], 'đã vào sổ'); assert.match(d[1][10], /discord\.com\/channels\/\d+\/1484056527173062737\/1500000000000000001$/)
})

test('Chờ duyệt: cột A = id (khoá), ô "Mã duyệt" để trống cho người gõ', () => {
  const d = dongChoDuyet([{ id: 42, ngay: '2026-08-06', loai: 'Nhập', raw_name: 'Pre', qty: 6, purpose: 'lắp', suggest_code: 'GTEP-50A01-G', suggest_name: 'Tiền lọc', keeper: 'DPLinh', discord_msg_id: '1500000000000000002' }])
  assert.equal(d[0][0], 42); assert.equal(d[0][10], ''); assert.equal(d[0][6], 'GTEP-50A01-G')
})

test('Kiểm kê + Báo cáo + Danh mục mã', () => {
  assert.deepEqual(dongKiemKe([{ internal_code: 'A', name: 'Aa', don_vi: 'Cái', ton_cuoi: '3' }]), [['A', 'Aa', 'Cái', 3, '', '', '']])
  assert.deepEqual(dongBaoCao([{ internal_code: 'A', name: 'Aa', don_vi: null, dau_ky: '1', nhap: '2', xuat: '1', dieu_chinh: '0', cuoi_ky: '2' }]), [['A', 'Aa', '', 1, 2, 1, 0, 2]])
  assert.deepEqual(dongDanhMuc([{ 'Mã nội bộ': 'PRE', 'Tên ngắn gọn (đề xuất)': 'Lõi pre', 'Danh mục cấp 2': 'Filter' }]), [['Lõi pre — PRE', 'PRE', 'Lõi pre', 'Filter']])
})

test('đọc ô "Mã duyệt": "Tên — Mã" hoặc mã gõ tay; "BỎ QUA" = từ chối; ô trống / đã xử lý thì bỏ', () => {
  const ma = new Set(['GTEP-50A01-G', 'GASDEN'])
  const r = docMaDuyet([
    ['id', 'Ngày', '', '', '', '', '', '', '', '', 'Mã duyệt', 'Kết quả'],
    [42, '', '', 'Pre', '', '', '', '', '', '', 'Tiền lọc GE — GTEP-50A01-G', '', '', 'hien@gwt.vn · 04/11 14:02'],
    [43, '', '', 'Gas đen', '', '', '', '', '', '', 'gasden', ''],
    [44, '', '', 'Gel', '', '', '', '', '', '', 'bỏ qua', ''],
    [45, '', '', 'X', '', '', '', '', '', '', 'MA-LA', ''],
    [46, '', '', 'Y', '', '', '', '', '', '', '', ''],
    [47, '', '', 'Z', '', '', '', '', '', '', 'GASDEN', '✅ đã duyệt'],
  ], ma)
  assert.deepEqual(r, [
    { id: 42, ten: 'Pre', ma: 'GTEP-50A01-G', hang: 2, nguoi: 'hien@gwt.vn' }, { id: 43, ten: 'Gas đen', ma: 'GASDEN', hang: 3, nguoi: 'sheet (không rõ người)' },
    { id: 44, ten: 'Gel', bo_qua: true, hang: 4, nguoi: 'sheet (không rõ người)' }, { id: 45, ten: 'X', loi: 'Mã "MA-LA" không có trong danh mục', hang: 5, nguoi: 'sheet (không rõ người)' },
  ])
})

test('đọc "SL đếm" ở Kiểm kê: chỉ ô có số (≥ 0)', () => {
  assert.deepEqual(docSoDem([['Mã', 'Tên', 'ĐVT', 'Tồn hệ thống', 'SL đếm', 'Kết quả'], ['A', '', '', 3, '2', ''], ['B', '', '', 1, '', ''], ['C', '', '', 0, 'abc', ''], ['D', '', '', 5, '0', '']]),
    [{ ma: 'A', so_dem: 2, hang: 2, nguoi: 'sheet (không rõ người)' }, { ma: 'D', so_dem: 0, hang: 5, nguoi: 'sheet (không rõ người)' }])
})

test('Nhật ký tách theo tháng: tháng mới nhất trước; trong tháng gom theo NGÀY (mới nhất trước), mỗi ngày một dòng tiêu đề đếm nhập/xuất', () => {
  const r = (ngay, loai, ten, t) => ({ ngay, loai, internal_code: null, name: null, raw_name: ten, qty: 1, purpose: 'lý do ' + ten, note: null, keeper: 'A', review_status: 'approved', discord_msg_id: 'x', created_at: t })
  const ds = nhatKyTheoThang([
    r('2026-10-30', 'Xuất', 'a', '2026-11-04T01:00:00Z'), r('2026-11-02', 'Nhập', 'b', '2026-11-02T01:00:00Z'),
    r('2026-11-04', 'Xuất', 'c', '2026-11-04T02:00:00Z'), r('2026-11-04', 'Nhập', 'd', '2026-11-04T03:00:00Z'), r('2026-11-04', 'Xuất', 'e', '2026-11-04T04:00:00Z'),
  ])
  assert.deepEqual(ds.map((t) => t.ten), ['Nhật ký 11/2026', 'Nhật ký 10/2026'])
  const t = ds[0]
  assert.equal(t.dong[0][0], '📅 04/11/2026 · 1 nhập · 2 xuất'); assert.deepEqual(t.tieu_de, [0, 4])
  assert.deepEqual(t.dong.slice(1, 4).map((d) => d[4]), ['c', 'd', 'e'])           // trong ngày: theo thứ tự ghi
  assert.equal(t.dong[1][6], 'lý do c')                                              // cột Lý do / cho ai
  assert.equal(t.dong[4][0], '📅 02/11/2026 · 1 nhập · 0 xuất')
  assert.equal(ds[1].dong.length, 2)
})

test('Serial theo mã: sắp theo mã rồi serial, nhãn trạng thái + sự kiện tiếng Việt, link máy trên app (serial chờ duyệt: không link)', () => {
  const d = dongSerialTheoMa([
    { serial: 'F2', internal_code: 'CTS10NW', ten: 'CTS10 trắng', trang_thai_nhan: 'Tồn kho', su_kien_cuoi: 'tinh_trang', luc_cuoi: '2026-11-04T02:24:08Z', ghi_chu_cuoi: 'vỏ ố' },
    { serial: 'F1', internal_code: 'CTS10NB', ten: 'CTS10 đen', trang_thai_nhan: 'Đã lắp (khách)', su_kien_cuoi: null },
    { serial: 'NEW1', internal_code: 'CTS10NB', ten: null, trang_thai_nhan: 'Chờ duyệt (chưa có trong danh sách)', cho_duyet: true },
  ])
  assert.deepEqual(d.map((r) => r[2]), ['F1', 'NEW1', 'F2'])
  assert.deepEqual(d[2].slice(3, 7), ['Tồn kho', 'Tình trạng', '04/11/2026', 'vỏ ố']); assert.equal(d[2][7], 'https://customer-support-three-puce.vercel.app/may/F2')
  assert.equal(d[1][7], '')
})

test('Lịch sử máy: giờ VN, bỏ tiền tố bot-kho:, nhãn sự kiện, đánh dấu TEST', () => {
  const [r] = dongLichSuMay([{ luc: '2026-11-04T02:24:08Z', serial: 'F1', internal_code: 'CTS10NB', su_kien: 'kho_xuat', ghi_chu: 'x', boi: 'bot-kho:Thanh Hiền', discord_msg_id: '1567363793040842913', test_batch: 'kenh-test' }])
  assert.equal(r[0], '04/11/2026, 09:24'); assert.equal(r[3], 'Xuất kho'); assert.equal(r[5], 'Thanh Hiền'); assert.equal(r[8], 'TEST')
  assert.match(r[6], /1567363793040842913$/)
})

test('link gọn: URL → nhãn ngắn có link; ô không phải URL giữ nguyên; ghi chú tách link ảnh + bỏ link tin', () => {
  assert.deepEqual(oLink('https://discord.com/x', 'tin ↗'), { userEnteredValue: { stringValue: 'tin ↗' }, textFormatRuns: [{ startIndex: 0, format: { link: { uri: 'https://discord.com/x' } } }] })
  assert.deepEqual(oLink('', 'tin ↗'), { userEnteredValue: { stringValue: '' } })
  assert.deepEqual(tachLinkGhiChu('Tình trạng CTS10: thiếu gas · Ảnh/video: https://drive.google.com/a · Tin: https://discord.com/b'),
    { chu: 'Tình trạng CTS10: thiếu gas', anh: 'https://drive.google.com/a' })
  const [r] = dongLichSuMay([{ luc: '2026-11-04T02:24:08Z', serial: 'F1', su_kien: 'tinh_trang', ghi_chu: 'x · Ảnh/video: https://drive.google.com/a', boi: 'bot-kho:A', discord_msg_id: '1567363793040842913' }])
  assert.equal(r[4], 'x'); assert.equal(r[7], 'https://drive.google.com/a')
})

test('Nhật ký sửa trên Sheet: so với ảnh chụp lần ghi trước → sửa đúng trường; huỷ có lý do; lỗi rõ ràng; dòng tiêu đề / không đổi → bỏ', () => {
  const dong = (id, x = {}) => { const r = ['03/11/2026', 'Xuất', 'CTD50NG', 'Máy CTD50', 'ctd50', 2, 'ship vtp', '', 'A', 'đã vào sổ', '', '', '', '', id]; for (const [k, v] of Object.entries(x)) r[NK[k]] = v; return r }
  const anh = anhChupNhatKy([{ dong: [dong(1), dong(2), dong(3), dong(4), dong(5), ['📅 03/11/2026 · 0 nhập · 5 xuất', ...Array(14).fill('')]] }])
  assert.deepEqual(Object.keys(anh), ['1', '2', '3', '4', '5'])
  const vals = [NK, dong(1, { sl: 3, ly_do: 'ship vtp HN', sua_boi: 'hien@gwt.vn · 04/11 14:02' }), dong(2, { huy: 'nhắn trùng' }),
    dong(3, { ngay: '4/11/2026', loai: 'nhập', ma: 'Lõi PP — LX-PP-003' }), dong(4, { sl: 'abc', ma: 'KHONGCO' }), dong(5)]
  const r = docSuaNhatKy('Nhật ký 11/2026', vals, anh, new Set(['CTD50NG', 'LX-PP-003']))
  assert.deepEqual(r.map(({ tab, ...x }) => x), [
    { id: 1, nguoi: 'hien@gwt.vn', hang: 2, sua: { qty: 3, purpose: 'ship vtp HN' } },
    { id: 2, nguoi: 'sheet (không rõ người)', hang: 3, huy: 'nhắn trùng' },
    { id: 3, nguoi: 'sheet (không rõ người)', hang: 4, sua: { ngay: '2026-11-04', loai: 'Nhập', internal_code: 'LX-PP-003' } },
    { id: 4, nguoi: 'sheet (không rõ người)', hang: 5, loi: 'Mã "KHONGCO" không có trong danh mục; SL "abc" không hợp lệ' },
  ])
})

test('Lịch sử sửa: trước → sau dễ đọc, bỏ trường không đổi; nhãn hành động / nguồn tiếng Việt', () => {
  assert.equal(truocSau({ qty: 5, purpose: null }, { qty: 4, purpose: 'hàng về' }), 'SL: 5 → 4; lý do: (trống) → hàng về')
  assert.equal(truocSau({ internal_code: 'A', ton: 4 }, { internal_code: 'A', so_dem: 2, chenh: -2 }), 'tồn sổ: 4; đếm: 2; chênh: -2')
  const [r] = dongLichSuSua([{ luc: '2026-11-04T07:02:00Z', hanh_dong: 'sua', nguon: 'sheet', nguoi: 'hien@gwt.vn', dong_id: '12', internal_code: 'CTD50NG',
    raw_name: 'ctd50', truoc: { qty: 5 }, sau: { qty: 4 }, ly_do: 'sua' }])
  assert.deepEqual(r, ['04/11/2026, 14:02', 'Sửa', 'Sheet', 'hien@gwt.vn', '12', 'CTD50NG', 'ctd50', 'SL: 5 → 4', ''])
})

test('chỉ ghi tab có thay đổi: nội dung giống lần trước → bỏ; đổi / ép ghi / tab vừa có ô người dùng gõ → ghi', () => {
  const a = { ten: 'Tồn', cot: ['Mã'], dong: [['A']] }, b = { ten: 'Chờ duyệt', cot: ['id'], dong: [[1]] }
  const cu = { 'Tồn': dauTab(a), 'Chờ duyệt': dauTab(b) }
  assert.deepEqual([...tabCanGhi([a, b], cu)], [])
  assert.deepEqual([...tabCanGhi([{ ...a, dong: [['A'], ['B']] }, b], cu)], ['Tồn'])
  assert.deepEqual([...tabCanGhi([a, b], cu, { buoc: new Set(['Chờ duyệt']) })], ['Chờ duyệt'])
  assert.deepEqual([...tabCanGhi([a, b], cu, { ep: true })], ['Tồn', 'Chờ duyệt'])
  assert.deepEqual([...tabCanGhi([a, b], {})], ['Tồn', 'Chờ duyệt'], 'chưa có dấu (lần đầu) → ghi hết')
})

test('người sửa: lấy email trong dấu; ô trống hoặc đang chứa lời báo ❌ của bot → không rõ người', () => {
  assert.equal(nguoiSua('hien@gwt.vn · 04/11 14:02'), 'hien@gwt.vn')
  assert.equal(nguoiSua('❌ Mã "ABC" không có trong danh mục — sửa lại ô cho đúng'), 'sheet (không rõ người)')
  assert.equal(nguoiSua(''), 'sheet (không rõ người)')
})

test('tóm tắt CEO: đếm mã có tồn / sắp hết / âm, nhập-xuất 7 ngày, top xuất 30 ngày, chờ duyệt; cảnh báo khi chưa chốt đầu kỳ', () => {
  const homNay = new Date('2026-11-04T05:00:00Z')
  const t = tomTatKho({ homNay,
    ton: [{ internal_code: 'A', name: 'Máy A', ton_cuoi: 5, ton_toi_thieu: 10 }, { internal_code: 'B', name: 'Lõi B', ton_cuoi: 20, ton_toi_thieu: 2 },
          { internal_code: 'C', name: 'Gas C', ton_cuoi: -2 }, { internal_code: 'D', name: 'Hết D', ton_cuoi: 0 }],
    nhatKy: [{ ngay: '2026-11-03', loai: 'Xuất', internal_code: 'A', name: 'Máy A', qty: 2, review_status: 'approved' },
             { ngay: '2026-11-02', loai: 'Nhập', internal_code: 'B', name: 'Lõi B', qty: 10, review_status: 'approved' },
             { ngay: '2026-10-20', loai: 'Xuất', internal_code: 'B', name: 'Lõi B', qty: 6, review_status: 'approved' },
             { ngay: '2026-11-03', loai: 'Xuất', internal_code: null, raw_name: 'lạ', qty: 1, review_status: 'need_review' }],
    choDuyet: [{ id: 1 }] })
  const m = Object.fromEntries(t.so.map((r) => [r[0], r[1]]))
  assert.equal(m['Mã hàng đang có tồn'], 2)                       // A, B (C âm, D = 0)
  assert.equal(m['Mã sắp hết (dưới mức tối thiểu)'], 1)           // A: 5 < 10
  assert.equal(m['Mã tồn ÂM (sổ đang lệch)'], 1)                  // C
  assert.equal(m['Nhập 7 ngày qua'], '1 lần'); assert.equal(m['Xuất 7 ngày qua'], '1 lần')   // dòng chờ duyệt KHÔNG tính
  assert.equal(m['Xuất nhiều nhất 30 ngày'], 'Lõi B')
  assert.equal(m['Đang chờ xác nhận mã'], '1 dòng')
  assert.match(t.canhBao, /CHƯA CHỐT ĐẦU KỲ/)
  assert.equal(tomTatKho({ homNay, daChotDauKy: true }).canhBao, null)
  assert.ok(t.cau.some((c) => /2 mã hàng còn tồn/.test(c)))
  const h = dongTomTat(t)
  assert.equal(h[0][1], 'tieu_de'); assert.equal(h[1][1], 'canh_bao'); assert.ok(h.every(([r]) => r.length === 3))
})

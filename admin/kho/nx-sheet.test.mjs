// Sổ kho NX trên Google Sheet (admin/kho/nx-sheet.mjs): dựng dòng các tab từ dữ liệu sổ wh_master + đọc ô người dùng gõ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TAB_NX, dongTon, dongNhatKy, dongChoDuyet, dongKiemKe, dongBaoCao, dongDanhMuc, docMaDuyet, docSoDem } from './nx-sheet.mjs'

test('đủ 6 tab sổ, đúng tên mà tab Hướng dẫn nhắc tới', () => {
  assert.deepEqual(Object.values(TAB_NX).map((t) => t.ten), ['Tồn — Nguyễn Xiển', 'Nhật ký', 'Chờ duyệt', 'Kiểm kê', 'Báo cáo tháng', 'Danh mục mã'])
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
  assert.deepEqual(dongKiemKe([{ internal_code: 'A', name: 'Aa', don_vi: 'Cái', ton_cuoi: '3' }]), [['A', 'Aa', 'Cái', 3, '', '']])
  assert.deepEqual(dongBaoCao([{ internal_code: 'A', name: 'Aa', don_vi: null, dau_ky: '1', nhap: '2', xuat: '1', dieu_chinh: '0', cuoi_ky: '2' }]), [['A', 'Aa', '', 1, 2, 1, 0, 2]])
  assert.deepEqual(dongDanhMuc([{ 'Mã nội bộ': 'PRE', 'Tên ngắn gọn (đề xuất)': 'Lõi pre', 'Danh mục cấp 2': 'Filter' }]), [['Lõi pre — PRE', 'PRE', 'Lõi pre', 'Filter']])
})

test('đọc ô "Mã duyệt": "Tên — Mã" hoặc mã gõ tay; "BỎ QUA" = từ chối; ô trống / đã xử lý thì bỏ', () => {
  const ma = new Set(['GTEP-50A01-G', 'GASDEN'])
  const r = docMaDuyet([
    ['id', 'Ngày', '', '', '', '', '', '', '', '', 'Mã duyệt', 'Kết quả'],
    [42, '', '', 'Pre', '', '', '', '', '', '', 'Tiền lọc GE — GTEP-50A01-G', ''],
    [43, '', '', 'Gas đen', '', '', '', '', '', '', 'gasden', ''],
    [44, '', '', 'Gel', '', '', '', '', '', '', 'bỏ qua', ''],
    [45, '', '', 'X', '', '', '', '', '', '', 'MA-LA', ''],
    [46, '', '', 'Y', '', '', '', '', '', '', '', ''],
    [47, '', '', 'Z', '', '', '', '', '', '', 'GASDEN', '✅ đã duyệt'],
  ], ma)
  assert.deepEqual(r, [
    { id: 42, ten: 'Pre', ma: 'GTEP-50A01-G', hang: 2 }, { id: 43, ten: 'Gas đen', ma: 'GASDEN', hang: 3 },
    { id: 44, ten: 'Gel', bo_qua: true, hang: 4 }, { id: 45, ten: 'X', loi: 'Mã "MA-LA" không có trong danh mục', hang: 5 },
  ])
})

test('đọc "SL đếm" ở Kiểm kê: chỉ ô có số (≥ 0)', () => {
  assert.deepEqual(docSoDem([['Mã', 'Tên', 'ĐVT', 'Tồn hệ thống', 'SL đếm', 'Kết quả'], ['A', '', '', 3, '2', ''], ['B', '', '', 1, '', ''], ['C', '', '', 0, 'abc', ''], ['D', '', '', 5, '0', '']]),
    [{ ma: 'A', so_dem: 2, hang: 2 }, { ma: 'D', so_dem: 0, hang: 5 }])
})

// Ghi sổ kho NX từ tin đã tách (admin/kho/nx-so.mjs) — dòng wh_master đúng khuôn kho v2, tên đã học tự vào sổ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dungDongSo } from './nx-so.mjs'
import { tachTin, chuanTen } from '../../shopee/kho-nx-doc.mjs'

const TIN = { id: '1500000000000000001', luc: '2026-11-03T03:00:00Z', ai: 'Ngọc Bình', ai_id: '592039352138203139', link: 'https://discord.com/channels/1/2/3' }
const tenGoi = new Map([[chuanTen('Gas đen'), { ma: 'GASDEN', ten: 'Bình gas sparkling (màu đen)' }], [chuanTen('Pcf 610'), { ma: 'GT-PCF10-F02G', ten: 'Bộ lọc GE PCF cho máy GN610' }]])
const boQua = new Set([chuanTen('thùng sách')])
const chay = (noiDung, them = {}) => dungDongSo(TIN, tachTin(noiDung, { thoiDiemGui: TIN.luc }), { tenGoi, boQua, goiY: new Map(), ...them })

test('tên đã học → dòng approved có mã; khuôn cột đúng kho v2 (warehouse NX, loai, qty, purpose, keeper…)', () => {
  const r = chay('3/11 kho xuất\nGas đen : 2 ship vtp\nPcf 610 : 1')
  assert.equal(r.bieu_tuong, '✅')
  assert.equal(r.dong.length, 2)
  assert.deepEqual(r.dong[0], {
    warehouse: 'NX', discord_msg_id: TIN.id, line_no: 1, ngay: '2026-11-03', loai: 'Xuất', internal_code: 'GASDEN',
    raw_name: 'Gas đen', qty: 2, purpose: 'ship vtp', note: null, counterparty: null, keeper: 'Ngọc Bình', keeper_id: TIN.ai_id,
    map_status: 'auto', match_kind: 'alias', match_sim: 1, suggest_code: 'GASDEN', suggest_name: 'Bình gas sparkling (màu đen)',
    suggest_candidates: null, review_status: 'approved', reviewed_by: 'bot:ten-goi', source_ts: TIN.luc,
  })
  assert.equal(r.dong[1].line_no, 2)
})

test('tên lạ → need_review, không có mã, kèm gợi ý search_catalog; tin có dòng chờ → ⏳', () => {
  const goiY = new Map([[chuanTen('Pre'), [{ internal_code: 'GTEP-50A01-G', name: 'Thiết bị tiền lọc', sim: 0.4, match_kind: 'ten' }]]])
  const r = chay('3/11 kho nhận\nGas đen : 1\nPre : 6c', { goiY })
  assert.equal(r.bieu_tuong, '⏳')
  const pre = r.dong[1]
  assert.equal(pre.internal_code, null); assert.equal(pre.review_status, 'need_review'); assert.equal(pre.map_status, 'pending')
  assert.equal(pre.suggest_code, 'GTEP-50A01-G'); assert.equal(pre.reviewed_by, null)
  assert.equal(pre.suggest_candidates.length, 1)
})

test('tên trong danh sách bỏ qua (không phải hàng kho) → không ghi; line_no vẫn liền mạch', () => {
  const r = chay('3/11 kho nhận\n01 thùng sách\nGas đen : 1')
  assert.deepEqual(r.dong.map((d) => [d.line_no, d.raw_name]), [[1, 'Gas đen']])
  assert.deepEqual(r.bo_qua, ['thùng sách'])
  assert.equal(r.bieu_tuong, '✅')
})

test('có dòng không đọc được → ❌ (vẫn ghi các dòng đọc được; sửa tin thì bot ghi lại)', () => {
  const r = chay('3/11 kho xuất\nGas đen : 1\nVan 1 chiều')
  assert.equal(r.bieu_tuong, '❌'); assert.equal(r.dong.length, 1); assert.equal(r.loi[0].dong, 'Van 1 chiều')
})

test('ghi chú món + ghi chú đoạn gộp vào cột note; nhiều đoạn giữ đúng loại / ngày', () => {
  const r = chay('30/9 kho xuất\nGas đen : 1\nKho nhập\n01 cts20 (khách trả)\n- Thiếu dây nguồn')
  assert.deepEqual(r.dong.map((d) => [d.loai, d.ngay, d.raw_name, d.purpose, d.note]),
    [['Xuất', '2026-09-30', 'Gas đen', null, null], ['Nhập', '2026-09-30', 'cts20', 'khách trả', 'Thiếu dây nguồn']])
})

test('không phải phiếu → không ghi, không thả biểu tượng', () => {
  const r = chay('Xuất giúp chị 1 bình gas nhé')
  assert.deepEqual(r.dong, []); assert.equal(r.bieu_tuong, null); assert.equal(r.trang_thai, 'khong_phai_phieu')
})

test('tên khớp cả khi khác dấu cách ("Pcf610" = "Pcf 610", "nf620" = "Nf 620")', () => {
  const r = chay('3/11 kho xuất\nPcf610 : 1\ngas  đen : 1')
  assert.deepEqual(r.dong.map((d) => d.internal_code), ['GT-PCF10-F02G', 'GASDEN'])
})

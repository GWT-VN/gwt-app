// Bắp trả lời "doanh số …" (admin/sales/doanh-so.mjs): cùng cách tính với tổng kết 20:00, chỉ ở kênh được phép.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { doanhSo, tinDoanhSo, khoangNgay, traDoanhSo, tieuDe } from './doanh-so.mjs'
import { tongKet } from './bao-don.mjs'

const D = (ma, nguon = 'sheet', x = {}) => ({ order_code: ma, nguon, source_tab: 'DON_POU', order_date: '2026-11-04', channel: 'Ecom',
  customer_name: 'Chị A', tong_vat: 1e6, tinh_trang_hang: 'Mới', ...x })
const DS = [
  D('A1', 'sheet', { order_date: '2026-11-01', tong_vat: 2e6 }),
  D('A1', 'app', { order_date: '2026-11-01', tong_vat: 9e9 }),                       // trùng mã → lấy bản Sheet
  D('A2', 'app', { order_date: new Date(2026, 10, 5), tong_vat: 5e6, channel: 'Trực tiếp', source_tab: 'DON_POE' }),
  D('A3', 'sheet', { order_date: '2026-11-05', tong_vat: 1e6, tinh_trang_hang: 'Hoàn hàng' }),
  D('A4', 'sheet', { order_date: '2026-11-10', tong_vat: 3e6, channel: null }),
  D('C1', 'sheet', { order_date: '2026-10-31', tong_vat: 7e6 }),
]

test('khoảng ngày: Sheet thắng app, bỏ Huỷ/Hoàn, gom theo kênh + loại; KHỚP tổng kết 20:00 cùng tháng', () => {
  const k = doanhSo(DS, '2026-11-01', '2026-11-10')
  assert.deepEqual([k.so, k.tien, k.huy], [3, 10e6, 1])
  assert.deepEqual(Object.fromEntries(k.kenh), { Ecom: { so: 1, tien: 2e6 }, 'Trực tiếp': { so: 1, tien: 5e6 }, 'Chưa ghi kênh': { so: 1, tien: 3e6 } })
  assert.deepEqual(Object.fromEntries(k.loai), { POU: { so: 2, tien: 5e6 }, POE: { so: 1, tien: 5e6 } })
  const t = tongKet(DS, '2026-11-10').thang
  assert.deepEqual([k.so, k.tien], [t.so, t.tien])
  assert.deepEqual([doanhSo(DS, '2026-10-31', '2026-10-31').tien, doanhSo(DS, '2026-11-02', '2026-11-04').so], [7e6, 0])
})

test('tin trả lời: tiêu đề theo khoảng, tổng nổi bật, từng nhóm có tỷ trọng; không lộ tên khách', () => {
  const s = tinDoanhSo(doanhSo(DS, '2026-11-01', '2026-11-10'), '2026-11-01', '2026-11-10', '2026-11-10')
  const d = s.split('\n')
  assert.equal(d[0], '📊 **Doanh số tháng 11/2026 · tính đến 10/11**')
  assert.equal(d[1], '# 10.000.000đ')
  assert.equal(d[2], '🧾 3 đơn · 1 đơn huỷ/hoàn không tính')
  assert.ok(d.includes('> Trực tiếp · **5.000.000đ** · 1 đơn · `50%`'))
  assert.ok(d.includes('> POU · **5.000.000đ** · 2 đơn · `50%`'))
  assert.match(d.at(-2), /^-# Gồm VAT/)
  assert.equal(d.at(-1), '📊 [Mở Sheet Sales](<https://docs.google.com/spreadsheets/d/1Ih-aXvN2nmqQ5LjNBmhQ4BQ4H3MzQ9qS57263yL2Hpk/edit>)')
  assert.ok(!s.includes('Chị A')); assert.ok(!s.includes('—'))
  assert.match(tinDoanhSo(doanhSo([], '2026-11-01', '2026-11-01'), '2026-11-01', '2026-11-01', '2026-11-10'), /Doanh số ngày 01\/11\/2026[\s\S]*Chưa có đơn nào/)
})

test('tiêu đề: cả tháng, một ngày, khoảng trong năm, khoảng qua năm', () => {
  assert.equal(tieuDe('2026-10-01', '2026-10-31', '2026-11-10'), 'Doanh số tháng 10/2026')
  assert.equal(tieuDe('2026-11-09', '2026-11-09', '2026-11-10'), 'Doanh số ngày 09/11/2026')
  assert.equal(tieuDe('2026-11-02', '2026-11-08', '2026-11-10'), 'Doanh số 02/11 → 08/11/2026')
  assert.equal(tieuDe('2025-12-15', '2026-01-10', '2026-11-10'), 'Doanh số 15/12/2025 → 10/01/2026')
})

test('khoảng ngày mặc định = đầu tháng → hôm nay; sai dạng / đảo ngược / quá 400 ngày → lỗi; đến tương lai → cắt về hôm nay', () => {
  assert.deepEqual(khoangNgay({}, '2026-11-10'), { tu: '2026-11-01', den: '2026-11-10' })
  assert.deepEqual(khoangNgay({ tu_ngay: '2026-10-01', den_ngay: '2026-12-31' }, '2026-11-10'), { tu: '2026-10-01', den: '2026-11-10' })
  assert.deepEqual(khoangNgay({ tu_ngay: '2026-11-05' }, '2026-11-10'), { tu: '2026-11-05', den: '2026-11-10' })
  assert.match(khoangNgay({ tu_ngay: '5/11' }, '2026-11-10').loi, /YYYY-MM-DD/)
  assert.match(khoangNgay({ tu_ngay: '2026-11-09', den_ngay: '2026-11-01' }, '2026-11-10').loi, /trước/)
  assert.match(khoangNgay({ tu_ngay: '2024-01-01' }, '2026-11-10').loi, /400/)
  assert.match(khoangNgay({ tu_ngay: '2026-12-01' }, '2026-11-10').loi, /sau hôm nay/)
})

const KENH_DT = '1517122864766124122', KHAC = '1484011603778211962', THREAD = '1600000000000000001'
const api = async (_, path) => (path === `/channels/${THREAD}` ? { status: 200, json: { parent_id: KENH_DT } } : { status: 200, json: { parent_id: null } })

test('chỉ kênh được phép (thread → kênh cha); kênh khác từ chối, KHÔNG đọc DB; lỗi DB → báo lỗi không đoán', async () => {
  let goi = 0
  const ketNoi = async (tu) => { goi++; assert.equal(tu, '2026-11-01'); return DS }
  const ctx = { duoc: new Set([KENH_DT]), api, ketNoi, homNay: () => '2026-11-10' }
  const ok = await traDoanhSo({ kenh_id: KENH_DT }, ctx)
  assert.ok(!ok.isError); assert.match(ok.content[0].text, /10\.000\.000đ/)
  assert.ok(!(await traDoanhSo({ kenh_id: THREAD }, ctx)).isError)
  const cam = await traDoanhSo({ kenh_id: KHAC }, ctx)
  assert.ok(cam.isError); assert.match(cam.content[0].text, /báo-cáo-doanh-thu/)
  assert.ok((await traDoanhSo({}, ctx)).isError)
  assert.equal(goi, 2)
  const hong = await traDoanhSo({ kenh_id: KENH_DT }, { ...ctx, ketNoi: async () => { throw new Error('timeout') } })
  assert.ok(hong.isError); assert.match(hong.content[0].text, /Chưa tra được doanh số/)
})

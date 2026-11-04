// Bộ tách tin kênh kho Nguyễn Xiển (anh Dũng chốt 03/11/2026: anh kỹ thuật chỉ nhắn tên + SL + nhập/xuất + lý do,
// bot tự đọc). Mẫu dựng theo tin THẬT của kênh (04→11/2026), đã bỏ tên người / địa chỉ khách.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tachTin, chuanTen } from './kho-nx-doc.mjs'

const GUI = '2026-11-03T03:00:00Z'       // 10:00 giờ VN
const t = (s, gui = GUI) => tachTin(s, { thoiDiemGui: gui })
const hang = (r) => r.doan.flatMap((d) => d.hang.map((h) => [d.loai, d.ngay, h.ten, h.sl, h.ly_do ?? null]))

test('"Tên : SL lý do" — giữ lý do sau số lượng', () => {
  const r = t('29/10 kho xuất\nGas đen : 1 ship vtp\nLõi pp : 1 thay nhà khách')
  assert.deepEqual(hang(r), [['Xuất', '2026-10-29', 'Gas đen', 1, 'ship vtp'], ['Xuất', '2026-10-29', 'Lõi pp', 1, 'thay nhà khách']])
  assert.deepEqual(r.loi, [])
})

test('"SL tên" (kiểu anh Linh), số 0 đứng đầu, gạch đầu dòng', () => {
  const r = t('23/9-kho xuất\n- 01 Bình gas\n02 lõi pcf gn 610')
  assert.deepEqual(hang(r), [['Xuất', '2026-09-23', 'Bình gas', 1, null], ['Xuất', '2026-09-23', 'lõi pcf gn 610', 2, null]])
})

test('đơn vị dính số: 6c, 01c, 96 b, x5, 2 hộp, 2 máy', () => {
  const r = t('13/10 kho nhận\nPre : 6c\nVòi ush10 : 01c\nBình gas đen mới : 96 b\nPhụ kiện tuyến : x5\nGel : 2 hộp\ncts20 : 2 máy')
  assert.deepEqual(r.doan[0].hang.map((h) => [h.ten, h.sl, h.ly_do ?? null]),
    [['Pre', 6, null], ['Vòi ush10', 1, null], ['Bình gas đen mới', 96, null], ['Phụ kiện tuyến', 5, null], ['Gel', 2, null], ['cts20', 2, null]])
  assert.equal(r.doan[0].loai, 'Nhập', '"kho nhận" = nhập')
})

test('"Tên SL" ở cuối dòng, kể cả tên có số / phân số và đơn vị cuối', () => {
  const r = t('3/9 kho xuất\nBình gas đen mới 01\nVan điện từ phi 25 01\nKép ren 1/2 10 cái\nDây điện 0.5 02 cuộn')
  assert.deepEqual(r.doan[0].hang.map((h) => [h.ten, h.sl]),
    [['Bình gas đen mới', 1], ['Van điện từ phi 25', 1], ['Kép ren 1/2', 10], ['Dây điện 0.5', 2]])
})

test('xuất + nhập trong một tin; đoạn sau không ghi ngày thì lấy ngày đoạn trước', () => {
  const r = t('30/9 kho xuất\nBình gas đen : 1\nKho nhập\nVỏ gas đen : 1\nLàm mềm 30a : 1')
  assert.deepEqual(hang(r), [['Xuất', '2026-09-30', 'Bình gas đen', 1, null], ['Nhập', '2026-09-30', 'Vỏ gas đen', 1, null], ['Nhập', '2026-09-30', 'Làm mềm 30a', 1, null]])
})

test('ngày ở dòng riêng phía trên (lỗi của bộ tách cũ: lấy nhầm ngày gửi tin)', () => {
  const r = t('9/10\nKho xuất\nGas đen : 1 nhà khách A\nKho nhập\nVỏ gas đen : 3 nhà khách A', '2026-10-12T01:41:00Z')
  assert.deepEqual(hang(r), [['Xuất', '2026-10-09', 'Gas đen', 1, 'nhà khách A'], ['Nhập', '2026-10-09', 'Vỏ gas đen', 3, 'nhà khách A']])
})

test('mỗi đoạn có ngày riêng', () => {
  const r = t('23/9-kho xuất\n- 01 Bình gas\n22/9-kho nhập\n- 01 vỏ bình gas')
  assert.deepEqual(hang(r).map((x) => x.slice(0, 3)), [['Xuất', '2026-09-23', 'Bình gas'], ['Nhập', '2026-09-22', 'vỏ bình gas']])
})

test('không ghi ngày → ngày gửi tin (giờ VN); "Xuất 2/7/2026" (động từ đứng trước ngày)', () => {
  assert.equal(t('Kho nhận\nVan giảm áp 05').doan[0].ngay, '2026-11-03')
  const r = t('Xuất 2/7/2026\nTủ điện 2T05 : 1 — bảo hành (tủ lỗi)')
  assert.deepEqual(hang(r), [['Xuất', '2026-07-02', 'Tủ điện 2T05', 1, 'bảo hành (tủ lỗi)']])
})

test('ngày tháng 12 nhắn đầu tháng 1 → năm trước', () => {
  assert.equal(t('30/12 kho xuất\nPre : 1', '2027-01-02T03:00:00Z').doan[0].ngay, '2026-12-30')
})

test('chữ sau dòng tiêu đề: là hàng thì ghi hàng; không thì là lý do chung của đoạn', () => {
  const a = t('28/10-kho nhận-2 kiện hàng')
  assert.deepEqual(hang(a), [['Nhập', '2026-10-28', 'kiện hàng', 2, null]])
  const b = t('22/4 Kho xuất cho showroom:\nCts10 : 1\nPre : 2')
  assert.deepEqual(hang(b).map((x) => x[4]), ['cho showroom', 'cho showroom'])
})

test('lý do trong ngoặc / sau gạch ngang ở kiểu "SL tên"; dòng "- ghi chú" không số = ghi chú của món trên', () => {
  const r = t('30/9-kho nhận\n01 cts20 (khách trả bảo hành)\n- Máy chưa xả hết nước\n- Thiếu dây nguồn\n02 lõi pre - thay định kỳ')
  assert.deepEqual(r.doan[0].hang.map((h) => [h.ten, h.sl, h.ly_do ?? null, h.ghi_chu ?? null]), [
    ['cts20', 1, 'khách trả bảo hành', 'Máy chưa xả hết nước; Thiếu dây nguồn'],
    ['lõi pre', 2, 'thay định kỳ', null],
  ])
})

test('tin trò chuyện / nhờ việc / không có dòng "kho xuất|nhập" → không phải phiếu', () => {
  for (const s of ['Xuất giúp chị 1 bình gas mới để chị ship cho đại lý nhé', 'ok r đó chị', 'Chị gửi mã vận đơn: 150213522957',
    '<@592039352138203139> tháng này các em kiểm kho giúp chị nhé', 'Nhận máy CTS20 reworked.'])
    assert.equal(t(s).la_phieu, false, s)
})

test('có tiêu đề mà dòng hàng không đọc được số lượng → báo lỗi đúng dòng (để thả ❌)', () => {
  const r = t('29/10 kho nhận\nKeo và băng dính bảo ôn')
  assert.equal(r.la_phieu, true); assert.equal(r.doan[0].hang.length, 0)
  assert.deepEqual(r.loi.map((l) => l.dong), ['Keo và băng dính bảo ôn'])
  const r2 = t('26/10 kho xuất\nTủ bao che : 1\nPre')
  assert.equal(r2.doan[0].hang.length, 1); assert.deepEqual(r2.loi.map((l) => l.dong), ['Pre'])
})

test('chuanTen: khớp đúng cách chuẩn hoá của kho v2 (wh_alias.raw_norm)', () => {
  assert.equal(chuanTen('Bình gas  đen-Mới!'), 'binh gas den moi')
  assert.equal(chuanTen('Lõi PCF GN610'), 'loi pcf gn610')
  assert.equal(chuanTen('Đồng hồ áp'), 'dong ho ap')
})

test('biến thể tiêu đề gặp trong kênh: "9/4/ kho xuất", "Ngày 25/8-kho xuất", "15/7/`026", "kho giao", "Nhập :" đứng riêng', () => {
  assert.deepEqual(hang(t('9/4/ kho xuất 61 bình gas mang đi nạp')), [['Xuất', '2026-04-09', 'bình gas', 61, 'mang đi nạp']])
  assert.equal(t('Ngày 25/8-kho xuất\n01 pcf 620').doan[0].ngay, '2026-08-25')
  assert.equal(t('15/7/`026 kho xuất\nPP upf10 : 01').doan[0].ngay, '2026-07-15')
  assert.deepEqual(hang(t('15/5/2026 kho giao oring : 2 gửi vtp')), [['Xuất', '2026-05-15', 'oring', 2, 'gửi vtp']])
  assert.deepEqual(hang(t('4/4 kho xuất\nPre : 1\nNhập :\nVỏ gas đen : 2')).map((x) => [x[0], x[2]]), [['Xuất', 'Pre'], ['Nhập', 'Vỏ gas đen']])
  assert.equal(t('Nhập hàng giúp chị nhé').la_phieu, false, '"Nhập" đứng riêng mới là tiêu đề')
})

test('dòng hàng: "Tên- 4 - (mới)", "và 20c oring", lý do đứng TRƯỚC số lượng ngay sau tiêu đề', () => {
  assert.deepEqual(t('7/7 kho xuất\nBình gas đen- 4 - (mới)').doan[0].hang.map((h) => [h.ten, h.sl, h.ly_do]), [['Bình gas đen', 4, 'mới']])
  assert.deepEqual(t('5/6 kho xuất\nvà 20c oring ctd50').doan[0].hang.map((h) => [h.ten, h.sl]), [['oring ctd50', 20]])
  assert.deepEqual(hang(t('19/5/2026 kho xuất trả khách 01 máy ctd50 bảo hành')), [['Xuất', '2026-05-19', 'máy ctd50 bảo hành', 1, 'trả khách']])
})

test('câu trò chuyện xen trong phiếu (đã có hàng) → ghi chú, không báo lỗi; dòng ngắn không số → vẫn lỗi', () => {
  const r = t('22/7 kho nhận\n01 cts10 khách trả\nĐã kiểm tra rò rỉ do 2 bơm nóng lạnh nhé chị.\nChị báo khách nha')
  assert.deepEqual(r.loi, []); assert.equal(r.doan[0].hang.length, 1)
  assert.match(r.doan[0].ghi_chu, /Chị báo khách nha/)
  assert.deepEqual(t('26/10 kho xuất\nTủ bao che : 1\nVan 1 chiều').loi.map((l) => l.dong), ['Van 1 chiều'])
})

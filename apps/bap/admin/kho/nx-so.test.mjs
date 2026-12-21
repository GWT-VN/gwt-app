// Ghi sổ kho NX từ tin đã tách (admin/kho/nx-so.mjs) — dòng wh_master đúng khuôn kho v2, tên đã học tự vào sổ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dungDongSo, duongDanAnh, tepKem, duyetTheoTenDaHoc } from './nx-so.mjs'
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

// ---------------------------------------------------------------- kế hoạch mỗi lượt chạy thật
import { keHoachLuot } from './nx-so.mjs'
const KT = '592039352138203139'
const tinM = (id, luc, noi_dung = '3/11 kho xuất\nGas đen : 1', them = {}) => ({ id, luc, sua: null, ai: 'Bình', ai_id: KT, bot: false, noi_dung, ...them })

test('lượt chạy: tin mới của kỹ thuật → ghi; tin người khác / bot / trước mốc bật → bỏ', () => {
  const tt = { bat_dau: '2026-11-03T09:00:00Z', tin: {} }
  const k = keHoachLuot(tt, [tinM('1', '2026-11-03T08:00:00Z'), tinM('2', '2026-11-03T09:30:00Z'), tinM('3', '2026-11-03T09:31:00Z', 'x', { ai_id: '999' }),
    tinM('4', '2026-11-03T09:32:00Z', 'x', { bot: true })], { kyThuat: new Set([KT]), daCoTrongSo: new Set() })
  assert.deepEqual(k.moi.map((m) => m.id), ['2']); assert.deepEqual(k.sua, []); assert.deepEqual(k.xoa, [])
})

test('lượt chạy: tin cũ trước mốc đã có trong sổ (kho v2 ghi tay) → không đụng; tin sau mốc có dòng trong sổ mà bot chưa ghi nhận (lượt trước lỗi giữa chừng) → ghi LẠI', () => {
  const k = keHoachLuot({ bat_dau: '2026-11-03T09:00:00Z', tin: {} },
    [tinM('1', '2026-11-01T09:30:00Z'), tinM('2', '2026-11-03T09:30:00Z'), tinM('3', '2026-11-03T09:40:00Z')], { kyThuat: new Set([KT]), daCoTrongSo: new Set(['1', '2']) })
  assert.deepEqual(k.moi.map((m) => m.id), ['3'])
  assert.deepEqual(k.sua.map((m) => m.id), ['2'])
})

test('lượt chạy: tin đã xử lý mà bị sửa (edited_timestamp khác) → đọc lại; không đổi → bỏ', () => {
  const tt = { bat_dau: '2026-11-01T00:00:00Z', tin: { 2: { sua: null, luc: '2026-11-03T09:30:00Z' }, 5: { sua: '2026-11-03T10:00:00Z', luc: '2026-11-03T09:40:00Z' } } }
  const k = keHoachLuot(tt, [tinM('2', '2026-11-03T09:30:00Z', 'a', { sua: '2026-11-03T10:05:00Z' }), tinM('5', '2026-11-03T09:40:00Z', 'b', { sua: '2026-11-03T10:00:00Z' })],
    { kyThuat: new Set([KT]), daCoTrongSo: new Set(['2', '5']) })
  assert.deepEqual(k.sua.map((m) => m.id), ['2']); assert.deepEqual(k.moi, [])
})

test('lượt chạy: tin đã xử lý nằm TRONG khoảng vừa đọc mà không còn → đã bị xoá; ngoài khoảng đọc → không đụng', () => {
  const tt = { bat_dau: '2026-11-01T00:00:00Z', tin: { 7: { sua: null, luc: '2026-11-03T09:35:00Z' }, 8: { sua: null, luc: '2026-10-20T09:00:00Z' } } }
  const k = keHoachLuot(tt, [tinM('2', '2026-11-03T09:30:00Z'), tinM('9', '2026-11-03T09:50:00Z')], { kyThuat: new Set([KT]), daCoTrongSo: new Set(), tuMs: Date.parse('2026-11-01T00:00:00Z') })
  assert.deepEqual(k.xoa, ['7'])
})

test('chế độ test: dòng sổ gắn nhãn test_batch (để dọn sạch khi chuyển sang kênh thật)', () => {
  const r = chay('3/11 kho nhập\nGas đen : 1', { testBatch: 'kenh-test' })
  assert.equal(r.dong[0].test_batch, 'kenh-test')
  assert.equal(chay('3/11 kho nhập\nGas đen : 1').dong[0].test_batch, undefined, 'chế độ thật: không có nhãn')
})

test('chế độ test: kyThuat = null → đọc tin của MỌI người (trừ bot)', () => {
  const k = keHoachLuot({ bat_dau: '2026-11-01T00:00:00Z', tin: {} },
    [tinM('2', '2026-11-03T09:30:00Z', 'x', { ai_id: '1199368921485164674' }), tinM('3', '2026-11-03T09:31:00Z', 'x', { bot: true })],
    { kyThuat: null, daCoTrongSo: new Set() })
  assert.deepEqual(k.moi.map((m) => m.id), ['2'])
})

// ---------------------------------------------------------------- ảnh kèm tin kho
import { ghepAnh } from './nx-so.mjs'
const anh = (n) => Array.from({ length: n }, (_, i) => ({ url: `https://cdn/x${i}.jpg`, filename: `x${i}.jpg` }))

test('ghép ảnh: ảnh trong chính tin kho + tin CHỈ có ảnh của cùng người trong ±15 phút (gần nhất); người khác / xa hơn → không', () => {
  const kho = [tinM('10', '2026-11-03T09:00:00Z', 'k', { anh: anh(1) }), tinM('20', '2026-11-03T10:00:00Z', 'k')]
  const tinAnh = [
    tinM('11', '2026-11-03T09:02:00Z', '', { anh: anh(2) }),                       // → 10
    tinM('12', '2026-11-03T09:20:00Z', '', { anh: anh(1) }),                       // 20 phút → không
    tinM('21', '2026-11-03T09:58:00Z', '', { anh: anh(1) }),                       // gần 20 hơn 10 → 20
    tinM('22', '2026-11-03T10:01:00Z', '', { anh: anh(1), ai_id: '999' }),         // người khác → không
  ]
  const g = ghepAnh(kho, tinAnh)
  assert.deepEqual(g.get('10').map((a) => a.tu), ['10', '11', '11'])
  assert.deepEqual(g.get('20').map((a) => a.tu), ['21'])
})

test('ghép ảnh: tin chỉ có ảnh mà CÓ chữ kho (là phiếu) thì không coi là ảnh kèm', () => {
  const g = ghepAnh([tinM('10', '2026-11-03T09:00:00Z', 'k')], [tinM('11', '2026-11-03T09:01:00Z', '3/11 kho xuất\nPre : 1', { anh: anh(1) })])
  assert.equal(g.get('10'), undefined)
})

test('thư mục Drive: Nguyễn Xiển / Năm / Tháng / Ngày theo NGÀY NHẬP XUẤT; chế độ test vào nhánh riêng', () => {
  assert.deepEqual(duongDanAnh('2026-10-02', { cheDo: 'that', tenKho: 'Nguyễn Xiển' }), ['Nguyễn Xiển', '2026', '10/2026', '02/10'])
  assert.deepEqual(duongDanAnh('2026-01-15', { cheDo: 'test', tenKho: 'Nguyễn Xiển' }), ['Nguyễn Xiển (TEST)', '2026', '01/2026', '15/01'])
})

test('tệp kèm: nhận ảnh VÀ video (theo content_type hoặc đuôi file); file khác bỏ; giữ dung lượng', () => {
  const r = tepKem([
    { url: 'u1', filename: 'a.png', content_type: 'image/png', size: 10 },
    { url: 'u2', filename: 'b.MOV', size: 300e6 },
    { url: 'u3', filename: 'c.mp4', content_type: 'video/mp4', size: 5e6 },
    { url: 'u4', filename: 'd.pdf', content_type: 'application/pdf', size: 1 },
  ])
  assert.deepEqual(r.map((x) => [x.filename, x.loai, x.size]), [['a.png', 'anh', 10], ['b.MOV', 'video', 300e6], ['c.mp4', 'video', 5e6]])
})

test('tin không ghi ngày (lấy ngày gửi) → ghi chú "(ngày gửi tin)" để kiểm lại', () => {
  const r = chay('kho xuất\nGas đen : 1 ship')
  assert.match(r.dong[0].note, /ngày gửi tin/)
  assert.equal(chay('03/11 kho xuất\nGas đen : 1 ship').dong[0].note, null)
})

test('tự duyệt dòng chờ theo tên đã học (kể cả khác dấu cách / hoa thường); tên chưa học → giữ nguyên', () => {
  const r = duyetTheoTenDaHoc([{ id: 1, raw_name: 'gas ĐEN' }, { id: 2, raw_name: 'Pcf610' }, { id: 3, raw_name: 'Lõi lạ' }], tenGoi)
  assert.deepEqual(r, [{ id: 1, ma: 'GASDEN' }, { id: 2, ma: 'GT-PCF10-F02G' }])
})

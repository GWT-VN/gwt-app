// node --test shopee/dinh-ky.test.mjs : cảnh báo tồn kho + báo cáo tuần tự động (Dũng chốt 2026-10-06, đăng #bắp-team để thử).
import test from 'node:test'
import assert from 'node:assert/strict'
import { chonTon, vietTon, tuanTruoc, soKy, vietTuan, chayTon, chayTuan, KENH_DICH } from './dinh-ky.mjs'

const NOW = Date.UTC(2026, 9, 12, 1, 0) // 08:00 thứ Hai 12/10/2026 giờ VN
const sp = [
  { item_id: 1, ten: 'Máy lọc CTD50', sku: 'CTD50NG', trang_thai: 'NORMAL', phan_loai: [{ model_id: 0, ten: '', sku: 'CTD50NG', ton: 0 }] },
  { item_id: 2, ten: 'Lõi B04', sku: '', trang_thai: 'NORMAL', phan_loai: [{ model_id: 21, ten: 'NF', sku: 'GT-NF50-G01G', ton: 4 }, { model_id: 22, ten: 'PCF', sku: 'LX-CPF-005-G', ton: 50 }] },
  { item_id: 3, ten: 'Vòi sen Aroma', sku: '', trang_thai: 'NORMAL', phan_loai: [{ model_id: 0, ten: '', sku: '', ton: 2 }] },
  { item_id: 4, ten: 'Máy cũ đã ẩn', trang_thai: 'UNLIST', phan_loai: [{ model_id: 0, ten: '', ton: 0 }] },
]
const ban30 = { '2/21': 30, '2/22': 10 } // NF bán 30 cái/30 ngày → 4 cái đủ ~4 ngày

test('kênh đích chạy thật = #e-com (06/11/2026)', () => assert.equal(KENH_DICH, '1484059123959205948'))

test('chonTon: hết hàng (đang hiện) + sắp hết (< 14 ngày bán hoặc ≤ 3); bỏ sản phẩm đang ẩn', () => {
  const r = chonTon(sp, ban30)
  assert.deepEqual(r.map((x) => [x.key, x.muc]).sort(), [['1/0', 'het'], ['2/21', 'sap'], ['3/0', 'sap']])
  assert.equal(r.find((x) => x.key === '2/21').ngay, 4)
})
test('vietTon: chỉ đăng khi có món MỚI; món đã báo hôm trước ghi gọn', () => {
  const r = chonTon(sp, ban30)
  const lan1 = vietTon(r, new Set())
  assert.match(lan1.text, /⛔/); assert.equal(lan1.dang, true)
  // Chỉ mã SKU (= mã nội bộ GWT), không tên dài (Dũng 2026-10-06); thiếu SKU mới dùng tên gọn. Bảng đều cột trong ```.
  assert.match(lan1.text, /^CTD50NG\s+0\s+0$/m); assert.match(lan1.text, /^GT-NF50-G01G\s+4\s+30\s+4$/m); assert.match(lan1.text, /^Vòi sen Aroma\s+2\s+0\s+—$/m)
  assert.ok(!/Lõi B04/.test(lan1.text))
  const lan2 = vietTon(r, new Set(lan1.daBao))
  assert.equal(lan2.dang, false) // không có gì mới → không đăng
  const lan3 = vietTon([...r, { key: '9/0', ten: 'Mới hết', muc: 'het', ton: 0 }], new Set(lan1.daBao))
  assert.equal(lan3.dang, true); assert.match(lan3.text, /Mới hết/); assert.match(lan3.text, /3 món đã báo trước vẫn/)
})

test('vietTon: món không có SKU, tên dài → tên gọn ≤ 24 ký tự', () => {
  const dai = '[Quà tặng không bán] Ưu đãi máy lọc nước để bàn GE CTS20'
  const t = vietTon(chonTon([{ item_id: 7, ten: dai, sku: '', trang_thai: 'NORMAL', phan_loai: [{ model_id: 0, ten: '', sku: '', ton: 0 }] }], {}), new Set()).text
  assert.ok(t.split('\n').some((l) => /^\[Quà tặng không bán\] Ư…\s+0\s+0$/.test(l)), t)
})
test('tuanTruoc: thứ Hai 08:00 → tuần trước (T2 05/10 00:00 → T2 12/10 00:00 giờ VN) + tuần trước nữa', () => {
  const k = tuanTruoc(NOW)
  assert.equal(k.nay.tu, Date.UTC(2026, 9, 4, 17) / 1000); assert.equal(k.nay.den, Date.UTC(2026, 9, 11, 17) / 1000)
  assert.equal(k.truoc.tu, Date.UTC(2026, 8, 27, 17) / 1000); assert.equal(k.nay.nhan, '05/10–11/10')
})
const d = (sn, tt, tong, sl = 1) => ({ sn, tt, tong, ly_do_huy: tt === 'CANCELLED' ? 'Đổi ý' : '', sp: [{ item_id: 1, model_id: 0, ten: 'CTD50', pl: '', sl, gia: tong }] })
test('soKy + vietTuan: bảng tuần này / tuần trước / ±%, thực nhận chỉ đơn hoàn thành', () => {
  const tai = { A: { thuc_nhan: 900, phi: 100, shopee_bu: 0 } }
  const nay = soKy([d('A', 'COMPLETED', 1000), d('B', 'CANCELLED', 500), d('C', 'SHIPPED', 2000)], tai, true)
  const truoc = soKy([d('X', 'COMPLETED', 1500)], { X: { thuc_nhan: 1300, phi: 200, shopee_bu: 0 } }, true)
  assert.deepEqual([nay.don, nay.huy, nay.gia_tri, nay.thuc_nhan], [3, 1, 3000, 900])
  const t = vietTuan({ nay, truoc, nhan: '05/10–11/10', coTaiChinh: true })
  assert.match(t, /```/); assert.match(t, /Thực nhận/); assert.match(t, /\+100%/) // giá trị 1500 → 3000
  assert.match(t, /Khác \/ đổi ý|Đổi ý/) // lý do huỷ tiếng Việt
  assert.ok(!/Thực nhận/.test(vietTuan({ nay, truoc, nhan: 'x', coTaiChinh: false })))
})

test('chayTon: lỗi Shopee → đăng ĐÚNG 1 dòng ⚠️, không im lặng', async () => {
  const dang = []
  const r = await chayTon({ khach: { danhSachSanPham: async () => { throw new Error('Shopee 500 access_token=SEC') } }, banTheoModel: async () => ({}),
    dangTin: async (t) => dang.push(t), trangThai: {}, nowMs: NOW })
  assert.equal(r.ok, false); assert.equal(dang.length, 1); assert.match(dang[0], /⚠️/); assert.ok(!dang[0].includes('SEC'))
})
test('chayTuan: đăng bảng tuần (gọi dữ liệu 2 tuần)', async () => {
  const dang = [], goi = []
  const r = await chayTuan({ layKy: async (k) => { goi.push(k); return { dsDon: [d('A', 'COMPLETED', 1000)], tai: { A: { thuc_nhan: 900, phi: 100, shopee_bu: 0 } } } },
    dangTin: async (t) => dang.push(t), nowMs: NOW, coTaiChinh: true })
  assert.equal(r.ok, true); assert.equal(goi.length, 2); assert.equal(dang.length, 1); assert.match(dang[0], /Tuần 05\/10–11\/10/)
})

import { chayTon as _ton, chayTuan as _tuan } from './dinh-ky.mjs'
const skGia = (phat) => ({ chiSo: [{ key: 'cancellation_rate', ten: 'Tỉ lệ huỷ', gia_tri: 100, dv: '%', nguong: { comparator: '<', value: 5 }, dat: false }], phat: { tong: phat, ds: [] }, tre: 0 })
test('8h: cảnh báo sức khoẻ shop khi có cái mới, không lặp ngày sau; lỗi đọc sức khoẻ không chặn tồn kho', async () => {
  const da = [], k = { danhSachSanPham: async () => [] }
  const r = await _ton({ khach: k, banTheoModel: async () => ({}), dangTin: async (t) => da.push(t), trangThai: {}, nowMs: 0, sucKhoe: async () => skGia(1) })
  assert.equal(da.length, 1); assert.match(da[0].embeds[0].title, /Sức khoẻ shop/); assert.equal(da[0].embeds[0].fields[0].name, 'Tỉ lệ huỷ')
  await _ton({ khach: k, banTheoModel: async () => ({}), dangTin: async (t) => da.push(t), trangThai: r.trangThai, nowMs: 0, sucKhoe: async () => skGia(1) })
  assert.equal(da.length, 1)
  const r3 = await _ton({ khach: k, banTheoModel: async () => ({}), dangTin: async (t) => da.push(t), trangThai: {}, nowMs: 0, sucKhoe: async () => { throw new Error('x') } })
  assert.equal(r3.ok, true); assert.match(da.at(-1), /Sức khoẻ shop Shopee .* chưa đọc được/)
})
test('báo cáo tuần: thêm mục sức khoẻ + quảng cáo, mục lỗi báo riêng không làm hỏng mục khác', async () => {
  const da = []
  const r = await _tuan({ layKy: async () => ({ dsDon: [], tai: null }), dangTin: async (t) => da.push(t), nowMs: Date.UTC(2026, 9, 12), coTaiChinh: false,
    them: [['Sức khoẻ shop', async () => 'SK OK'], ['Quảng cáo tuần', async () => { throw new Error('ads lỗi') }]] })
  assert.equal(r.ok, true); assert.equal(da[1], 'SK OK'); assert.match(da[2], /⚠️ Quảng cáo tuần chưa đọc được: ads lỗi/)
})

// Giá ngày sale (sổ yêu cầu tính năng 26/10): chỉ số đọc trực tiếp từ Shopee, đăng #bắp-team.
import { laNgaySale, chonMay, vietGia, chayGia, MAY_SALE } from './dinh-ky.mjs'
const vn = (y, m, d, h = 0, mi = 0) => Date.UTC(y, m - 1, d, h - 7, mi) // giờ VN → ms
test('laNgaySale: ngày đôi + ngày 15 + ngày 25, tính theo giờ VN ở cả hai mép ngày', () => {
  for (const [d, m] of [[10, 10], [11, 11], [12, 12], [1, 1], [15, 11], [25, 10]]) assert.equal(laNgaySale(vn(2026, m, d, 9)), true, `${d}/${m}`)
  for (const [d, m] of [[27, 10], [16, 11], [24, 10], [26, 10], [14, 11]]) assert.equal(laNgaySale(vn(2026, m, d, 9)), false, `${d}/${m}`)
  assert.equal(laNgaySale(vn(2026, 10, 25, 0, 0)), true); assert.equal(laNgaySale(vn(2026, 10, 24, 23, 59)), false) // 24/10 16:59 UTC
  assert.equal(laNgaySale(vn(2026, 10, 25, 23, 59)), true); assert.equal(laNgaySale(vn(2026, 10, 26, 0, 0)), false)
  assert.equal(laNgaySale(vn(2026, 11, 11, 6)), true) // 10/11 23:00 UTC vẫn là 11/11 giờ VN
})
const pl = (sku, gia, gia_hien, ton, model_id = 0, ten = '') => ({ model_id, ten, sku, gia, gia_hien, ton })
const spSale = [
  { item_id: 1, ten: 'Lõi lọc thay thế cho máy CTD50', sku: 'LX-CPF-005-G', trang_thai: 'NORMAL', phan_loai: [pl('LX-CPF-005-G', 900000, 900000, 40)] },
  { item_id: 2, ten: 'Máy lọc nước GE CTD50', sku: '', trang_thai: 'NORMAL', phan_loai: [pl('CTD50NG', 20648250, 17436300, 7, 21, 'Xám'), pl('CTD50NW', 20648250, 20648250, 2, 22, 'Trắng')] },
  { item_id: 3, ten: '[Quà tặng không bán] Máy lọc CTD50', sku: 'CTD50QT', trang_thai: 'NORMAL', phan_loai: [pl('CTD50QT', 1, 1, 9)] },
  { item_id: 4, ten: 'Máy lọc CTD50 đời cũ', sku: 'CTD50OLD', trang_thai: 'UNLIST', phan_loai: [pl('CTD50OLD', 1, 1, 9)] },
  { item_id: 5, ten: 'Máy lọc nước để bàn GE CTS10', sku: 'CTS10NW', trang_thai: 'NORMAL', phan_loai: [pl('CTS10NW', 6490000, 5990000, 12)] },
  { item_id: 6, ten: 'Máy lọc nước GE GN610', sku: '', trang_thai: 'NORMAL', phan_loai: [pl('', 9990000, 9990000, 3)] },
]
test('chonMay: SKU có ký tự lạ / chữ thường vẫn khớp; Shopee không trả giá đang bán → coi là giá gốc', () => {
  const ds = [{ item_id: 7, ten: 'Máy lọc nước để bàn', sku: '', trang_thai: 'NORMAL', phan_loai: [pl('cts-20nb', 5990000, null, 4)] }]
  assert.deepEqual(chonMay(ds, 'CTS20'), [{ nhan: 'cts-20nb', gia: 5990000, gia_hien: 5990000, ton: 4 }])
  assert.match(vietGia(ds, [], 0), /^• Giá gốc: 5\.990\.000đ · Đang bán: \*\*5\.990\.000đ\*\* \(= giá gốc\) · Tồn: 4$/m)
})
test('chonMay: SKU thắng tên (lõi tên có CTD50 bị bỏ); bỏ quà tặng + sản phẩm ẩn; không SKU nào khớp mới xét tên', () => {
  assert.deepEqual(MAY_SALE, ['CTD50', 'CTS20', 'CTS10', 'GN610'])
  assert.deepEqual(chonMay(spSale, 'CTD50').map((x) => x.nhan), ['CTD50NG', 'CTD50NW'])
  assert.deepEqual(chonMay(spSale, 'CTS10'), [{ nhan: 'CTS10NW', gia: 6490000, gia_hien: 5990000, ton: 12 }])
  assert.deepEqual(chonMay(spSale, 'GN610').map((x) => [x.gia, x.ton]), [[9990000, 3]]) // không SKU → khớp theo tên
  assert.deepEqual(chonMay(spSale, 'CTS20'), [])
})
test('vietGia: đúng mẫu CLAUDE.md, "(= giá gốc)" khi chưa giảm, chương trình ghi MỘT lần ở cuối, máy không thấy vẫn có dòng', () => {
  const gg = [{ discount_name: '11.11 Siêu sale', status: 'upcoming', start_time: vn(2026, 11, 11) / 1000, end_time: vn(2026, 11, 11, 23, 59) / 1000 },
    { discount_name: 'Sale 25/10', status: 'ongoing', start_time: vn(2026, 10, 25) / 1000, end_time: vn(2026, 10, 25, 23, 59) / 1000 }]
  const t = vietGia(spSale, gg, vn(2026, 10, 25, 9))
  assert.match(t, /^\*\*CTD50 · Shopee\*\* _\(đọc trực tiếp từ Shopee\)_$/m)
  assert.match(t, /^• CTD50NG · Giá gốc: 20\.648\.250đ · Đang bán: \*\*17\.436\.300đ\*\* · Tồn: 7$/m)
  assert.match(t, /^• CTD50NW · Giá gốc: 20\.648\.250đ · Đang bán: \*\*20\.648\.250đ\*\* \(= giá gốc\) · Tồn: 2$/m)
  assert.match(t, /^• Giá gốc: 6\.490\.000đ · Đang bán: \*\*5\.990\.000đ\*\* · Tồn: 12$/m) // 1 phân loại → không cần nhãn
  assert.match(t, /^\*\*CTS20 · Shopee\*\*: không thấy sản phẩm đang bán khớp mã này$/m)
  assert.ok(!/LX-CPF|CTD50QT|CTD50OLD|900\.000/.test(t), t)
  assert.equal(t.match(/Chương trình giảm giá/g).length, 1)
  assert.ok(t.indexOf('Sale 25/10 · đang chạy') < t.indexOf('11.11 Siêu sale · sắp chạy'), 'xếp theo giờ bắt đầu')
  assert.ok(t.lastIndexOf('GN610') < t.indexOf('Chương trình giảm giá'), 'chương trình ở cuối')
  assert.ok(t.length <= 1990)
})
test('chayGia: ngày thường không đọc, không đăng; ngày sale đăng 1 tin; --dry bỏ qua kiểm ngày', async () => {
  const goi = [], da = []
  const khach = { danhSachSanPham: async () => { goi.push('sp'); return spSale }, dsGiamGia: async (st) => { goi.push(st); return [] } }
  let r = await chayGia({ khach, dangTin: async (t) => da.push(t), nowMs: vn(2026, 10, 27, 9) })
  assert.deepEqual([r.ok, r.dang, goi.length, da.length], [true, false, 0, 0])
  r = await chayGia({ khach, dangTin: async (t) => da.push(t), nowMs: vn(2026, 11, 11, 9) })
  assert.deepEqual([r.ok, r.dang, da.length], [true, true, 1]); assert.deepEqual(goi, ['sp', 'ongoing', 'upcoming'])
  assert.match(da[0], /Không có chương trình giảm giá/)
  r = await chayGia({ khach, dangTin: async (t) => da.push(t), nowMs: vn(2026, 10, 27, 9), boQuaNgay: true })
  assert.equal(r.dang, true); assert.equal(da.length, 2)
})
test('chayGia: lỗi Shopee → đăng ĐÚNG 1 dòng ⚠️, đã che token', async () => {
  const da = []
  const r = await chayGia({ khach: { danhSachSanPham: async () => { throw new Error('Shopee 500 access_token=SEC&sign=SIG') } },
    dangTin: async (t) => da.push(t), nowMs: vn(2026, 10, 25, 9) })
  assert.equal(r.ok, false); assert.equal(da.length, 1); assert.match(da[0], /^⚠️ Giá Shopee ngày sale/)
  assert.ok(!/SEC|SIG/.test(da[0])); assert.ok(!da[0].includes('\n'))
})

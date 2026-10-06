// node --test shopee/dinh-ky.test.mjs : cảnh báo tồn kho + báo cáo tuần tự động (Dũng chốt 2026-10-06, đăng #bắp-mkt để thử).
import test from 'node:test'
import assert from 'node:assert/strict'
import { chonTon, vietTon, tuanTruoc, soKy, vietTuan, chayTon, chayTuan, KENH_DICH } from './dinh-ky.mjs'

const NOW = Date.UTC(2026, 9, 12, 1, 0) // 08:00 thứ Hai 12/10/2026 giờ VN
const sp = [
  { item_id: 1, ten: 'Máy lọc CTD50', trang_thai: 'NORMAL', phan_loai: [{ model_id: 0, ten: '', ton: 0 }] },
  { item_id: 2, ten: 'Lõi B04', trang_thai: 'NORMAL', phan_loai: [{ model_id: 21, ten: 'NF', ton: 4 }, { model_id: 22, ten: 'PCF', ton: 50 }] },
  { item_id: 3, ten: 'Vòi sen Aroma', trang_thai: 'NORMAL', phan_loai: [{ model_id: 0, ten: '', ton: 2 }] },
  { item_id: 4, ten: 'Máy cũ đã ẩn', trang_thai: 'UNLIST', phan_loai: [{ model_id: 0, ten: '', ton: 0 }] },
]
const ban30 = { '2/21': 30, '2/22': 10 } // NF bán 30 cái/30 ngày → 4 cái đủ ~4 ngày

test('kênh đích giai đoạn thử = #bắp-mkt', () => assert.equal(KENH_DICH, '1556863437219430491'))

test('chonTon: hết hàng (đang hiện) + sắp hết (< 14 ngày bán hoặc ≤ 3); bỏ sản phẩm đang ẩn', () => {
  const r = chonTon(sp, ban30)
  assert.deepEqual(r.map((x) => [x.key, x.muc]).sort(), [['1/0', 'het'], ['2/21', 'sap'], ['3/0', 'sap']])
  assert.equal(r.find((x) => x.key === '2/21').ngay, 4)
})
test('vietTon: chỉ đăng khi có món MỚI; món đã báo hôm trước ghi gọn', () => {
  const r = chonTon(sp, ban30)
  const lan1 = vietTon(r, new Set())
  assert.match(lan1.text, /⛔/); assert.match(lan1.text, /Lõi B04 · NF/); assert.equal(lan1.dang, true)
  const lan2 = vietTon(r, new Set(lan1.daBao))
  assert.equal(lan2.dang, false) // không có gì mới → không đăng
  const lan3 = vietTon([...r, { key: '9/0', ten: 'Mới hết', muc: 'het', ton: 0 }], new Set(lan1.daBao))
  assert.equal(lan3.dang, true); assert.match(lan3.text, /Mới hết/); assert.match(lan3.text, /3 món đã báo trước vẫn/)
})

test('vietTon: tên Shopee dài → cắt gọn ≤ 60 ký tự + phân loại giữ nguyên', () => {
  const dai = 'Lõi lọc máy lọc nước âm tủ bếp 2in1 GE DN810 Giữ 8 khoáng tự nhiên/ Thương hiệu Mỹ/ Chính hãng/ DIY'
  const t = vietTon(chonTon([{ item_id: 7, ten: dai, trang_thai: 'NORMAL', phan_loai: [{ model_id: 1, ten: 'GE PCFF', ton: 0 }] }], {}), new Set()).text
  assert.match(t, /• Lõi lọc máy lọc nước âm tủ bếp 2in1 GE DN810 Giữ 8 khoáng tự… · GE PCFF — còn/)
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

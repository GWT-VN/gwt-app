import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chayCtkm, vietNhac, TAG } from './ctkm-thang.mjs'

const may = (ma, them = {}) => ({ internal_code: ma, kenh: 'Facebook', thang: '2027-01-01', gia_niem_yet: 39950000, pct_giam: 15, gia_sau_km: 33957500,
  qua_gia_tri: 14900000, qua_mo_ta: 'Combo 14.900.000đ; 1. 02 bình gas (2.400.000đ); 2. 01 lõi NF (5.000.000đ) — voucher đổi lõi khi hết hạn sau 24 tháng', tong_gia_tri: 54850000,
  pct_saving: 38.1, dieu_kien: null, source: 'bang-gia-artifact', ...them })
const loi = (ma, pct) => may(ma, { pct_giam: pct, qua_gia_tri: null, qua_mo_ta: null })
const TEN = new Map([['CTS20NG', 'Máy lọc nước GE CTS20'], ['GPUN', 'Máy lọc nước GE GN610'], ['L1', 'Bộ lọc GE NF cho máy B04'], ['L2', 'Bộ lọc GE PCF cho máy B04']])
/** Kho giả: `bang` = mọi dòng; ghi bỏ qua dòng trùng như on_conflict. */
const gia = (bang) => ({ bang, ten: async () => TEN, doc: async (thang) => bang.filter((r) => r.thang === thang),
  chep: async (ds) => { const moi = ds.filter((d) => !bang.some((r) => r.thang === d.thang && r.internal_code === d.internal_code && r.kenh === d.kenh)); bang.push(...moi); return moi.length } })
const chay = async (db, homNay) => { const tin = []; const r = await chayCtkm({ db, gui: async (t) => tin.push(t), homNay }); return { ...r, tin } }

test('ngày thường: không gửi, không chép', async () => {
  const db = gia([may('CTS20NG')])
  assert.deepEqual(await chay(db, '2027-01-10'), { chep: 0, nhac: false, tin: [] })
  assert.equal(db.bang.length, 1)
})

test('3 ngày trước hết tháng: hỏi trong nhóm một tin, chưa chép (tháng nào cũng đúng ngày, cả tháng 2)', async () => {
  for (const [thang, ngay] of [['2027-01-01', '2027-01-28'], ['2027-02-01', '2027-02-25'], ['2027-04-01', '2027-04-27'], ['2028-02-01', '2028-02-26']]) {
    const db = gia([may('CTS20NG', { thang })]), r = await chay(db, ngay)
    assert.equal(r.nhac, true, ngay); assert.equal(r.tin.length, 1); assert.equal(db.bang.length, 1)
  }
})

test('ngày cuối tháng: chép sang tháng sau, giữ nguyên dòng tháng sau đã nhập riêng; sang năm đúng', async () => {
  const db = gia([may('CTS20NG', { thang: '2027-12-01' }), loi('L1', 25), may('CTS20NG', { thang: '2028-01-01', gia_sau_km: 1 })])
  db.bang[1].thang = '2027-12-01'
  const r = await chay(db, '2027-12-31')
  assert.equal(r.chep, 1)
  const sau = db.bang.filter((x) => x.thang === '2028-01-01')
  assert.deepEqual(sau.map((x) => [x.internal_code, x.gia_sau_km]), [['CTS20NG', 1], ['L1', 33957500]])
  assert.equal((await chay(db, '2027-12-31')).chep, 0) // chạy lại không đẻ thêm
})

test('chép không mang id / giờ tạo của dòng cũ', async () => {
  const db = gia([may('CTS20NG', { id: 'x', created_at: 'a', updated_at: 'b' })])
  await chay(db, '2027-01-31')
  assert.deepEqual(Object.keys(db.bang[1]).filter((k) => ['id', 'created_at', 'updated_at'].includes(k)), [])
})

test('đầu tháng mà tháng này trống (Mac mini tắt đúng ngày cuối) → chép bù từ tháng trước; đã có dòng thì không đụng', async () => {
  const db = gia([may('CTS20NG'), loi('L1', 25)])
  assert.equal((await chay(db, '2027-02-03')).chep, 2)
  db.bang.splice(db.bang.findIndex((r) => r.thang === '2027-02-01' && r.internal_code === 'L1'), 1) // người dùng bỏ một mã giữa tháng
  assert.equal((await chay(db, '2027-02-04')).chep, 0)
})

test('tháng này và tháng trước đều trống → ném lỗi, không im lặng', async () => {
  await assert.rejects(chay(gia([]), '2027-02-03'), /không có dòng khuyến mãi/)
})

test('tin nhắc: hỏi có đổi không, nói rõ không ai báo thì giữ, liệt kê máy + quà gọn, gộp lõi, ≤ 2.000 ký tự', () => {
  const t = vietNhac([may('CTS20NG'), may('GPUN', { pct_giam: 30, gia_sau_km: 11865000, qua_gia_tri: null, qua_mo_ta: null }), loi('L1', 25), loi('L2', 40)], TEN, '2027-02-01')
  assert.match(t, /CTKM tháng 2\/2027/)
  assert.match(t, /không ai báo.*giữ nguyên/)
  assert.match(t, /• \*\*CTS20\*\*: 33\.957\.500đ \(giảm 15%\) · quà 14\.900\.000đ: 02 bình gas, 01 lõi NF/)
  assert.match(t, /• \*\*GN610\*\*: 11\.865\.000đ \(giảm 30%\) · không quà/)
  assert.match(t, /• \*\*2 mã lõi lọc\*\*: giảm 25–40%/)
  assert.doesNotMatch(t, /voucher|2\.400\.000|L1/)
  for (const id of TAG) assert.ok(t.includes(`<@${id}>`))
  assert.ok(vietNhac(Array.from({ length: 40 }, (_, i) => may(`M${i}`)), TEN, '2027-02-01').length <= 2000)
})

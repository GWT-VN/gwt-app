// node --test shopee/voucher.test.mjs : voucher shop — tạo/sửa/kết thúc qua 2 bước; kiểm mã, giờ, mức giảm; luật "đang chạy".
import test from 'node:test'
import assert from 'node:assert/strict'
import { taoThu, DUNG } from './thu-duyet.mjs'
import { thaoTacVoucher } from './voucher.mjs'

const NOW = Date.UTC(2026, 9, 10, 3, 0) // 10:00 10/10 VN
const s = (ms) => Math.floor(ms / 1000)
const vc = (o = {}) => ({ voucher_id: 1234567890123456, voucher_name: 'Sale 10/10', voucher_code: 'GWT10', voucher_type: 1, reward_type: 1, discount_amount: 50000,
  min_basket_price: 500000, usage_quantity: 100, current_usage: 3, start_time: s(NOW - 86400e3), end_time: s(NOW + 86400e3), is_admin: false, ...o })
function moi({ voucher = vc(), now = () => NOW } = {}) {
  const goi = []
  const khach = { sanPham: async (id) => (Number(id) === 9 ? { item_id: 9, ten: 'Máy lọc CTD50', phan_loai: [] } : null),
    goi: async (p, { query, body } = {}) => { goi.push([p, body ?? query]); return { response: p.endsWith('get_voucher') ? voucher : p.endsWith('add_voucher') ? { voucher_id: 99 } : {} } } }
  return { goi, thu: taoThu({ thaoTac: thaoTacVoucher({ khach, now }), now }) }
}
const tao = (o = {}) => ({ loai: 'voucher_tao', ten: 'Sale 11/11', ma: 'gwt11', loai_voucher: 'shop', giam_tien: 50000, don_toi_thieu: 500000,
  so_luong: 200, tu: '11/11/2026 00:00', den: '11/11/2026 23:59', ...o })

test('tạo voucher giảm tiền: xem trước đủ thông tin; xác nhận → add_voucher đúng tham số (mã viết hoa, hiện cho mọi khách)', async () => {
  const t = moi()
  const r = await t.thu.deXuat(DUNG, tao()); assert.ok(!r.isError, r.content[0].text)
  assert.match(t.thu.dang.at(-1), /Tạo voucher shop "Sale 11\/11" · mã đuôi GWT11 · giảm 50\.000đ · đơn từ 500\.000đ · 200 lượt/)
  assert.equal(t.goi.filter(([p]) => p.endsWith('add_voucher')).length, 0)
  const x = await t.thu.xacNhan(); assert.ok(!x.isError, x.content[0].text); assert.match(x.content[0].text, /voucher_id 99/)
  const [, b] = t.goi.find(([p]) => p.endsWith('add_voucher'))
  assert.deepEqual({ ...b, start_time: 0, end_time: 0, display_start_time: 0 }, { voucher_name: 'Sale 11/11', voucher_code: 'GWT11', voucher_type: 1, reward_type: 1, discount_amount: 50000,
    min_basket_price: 500000, usage_quantity: 200, display_channel_list: [1], start_time: 0, end_time: 0, display_start_time: 0 })
})

test('giảm %: cần mức tối đa; 0 = không giới hạn → cảnh báo; voucher sản phẩm cần sản phẩm có thật; ẩn → không hiển thị', async () => {
  const t = moi()
  assert.match((await t.thu.deXuat(DUNG, tao({ giam_tien: undefined, giam_phan_tram: 10 }))).content[0].text, /giam_toi_da/)
  assert.ok(!(await t.thu.deXuat(DUNG, tao({ giam_tien: undefined, giam_phan_tram: 10, giam_toi_da: 0 }))).isError)
  assert.match(t.thu.dang.at(-1), /không giới hạn số tiền giảm/)
  assert.match((await t.thu.deXuat(DUNG, tao({ loai_voucher: 'san_pham', item_ids: [8] }))).content[0].text, /Không thấy sản phẩm 8/)
  assert.ok(!(await t.thu.deXuat(DUNG, tao({ loai_voucher: 'san_pham', item_ids: [9], an: true }))).isError)
  assert.match(t.thu.dang.at(-1), /Máy lọc CTD50/); assert.match(t.thu.dang.at(-1), /ẨN/)
  await t.thu.xacNhan()
  const [, b] = t.goi.find(([p]) => p.endsWith('add_voucher'))
  assert.equal(b.voucher_type, 2); assert.deepEqual(b.item_id_list, [9]); assert.deepEqual(b.display_channel_list, []); assert.equal(b.display_start_time, undefined)
})

test('chặn sai: mã > 5 ký tự / có dấu; giảm ≥ đơn tối thiểu; quá 3 tháng; bắt đầu đã qua (cả lúc xác nhận)', async () => {
  const t = moi()
  for (const sai of [tao({ ma: 'GWT2026' }), tao({ ma: 'GIẢM' }), tao({ giam_tien: 600000 }), tao({ den: '20/02/2027 00:00' }), tao({ tu: '09/10/2026 10:00' })])
    assert.equal((await t.thu.deXuat(DUNG, sai)).isError, true, JSON.stringify(sai))
  let n = NOW; const t2 = moi({ now: () => n })
  assert.ok(!(await t2.thu.deXuat(DUNG, tao({ tu: '10/10/2026 10:20', den: '10/10/2026 23:00' }))).isError)
  n = NOW + 25 * 60e3
  const x = await t2.thu.xacNhan(); assert.equal(x.isError, true); assert.match(x.content[0].text, /bắt đầu/)
  assert.equal(t2.goi.filter(([p]) => p.endsWith('add_voucher')).length, 0)
})

test('kết thúc: đang chạy → end_voucher; chưa chạy → delete_voucher; voucher do Shopee tạo → không đụng', async () => {
  const a = moi(); await a.thu.deXuat(DUNG, { loai: 'voucher_ket_thuc', voucher_id: 1234567890123456 }); await a.thu.xacNhan()
  assert.ok(a.goi.some(([p]) => p.endsWith('end_voucher')))
  const b = moi({ voucher: vc({ start_time: s(NOW + 86400e3), end_time: s(NOW + 2 * 86400e3) }) }); await b.thu.deXuat(DUNG, { loai: 'voucher_ket_thuc', voucher_id: 1234567890123456 }); await b.thu.xacNhan()
  assert.ok(b.goi.some(([p]) => p.endsWith('delete_voucher')))
  const c = moi({ voucher: vc({ is_admin: true }) }); assert.equal((await c.thu.deXuat(DUNG, { loai: 'voucher_ket_thuc', voucher_id: 1234567890123456 })).isError, true)
})

test('sửa voucher đang chạy: chỉ tên / số lượt (tăng) / giờ kết thúc (rút ngắn); đổi mức giảm → từ chối', async () => {
  const t = moi()
  assert.match((await t.thu.deXuat(DUNG, { loai: 'voucher_sua', voucher_id: 1234567890123456, giam_tien: 70000 })).content[0].text, /đang chạy/)
  assert.match((await t.thu.deXuat(DUNG, { loai: 'voucher_sua', voucher_id: 1234567890123456, so_luong: 50 })).content[0].text, /chỉ tăng/)
  assert.ok(!(await t.thu.deXuat(DUNG, { loai: 'voucher_sua', voucher_id: 1234567890123456, so_luong: 300 })).isError)
  assert.match(t.thu.dang.at(-1), /Số lượt: 100 → 300/)
  await t.thu.xacNhan()
  assert.deepEqual(t.goi.find(([p]) => p.endsWith('update_voucher'))[1], { voucher_id: 1234567890123456, usage_quantity: 300 })
})

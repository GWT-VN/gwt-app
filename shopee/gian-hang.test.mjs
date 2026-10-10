// node --test shopee/gian-hang.test.mjs : gian hàng — nghỉ lễ, top picks, mô tả shop qua 2 bước.
import test from 'node:test'
import assert from 'node:assert/strict'
import { taoThu, DUNG } from './thu-duyet.mjs'
import { thaoTacGianHang } from './gian-hang.mjs'

const NOW = Date.UTC(2026, 9, 10, 3, 0)
function moi({ nghi = { holiday_mode_on: false }, tp = [] } = {}) {
  const goi = []
  const khach = { sanPham: async (id) => ({ 9: { ten: 'Máy lọc CTD50' }, 8: { ten: 'Lõi B04' } })[id] ?? null,
    goi: async (p, { query, body } = {}) => { goi.push([p, body ?? query]); return { response: p.endsWith('get_shop_holiday_mode') ? nghi
      : p.endsWith('get_top_picks_list') ? { collection_list: tp } : p.endsWith('get_profile') ? { description: 'Mô tả cũ', shop_name: 'GWT' } : {} } } }
  return { goi, thu: taoThu({ thaoTac: thaoTacGianHang({ khach, now: () => NOW }), now: () => NOW }) }
}
const ghi = (t, ten) => t.goi.find(([p]) => p.endsWith(ten))?.[1]

test('nghỉ lễ: phải nói rõ kiểu; nghỉ hẳn cảnh báo khách không đặt được; có lịch thì giờ kết thúc trừ 1 giây theo luật Shopee', async () => {
  const t = moi()
  assert.match((await t.thu.deXuat(DUNG, { loai: 'nghi_le', bat: true })).content[0].text, /kieu_nghi/)
  assert.ok(!(await t.thu.deXuat(DUNG, { loai: 'nghi_le', bat: true, kieu_nghi: 'nghi_han', tu: '31/12/2026 18:00', den: '02/01/2027 08:00' })).isError)
  assert.match(t.thu.dang.at(-1), /KHÔNG đặt được đơn mới/)
  await t.thu.xacNhan()
  const b = ghi(t, 'set_shop_holiday_mode')
  assert.equal(b.holiday_mode_on, true); assert.equal(b.holiday_mode_type, 0)
  assert.equal(b.holiday_mode_start_time, Date.UTC(2026, 11, 31, 11) / 1000); assert.equal(b.holiday_mode_end_time, Date.UTC(2027, 0, 2, 1) / 1000 - 1)
  assert.equal((await t.thu.deXuat(DUNG, { loai: 'nghi_le', bat: true, kieu_nghi: 'van_nhan_don', tu: '31/12/2026 18:30', den: '02/01/2027 08:00' })).isError, true) // không tròn giờ
})

test('tắt nghỉ lễ → holiday_mode_on false', async () => {
  const t = moi({ nghi: { holiday_mode_on: true, holiday_mode_type: 1 } })
  assert.ok(!(await t.thu.deXuat(DUNG, { loai: 'nghi_le', bat: false })).isError); await t.thu.xacNhan()
  assert.deepEqual(ghi(t, 'set_shop_holiday_mode'), { holiday_mode_on: false })
})

test('top picks: tạo mới có tên sản phẩm trong xem trước; sửa theo id; không xoá được bộ đang bật', async () => {
  const t = moi({ tp: [{ top_picks_id: 5, name: 'Bán chạy', is_activated: true, item_list: [{ item_id: 8, item_name: 'Lõi B04' }] }] })
  assert.ok(!(await t.thu.deXuat(DUNG, { loai: 'top_picks', ten: 'Tết', item_ids: [9, 8] })).isError)
  assert.match(t.thu.dang.at(-1), /Máy lọc CTD50; Lõi B04/); await t.thu.xacNhan()
  assert.deepEqual(ghi(t, 'add_top_picks'), { name: 'Tết', item_id_list: [9, 8], is_activated: false })
  assert.ok(!(await t.thu.deXuat(DUNG, { loai: 'top_picks', top_picks_id: 5, item_ids: [9] })).isError); await t.thu.xacNhan()
  assert.deepEqual(ghi(t, 'update_top_picks'), { top_picks_id: 5, item_id_list: [9] })
  assert.match((await t.thu.deXuat(DUNG, { loai: 'top_picks_xoa', top_picks_id: 5 })).content[0].text, /đang bật/)
  assert.match((await t.thu.deXuat(DUNG, { loai: 'top_picks', ten: 'X', item_ids: [7] })).content[0].text, /Không thấy sản phẩm 7/)
})

test('mô tả shop: xem trước cũ → mới; xác nhận → update_profile chỉ description', async () => {
  const t = moi()
  assert.ok(!(await t.thu.deXuat(DUNG, { loai: 'mo_ta_shop', mo_ta: 'GWT — máy lọc nước GE chính hãng Mỹ, bảo hành tận nhà.' })).isError)
  assert.match(t.thu.dang.at(-1), /cũ: Mô tả cũ/); await t.thu.xacNhan()
  assert.deepEqual(ghi(t, 'update_profile'), { description: 'GWT — máy lọc nước GE chính hãng Mỹ, bảo hành tận nhà.' })
})

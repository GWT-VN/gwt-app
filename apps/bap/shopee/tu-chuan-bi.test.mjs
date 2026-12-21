// node --test shopee/tu-chuan-bi.test.mjs : Bắp tự đề xuất chuẩn bị đơn mới — bật/tắt bằng cài đặt Discord, ai trong
// danh sách người sửa Reply "xác nhận" mới chuẩn bị.
import test from 'node:test'
import assert from 'node:assert/strict'
import { taoDuyet } from './duyet.mjs'
import { taoSua } from './sua.mjs'
import { chayBanTin } from './ban-tin.mjs'
import { trangThaiMoi } from './ban-tin-logic.mjs'
import { NGUOI_SUA_MAC_DINH } from './quyen.mjs'
import { thaoTacCachGiao, taoXuLyDonMoi } from './tu-chuan-bi.mjs'

const ECOM = '1484059123959205948', BOT = '1536628506610372679'
const DUNG = '1199368921485164674', HIEN = '1481522492966305882', LA = '1111111111111111111'
const NOW = Date.UTC(2026, 9, 10, 0, 0) // 07:00 VN
const s = (ms) => Math.floor(ms / 1000)
const SF = (ms) => String((BigInt(ms) - 1420070400000n) << 22n)
let soXn = 900

function moi({ cach = null, now = () => NOW, loiGhi = null } = {}) {
  let luu = {}, soTin = 500, cg = cach
  const bao = [], nhat = []
  const tin = {}, dang = [], ghi = []
  const khach = { orderDetails: async (sns) => sns.map((sn) => ({ order_sn: sn, order_status: 'READY_TO_SHIP', package_list: [] })),
    thongSoGiao: async () => ({ info_needed: { dropoff: [] }, dropoff: { branch_list: [] },
      pickup: { address_list: [{ address_id: 11, address_flag: ['pickup_address'], time_slot_list: [{ pickup_time_id: 'T1', date: 1791320000 }] }] } }),
    ghiChuanBiDon: async (sn, c) => { if (loiGhi) throw new Error(loiGhi); ghi.push([sn, c]) } }
  const discord = { layTin: async (ch, id) => tin[`${ch}/${id}`] ?? null,
    guiTin: async (ch, nd, tl) => { const id = String(soTin++); tin[`${ch}/${id}`] = { id, content: nd, author: { id: BOT, bot: true } }; dang.push({ ch, id, nd, tl }); return id } }
  const cd = { doc: () => cg, ghi: (v) => { cg = v } }
  const chuanBi = taoSua({ khach, discord, kenhCha: async () => null }).thaoTac.chuan_bi_don
  const duyet = taoDuyet({ discord, kenhCha: async () => null, now, nhatKy: () => {}, nguoi: () => new Map(Object.entries(NGUOI_SUA_MAC_DINH)),
    kho: { doc: () => structuredClone(luu), ghi: (o) => { luu = structuredClone(o) } },
    thaoTac: { chuan_bi_don: chuanBi, ...thaoTacCachGiao(cd) } })
  const xacNhan = (author, vao = dang.at(-1).id) => { const id = String(soXn++); tin[`${ECOM}/${id}`] = { id, content: 'xác nhận', author: { id: author }, message_reference: { message_id: vao } }
    return duyet.thucHien({ chat_id: ECOM, xac_nhan_message_id: id }) }
  return { duyet, cd, dang, ghi, tin, xacNhan, bao, nhat, cach: () => cg,
    deXuat: () => taoXuLyDonMoi({ duyet, chuanBi, kenh: ECOM, cd, dangTin: async (x) => bao.push(x), nhatKy: (e) => nhat.push(e), now }) }
}

test('chưa đặt / "tat" → không đề xuất gì', () => {
  assert.equal(moi().deXuat(), null)
  assert.equal(moi({ cach: { cach: 'tat' } }).deXuat(), null)
})

test('đặt cách giao mặc định qua Discord: 2 bước; giá trị lạ / người ngoài bị từ chối', async () => {
  const t = moi()
  const yc = (author) => { const id = SF(NOW - 60e3 - soXn++); t.tin[`${ECOM}/${id}`] = { id, content: 'đặt mặc định lấy tại shop', author: { id: author } }; return id }
  assert.equal((await t.duyet.deXuat({ chat_id: ECOM, message_id: yc(DUNG), thao_tac: { loai: 'cach_giao_mac_dinh', cach_mac_dinh: 'bay' } })).isError, true)
  assert.equal((await t.duyet.deXuat({ chat_id: ECOM, message_id: yc(LA), thao_tac: { loai: 'cach_giao_mac_dinh', cach_mac_dinh: 'lay_tai_shop' } })).isError, true)
  const r = await t.duyet.deXuat({ chat_id: ECOM, message_id: yc(HIEN), thao_tac: { loai: 'cach_giao_mac_dinh', cach_mac_dinh: 'lay_tai_shop' } })
  assert.ok(!r.isError, r.content[0].text); assert.match(t.dang.at(-1).nd, /chưa đặt → lấy tại shop · đề xuất chờ xác nhận/); assert.match(t.dang.at(-1).nd, /Xem trước — chưa đổi gì\*\*\n/); assert.equal(t.cach(), null)
  assert.ok(!(await t.xacNhan(HIEN)).isError); assert.deepEqual(t.cach(), { cach: 'lay_tai_shop', tu_dong: false }); assert.notEqual(t.deXuat(), null)
  // bật tự chuẩn bị: ai trong 3 người cũng bật được, bản xem trước cảnh báo không lùi được
  const r2 = await t.duyet.deXuat({ chat_id: ECOM, message_id: yc(HIEN), thao_tac: { loai: 'cach_giao_mac_dinh', cach_mac_dinh: 'lay_tai_shop', tu_dong: true } })
  assert.ok(!r2.isError, r2.content[0].text); assert.match(t.dang.at(-1).nd, /→ lấy tại shop · TỰ CHUẨN BỊ LUÔN/); assert.match(t.dang.at(-1).nd, /KHÔNG lùi được/)
  assert.ok(!(await t.xacNhan(HIEN)).isError); assert.deepEqual(t.cach(), { cach: 'lay_tai_shop', tu_dong: true })
})

test('bản tin: đơn MỚI chờ lấy hàng → mỗi đơn 1 đề xuất (tự đăng, không reply ai); chạy lại không đề xuất lại', async () => {
  const t = moi({ cach: { cach: 'lay_tai_shop', tu_dong: false } })
  const don = (sn, st) => ({ order_sn: sn, order_status: st, pay_time: s(NOW - 3600e3), create_time: s(NOW - 3600e3), ship_by_date: s(NOW + 3 * 86400e3), item_list: [] })
  const khach = { donGanDay: async () => [don('241010ABCD12', 'READY_TO_SHIP'), don('B2', 'SHIPPED')] }
  const r = await chayBanTin({ khach, dangTin: async () => {}, trangThai: trangThaiMoi(0), nowMs: NOW, deXuat: t.deXuat(), cho: async () => {} })
  assert.equal(t.dang.length, 1); assert.match(t.dang[0].nd, /Bắp đề xuất/); assert.match(t.dang[0].nd, /Chuẩn bị đơn 241010ABCD12/); assert.match(t.dang[0].nd, /12 giờ/)
  assert.equal(t.dang[0].tl, null); assert.equal(t.dang[0].ch, ECOM)
  await chayBanTin({ khach, dangTin: async () => {}, trangThai: r.trangThai, nowMs: NOW + 3600e3, deXuat: t.deXuat(), cho: async () => {} })
  assert.equal(t.dang.length, 1)
})

test('xác nhận đề xuất tự động: ai trong danh sách cũng được (không cần mã); người ngoài / bot thì không', async () => {
  const t = moi({ cach: { cach: 'lay_tai_shop', tu_dong: false } })
  await t.deXuat()('241010ABCD12')
  assert.equal((await t.xacNhan(LA)).isError, true)
  assert.equal((await t.xacNhan(BOT)).isError, true)
  assert.equal(t.ghi.length, 0)
  const x = await t.xacNhan(HIEN); assert.ok(!x.isError, x.content[0].text)
  assert.deepEqual(t.ghi, [['241010ABCD12', { pickup: { address_id: 11, pickup_time_id: 'T1' } }]])
  assert.equal((await t.xacNhan(DUNG, t.dang.at(-1).id)).isError, true) // dùng 1 lần
})

test('xác nhận không mã mà Trả lời vào tin KHÁC của Bắp (không phải bản xem trước) → từ chối', async () => {
  const t = moi({ cach: { cach: 'lay_tai_shop', tu_dong: false } })
  await t.deXuat()('241010ABCD12')
  t.tin[`${ECOM}/123456`] = { id: '123456', content: 'đơn này chuẩn bị nhé', author: { id: BOT, bot: true } }
  const x = await t.xacNhan(DUNG, '123456'); assert.equal(x.isError, true); assert.match(x.content[0].text, /tin KHÁC của Bắp/); assert.equal(t.ghi.length, 0)
})

test('đề xuất tự động hết hạn sau 12 giờ', async () => {
  let n = NOW
  const t = moi({ cach: { cach: 'lay_tai_shop', tu_dong: false }, now: () => n })
  await t.deXuat()('241010ABCD12')
  n = NOW + 12 * 3600e3 + 1
  const x = await t.xacNhan(DUNG); assert.equal(x.isError, true); assert.match(x.content[0].text, /hết hạn|không Trả lời/); assert.equal(t.ghi.length, 0)
})

test('tự chuẩn bị: đơn mới → chuẩn bị NGAY (không đề xuất), báo 1 dòng #e-com, ghi nhật ký', async () => {
  const t = moi({ cach: { cach: 'lay_tai_shop', tu_dong: true } })
  await t.deXuat()('241010ABCD12')
  assert.deepEqual(t.ghi, [['241010ABCD12', { pickup: { address_id: 11, pickup_time_id: 'T1' } }]])
  assert.equal(t.dang.length, 0)
  assert.equal(t.bao.length, 1); assert.match(t.bao[0], /🚚 Bắp đã tự chuẩn bị đơn 241010ABCD12 · lấy tại shop/); assert.match(t.bao[0], /Đóng gói sẵn trước giờ ĐVVC tới/)
  assert.equal(t.nhat[0].ket_qua, 'ok'); assert.equal(t.nhat[0].tu_dong, true)
})

test('tự chuẩn bị: Shopee báo lỗi khi ghi → cảnh báo rõ, không khẳng định chưa chuẩn bị; nhật ký ghi lỗi', async () => {
  const t = moi({ cach: { cach: 'lay_tai_shop', tu_dong: true }, loiGhi: 'logistics.error_busy' })
  await t.deXuat()('241010ABCD12')
  assert.equal(t.bao.length, 1); assert.match(t.bao[0], /⚠️ .*241010ABCD12.*error_busy.*Seller Center/)
  assert.match(t.nhat[0].ket_qua, /^lỗi/)
})

test('tự chuẩn bị: đơn không chuẩn bị được (vd mã sai dạng / cần thêm thông tin) → cảnh báo, không ghi', async () => {
  const t = moi({ cach: { cach: 'lay_tai_shop', tu_dong: true } })
  await t.deXuat()('X1')
  assert.equal(t.ghi.length, 0); assert.match(t.bao[0], /⚠️ Bắp chưa tự chuẩn bị được đơn X1/)
})

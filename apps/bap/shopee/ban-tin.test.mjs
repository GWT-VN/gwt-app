import test from 'node:test'
import assert from 'node:assert/strict'
import { chayBanTin } from './ban-tin.mjs'
import { trangThaiMoi, xemTin } from './ban-tin-logic.mjs'

const now = Date.UTC(2026, 9, 5, 0, 0) // 07:00 05/10 giờ VN
const s = (ms) => Math.floor(ms / 1000)
const don = { order_sn: 'A1', order_status: 'READY_TO_SHIP', pay_time: s(now - 3600e3), create_time: s(now - 3600e3),
  ship_by_date: s(now + 3 * 86400e3), item_list: [{ item_name: 'CTD50', model_quantity_purchased: 1 }] }

test('có đơn → đăng tin, lưu trạng thái mới', async () => {
  const da = []
  const r = await chayBanTin({ khach: { donGanDay: async () => [don] }, dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(0), nowMs: now })
  assert.equal(r.ok, true); assert.equal(da.length, 1); assert.match(da[0], /A1/)
  assert.equal(r.trangThai.banTruoc, now); assert.ok(r.trangThai.daBao.moi.A1)
})

test('không có đơn → KHÔNG đăng gì, vẫn lưu mốc bản tin', async () => {
  const da = []
  const r = await chayBanTin({ khach: { donGanDay: async () => [] }, dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(now - 11 * 3600e3), nowMs: now })
  assert.equal(r.ok, true); assert.equal(da.length, 0); assert.equal(r.trangThai.banTruoc, now)
})

test('Shopee lỗi → đăng ĐÚNG 1 dòng lỗi, không đổi trạng thái, ok=false', async () => {
  const da = [], tt = trangThaiMoi(now - 11 * 3600e3)
  const r = await chayBanTin({ khach: { donGanDay: async () => { throw new Error('Shopee lỗi [error_server] busy') } }, dangTin: async (t) => da.push(xemTin(t)), trangThai: tt, nowMs: now })
  assert.equal(r.ok, false); assert.equal(da.length, 1)
  assert.match(da[0], /⚠️ Bản tin Shopee 7h chưa chạy được: .*error_server/)
  assert.equal(r.trangThai, tt)
})

test('lỗi token → dòng lỗi kèm hướng dẫn cấp quyền lại', async () => {
  const da = []
  await chayBanTin({ khach: { donGanDay: async () => { throw new Error('Shopee lỗi [error_auth] Invalid refresh_token') } }, dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(0), nowMs: now })
  assert.match(da[0], /cap-quyen\.mjs/)
})

test('lỗi không lộ token trong tin đăng', async () => {
  const da = []
  await chayBanTin({ khach: { donGanDay: async () => { throw new Error('fail https://h/x?access_token=SECRET123&sign=abc') } }, dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(0), nowMs: now })
  assert.ok(!da[0].includes('SECRET123'))
})

test('[review #2] bản tin: đơn 🐢/🔁 thiếu mã vận đơn → hỏi logistics, lỗi thì bỏ qua', async () => {
  const ket = { order_sn: 'K1', order_status: 'SHIPPED', update_time: s(now - 8 * 86400e3), create_time: s(now - 9 * 86400e3),
    item_list: [{ item_name: 'CTD50', model_quantity_purchased: 1 }], package_list: [{ package_number: 'P9' }] }
  const gl = { order_sn: 'G1', order_status: 'RETRY_SHIP', ship_by_date: s(now + 5 * 86400e3), create_time: s(now - 9 * 86400e3), item_list: [] }
  const da = []
  await chayBanTin({ khach: { donGanDay: async () => [ket, gl], trackingNumber: async (sn, pk) => { if (sn === 'G1') throw new Error('x'); return `VD-${pk}` } },
    dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(now - 11 * 3600e3), nowMs: now })
  assert.match(da[0], /K1.*VĐ VD-P9/); assert.match(da[0], /G1/)
})

test('giờ lẻ (chế độ "moi"): chỉ đăng đơn MỚI — không lặp ⏰ sắp quá hạn, không dòng cảnh báo key; không có đơn mới thì im', async () => {
  const cu = { ...don, order_sn: 'CU1', pay_time: s(now - 30 * 3600e3), create_time: s(now - 30 * 3600e3), ship_by_date: s(now + 3600e3) }
  const da = []
  // CU1 đã được nhắc ⚠️ rủi ro lấy trễ ở lượt trước (2026-12-15) → giờ lẻ không nhắc lại.
  const daNhac = (b) => { const t = trangThaiMoi(b); t.daBao.layTre['CU1:READY_TO_SHIP:1'] = b; return t }
  await chayBanTin({ khach: { donGanDay: async () => [cu] }, dangTin: async (t) => da.push(xemTin(t)), trangThai: daNhac(now - 3600e3), nowMs: now, cheDo: 'moi', canhBao: '🔑 key sắp hết hạn' })
  assert.equal(da.length, 0)
  await chayBanTin({ khach: { donGanDay: async () => [cu, don] }, dangTin: async (t) => da.push(xemTin(t)), trangThai: daNhac(now - 2 * 3600e3), nowMs: now, cheDo: 'moi', canhBao: '🔑 key sắp hết hạn' })
  assert.equal(da.length, 1); assert.match(da[0], /A1/); assert.doesNotMatch(da[0], /CU1|quá hạn|🔑/)
})

test('[2026-11-17] đơn mới mà GẤP (hạn ≤ bản tin kế tiếp): giờ lẻ vẫn đăng; cả 2 chế độ đều ghi nhớ đã báo', async () => {
  const luc = now + 2 * 3600e3 // 09:00 VN, bản tin kế tiếp 18h
  const gap = { ...don, order_sn: 'GAP1', pay_time: s(luc - 1800e3), create_time: s(luc - 1800e3), ship_by_date: s(luc + 3 * 3600e3) }
  for (const cheDo of ['moi', 'day']) {
    const da = []
    const r = await chayBanTin({ khach: { donGanDay: async () => [gap] }, dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(luc - 3600e3), nowMs: luc, cheDo, docPlan: () => null })
    // 'day': thẻ GAP1 đi tin đơn mới, dòng ⏰ GAP1 ở lại tin chính (2026-11-26) → 2 tin; 'moi': thẻ + dòng ⚠️ rủi ro lấy
    // trễ ở #e-com (2026-12-15, còn 3 giờ tới hạn mà chưa chuẩn bị) → cũng 2 tin.
    assert.equal(da.length, 2, cheDo); assert.match(da[0], /GAP1/)
    if (cheDo === 'moi') assert.match(da[1], /Rủi ro lấy trễ[^]*GAP1/)
    assert.ok(r.trangThai.daBao.moi.GAP1, cheDo)
  }
})

test('[2026-11-11] đơn mới: hỏi escrow + đọc plan rồi in số tiền; escrow/plan lỗi KHÔNG chặn bản tin', async () => {
  const d = { ...don, item_list: [{ item_name: 'CTS20', model_quantity_purchased: 1 }] }
  const plan = { cap_nhat: '2026-10-27', may: [{ ma: 'CTS20', dip: 'Ngày thường', khach: 30430000, nhan: 27399538, nhan_aff: 1 }], loi: [] }
  const da = [], hoi = []
  await chayBanTin({ khach: { donGanDay: async () => [d], escrowLo: async (sns) => { hoi.push(...sns); return [{ order_sn: 'A1', order_income: { buyer_total_amount: 30430000, escrow_amount: 27000000 } }] } },
    docPlan: () => plan, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(0), nowMs: now })
  assert.deepEqual(hoi, ['A1'])
  assert.equal(da.length, 1)
  assert.match(da[0].embeds[0].fields[0].value, /^Trả \*\*30\.430\.000đ\*\*  `khớp` `plan 30\.430\.000đ`\nNhận \*\*27\.000\.000đ\*\*  `−399\.538đ` `plan 27\.399\.538đ`/)
  const da2 = []
  const r = await chayBanTin({ khach: { donGanDay: async () => [{ ...d }], escrowLo: async () => { throw new Error('escrow hỏng') } },
    docPlan: () => { throw new Error('plan hỏng') }, dangTin: async (t) => da2.push(xemTin(t)), trangThai: trangThaiMoi(0), nowMs: now })
  assert.equal(r.ok, true); assert.match(da2[0], /Trả chờ Shopee\nNhận chờ Shopee\n-# A1 · .* · chưa có plan/)
})

test('[2026-11-26] chỉ tin ĐƠN MỚI sang kênh riêng; ⏰ quá hạn và 🔑 ở lại kênh cũ', async () => {
  const { _tien, ...goc } = don // test trước gắn _tien lên `don` (ganTien sửa tại chỗ)
  const cu = { ...goc, order_sn: 'CU1', pay_time: s(now - 5 * 86400e3), create_time: s(now - 5 * 86400e3), ship_by_date: s(now + 3600e3) }
  const moi = [], cu2 = []
  await chayBanTin({ khach: { donGanDay: async () => [{ ...goc }, cu] }, docPlan: () => null, dangTin: async (t) => cu2.push(xemTin(t)),
    dangTinMoi: async (t) => moi.push(xemTin(t)), trangThai: trangThaiMoi(now - 11 * 3600e3), nowMs: now, canhBao: '🔑 key sắp hết hạn' })
  assert.equal(moi.length, 1); assert.match(moi[0], /A1/); assert.doesNotMatch(moi[0], /CU1|🔑/)
  assert.equal(cu2.length, 1); assert.match(cu2[0], /CU1/); assert.match(cu2[0], /🔑/); assert.doesNotMatch(cu2[0], /A1/)
})

test('[2026-12-15] 🚚 lịch dự kiến giao chỉ ở bản 7h; ❌/↩️ có ở cả bản giờ lẻ; lý do trả hàng lấy từ returns', async () => {
  const s2 = (ms) => Math.floor(ms / 1000)
  const dons = [
    { order_sn: 'DI', order_status: 'SHIPPED', pickup_done_time: s2(now - 86400e3), shipping_carrier: 'SPX', update_time: s2(now - 3600e3), item_list: [{ item_name: 'CTD50' }] },
    { order_sn: 'HUY', order_status: 'CANCELLED', cancel_by: 'buyer', update_time: s2(now - 3600e3), item_list: [{ item_name: 'CTD50' }] },
    { order_sn: 'TRA', order_status: 'TO_RETURN', update_time: s2(now - 3600e3), item_list: [{ item_name: 'CTD50' }] },
  ]
  const khach = { donGanDay: async () => dons.map((d) => ({ ...d })), dsTraHang: async () => [{ order_sn: 'TRA', text_reason: 'Hàng lỗi' }] }
  const chay = async (nowMs, cheDo) => { const da = []; await chayBanTin({ khach, dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(0), nowMs, cheDo }); return da.join('\n') }
  const bay = await chay(now, 'day')
  assert.match(bay, /🚚.*\n.*DI.*SPX/); assert.match(bay, /HUY.*Đã huỷ · bởi khách/); assert.match(bay, /TRA.*Hàng lỗi/)
  const le = await chay(now + 3 * 3600e3, 'moi') // 10h
  assert.doesNotMatch(le, /🚚/); assert.match(le, /❌/); assert.match(le, /↩️/)
})

test('[2026-12-15] bản tin hỏi hành trình chỉ đơn đã chuẩn bị / đang giao; lỗi 1 đơn không chặn; lấy hụt lên 📭', async () => {
  const s2 = (ms) => Math.floor(ms / 1000), hoi = []
  const dons = [
    { order_sn: 'CB', order_status: 'PROCESSED', ship_by_date: s2(now + 2 * 86400e3), update_time: s2(now - 3600e3), item_list: [{ item_name: 'CTD50' }] },
    { order_sn: 'LOI', order_status: 'SHIPPED', pickup_done_time: s2(now - 86400e3), update_time: s2(now - 3600e3), item_list: [{ item_name: 'CTD50' }] },
    { order_sn: 'XONG', order_status: 'COMPLETED', update_time: s2(now - 3600e3), item_list: [{ item_name: 'CTD50' }] },
  ]
  const khach = { donGanDay: async () => dons.map((d) => ({ ...d })), hanhTrinh: async (sn) => {
    hoi.push(sn); if (sn === 'LOI') throw new Error('busy')
    return [{ update_time: s2(now - 1800e3), description: 'Lấy hàng không thành công người gửi hẹn lại ngày lấy hàng' }] } }
  const da = []
  const r = await chayBanTin({ khach, dangTin: async (t) => da.push(xemTin(t)), trangThai: trangThaiMoi(0), nowMs: now, cheDo: 'moi' })
  assert.equal(r.ok, true); assert.deepEqual(hoi.sort(), ['CB', 'LOI'])
  assert.match(da.join('\n'), /📭[^]*CB.*lấy không thành công/)
})

test('[2026-12-28] tin đơn mới tag người theo dõi đúng MỘT lần, chỉ họ được ping; tin #e-com không tag', async () => {
  const { _tien, ...goc } = don
  const cu = { ...goc, order_sn: 'CU1', pay_time: s(now - 5 * 86400e3), create_time: s(now - 5 * 86400e3), ship_by_date: s(now + 3600e3) }
  const chay = async (dons) => {
    const moi = [], ecom = []
    await chayBanTin({ khach: { donGanDay: async () => dons }, docPlan: () => null, dangTin: async (t) => ecom.push(t), dangTinMoi: async (t) => moi.push(t),
      tagMoi: ['111', '222'], trangThai: trangThaiMoi(now - 11 * 3600e3), nowMs: now })
    return { moi, ecom }
  }
  // 21 đơn = 2 tin (20 ô/thẻ) → chỉ tin đầu tag.
  const { moi, ecom } = await chay([...Array.from({ length: 21 }, (_, i) => ({ ...goc, order_sn: `A${i}` })), cu])
  assert.equal(moi.length, 2)
  assert.match(moi[0].content, /\n<@111> <@222>$/); assert.equal(moi[0].embeds.length, 1)
  assert.deepEqual(moi[0].allowed_mentions, { parse: [], users: ['111', '222'] })
  assert.doesNotMatch(JSON.stringify(moi[1]), /<@|allowed_mentions/)
  assert.ok(ecom.length); assert.doesNotMatch(JSON.stringify(ecom), /<@|allowed_mentions/)
  assert.deepEqual((await chay([cu])).moi, []) // không có đơn mới → không đăng, không tag suông
})

test('[2026-12-28] có đơn rủi ro quá hạn → tin #e-com tag người xử lý; không có thì không tag', async () => {
  const { _tien, ...goc } = don
  const chay = async (dons, cheDo) => {
    const ecom = []
    await chayBanTin({ khach: { donGanDay: async () => dons }, docPlan: () => null, dangTin: async (t) => ecom.push(t), dangTinMoi: async () => {},
      tagRuiRo: ['111', '222'], trangThai: trangThaiMoi(now - 3600e3), nowMs: now, cheDo })
    return ecom
  }
  const gap = { ...goc, order_sn: 'G1', pay_time: s(now - 30 * 3600e3), ship_by_date: s(now + 3 * 3600e3) }
  for (const cd of ['moi', 'day']) {
    const [t, ...conLai] = await chay([gap], cd)
    assert.match(t.content, /G1[^]*\n<@111> <@222>$/, cd); assert.deepEqual(t.allowed_mentions, { parse: [], users: ['111', '222'] }); assert.equal(conLai.length, 0)
  }
  const huy = { ...goc, order_sn: 'H1', order_status: 'CANCELLED', update_time: s(now - 600e3) }
  assert.doesNotMatch(JSON.stringify(await chay([huy], 'moi')), /<@/)
  // Tin dài vẫn ≤ 2000 ký tự sau khi gắn tag (Discord từ chối tin dài hơn).
  for (const t of await chay(Array.from({ length: 60 }, (_, i) => ({ ...gap, order_sn: `DAI${i}` })), 'moi')) assert.ok((t.content ?? t).length <= 2000)
})

test('[2026-12-28] baoLoi=false (lượt giữa giờ): Shopee lỗi thì không đăng lặp, vẫn trả lỗi', async () => {
  const da = []
  const r = await chayBanTin({ khach: { donGanDay: async () => { throw new Error('busy') } }, dangTin: async (t) => da.push(t), trangThai: trangThaiMoi(0), nowMs: now, baoLoi: false })
  assert.equal(r.ok, false); assert.equal(da.length, 0)
})

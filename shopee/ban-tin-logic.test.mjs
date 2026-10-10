import test from 'node:test'
import assert from 'node:assert/strict'
import { gioBanTinKeTiep, chonMuc, dinhDang, capNhatDaBao, canhBaoKey, nhanTrangThai, trangThaiMoi, cheDo, tenBanTin } from './ban-tin-logic.mjs'

// Giờ VN = UTC+7. vn(2026,10,5,7,0) → ms của 07:00 05/10/2026 giờ VN.
const vn = (y, mo, d, h, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi)
const s = (ms) => Math.floor(ms / 1000)
const don = (sn, status, o = {}) => ({ order_sn: sn, order_status: status, create_time: s(vn(2026, 10, 4, 10)),
  update_time: s(vn(2026, 10, 4, 10)), ship_by_date: s(vn(2026, 10, 9, 23)),
  item_list: [{ item_name: 'Máy lọc nước CTD50 nóng lạnh', model_quantity_purchased: 1 }], ...o })
const rong = () => trangThaiMoi(0)

test('giờ bản tin kế tiếp theo giờ VN: 7h → 18h cùng ngày; 18h → 7h hôm sau', () => {
  assert.equal(gioBanTinKeTiep(vn(2026, 10, 5, 7, 1)), vn(2026, 10, 5, 18))
  assert.equal(gioBanTinKeTiep(vn(2026, 10, 5, 18, 0)), vn(2026, 10, 6, 7))
  assert.equal(gioBanTinKeTiep(vn(2026, 10, 5, 23, 30)), vn(2026, 10, 6, 7))
  assert.equal(gioBanTinKeTiep(vn(2026, 10, 6, 0, 30)), vn(2026, 10, 6, 7)) // 0h30 VN = 17h30 UTC hôm trước
})

test('⏰: hạn trước bản tin kế tiếp hoặc đã quá hạn; biên đúng bằng giờ kế tiếp vẫn tính', () => {
  const now = vn(2026, 10, 5, 7, 0)
  const dons = [
    don('BIEN', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 10, 5, 18)) }),
    don('QUA', 'PROCESSED', { ship_by_date: s(vn(2026, 10, 4, 12)) }),
    don('XA', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 10, 6, 9)) }),
    don('DAGIAO', 'SHIPPED', { ship_by_date: s(vn(2026, 10, 4, 12)) }),
  ]
  const m = chonMuc(dons, { nowMs: now, trangThai: { ...rong(), banTruoc: now - 12 * 3600e3 } })
  assert.deepEqual(m.quaHan.map((d) => d.order_sn), ['QUA', 'BIEN']) // xếp theo hạn
})

test('bản 18h tính hạn tới 7h HÔM SAU (giờ VN, không phải UTC)', () => {
  const now = vn(2026, 10, 5, 18, 0)
  const m = chonMuc([don('SANG', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 10, 6, 6, 59)) })],
    { nowMs: now, trangThai: { ...rong(), banTruoc: now - 11 * 3600e3 } })
  assert.equal(m.quaHan.length, 1)
})

test('🆕: thanh toán sau bản trước, bỏ huỷ, không lặp đơn đã ở ⏰, không báo lại', () => {
  const now = vn(2026, 10, 5, 18)
  const truoc = vn(2026, 10, 5, 7)
  const dons = [
    don('MOI', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 9)) }),
    don('MOI_GAP', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 9)), ship_by_date: s(vn(2026, 10, 6, 1)) }),
    don('COD', 'READY_TO_SHIP', { create_time: s(vn(2026, 10, 5, 10)) }),
    don('HUY', 'CANCELLED', { pay_time: s(vn(2026, 10, 5, 9)) }),
    don('CU', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 6)) }),
    don('DABAO', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 9)) }),
  ]
  const tt = { ...rong(), banTruoc: truoc, daBao: { moi: { DABAO: truoc }, giaoLai: {}, ket: {} } }
  const m = chonMuc(dons, { nowMs: now, trangThai: tt })
  assert.deepEqual(m.moi.map((d) => d.order_sn).sort(), ['COD', 'MOI'])
  assert.deepEqual(m.quaHan.map((d) => d.order_sn), ['MOI_GAP'])
})

test('🔁 giao lại và 🐢 kẹt > 7 ngày: 1 lần mỗi đơn', () => {
  const now = vn(2026, 10, 15, 7)
  const dons = [
    don('GL', 'RETRY_SHIP', { ship_by_date: s(vn(2026, 10, 20, 12)) }),
    don('KET', 'SHIPPED', { update_time: s(vn(2026, 10, 7, 9)) }),
    don('MOIGIAO', 'SHIPPED', { update_time: s(vn(2026, 10, 12, 9)) }),
  ]
  let tt = { ...rong(), banTruoc: now - 11 * 3600e3 }
  const m1 = chonMuc(dons, { nowMs: now, trangThai: tt })
  assert.deepEqual([m1.giaoLai.map((d) => d.order_sn), m1.ket.map((d) => d.order_sn)], [['GL'], ['KET']])
  tt = capNhatDaBao(tt, m1, now)
  const m2 = chonMuc(dons, { nowMs: now + 11 * 3600e3, trangThai: tt })
  assert.equal(m2.giaoLai.length + m2.ket.length, 0)
})

test('⏰ lặp lại mỗi bản tin cho tới khi đơn được giao', () => {
  const now = vn(2026, 10, 5, 7)
  const d = don('QUA', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 10, 4, 12)) })
  let tt = { ...rong(), banTruoc: now - 12 * 3600e3 }
  const m1 = chonMuc([d], { nowMs: now, trangThai: tt }); tt = capNhatDaBao(tt, m1, now)
  assert.equal(chonMuc([d], { nowMs: now + 11 * 3600e3, trangThai: tt }).quaHan.length, 1)
})

test('mất file trạng thái (banTruoc = 0) → coi 12 giờ qua là mới: báo thừa, không báo thiếu', () => {
  const now = vn(2026, 10, 5, 18)
  const m = chonMuc([don('A', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 8)) })], { nowMs: now, trangThai: trangThaiMoi(0) })
  assert.equal(m.moi.length, 1)
})

test('định dạng: không có mục → không gửi; có mục → tiêu đề + dòng, không lộ thông tin khách', () => {
  const now = vn(2026, 10, 5, 7)
  assert.deepEqual(dinhDang({ quaHan: [], moi: [], giaoLai: [], ket: [] }, { nowMs: now }), [])
  const d = don('2410ABC', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 10, 4, 12)), buyer_username: 'khach123',
    recipient_address: { name: 'Nguyễn Văn A', phone: '0901234567', full_address: '12 Láng Hạ' },
    item_list: [{ item_name: 'Máy lọc CTD50', model_quantity_purchased: 2 }, { item_name: 'Lõi lọc', model_quantity_purchased: 1 }],
    package_list: [{ tracking_number: 'SPXVN123' }] })
  const t = dinhDang({ quaHan: [d], moi: [], giaoLai: [], ket: [] }, { nowMs: now }).join('\n')
  assert.match(t, /📦 \*\*Shopee GWT — bản tin 7h 05\/10\*\*/)
  assert.match(t, /2410ABC.*Máy lọc CTD50 ×2 \(\+1 SP khác\).*Chờ chuẩn bị hàng.*QUÁ HẠN.*12:00 04\/10.*SPXVN123/)
  for (const lo of ['khach123', 'Nguyễn Văn A', '0901234567', 'Láng Hạ']) assert.ok(!t.includes(lo), `lộ ${lo}`)
})

test('tin dài > 2000 ký tự được chia ở ranh giới dòng', () => {
  const now = vn(2026, 10, 5, 18)
  const nhieu = Array.from({ length: 60 }, (_, i) => don(`SN${i}`, 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 9)) }))
  const ts = dinhDang({ quaHan: [], moi: nhieu, giaoLai: [], ket: [] }, { nowMs: now })
  assert.ok(ts.length > 1)
  for (const t of ts) assert.ok(t.length <= 2000)
  assert.equal(ts.join('\n').match(/SN\d+/g).length, 60)
})

test('cảnh báo Partner Key: còn ≤ 14 ngày thì có dòng nhắc, kể cả khi không có đơn', () => {
  const now = vn(2026, 10, 5, 7)
  assert.equal(canhBaoKey('2026-10-30', now), null)
  assert.match(canhBaoKey('2026-10-15', now), /Partner Key.*15\/10\/2026.*10 ngày/)
  assert.match(canhBaoKey('2026-10-01', now), /ĐÃ HẾT HẠN/)
  const t = dinhDang({ quaHan: [], moi: [], giaoLai: [], ket: [] }, { nowMs: now, canhBao: canhBaoKey('2026-10-15', now) })
  assert.equal(t.length, 1)
})

test('nhãn trạng thái tiếng Việt', () => {
  assert.equal(nhanTrangThai('READY_TO_SHIP'), 'Chờ chuẩn bị hàng')
  assert.equal(nhanTrangThai('RETRY_SHIP'), 'Giao lại')
  assert.equal(nhanTrangThai('LA'), 'LA')
})

test('lịch bản tin (Dũng 2026-10-10): ngoài lịch không chạy; 7h/18h bản đầy đủ; giờ lẻ trong lịch chỉ đăng đơn mới', () => {
  const caNgay = [...Array(24).keys()]
  assert.equal(cheDo([7, 18], vn(2026, 10, 10, 7)), 'day')
  assert.equal(cheDo([7, 18], vn(2026, 10, 10, 9)), null)
  assert.equal(cheDo(caNgay, vn(2026, 10, 10, 9)), 'moi')
  assert.equal(cheDo(caNgay, vn(2026, 10, 10, 18)), 'day')
  assert.equal(tenBanTin(vn(2026, 10, 10, 9)), '9h')
})

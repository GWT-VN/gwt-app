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

// ── Số tiền mỗi đơn mới (Dũng chốt 2026-11-11: đăng CÔNG KHAI ở #e-com) ─────────────────────────────
import { dipCua, planDon, tienThuc, ganTien } from './ban-tin-logic.mjs'
const PLAN = { cap_nhat: '2026-10-27', may: [
  { ma: 'CTS20', dip: 'Ngày đôi', khach: 28590000, nhan: 25874247, nhan_aff: 21242521 },
  { ma: 'CTS20', dip: 'Ngày thường', khach: 30430000, nhan: 27399538, nhan_aff: 22470105 },
  { ma: 'GN610', dip: 'Ngày đôi', khach: 10590000, nhan: 9975140, nhan_aff: 8260314 } ],
  loi: [{ may: 'B04', loi: 'CPF/PCF', khach: 857850, nhan: 772225 }, { may: 'GN610', loi: 'PCF', khach: 1516180, nhan: 1407590 }, { may: 'GN610', loi: 'NF', khach: 2, nhan: 2 }] }
const sp = (item_name, sl = 1, o = {}) => ({ item_name, model_quantity_purchased: sl, ...o })

test('dịp theo ngày đặt giờ VN: ngày = tháng → Ngày đôi; 15/25 → 15/25; còn lại Ngày thường', () => {
  assert.equal(dipCua(vn(2026, 11, 11, 0, 30)), 'Ngày đôi')
  assert.equal(dipCua(vn(2026, 11, 10, 23, 30)), 'Ngày thường') // 16:30 UTC 10/11 — đừng đọc theo UTC
  assert.equal(dipCua(vn(2026, 11, 15, 9)), '15/25')
  assert.equal(dipCua(vn(2026, 10, 25, 9)), '15/25')
  assert.equal(dipCua(vn(2026, 11, 12, 9)), 'Ngày thường')
})

test('plan đơn: mã máy từ SKU/tên × dịp × số lượng; affiliate dùng cột thực nhận affiliate', () => {
  const d = don('X', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Máy lọc nước nóng lạnh CTS20', 2)] })
  assert.deepEqual(planDon(d, PLAN), { dip: 'Ngày đôi', ten: 'GE CTS20', khach: 2 * 28590000, nhan: 2 * 25874247, thieu: [] })
  assert.equal(planDon(d, PLAN, { aff: true }).nhan, 2 * 21242521)
  const sku = don('Y', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Máy lọc', 1, { model_sku: 'gn610-trang' })] })
  assert.equal(planDon(sku, PLAN).khach, 10590000)
})

test('plan đơn: lõi lọc tra bảng lõi theo máy + mã lõi (PCFB không nhầm PCF), không nhầm sang giá máy', () => {
  const d = don('L', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Lõi lọc PCF cho máy GN610', 3)] })
  assert.deepEqual(planDon(d, PLAN), { dip: 'Ngày đôi', ten: 'Lõi PCF GE GN610', khach: 3 * 1516180, nhan: 3 * 1407590, thieu: [] })
  const b = don('L2', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Lõi lọc CPF B04')] })
  assert.equal(planDon(b, PLAN).nhan, 772225)
  const sai = don('L3', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Lõi lọc PCFB GN610')] })
  assert.equal(planDon(sai, PLAN).khach, null)
})

test('plan đơn: một SP không có plan → không có tổng plan, ghi tên SP thiếu; không có file plan → thiếu hết', () => {
  const d = don('M', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('CTS20'), sp('Bình gas sparkling')] })
  assert.deepEqual(planDon(d, PLAN), { dip: 'Ngày đôi', ten: 'GE CTS20', khach: null, nhan: null, thieu: ['Bình gas sparkling'] })
  assert.equal(planDon(d, null).khach, null)
})

test('tiền thực từ escrow: khách trả = buyer_total_amount − ship khách trả; GWT nhận = escrow_amount; chưa có → null', () => {
  assert.deepEqual(tienThuc({ order_income: { buyer_total_amount: 28620000, buyer_paid_shipping_fee: 30000, escrow_amount: 25800000, order_ams_commission_fee: 0 } }),
    { khach: 28590000, nhan: 25800000, aff: false })
  assert.equal(tienThuc({ order_income: { escrow_amount: 1, order_ams_commission_fee: 5 } }).aff, true)
  assert.deepEqual(tienThuc(undefined), { khach: null, nhan: null, aff: false })
  assert.deepEqual(tienThuc({ order_income: { escrow_amount: 0 } }), { khach: null, nhan: null, aff: false })
})

test('dòng 🆕 có số tiền + chênh plan; thiếu số thì nói rõ, không đoán', () => {
  const now = vn(2026, 11, 11, 18)
  const d = don('A1', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('CTS20')] })
  ganTien([d], { 'A1': { order_income: { buyer_total_amount: 28590000, escrow_amount: 25000000 } } }, PLAN)
  const t = dinhDang({ quaHan: [], moi: [d], giaoLai: [], ket: [] }, { nowMs: now }).join('\n')
  // Mẫu Dũng 2026-11-11: bỏ 💰, tên gọn, 2 dòng ↳.
  assert.match(t, /• \*\*`A1` · GE CTS20 ×1 · [^\n]*\*\*\n   ↳ Khách trả 28\.590\.000đ \(khớp\) plan 28\.590\.000đ\n   ↳ Nhận 25\.000\.000đ \(−874\.247đ\) plan 25\.874\.247đ · dịp Ngày đôi/)
  assert.doesNotMatch(t, /💰/)
  assert.match(t, /plan: bảng giá Shopee cập nhật 27\/10\/2026/)
  const e = don('A2', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Máy lạ XYZ')] })
  ganTien([e], {}, PLAN)
  const t2 = dinhDang({ quaHan: [], moi: [e], giaoLai: [], ket: [] }, { nowMs: now }).join('\n')
  assert.match(t2, /`A2` · Máy lạ XYZ ×1[^\n]*\n   ↳ Khách trả: chờ Shopee\n   ↳ Nhận: chờ Shopee · chưa có plan: Máy lạ XYZ/)
  const c = don('A3', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('CTS20')] })
  ganTien([c], { A3: { order_income: { buyer_total_amount: 29000000, escrow_amount: 26000000 } } }, PLAN)
  assert.match(dinhDang({ quaHan: [], moi: [c], giaoLai: [], ket: [] }, { nowMs: now }).join('\n'), /\(\+410\.000đ\)[^\n]*\n[^\n]*\(\+125\.753đ\)/)
})

test('chonMuc: đơn MỚI nhưng gấp (vào ⏰) vẫn nằm trong danh sách cần số tiền; đơn ⏰ cũ thì không', () => {
  const now = vn(2026, 10, 5, 18)
  const gap = don('GAP', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 9)), ship_by_date: s(vn(2026, 10, 6, 1)) })
  const cu = don('CU', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 3, 9)), ship_by_date: s(vn(2026, 10, 6, 1)) })
  const moi = don('MOI', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 9)) })
  const m = chonMuc([gap, cu, moi], { nowMs: now, trangThai: { ...rong(), banTruoc: vn(2026, 10, 5, 7) } })
  assert.deepEqual(m.canTien.map((d) => d.order_sn).sort(), ['GAP', 'MOI'])
})

test('plan đơn: tên MÁY có nhắc "tặng lõi" vẫn tra giá máy; tên bắt đầu "[tag] Lõi" là lõi', () => {
  const may = don('T', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Máy lọc nước CTS20 sparkling - Tặng 2 lõi PCF')] })
  assert.equal(planDon(may, PLAN).khach, 28590000)
  const loi = don('T2', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('[Chính hãng] Lõi lọc PCF dùng cho máy lọc nước GN610')] })
  assert.equal(planDon(loi, PLAN).khach, 1516180)
})

test('Shopee chưa có số → vẫn hiện số plan để biết kỳ vọng', () => {
  const d = don('P', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('CTS20')] })
  ganTien([d], {}, PLAN)
  assert.match(dinhDang({ quaHan: [], moi: [d], giaoLai: [], ket: [] }, { nowMs: vn(2026, 11, 11, 18) }).join('\n'),
    /↳ Khách trả: chờ Shopee · plan 28\.590\.000đ\n   ↳ Nhận: chờ Shopee · plan 25\.874\.247đ · dịp Ngày đôi/)
})

test('plan đơn: tên lõi không ghi mã lõi nhưng máy chỉ có 1 lõi trong plan (CTS10 = CFNC) → lấy dòng đó; máy nhiều lõi thì không đoán', () => {
  const P = { ...PLAN, loi: [...PLAN.loi, { may: 'CTS10', loi: 'CFNC', khach: 3480000, nhan: 3433000 }] }
  const mot = don('C1', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Lõi lọc máy lọc nước để bàn GE CTS10 Giữ nước sạch', 1)] })
  assert.equal(planDon(mot, P).nhan, 3433000)
  const nhieu = don('C2', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Lõi lọc máy GN610')] }) // GN610 có PCF + NF
  assert.equal(planDon(nhieu, P).khach, null)
})

test('đơn có dòng 💰 cách nhau 1 dòng trống (Dũng 2026-11-11: dính liền khó xem); đơn 1 dòng giữ liền', () => {
  const now = vn(2026, 11, 11, 18)
  const a = don('A', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('CTS20')] })
  const b = don('B', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('CTS20')] })
  ganTien([a, b], {}, PLAN)
  const t = dinhDang({ quaHan: [], moi: [a, b], giaoLai: [], ket: [] }, { nowMs: now }).join('\n')
  assert.match(t, /↳ Nhận[^\n]*\n\n• \*\*`B`/)
  assert.doesNotMatch(t, /\n\n\n/)
  const t2 = dinhDang({ quaHan: [], moi: [don('C', 'READY_TO_SHIP'), don('D', 'READY_TO_SHIP')], giaoLai: [], ket: [] }, { nowMs: now }).join('\n')
  assert.match(t2, /`C`[^\n]*\n• `D`/)
})

test('đơn có 💰: dòng đơn in đậm, dòng 💰 chữ thường (Dũng 2026-11-11); đơn 1 dòng không đậm', () => {
  const now = vn(2026, 11, 11, 18)
  const a = don('A', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('CTS20')] })
  ganTien([a], {}, PLAN)
  const t = dinhDang({ quaHan: [], moi: [a], giaoLai: [], ket: [] }, { nowMs: now }).join('\n')
  assert.match(t, /\n• \*\*`A` · GE CTS20 ×1 · [^\n]*\*\*\n   ↳ Khách trả/)
  assert.doesNotMatch(t, /↳[^\n]*\*\*/)
  assert.match(dinhDang({ quaHan: [], moi: [don('C', 'READY_TO_SHIP')], giaoLai: [], ket: [] }, { nowMs: now }).join('\n'), /\n• `C`/)
})

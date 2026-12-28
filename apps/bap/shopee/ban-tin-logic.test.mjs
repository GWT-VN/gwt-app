import test from 'node:test'
import assert from 'node:assert/strict'
import { gioBanTinKeTiep, chonMuc, dinhDang, capNhatDaBao, canhBaoKey, nhanTrangThai, trangThaiMoi, cheDo, tenBanTin, bangGiao, duKienGiao, tenGon, dvvc } from './ban-tin-logic.mjs'
const NGAY = 86400e3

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
    don('CU', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 4, 6)) }), // > 24h trước → không xét lại
    don('DABAO', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 9)) }),
  ]
  const tt = { ...rong(), banTruoc: truoc, daBao: { moi: { DABAO: truoc }, giaoLai: {}, ket: {} } }
  const m = chonMuc(dons, { nowMs: now, trangThai: tt })
  assert.deepEqual(m.moi.map((d) => d.order_sn).sort(), ['COD', 'MOI'])
  assert.deepEqual(m.quaHan.map((d) => d.order_sn), ['MOI_GAP'])
})

test('[2026-11-17] 🆕 xét lại 24h: đơn trả tiền TRƯỚC bản trước mà chưa báo (Shopee trả muộn) vẫn vào 🆕; đã báo thì không', () => {
  const now = vn(2026, 10, 5, 18)
  const truoc = vn(2026, 10, 5, 7)
  const dons = [
    don('TRE', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 6, 55)) }),
    don('DABAO', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 6, 55)) }),
  ]
  const tt = { ...rong(), banTruoc: truoc, daBao: { moi: { DABAO: truoc }, giaoLai: {}, ket: {} } }
  assert.deepEqual(chonMuc(dons, { nowMs: now, trangThai: tt }).moi.map((d) => d.order_sn), ['TRE'])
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

test('mất file trạng thái (banTruoc = 0) → coi 24 giờ qua là mới: báo thừa, không báo thiếu', () => {
  const now = vn(2026, 10, 5, 18)
  const m = chonMuc([don('A', 'READY_TO_SHIP', { pay_time: s(vn(2026, 10, 5, 8)) })], { nowMs: now, trangThai: trangThaiMoi(0) })
  assert.equal(m.moi.length, 1)
})

test('định dạng: không có mục → không gửi; có mục → tiêu đề + dòng, không lộ thông tin khách', () => {
  const now = vn(2026, 10, 5, 7)
  assert.deepEqual(dinhDang({ quaHan: [], moi: [], giaoLai: [], ket: [] }, { nowMs: now }), [])
  const d = don('2410ABC', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 10, 4, 12)), buyer_username: 'khach123',
    recipient_address: { name: 'Nguyễn Văn A', phone: '0900000109', full_address: '12 Láng Hạ' },
    item_list: [{ item_name: 'Máy lọc CTD50', model_quantity_purchased: 2 }, { item_name: 'Lõi lọc', model_quantity_purchased: 1 }],
    package_list: [{ tracking_number: 'SPXVN123' }] })
  const t = dinhDang({ quaHan: [d], moi: [], giaoLai: [], ket: [] }, { nowMs: now }).join('\n')
  assert.match(t, /📦 \*\*Shopee GWT — bản tin 7h 05\/10\*\*/)
  assert.match(t, /2410ABC.*Máy lọc CTD50 ×2 \(\+1 SP khác\).*Chờ chuẩn bị hàng.*QUÁ HẠN.*12:00 04\/10.*SPXVN123/)
  for (const lo of ['khach123', 'Nguyễn Văn A', '0900000109', 'Láng Hạ']) assert.ok(!t.includes(lo), `lộ ${lo}`)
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
import { dipCua, planDon, tienThuc, ganTien, xemTin } from './ban-tin-logic.mjs'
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

// ── Thẻ (embed) cho đơn có số tiền — mẫu anh Dũng chốt 2026-11-11 ─────────────────────────────────────────────
const NOW_THE = vn(2026, 11, 11, 18)
const donThe = (sn, ten, o = {}) => don(sn, 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), ship_by_date: s(vn(2026, 11, 13, 23, 59)), item_list: [sp(ten)], ...o })
const theCua = (tin) => tin.flatMap((m) => (typeof m === 'string' ? [] : m.embeds || []))

test('🆕 có số tiền → thẻ: tên gọn (đậm), Trả/Nhận số đậm + 2 khung `±lệch` `plan`, dòng mờ mã đơn · trạng thái · hạn · dịp', () => {
  const d = donThe('A1', 'Máy lọc nước nóng lạnh CTS20')
  ganTien([d], { A1: { order_income: { buyer_total_amount: 28590000, escrow_amount: 25000000 } } }, PLAN)
  const tin = dinhDang({ quaHan: [], moi: [d], giaoLai: [], ket: [] }, { nowMs: NOW_THE })
  assert.equal(tin.length, 1)
  assert.equal(tin[0].content, '📦 **Shopee GWT — bản tin 18h 11/11**')
  const [e] = tin[0].embeds
  assert.equal(e.title, '🆕 Đơn mới (1)')
  assert.equal(e.color, 0xEE4D2D)
  assert.equal(e.footer.text, 'plan: bảng giá Shopee cập nhật 27/10/2026 · khách trả không tính ship')
  assert.deepEqual(e.fields, [{ name: 'GE CTS20 ×1',
    value: 'Trả **28.590.000đ**  `khớp` `plan 28.590.000đ`\nNhận **25.000.000đ**  `−874.247đ` `plan 25.874.247đ`\n-# A1 · Chờ chuẩn bị hàng · hạn 23:59 13/11 · dịp Ngày đôi' }])
  assert.doesNotMatch(JSON.stringify(tin), /💰|↳/)
})

test('thẻ: lệch dương có dấu +; Shopee chưa có số → "chờ Shopee" vẫn kèm plan; không có plan → chỉ số thật, ghi SP thiếu; nhiều SP ghi (+n SP khác)', () => {
  const c = donThe('A3', 'CTS20')
  const p = donThe('A4', 'CTS20')
  const x = donThe('A2', 'Máy lạ XYZ', { item_list: [sp('Máy lạ XYZ'), sp('Bình gas sparkling')] })
  ganTien([c, p, x], { A3: { order_income: { buyer_total_amount: 29000000, escrow_amount: 26000000 } }, A2: { order_income: { buyer_total_amount: 500000, escrow_amount: 450000 } } }, PLAN)
  const f = theCua(dinhDang({ quaHan: [], moi: [c, p, x], giaoLai: [], ket: [] }, { nowMs: NOW_THE }))[0].fields
  assert.match(f[0].value, /^Trả \*\*29\.000\.000đ\*\*  `\+410\.000đ` `plan 28\.590\.000đ`\nNhận \*\*26\.000\.000đ\*\*  `\+125\.753đ` `plan 25\.874\.247đ`/)
  assert.match(f[1].value, /^Trả chờ Shopee  `plan 28\.590\.000đ`\nNhận chờ Shopee  `plan 25\.874\.247đ`\n/)
  assert.equal(f[2].name, 'Máy lạ XYZ ×1 (+1 SP khác)')
  assert.equal(f[2].value, 'Trả **500.000đ**\nNhận **450.000đ**\n-# A2 · Chờ chuẩn bị hàng · hạn 23:59 13/11 · chưa có plan: Máy lạ XYZ, Bình gas sparkling')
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

test('thẻ: đơn mới mà gấp (⏰) vẫn có dòng ⏰ chữ VÀ có ô trong thẻ; mục khác giữ chữ; > 20 đơn chia nhiều thẻ, mỗi tin 1 thẻ', () => {
  const gap = donThe('GAP', 'CTS20', { ship_by_date: s(vn(2026, 11, 11, 20)) })
  const nhieu = Array.from({ length: 25 }, (_, i) => donThe(`N${i}`, 'CTS20'))
  ganTien([gap, ...nhieu], {}, PLAN)
  const gl = don('GL', 'RETRY_SHIP', { ship_by_date: s(vn(2026, 11, 14, 12)) })
  const tin = dinhDang({ quaHan: [gap], moi: nhieu, giaoLai: [gl], ket: [] }, { nowMs: NOW_THE })
  assert.match(tin[0].content, /⏰ \*\*Sắp \/ đã quá hạn giao\*\* \(1\)\n• `GAP`/)
  assert.match(tin[0].content, /🔁 \*\*Giao lại\*\* \(1\)\n• `GL`/)
  assert.doesNotMatch(tin[0].content, /🆕/)
  const the = theCua(tin)
  assert.equal(the.length, 2); assert.equal(tin.length, 2)
  assert.deepEqual(the.map((e) => e.title), ['🆕 Đơn mới (26) · 1/2', '🆕 Đơn mới (26) · 2/2'])
  assert.deepEqual(the.map((e) => e.fields.length), [20, 6])
  assert.ok(the[0].fields.some((x) => x.value.includes('-# GAP · ')))
  for (const m of tin) assert.ok(JSON.stringify(m.embeds || []).length < 6000 && (m.content || '').length <= 2000)
})

test('plan đơn: tên lõi không ghi mã lõi nhưng máy chỉ có 1 lõi trong plan (CTS10 = CFNC) → lấy dòng đó; máy nhiều lõi thì không đoán', () => {
  const P = { ...PLAN, loi: [...PLAN.loi, { may: 'CTS10', loi: 'CFNC', khach: 3480000, nhan: 3433000 }] }
  const mot = don('C1', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Lõi lọc máy lọc nước để bàn GE CTS10 Giữ nước sạch', 1)] })
  assert.equal(planDon(mot, P).nhan, 3433000)
  const nhieu = don('C2', 'READY_TO_SHIP', { pay_time: s(vn(2026, 11, 11, 9)), item_list: [sp('Lõi lọc máy GN610')] }) // GN610 có PCF + NF
  assert.equal(planDon(nhieu, P).khach, null)
})

test('xemTin: tin có thẻ in ra chữ đọc được (cho --dry / log)', () => {
  const d = donThe('A1', 'CTS20')
  ganTien([d], {}, PLAN)
  const t = dinhDang({ quaHan: [], moi: [d], giaoLai: [], ket: [] }, { nowMs: NOW_THE }).map(xemTin).join('\n')
  assert.match(t, /📦 \*\*Shopee GWT — bản tin 18h 11\/11\*\*\n\[thẻ\] 🆕 Đơn mới \(1\)\n\*\*GE CTS20 ×1\*\*\nTrả chờ Shopee/)
  assert.match(t, /\[chân thẻ\] plan: bảng giá/)
  assert.equal(xemTin('chữ thường'), 'chữ thường')
})

// ── Theo dõi vận chuyển (Dũng 2026-12-15, sổ yêu cầu #1): ⚠️ rủi ro lấy trễ · ❌ huỷ · ↩️ trả hàng · 🚚 dự kiến giao ──
test('⚠️ rủi ro lấy trễ: chưa ĐVVC lấy + ≤ 24h tới hạn (cả chưa chuẩn bị lẫn đã chuẩn bị); đã lấy / còn xa thì không', () => {
  const now = vn(2026, 12, 15, 9)
  const dons = [
    don('KHUYA', 'READY_TO_SHIP', { create_time: s(vn(2026, 12, 14, 22, 15)), ship_by_date: s(vn(2026, 12, 15, 23, 59)) }),
    don('DACB', 'PROCESSED', { ship_by_date: s(vn(2026, 12, 16, 8)) }),
    don('DALAY', 'PROCESSED', { ship_by_date: s(vn(2026, 12, 15, 20)), pickup_done_time: s(vn(2026, 12, 15, 8)) }),
    don('XA', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 12, 16, 10)) }),
  ]
  const m = chonMuc(dons, { nowMs: now, trangThai: rong() })
  assert.deepEqual(m.layTre.map((d) => d.order_sn), ['KHUYA', 'DACB'])
  const t = dinhDang({ layTre: m.layTre }, { nowMs: now }).join('\n')
  assert.match(t, /Rủi ro lấy trễ/)
  assert.match(t, /KHUYA.*đặt 22:15 14\/12.*chuẩn bị ngay/)
  assert.match(t, /DACB.*đã chuẩn bị, ĐVVC chưa lấy.*gọi ĐVVC hoặc mang ra bưu cục/)
})

test('⚠️ báo 1 lần mỗi trạng thái: chưa chuẩn bị → đã chuẩn bị mà vẫn chưa lấy thì báo lần nữa (cùng mốc giờ)', () => {
  const now = vn(2026, 12, 15, 9)
  const a = don('A', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 12, 15, 23)) })
  let tt = rong()
  const m1 = chonMuc([a], { nowMs: now, trangThai: tt }); tt = capNhatDaBao(tt, m1, now)
  assert.equal(chonMuc([a], { nowMs: now + 3600e3, trangThai: tt }).layTre.length, 0)
  assert.equal(chonMuc([{ ...a, order_status: 'PROCESSED' }], { nowMs: now + 3600e3, trangThai: tt }).layTre.length, 1)
})

test('⚠️ bản đầy đủ: đơn đã ở ⏰ thì không lặp ở ⚠️ trong cùng tin', () => {
  const now = vn(2026, 12, 15, 7)
  const d = don('GAP', 'READY_TO_SHIP', { ship_by_date: s(vn(2026, 12, 15, 12)) })
  const m = chonMuc([d], { nowMs: now, trangThai: rong() })
  const t = dinhDang(m, { nowMs: now }).join('\n')
  assert.equal(t.split('GAP').length - 1, 1)
})

test('❌ huỷ / xin huỷ: báo 1 lần mỗi trạng thái, chỉ đơn đổi trong 24h qua; ai huỷ + lý do; giao thất bại ghi rõ hoàn về shop', () => {
  const now = vn(2026, 12, 15, 9)
  const dons = [
    don('XIN', 'IN_CANCEL', { update_time: s(vn(2026, 12, 15, 8)), buyer_cancel_reason: 'Change of mind' }),
    don('HUY', 'CANCELLED', { update_time: s(vn(2026, 12, 15, 7)), cancel_by: 'buyer', cancel_reason: 'Modify existing order' }),
    don('THATBAI', 'CANCELLED', { update_time: s(vn(2026, 12, 15, 6)), cancel_by: 'system', cancel_reason: 'Failed Delivery' }),
    don('CU', 'CANCELLED', { update_time: s(vn(2026, 12, 13, 6)), cancel_by: 'buyer' }),
  ]
  let tt = rong()
  const m = chonMuc(dons, { nowMs: now, trangThai: tt })
  assert.deepEqual(m.huy.map((d) => d.order_sn).sort(), ['HUY', 'THATBAI', 'XIN'])
  const t = dinhDang({ huy: m.huy }, { nowMs: now }).join('\n')
  assert.match(t, /XIN.*Khách xin huỷ.*Change of mind.*Seller Center/)
  assert.match(t, /HUY.*Đã huỷ · bởi khách · Modify existing order/)
  assert.match(t, /THATBAI.*giao thất bại, hàng hoàn về shop/)
  tt = capNhatDaBao(tt, m, now)
  assert.equal(chonMuc(dons, { nowMs: now + 3600e3, trangThai: tt }).huy.length, 0)
  // khách xin huỷ → shop đồng ý → CANCELLED: báo tiếp
  assert.equal(chonMuc([{ ...dons[0], order_status: 'CANCELLED' }], { nowMs: now + 3600e3, trangThai: tt }).huy.length, 1)
})

test('↩️ trả hàng: đơn TO_RETURN báo 1 lần, kèm lý do nếu có', () => {
  const now = vn(2026, 12, 15, 9)
  const d = don('TRA', 'TO_RETURN', { _lyDoTra: 'Hàng lỗi' })
  let tt = rong()
  const m = chonMuc([d], { nowMs: now, trangThai: tt })
  assert.match(dinhDang({ hoan: m.hoan }, { nowMs: now }).join('\n'), /Trả hàng \/ hoàn hàng.*\n.*TRA.*Khách yêu cầu trả hàng\/hoàn tiền · Hàng lỗi/)
  tt = capNhatDaBao(tt, m, now)
  assert.equal(chonMuc([d], { nowMs: now, trangThai: tt }).hoan.length, 0)
})

test('🚚 dự kiến giao: Shopee có edt thì dùng; không thì lúc lấy + trung vị thời gian giao của ĐVVC đó (≥ 3 đơn), thiếu thì trung vị chung', () => {
  const da = (sn, dvvc, lay, toi) => don(sn, 'TO_CONFIRM_RECEIVE', { shipping_carrier: dvvc, pickup_done_time: s(lay), update_time: s(toi) })
  const goc = vn(2026, 12, 10, 8)
  const dons = [da('A', 'SPX', goc, goc + 1 * NGAY), da('B', 'SPX', goc, goc + 2 * NGAY), da('C', 'SPX', goc, goc + 1 * NGAY),
    da('D', 'GHN', goc, goc + 4 * NGAY)]
  const bang = bangGiao(dons)
  assert.equal(bang.theoDvvc.SPX, NGAY); assert.equal(bang.theoDvvc.GHN, undefined); assert.equal(bang.chung, NGAY)
  const lay = vn(2026, 12, 14, 15)
  assert.deepEqual(duKienGiao({ shipping_carrier: 'SPX', pickup_done_time: s(lay) }, bang), { ms: lay + NGAY, nguon: 'ước' })
  assert.deepEqual(duKienGiao({ edt_to: s(vn(2026, 12, 18, 0)), pickup_done_time: s(lay) }, bang), { ms: vn(2026, 12, 18, 0), nguon: 'Shopee' })
  assert.equal(duKienGiao({ shipping_carrier: 'SPX' }, bang), null)
  assert.equal(bangGiao([]).chung, 3 * NGAY)
})

test('🚚 dòng đang giao: ĐVVC, giờ lấy, ngày dự kiến; quá dự kiến thì ghi trễ', () => {
  const now = vn(2026, 12, 15, 7)
  const dons = [
    don('DI', 'SHIPPED', { shipping_carrier: 'SPX - Hàng Cồng Kềnh', pickup_done_time: s(vn(2026, 12, 14, 15)) }),
    don('TRE', 'SHIPPED', { shipping_carrier: 'GHN', pickup_done_time: s(vn(2026, 12, 8, 15)) }),
    don('HOMNAY', 'SHIPPED', { shipping_carrier: 'GHN', pickup_done_time: s(vn(2026, 12, 12, 5)) }), // ước 05:00 15/12 < 7h, vẫn là hôm nay
  ]
  const m = chonMuc(dons, { nowMs: now, trangThai: rong() })
  const t = dinhDang({ dangGiao: m.dangGiao }, { nowMs: now }).join('\n')
  assert.match(t, /🚚 \*\*Đang giao — dự kiến tới khách\*\* \(3\)/)
  assert.match(t, /HOMNAY.*dự kiến ~15\/12$/m) // dự kiến hôm nay: chưa ghi "trễ" dù đã qua giờ ước
  assert.match(t, /^• `DI` · Máy lọc nước CTD50 nóng lạnh ×1 · SPX · lấy 14\/12 · dự kiến ~17\/12$/m) // 1 dòng gọn, bỏ "Hàng Cồng Kềnh"
  assert.match(t, /TRE.*dự kiến ~11\/12 · ⚠️ trễ 4 ngày$/m)
  assert.ok(t.indexOf('TRE') < t.indexOf('DI')) // xếp theo ngày dự kiến
})

test('tên SP gọn theo mã GE; lõi giữ chữ Lõi; tên lạ giữ nguyên', () => {
  assert.equal(tenGon('Máy lọc nước để bàn GE CTD50 - Hai chế độ nóng lạnh'), 'GE CTD50')
  assert.equal(tenGon('Lõi lọc CFNC thay thế cho GE CTS10'), 'Lõi GE CTS10')
  assert.equal(tenGon('Máy lọc CTD50'), 'Máy lọc CTD50')
  assert.equal(dvvc('GHN - Hàng Cồng Kềnh'), 'GHN')
  assert.equal(dvvc('SPX Express'), 'SPX Express')
})

test('file trạng thái cũ (chưa có layTre/huy/hoan) vẫn chạy', () => {
  const now = vn(2026, 12, 15, 9)
  const cu = { banTruoc: now - 3600e3, daBao: { moi: {}, giaoLai: {}, ket: {} } }
  const m = chonMuc([don('X', 'CANCELLED', { update_time: s(now - 600e3) })], { nowMs: now, trangThai: cu })
  assert.equal(m.huy.length, 1)
  assert.ok(capNhatDaBao(cu, m, now).daBao.huy['X:CANCELLED'])
})

// ── Từ hành trình ĐVVC (Dũng 2026-12-15): 📭 lấy hàng không thành công · ↩️ giao thất bại / sẽ hoàn ──
const mocHT = (ms, description) => ({ update_time: s(ms), description })
test('📭 lấy không thành công: đơn đã chuẩn bị có mốc mới trong 24h → báo 1 lần mỗi mốc, đếm lần, kèm hạn', () => {
  const now = vn(2026, 12, 13, 19)
  const d = don('HUT', 'PROCESSED', { shipping_carrier: 'GHN', ship_by_date: s(vn(2026, 12, 15, 23, 59)), _hanhTrinh: [
    mocHT(vn(2026, 12, 12, 13, 8), ' Người bán đang chuẩn bị hàng'), mocHT(vn(2026, 12, 13, 18, 31), 'Lấy hàng không thành công người gửi hẹn lại ngày lấy hàng')] })
  const cu = don('CU', 'PROCESSED', { _hanhTrinh: [mocHT(vn(2026, 12, 11, 9), 'Lấy hàng không thành công người gửi hẹn lại ngày lấy hàng')] })
  let tt = rong()
  const m = chonMuc([d, cu], { nowMs: now, trangThai: tt })
  assert.deepEqual(m.layHut.map((x) => x.order_sn), ['HUT'])
  const t = dinhDang({ layHut: m.layHut }, { nowMs: now }).join('\n')
  assert.match(t, /📭 \*\*ĐVVC lấy hàng không thành công\*\* \(1\)/)
  assert.match(t, /HUT.*GHN tới lấy không thành công lúc 18:31 13\/12 \(lần 1, shop hẹn lại\) · hạn 23:59 15\/12 \(còn 53 giờ\) → đóng gói sẵn chờ lấy lại hoặc mang ra bưu cục/)
  tt = capNhatDaBao(tt, m, now)
  assert.equal(chonMuc([d], { nowMs: now + 3600e3, trangThai: tt }).layHut.length, 0)
  const lan2 = { ...d, _hanhTrinh: [...d._hanhTrinh, mocHT(vn(2026, 12, 14, 17), 'Lấy hàng không thành công người gửi hẹn lại ngày lấy hàng')] }
  const m2 = chonMuc([lan2], { nowMs: vn(2026, 12, 14, 18), trangThai: tt })
  assert.match(dinhDang({ layHut: m2.layHut }, { nowMs: vn(2026, 12, 14, 18) }).join('\n'), /lần 2/)
})

test('↩️ từ hành trình: "sẽ được hoàn trả" → báo sẽ hoàn về shop; "Giao hàng không thành công" → báo giao hụt; 1 lần mỗi mốc', () => {
  const now = vn(2026, 12, 15, 16)
  const hoan = don('HOAN', 'SHIPPED', { _hanhTrinh: [mocHT(vn(2026, 12, 15, 10), 'Đơn hàng sẽ được hoàn trả vì giao hàng không thành công')] })
  const hut = don('HUT', 'SHIPPED', { _hanhTrinh: [mocHT(vn(2026, 12, 15, 13, 20), 'Giao hàng không thành công  ')] })
  let tt = rong()
  const m = chonMuc([hoan, hut], { nowMs: now, trangThai: tt })
  const t = dinhDang({ hoan: m.hoan }, { nowMs: now }).join('\n')
  assert.match(t, /↩️ \*\*Trả hàng \/ hoàn hàng\*\* \(2\)/)
  assert.match(t, /HOAN.*Giao thất bại, ĐVVC sẽ hoàn hàng về shop \(10:00 15\/12\)/)
  assert.match(t, /HUT.*Giao không thành công lúc 13:20 15\/12 — ĐVVC sẽ giao lại/)
  tt = capNhatDaBao(tt, m, now)
  assert.equal(chonMuc([hoan, hut], { nowMs: now + 3600e3, trangThai: tt }).hoan.length, 0)
})

// ── Nhắc theo mốc + hỏa tốc (Dũng 28/12/2026: không đợi tới cuối ngày) ──
const VN28 = (h, m = 0, ngay = 28) => Date.UTC(2026, 11, ngay, h, m) - 7 * 3600e3
const cho = (o) => ({ order_status: 'READY_TO_SHIP', create_time: VN28(8, 0, 27) / 1000, pay_time: VN28(8, 0, 27) / 1000, item_list: [{ item_name: 'GE CTD50' }], ...o })
/** Chạy mỗi 15 phút từ → tới; trả về giờ các lần ⚠️ được báo. */
function gioBao(d, tu, toi) {
  let tt = trangThaiMoi(0); const ra = []
  for (let t = tu; t <= toi; t += 15 * 60e3) {
    const m = chonMuc([d], { nowMs: t, trangThai: tt })
    if (m.layTre.length) ra.push(new Date(t + 7 * 3600e3).toISOString().slice(8, 16).replace('T', ' '))
    tt = capNhatDaBao(tt, m, t)
  }
  return ra
}

test('[2026-12-28] đơn thường hạn 23:59: nhắc 7h, 12h, 18h; đêm không nhắc, quá hạn thì nhắc 7h sáng hôm sau', () => {
  assert.deepEqual(gioBao(cho({ order_sn: 'T1', shipping_carrier: 'GHN - Hàng Cồng Kềnh', ship_by_date: VN28(23, 59) / 1000 }), VN28(20, 0, 27), VN28(12, 0, 29)),
    ['28 07:00', '28 12:00', '28 18:00', '29 07:00'])
})

test('[2026-12-28] đơn hỏa tốc hạn 3 giờ: báo ngay, nhắc khi còn 1 giờ và khi quá hạn, kể cả ban đêm', () => {
  const d = cho({ order_sn: 'H1', shipping_carrier: 'SPX Instant', ship_by_date: VN28(11) / 1000 })
  assert.deepEqual(gioBao(d, VN28(8), VN28(18)), ['28 08:00', '28 10:00', '28 11:00'])
  assert.deepEqual(gioBao({ ...d, ship_by_date: VN28(1, 0, 29) / 1000 }, VN28(22), VN28(3, 0, 29)), ['28 22:00', '29 00:00', '29 01:00'])
  const t = dinhDang({ layTre: [d] }, { nowMs: VN28(10, 15) }).join('\n')
  assert.match(t, /⚡ hỏa tốc/); assert.match(t, /còn 45 phút/)
})

test('[2026-12-28] chạy mỗi 15 phút: bản đầy đủ 7h/18h chỉ một lần, các lượt sau trong giờ đó là "moi"', () => {
  const ngay = [...Array(24).keys()]
  assert.equal(cheDo(ngay, VN28(7), trangThaiMoi(VN28(6, 45))), 'day')
  assert.equal(cheDo(ngay, VN28(7, 15), trangThaiMoi(VN28(7))), 'moi')
  assert.equal(cheDo(ngay, VN28(7, 15), trangThaiMoi(VN28(6, 45))), 'day') // 7:00 lỗi → 7:15 đăng bù
  assert.equal(cheDo(ngay, VN28(7), trangThaiMoi(VN28(7, 0, 27))), 'day')
})

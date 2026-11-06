// Bot ghi đơn app → Sheet Sales (admin/sales/ghi-sheet.mjs). Dữ liệu test là tên giả.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chiSoCot, ngaySerial, laMaSp, phang, thayDoi, vungGhi, chuCot, ghiSheet, dongKhachApp, chuanSdt } from './ghi-sheet.mjs'

const TIEU_DE = ['Mã đơn nội bộ', 'Mã đơn đối tác', 'Ngày nhận đơn', 'Kênh', 'Chi tiết kênh', 'Khách hàng', 'SĐT', 'Địa chỉ', 'Tỉnh/Thành', 'Mã SP', 'Mã chuẩn',
  'Tên SP', 'Số lượng', 'Đơn giá sau VAT', 'VAT %', 'Đơn giá trước VAT', 'Thành tiền sau VAT', 'Thành tiền trước VAT', 'Tình trạng hàng', 'Tình trạng thanh toán',
  'Tháng báo cáo', 'Ghi chú', 'Mã vận đơn', 'Link Tracking', 'Ngày lắp đặt', 'Kích hoạt BH', 'Gửi HDSD (CTD50/CTS10)', 'Quà tặng', 'Sử dụng quà tặng',
  'Hình thức thanh toán', 'Số tiền đã cọc', 'Còn cần thu', 'Xuất hóa đơn', 'Đã đối soát']
const CONG_THUC = [10, 11, 15, 16, 17, 31]                                  // K L P Q R AF

const don = (x = {}) => ({ order_code: '261104-U009', source_tab: 'DON_POU', order_date: '2026-11-04', kenh: 'Trực tiếp', kenh_chi_tiet: null,
  customer_name: 'Khách Thử', phone: '0900000001', status: 'Mới', payment_status: 'Chờ cọc', note: null, created_by: 'hien@gwt.vn', tien_coc: 1000000,
  items: [{ line_no: 1, internal_code: 'CTS10NB', quantity: 1, unit_price_vat: 5000000, vat_pct: 0.08, vat_loai: 'VAT', is_gift: false },
    { line_no: 2, internal_code: '01 lõi CFNC voucher (5.000.000) · miễn phí vận chuyển', quantity: 1, unit_price_vat: 0, vat_pct: 0.08, is_gift: true }], ...x })

test('tìm cột theo tên, kể cả tiêu đề dài / khác dấu; DON_TANG thiếu cột thì vắng', () => {
  const c = chiSoCot(TIEU_DE)
  assert.equal(c._ma, 0); assert.equal(c.gui_hdsd, 26); assert.equal(c.xuat_hoa_don, 32); assert.equal(c.vat, 14); assert.equal(c._thang, 20)
  const t = chiSoCot(['Mã đơn nội bộ', 'Khách hàng', 'Tháng lắp đặt', 'Kích hoạt BH', 'Xuất hoá đơn'])
  assert.equal(t.shipping_code, undefined); assert.equal(t._thang, undefined); assert.equal(t.kich_hoat_bh, 3); assert.equal(t.xuat_hoa_don, 4)
})

test('ngày → số ngày Sheet; mã SP thật vs câu mô tả quà; cột chữ', () => {
  assert.equal(ngaySerial('2026-10-21'), 46316); assert.equal(ngaySerial(null), '')
  assert.ok(laMaSp('GPUN-4000XEN-G')); assert.ok(!laMaSp('01 lõi CFNC voucher (5.000.000)'))
  assert.equal(chuCot(0), 'A'); assert.equal(chuCot(25), 'Z'); assert.equal(chuCot(33), 'AH')
})

test('phang: quà dạng chữ sang cột Quà tặng, ghi chú có [App], VAT KCT giữ chữ', () => {
  const p = phang(don({ items: [...don().items, { internal_code: 'MUOIAD', quantity: 2, unit_price_vat: 16500, vat_loai: 'KCT', vat_pct: null }] }))
  assert.equal(p.dong.length, 2); assert.equal(p.dong[1].vat, 'KCT')
  assert.match(p.truong.qua_tang, /01 lõi CFNC/); assert.equal(p.truong.note, '[App] nhập bởi hien@gwt.vn'); assert.equal(p.truong.phone, '0900000001')
})

test('thayDoi: lần đầu chỉ chụp; mới → tạo; đổi trường → sửa đúng trường; xoá → Huỷ chỉ với đơn bot đã ghi', () => {
  assert.deepEqual(thayDoi([don()], null), { khoi_tao: true, viec: [] })
  const tt = { don: { '261104-U009': { nguon: 'app', ph: phang(don()) }, 'CU-1': { nguon: 'cu', ph: phang(don({ order_code: 'CU-1' })) } } }
  assert.deepEqual(thayDoi([don(), don({ order_code: 'CU-1' })], tt).viec, [])
  const v = thayDoi([don({ status: 'Xác nhận' }), don({ order_code: 'MOI-1' })], tt).viec
  assert.deepEqual(v.map((x) => [x.loai, x.ma]), [['sua', '261104-U009'], ['tao', 'MOI-1'], ['huy', '261104-U009']].filter((x) => x[0] !== 'huy'))
  assert.deepEqual(v[0].truongDoi, ['status']); assert.equal(v[0].dongDoi, false)
  assert.deepEqual(thayDoi([], tt).viec.map((x) => [x.loai, x.ma]), [['huy', '261104-U009']])   // CU-1 (có trước bot) xoá → không Huỷ
})

test('vungGhi bỏ qua cột trống (cột công thức) → nhiều vùng', () => {
  const o = []; o[0] = 'A'; o[1] = 'B'; o[12] = 1; o[13] = 2
  assert.deepEqual(vungGhi('DON_POU', 5, o).map((x) => x.range), ["'DON_POU'!A5:B5", "'DON_POU'!M5:N5"])
})

// ---------- Sheet giả trong bộ nhớ ----------
function sheetGia() {
  const tabs = { DON_POU: { id: 1, rows: [TIEU_DE.slice()], n: 20 }, DON_POE: { id: 2, rows: [TIEU_DE.slice()], n: 20 }, DON_OTHERS: { id: 3, rows: [TIEU_DE.slice()], n: 20 }, DON_TANG: { id: 4, rows: [['Mã đơn nội bộ']], n: 20 } }
  const dong = (r) => { const s = []; for (let i = 0; i < 34; i++) s.push(r?.[i] ?? ''); return s }
  tabs.DON_POU.rows.push(dong(['CU-0', '', 46300, 'Ecom', '', 'Người Cũ']))
  const ghiO = []
  const tach = (range) => { const m = range.match(/^'?(.+?)'?!([A-Z]+)(\d+)(?::([A-Z]+)(\d*))?$/); const c = (s) => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1; return { tab: m[1], c0: c(m[2]), r0: +m[3] - 1 } }
  const api = { spreadsheets: {
    get: async () => ({ data: { sheets: Object.entries(tabs).map(([t, x]) => ({ properties: { title: t, sheetId: x.id, gridProperties: { rowCount: x.n } } })) } }),
    batchUpdate: async ({ requestBody: { requests } }) => {
      for (const rq of requests) {
        const tab = (id) => Object.values(tabs).find((x) => x.id === id)
        if (rq.insertDimension) { const { sheetId, startIndex, endIndex } = rq.insertDimension.range; tab(sheetId).rows.splice(startIndex, 0, ...Array.from({ length: endIndex - startIndex }, () => [])) }
        if (rq.deleteDimension) { const { sheetId, startIndex, endIndex } = rq.deleteDimension.range; tab(sheetId).rows.splice(startIndex, endIndex - startIndex) }
        if (rq.appendDimension) tab(rq.appendDimension.sheetId).n += rq.appendDimension.length
        if (rq.addSheet) tabs[rq.addSheet.properties.title] = { id: 99, rows: [], n: 1000 }
      }
    },
    values: {
      get: async ({ range }) => ({ data: { values: tabs[tach(range).tab].rows.map((r) => r.slice()) } }),
      batchUpdate: async ({ requestBody: { data } }) => {
        for (const d of data) {
          const { tab, c0, r0 } = tach(d.range)
          d.values[0].forEach((v, i) => { if (CONG_THUC.includes(c0 + i)) throw new Error(`ghi vào cột công thức ${c0 + i}`); ghiO.push(d.range) })
          const rows = tabs[tab].rows; while (rows.length <= r0) rows.push([])
          d.values[0].forEach((v, i) => { rows[r0][c0 + i] = v })
        }
      },
      update: async ({ range, requestBody }) => { tabs[tach(range).tab].rows.push(...requestBody.values) },
      append: async ({ range, requestBody }) => { tabs[range.match(/'(.+)'/)[1]].rows.push(...requestBody.values) },
    } } }
  return { api, tabs, ghiO }
}

test('luồng đầy đủ trên Sheet giả: chụp → tạo → sửa trường → thêm SP → bớt SP → huỷ; không chạm cột công thức', async () => {
  const { api, tabs } = sheetGia()
  let tt = null; const tin = []
  const chay = (ds) => ghiSheet({ ch: { sheet_id: 'X' }, ketNoi: async () => ds, api, gui: async (s) => tin.push(s), doc: () => tt && JSON.parse(JSON.stringify(tt)), luu: (o) => { tt = o } })
  const cu = don({ order_code: 'CU-0', customer_name: 'Người Cũ' })

  assert.equal((await chay([cu])).khoi_tao, 1)                              // lần đầu: chỉ chụp, không ghi
  assert.equal(tabs.DON_POU.rows.length, 2)

  let r = await chay([cu, don()])                                          // tạo
  assert.deepEqual(r.lam.map((x) => x.viec), ['Tạo'])
  const P = tabs.DON_POU.rows
  assert.equal(P[2][0], '261104-U009'); assert.equal(P[2][9], 'CTS10NB'); assert.equal(P[2][2], 46330); assert.equal(P[2][20], '2026-11')
  assert.equal(P[2][6], '0900000001'); assert.match(P[2][27], /CFNC/); assert.match(P[2][21], /\[App\] nhập bởi hien@gwt.vn/); assert.equal(P.length, 3)
  assert.equal(tabs.NHAT_KY_APP.rows.length, 2); assert.match(tin[0], /Tạo \*\*261104-U009\*\*/)

  P[2][29] = 'COD'                                                          // chị Hiền sửa tay trên Sheet một ô khác
  r = await chay([cu, don({ status: 'Xác nhận' })])                         // sửa trên app: chỉ Tình trạng hàng
  assert.equal(P[2][18], 'Xác nhận'); assert.equal(P[2][29], 'COD'); assert.match(r.lam[0].chi_tiet, /Tình trạng hàng/)

  const haiSp = don({ status: 'Xác nhận', items: [...don().items, { internal_code: 'DVLD', quantity: 1, unit_price_vat: 500000, vat_pct: 0.08, vat_loai: 'VAT' }] })
  P.push(['CU-9', '', 1, '', '', 'Đơn sau'])                                // một đơn khác nằm ngay dưới
  r = await chay([cu, haiSp])                                              // thêm SP → chèn 1 dòng ngay sau dòng của đơn
  assert.deepEqual(P.slice(2, 5).map((x) => [x[0], x[9]]), [['261104-U009', 'CTS10NB'], ['261104-U009', 'DVLD'], ['CU-9', undefined]])
  assert.equal(P[3][18], 'Xác nhận'); assert.equal(P[3][20], '2026-11')

  r = await chay([cu, don({ status: 'Xác nhận', items: [{ internal_code: 'DVLD', quantity: 2, unit_price_vat: 500000, vat_pct: 0.08, vat_loai: 'VAT' }] })])
  assert.deepEqual(P.slice(2, 4).map((x) => [x[0], x[9], x[12]]), [['261104-U009', 'DVLD', 2], ['CU-9', undefined, undefined]])

  r = await chay([])                                                       // xoá cả 2 trên app: U009 → Huỷ; CU-0 (có trước bot) giữ nguyên
  assert.deepEqual(r.lam.map((x) => [x.viec, x.ma]), [['Huỷ', '261104-U009']])
  assert.equal(P[2][18], 'Huỷ'); assert.match(P[2][21], /^\[App\] Đã xoá trên app .* → Huỷ · \[App\] nhập bởi/); assert.equal(P[1][18], '')
  assert.deepEqual((await chay([])).lam, [])                               // không huỷ lặp lại
})

test('mã trùng đơn KHÁC trên Sheet → không ghi, cảnh báo; đổi Sheet đích → chụp lại', async () => {
  const { api, tabs } = sheetGia()
  let tt = { sheet_id: 'X', don: {} }
  const chay = (ds, sid = 'X') => ghiSheet({ ch: { sheet_id: sid }, ketNoi: async () => ds, api, gui: null, doc: () => tt, luu: (o) => { tt = o } })
  const r = await chay([don({ order_code: 'CU-0', customer_name: 'Người Khác' })])
  assert.equal(r.lam.length, 0); assert.match(r.canh_bao[0], /khách khác/); assert.equal(tabs.DON_POU.rows.length, 2)
  assert.deepEqual((await chay([don({ order_code: 'CU-0', customer_name: 'Người Khác', status: 'Huỷ' })])).lam, [])   // 'trung': bỏ qua mãi
  assert.equal((await chay([don()], 'Y')).khoi_tao, 1)
})

test('DON_POE / DON_OTHERS: tên cột khác (Tiền cọc đã thu, Xuất HĐ, Ngày nhận đối soát) + cột riêng POE; khớp đúng tên trước khớp đầu', () => {
  const poe = ['Mã đơn nội bộ', 'Ngày nhận đơn', 'Khách hàng', 'Số HĐ', 'Tên gọi khách hàng', 'Tiền cọc đã thu', 'Tiền sẽ thu', 'Ngày lắp đặt', 'Ngày hoàn thành lắp đặt', 'MST', 'Xuất HĐ', 'Kích hoạt BH']
  const c = chiSoCot(poe)
  assert.equal(c.tien_coc, 5); assert.equal(c.xuat_hoa_don, 10); assert.equal(c.install_date, 7); assert.equal(c.ngay_hoan_thanh_lap, 8); assert.equal(c.mst, 9); assert.equal(c.so_hd, 3)
  assert.equal(chiSoCot(['Mã đơn nội bộ', 'Ngày nhận đối soát']).ngay_doi_soat, 1)
  const p = phang(don({ source_tab: 'DON_POE', so_hd: 'HĐ-01', ngay_hoan_thanh_lap: '2026-10-21', bien_ban_xac_nhan: true, tien_se_thu: '5000000' }))
  assert.equal(p.truong.so_hd, 'HĐ-01'); assert.equal(p.truong.ngay_hoan_thanh_lap, 46316); assert.equal(p.truong.bien_ban_xac_nhan, true); assert.equal(p.truong.tien_se_thu, 5000000)
})

test('oNgay: chỉ ô ngày có số mới đặt định dạng', async () => {
  const { oNgay } = await import('./ghi-sheet.mjs')
  const data = [{ range: "'DON_POE'!A5:C5", values: [['X', 46316, '']] }, { range: "'DON_POE'!H5:H5", values: [[46330]] }]
  assert.deepEqual(oNgay(data, new Set([1, 2, 7])), [['DON_POE', 5, 1], ['DON_POE', 5, 7]])
})

test('ghi chú đã có dấu [App] (form nạp từ Sheet) → không nhân đôi dấu', () => {
  assert.equal(phang(don({ note: 'giao sáng · [App] nhập bởi hien@gwt.vn' })).truong.note, 'giao sáng · [App] nhập bởi hien@gwt.vn')
})

// ---------- Khách tạo trên app (mã KA…) → dòng DM_KHACH giữ mã (lỗi trùng mã khách, sửa 06/11/2026) ----------
const KH_TD = ['Mã khách hàng', 'Tên khách hàng', 'SĐT', 'Địa chỉ', 'Tỉnh/Thành', 'Công ty xuất HĐ', 'MST', 'Kênh (đơn đầu)', 'Tổng số đơn mua', 'Tổng số đơn tặng',
  'Tổng giá trị mua (sau VAT)', 'Ngày đơn đầu', 'Ngày đơn cuối', 'Mã đơn liên quan', 'Ghi chú', 'Ghi chú CSKH', 'SĐT (không 0)']

test('chuanSdt khớp normalizePhoneKH_ của Apps Script', () => {
  assert.equal(chuanSdt('912 345 678'), '0912345678'); assert.equal(chuanSdt('+84912345678'), '0912345678'); assert.equal(chuanSdt('0912.345.678'), '0912345678'); assert.equal(chuanSdt(''), '')
})

test('dongKhachApp: không phải KA / không SĐT → bỏ qua; SĐT đã có cùng mã → bỏ qua; khác mã → cảnh báo; chưa có → thêm dòng giữ mã', () => {
  const kh = [KH_TD, ['KH00001', 'Chị A', '0911111111'], ['KA00002', 'Anh B', '922222222'], [], []]
  assert.equal(dongKhachApp(don({ customer_code: 'KH00009' }), kh).viec, 'bo_qua')
  assert.equal(dongKhachApp(don({ customer_code: 'KA00003', phone: '' }), kh).viec, 'bo_qua')
  assert.equal(dongKhachApp(don({ customer_code: 'KA00002', phone: '0922 222 222' }), kh).viec, 'bo_qua')
  const c = dongKhachApp(don({ customer_code: 'KA00004', phone: '0911111111' }), kh)
  assert.equal(c.viec, 'canh_bao'); assert.equal(c.ma_sheet, 'KH00001')
  const t = dongKhachApp(don({ customer_code: 'KA00005', phone: '0933333333', customer_name: 'Khách Mới', address: 'Số 1', province: 'Hà Nội' }), kh)
  assert.equal(t.viec, 'them'); assert.equal(t.hang, 4)                   // dòng ngay dưới dòng cuối có mã (dòng 3)
  assert.equal(t.dong.length, 17); assert.deepEqual([t.dong[0], t.dong[1], t.dong[2], t.dong[3], t.dong[4], t.dong[13], t.dong[16]],
    ['KA00005', 'Khách Mới', '0933333333', 'Số 1', 'Hà Nội', '261104-U009', '933333333'])
  assert.match(t.dong[14], /\[App\]/)
})

test('luồng: tạo đơn app của khách KA mới → thêm dòng DM_KHACH (RAW, giữ số 0); khách đã có → không thêm', async () => {
  const { api, tabs } = sheetGia()
  tabs.DM_KHACH = { id: 7, rows: [KH_TD.slice(), ['KH00001', 'Chị A', '0911111111']], n: 3000 }
  let tt = { sheet_id: 'X', don: {} }
  const chay = (ds) => ghiSheet({ ch: { sheet_id: 'X' }, ketNoi: async () => ds, api, gui: null, doc: () => tt, luu: (o) => { tt = o } })
  const r = await chay([don({ order_code: '261106-U001', customer_code: 'KA00001', phone: '0944444444', customer_name: 'Khách App' })])
  assert.deepEqual(r.lam.map((x) => x.viec), ['Tạo', 'Thêm khách'])
  const K = tabs.DM_KHACH.rows
  assert.deepEqual([K[2][0], K[2][2], K[2][13]], ['KA00001', '0944444444', '261106-U001'])
  const r2 = await chay([don({ order_code: '261106-U001', customer_code: 'KA00001', phone: '0944444444', customer_name: 'Khách App' }),
    don({ order_code: '261106-U002', customer_code: 'KA00001', phone: '0944444444', customer_name: 'Khách App' })])
  assert.deepEqual(r2.lam.map((x) => x.viec), ['Tạo']); assert.equal(K.length, 3)
})

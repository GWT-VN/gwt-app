// node --test shopee/bao-cao.test.mjs : báo cáo bán hàng Shopee nhiều tháng (mức 1 doanh số đơn, mức 2 thực nhận sau phí).
import test from 'node:test'
import assert from 'node:assert/strict'
import { taoBaoCao, tongHop, donGon, taiGon, khoangThang, khoangNgay } from './bao-cao.mjs'

const BAP_MKT = '1556863437219430491', DUNG = '1199368921485164674', LA = '9999'
const NOW = Date.UTC(2026, 9, 6, 3, 0)
const SF = (ms) => String((BigInt(ms) - 1420070400000n) << 22n)
const s = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d, 5) / 1000)
const don = (sn, tao, st, tong, o = {}) => ({ order_sn: sn, create_time: tao, order_status: st, total_amount: tong,
  item_list: [{ item_id: 1, model_id: 0, item_name: 'Máy lọc CTS10', item_sku: 'CTS10NW', model_sku: '', model_quantity_purchased: 1, model_discounted_price: tong }],
  recipient_address: { name: 'Nguyễn Văn A', phone: '0900000109' }, buyer_username: 'khach123', ...o })
const DON = [
  don('A1', s(2026, 7, 3), 'COMPLETED', 6000000),
  don('A2', s(2026, 7, 20), 'CANCELLED', 5000000, { cancel_by: 'buyer', cancel_reason: 'Thay đổi ý' }),
  don('A3', s(2026, 8, 5), 'COMPLETED', 3000000),
  don('A4', s(2026, 8, 9), 'SHIPPED', 2000000),
]
// Đo thật 2026-10-06: escrow_amount = order_discounted_price − mọi khấu trừ (phí cố định, dịch vụ, thanh toán, bảo vệ ship,
// hoa hồng affiliate…); hỗ trợ ship Shopee bằng phí ship thực tế (triệt tiêu) → KHÔNG tính là "Shopee bù".
const TAI = { A1: { order_sn: 'A1', order_income: { order_discounted_price: 6000000, escrow_amount: 5400000, commission_fee: 300000, order_ams_commission_fee: 200000,
    voucher_from_shopee: 50000, coins: 10000, actual_shipping_fee: 30000, shopee_shipping_rebate: 30000 } },
  A3: { order_sn: 'A3', order_income: { order_discounted_price: 3000000, escrow_amount: 2700000, commission_fee: 150000 } } }

test('khoangThang: "07/2026"–"08/2026" → giây đầu tháng 7 đến hết tháng 8 (giờ VN); sai dạng / quá 24 tháng → lỗi', () => {
  const k = khoangThang('07/2026', '08/2026')
  assert.equal(k.tu, Date.UTC(2026, 5, 30, 17) / 1000); assert.equal(k.den, Date.UTC(2026, 7, 31, 17) / 1000)
  assert.ok(khoangThang('13/2026', '08/2026').loi); assert.ok(khoangThang('01/2024', '08/2026').loi); assert.ok(khoangThang('09/2026', '08/2026').loi)
})

test('donGon / taiGon: chỉ giữ trường bán hàng — KHÔNG giữ tên, SĐT, địa chỉ, username khách', () => {
  const g = JSON.stringify(donGon(DON[1]))
  for (const lo of ['Nguyễn Văn A', '0900000109', 'khach123']) assert.ok(!g.includes(lo), lo)
  assert.match(g, /Thay đổi ý/)
  assert.equal(taiGon(TAI.A1).thuc_nhan, 5400000)
  assert.equal(taiGon(TAI.A1).phi, 600000) // = giá bán − thực nhận: không sót khoản nào (affiliate, bảo vệ ship…)
  assert.equal(taiGon(TAI.A1).shopee_bu, 60000) // voucher Shopee + xu, KHÔNG cộng hỗ trợ ship (đã triệt tiêu với phí ship)
})

test('tongHop mức 1: theo tháng — đơn, huỷ, giá trị đơn KHÔNG tính đơn huỷ, lý do huỷ, sản phẩm', async () => {
  const r = tongHop(DON.map(donGon), {}, { coTaiChinh: false })
  assert.deepEqual(r.thang.map((x) => [x.thang, x.don, x.huy, x.gia_tri]), [['07/2026', 2, 1, 6000000], ['08/2026', 2, 0, 5000000]])
  assert.equal(r.ly_do_huy[0].ly_do, 'Thay đổi ý')
  const { lyDoVN } = await import('./bao-cao.mjs')
  assert.equal(lyDoVN('Seller did not Ship'), 'Shop không giao kịp'); assert.equal(lyDoVN('Lý do lạ'), 'Lý do lạ')
  assert.equal(r.san_pham[0].ten, 'CTS10NW'); assert.equal(r.san_pham[0].sl, 3) // mã SKU, không tên dài
  assert.equal(r.thang[0].thuc_nhan, undefined) // mức 1 không có số tài chính
})
test('tongHop mức 2: thực nhận + phí của đơn đã hoàn thành; đơn chưa hoàn thành đếm riêng là chờ đối soát', () => {
  const tai = Object.fromEntries(Object.entries(TAI).map(([k, v]) => [k, taiGon(v)]))
  const r = tongHop(DON.map(donGon), tai, { coTaiChinh: true })
  assert.deepEqual(r.thang.map((x) => [x.thang, x.thuc_nhan, x.phi, x.cho_doi_soat]), [['07/2026', 5400000, 600000, 0], ['08/2026', 2700000, 300000, 1]])
})

function dung({ tin = {}, now = () => NOW } = {}) {
  const goi = { list: 0, chiTiet: [], tai: [] }
  let kho = {}
  const khach = {
    listOrderSns: async () => { goi.list++; return DON.map((d) => d.order_sn) },
    chiTietDon: async (sns) => { goi.chiTiet.push([...sns]); return DON.filter((d) => sns.includes(d.order_sn)) },
    escrowLo: async (sns) => { goi.tai.push([...sns]); return sns.map((x) => TAI[x]).filter(Boolean) },
  }
  const discord = { layTin: async (ch, id) => tin[`${ch}/${id}`] ?? null }
  const b = taoBaoCao({ khach, discord, kenhCha: async () => null, now, kho: { doc: () => structuredClone(kho), ghi: (o) => { kho = structuredClone(o) } } })
  return { b, goi, datKho: (f) => { f(kho) } }
}
const YC = SF(NOW - 60e3)
const yc = (author) => ({ [`${BAP_MKT}/${YC}`]: { id: YC, content: 'báo cáo tháng 7-8', author: { id: author } } })

test('bộ đệm: đơn đã xong (hoàn thành/huỷ) + tài chính đã có thì lần sau KHÔNG kéo lại; đơn đang giao kéo lại', async () => {
  const t = dung({ tin: yc(DUNG) })
  await t.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })
  await t.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })
  assert.deepEqual(t.goi.chiTiet[1], ['A4'])
  assert.deepEqual(t.goi.tai.flat().sort(), ['A1', 'A3'])
})
test('người có quyền → có mức 2 (thực nhận); người khác → chỉ mức 1, không lộ số tài chính', async () => {
  const a = dung({ tin: yc(DUNG) })
  const ra = (await a.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })).content[0].text
  assert.match(ra, /Thực nhận/); assert.match(ra, /Shopee bù/)
  // Bảng đều cột (Dũng chọn 2026-10-06): khối ``` dựng sẵn, số theo triệu 1 chữ số lẻ, cột thẳng hàng.
  const bang = /```\n([\s\S]*?)```/.exec(ra)[1].split('\n').filter(Boolean)
  assert.match(bang[0], /^Tháng\s+Đơn\s+Huỷ\s+Giá trị\s+Thực nhận\s+Phí$/)
  assert.match(bang.find((l) => l.startsWith('07')), /^07\s+2\s+50%\s+6,0\s+5,4\s+0,6$/)
  assert.match(bang.at(-1), /^Tổng\s+4\s+25%\s+11,0\s+8,1\s+0,9$/)
  const doDai = bang.filter((l) => !/^─/.test(l)).map((l) => l.length)
  assert.equal(new Set(doDai).size, 1, 'mọi dòng bảng cùng độ dài → cột thẳng')
  const b = dung({ tin: yc(LA) })
  const rb = (await b.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })).content[0].text
  assert.ok(!/Thực nhận|5,4/.test(rb), rb)
  assert.match(/```\n([\s\S]*?)```/.exec(rb)[1], /^07\s+2\s+50%\s+6,0$/m)
  assert.equal(b.goi.tai.length, 0) // không kéo tài chính cho người không có quyền
})
test('kênh ngoài danh sách → từ chối, không gọi Shopee', async () => {
  const t = dung({ tin: yc(DUNG) })
  assert.equal((await t.b.baoCao({ chat_id: '1506844985436274808', message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })).isError, true)
  assert.equal(t.goi.list, 0)
})

test('bộ đệm tài chính công thức cũ (chưa có phiên) → bỏ, kéo lại theo công thức mới', async () => {
  const t = dung({ tin: yc(DUNG) })
  await t.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })
  t.goi.tai.length = 0
  t.datKho((k) => { delete k.phien; k.tai.A1 = { thuc_nhan: 1, phi: 999 } }) // giả lập file cũ
  const r = (await t.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })).content[0].text
  assert.deepEqual(t.goi.tai.flat().sort(), ['A1', 'A3']); assert.match(r, /^07\s+2\s+50%\s+6,0\s+5,4\s+0,6$/m)
})

// ── Xuất file đơn hàng .xlsx (Dũng chốt 2026-10-06: ai trong kênh cũng xuất, cột tiền chỉ 3 người) ─────────────────
import { mkdtempSync, existsSync, readFileSync as docFile } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ExcelJS from 'exceljs'
async function docXlsx(f) { const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(f); return wb }
const hang = (ws) => { const r = []; ws.eachRow((row) => r.push(row.values.slice(1))); return r }
function dungXuat(author) {
  const thuMuc = mkdtempSync(join(tmpdir(), 'xuat-'))
  const t = dung({ tin: yc(author) })
  const b = taoBaoCao({ khach: { listOrderSns: async () => DON.map((d) => d.order_sn), chiTietDon: async (sns) => DON.filter((d) => sns.includes(d.order_sn)),
    escrowLo: async (sns) => sns.map((x) => TAI[x]).filter(Boolean) }, discord: { layTin: async (ch, id) => yc(author)[`${ch}/${id}`] ?? null },
  kenhCha: async () => null, now: () => NOW, kho: { doc: () => ({}), ghi: () => {} }, thuMucXuat: thuMuc })
  return { b, thuMuc, t }
}
test('xuất .xlsx: mỗi dòng 1 mặt hàng, giá trị đơn chỉ ở dòng đầu của đơn; thẻ ghim kênh + hạn; không có thông tin khách', async () => {
  const { b, thuMuc } = dungXuat(DUNG)
  const r = await b.xuatDon({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })
  assert.ok(!r.isError, r.content[0].text)
  const f = /files: \["([^"]+)"\]/.exec(r.content[0].text)[1]
  assert.ok(f.startsWith(thuMuc) && f.endsWith('.xlsx') && existsSync(f))
  const the = JSON.parse(docFile(f.replace(/\.xlsx$/, '.json'), 'utf8')); assert.equal(the.chat_id, BAP_MKT); assert.ok(the.het_han > NOW)
  const wb = await docXlsx(f), ds = hang(wb.getWorksheet('Đơn hàng'))
  assert.deepEqual(ds[0].slice(0, 5), ['Mã đơn', 'Thời gian đặt', 'Trạng thái', 'Lý do huỷ', 'Mã SP'])
  // Dũng 2026-10-08: thêm GIỜ khách đặt (trước chỉ có ngày). A1 đặt 05:00 UTC = 12:00 giờ VN; ô lưu giờ VN, định dạng ngày + giờ.
  const a1Dat = ds.find((x) => x[0] === 'A1')[1]
  assert.equal(a1Dat.getTime(), Date.UTC(2026, 6, 3, 12, 0))
  assert.equal(wb.getWorksheet('Đơn hàng').getColumn(2).numFmt, 'dd/mm/yyyy hh:mm')
  assert.equal(ds[1][4], 'CTS10NW')
  assert.ok(ds[0].includes('Thực nhận') && ds[0].includes('Phí') && ds[0].includes('Shopee bù'))
  assert.equal(ds.length, 1 + 4) // 4 đơn × 1 mặt hàng
  const a1 = ds.find((x) => x[0] === 'A1'); assert.equal(a1[ds[0].indexOf('Thực nhận')], 5400000)
  const txt = JSON.stringify(ds); for (const lo of ['Nguyễn Văn A', '0900000109', 'khach123']) assert.ok(!txt.includes(lo), lo)
  assert.ok(wb.getWorksheet('Tổng hợp tháng'))
})
test('xuất bởi người KHÔNG có quyền → có file nhưng KHÔNG có cột tiền', async () => {
  const { b } = dungXuat(LA)
  const r = await b.xuatDon({ chat_id: BAP_MKT, message_id: YC, tu_thang: '07/2026', den_thang: '08/2026' })
  const f = /files: \["([^"]+)"\]/.exec(r.content[0].text)[1]
  const head = hang((await docXlsx(f)).getWorksheet('Đơn hàng'))[0]
  assert.ok(!head.includes('Thực nhận') && !head.includes('Phí'))
})

test('kênh + quyền tài chính tiêm từ ngoài (trợ lý ERP): không hỏi Discord, tài chính theo hàm truyền vào', async () => {
  const tai = []
  const cam = async () => { throw new Error('KHÔNG được hỏi Discord') }
  const b = taoBaoCao({ khach: { listOrderSns: async () => DON.map((d) => d.order_sn), chiTietDon: async (sns) => DON.filter((d) => sns.includes(d.order_sn)),
    escrowLo: async (sns) => { tai.push(...sns); return sns.map((x) => TAI[x]).filter(Boolean) } },
  discord: { layTin: cam }, kenhCha: cam, now: () => NOW, kho: { doc: () => ({}), ghi: () => {} },
  duocKenh: async () => true, coQuyenTaiChinh: async () => true })
  const r = await b.baoCao({ chat_id: 'tro-ly', message_id: '', tu_thang: '07/2026', den_thang: '08/2026' })
  assert.ok(!r.isError, r.content[0].text); assert.match(r.content[0].text, /Thực nhận/); assert.deepEqual(tai.sort(), ['A1', 'A3'])
})

// Dũng 2026-12-14: hỏi "tổng kết doanh số 12.12" → báo đúng ngày, không bắt xuất file tháng rồi lọc tay.
test('khoangNgay: "12/12/2026" → 1 ngày giờ VN; khoảng ngày; sai dạng / ngược / quá 31 ngày → lỗi', () => {
  const k = khoangNgay('12/12/2026')
  assert.equal(k.tu, Date.UTC(2026, 11, 11, 17) / 1000); assert.equal(k.den, Date.UTC(2026, 11, 12, 17) / 1000)
  assert.equal(khoangNgay('10/12/2026', '13/12/2026').soNgay, 4)
  assert.equal(khoangNgay('30/11/2026', '01/12/2026').soNgay, 2)
  for (const [a, b] of [['32/12/2026'], ['31/11/2026'], ['12-12-2026'], ['13/12/2026', '12/12/2026'], ['01/11/2026', '02/12/2026']]) assert.ok(khoangNgay(a, b).loi, `${a} ${b}`)
})
test('báo cáo theo ngày: chỉ đơn trong khoảng ngày, bảng theo NGÀY, tiêu đề ghi khoảng ngày', async () => {
  const a = dung({ tin: yc(LA) })
  const ra = (await a.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_ngay: '03/07/2026', den_ngay: '20/07/2026' })).content[0].text
  assert.match(ra, /03\/07\/2026 → 20\/07\/2026/)
  const bang = /```\n([\s\S]*?)```/.exec(ra)[1].split('\n').filter(Boolean)
  assert.match(bang[0], /^Ngày\s+Đơn\s+Huỷ\s+Giá trị$/)
  assert.deepEqual(bang.slice(1, -2).map((l) => l.slice(0, 5)), ['03/07', '20/07'])
  assert.match(bang.at(-1), /^Tổng\s+2\s+50%\s+6,0$/) // A3, A4 (tháng 8) không vào
  const mot = (await a.b.baoCao({ chat_id: BAP_MKT, message_id: YC, tu_ngay: '05/08/2026' })).content[0].text
  assert.match(/```\n([\s\S]*?)```/.exec(mot)[1], /^Tổng\s+1\s+0%\s+3,0$/m)
  assert.equal((await a.b.baoCao({ chat_id: BAP_MKT, message_id: YC })).isError, true) // thiếu cả ngày lẫn tháng
})
test('xuất .xlsx theo ngày: chỉ đơn trong ngày, sheet "Tổng hợp ngày"', async () => {
  const { b } = dungXuat(DUNG)
  const r = await b.xuatDon({ chat_id: BAP_MKT, message_id: YC, tu_ngay: '05/08/2026', den_ngay: '09/08/2026' })
  assert.ok(!r.isError, r.content[0].text)
  const f = /files: \["([^"]+)"\]/.exec(r.content[0].text)[1]
  const wb = await docXlsx(f)
  assert.deepEqual(hang(wb.getWorksheet('Đơn hàng')).slice(1).map((x) => x[0]), ['A3', 'A4'])
  assert.deepEqual(hang(wb.getWorksheet('Tổng hợp ngày')).slice(1).map((x) => x[0]), ['05/08', '09/08'])
})

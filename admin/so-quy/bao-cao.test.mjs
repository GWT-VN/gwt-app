// admin/so-quy/bao-cao.test.mjs — không phát sinh thì không gửi · tổng kết tuần trống · hỏi báo cáo quỹ theo kỳ
// (spec docs/superpowers/specs/2026-10-19-admin-khong-phat-sinh-design.md). Sheets/Discord đều giả.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
process.env.HOME = mkdtempSync(join(tmpdir(), 'h-'))
const { guiBaoCao, khoangKy, tomTatQuy } = await import('../bo-may/xet-duyet-chi-phi/report.mjs')
const { taoSoQuy, TU_CHOI_BAO_CAO, DA_GUI_DM } = await import('./mot-tin.mjs')
const { dmNhap } = await import('../chung/dm-nhap.mjs')

const BOOKS = JSON.parse(readFileSync(new URL('../bo-may/xet-duyet-chi-phi/channels.json', import.meta.url), 'utf8'))._books
// Dòng sổ quỹ: Ngày idx1 · Hóa đơn idx4 · Thu idx5 · Chi idx6 · Đã hoàn ứng idx8.
const dong = (ngay, thu, chi, hd = 'Không', hoan = '') => ['', ngay, '', '', hd, thu, chi, '', hoan]
const serial = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000 + 25569 // ô ngày Sheets tự đổi thành số
const SO = {
  trang: [dong('01/10/2026', 1000000, 0), dong('15/10/2026', 0, 50000)],
  hien_tienmat: [],
  hien_tamung: [dong(serial(2026, 10, 15), 0, 200000, 'Có'), dong('2/10/2026', 0, 100000, 'Có', 'Đã hoàn')],
}
const NGUOI = ['111111111111111111', '222222222222222222']

async function chay(so, dateArg, { moc = mkdtempSync(join(tmpdir(), 'moc-')), laDry = false, hong = false } = {}) {
  process.env.REPORT_RECIPIENTS = NGUOI.join(',')
  const gui = [], log = []
  const goc = console.log; console.log = (s) => log.push(String(s))
  try {
    await guiBaoCao({ dateArg, docSo: async () => so, moc, laDry, gui: async (uid, text) => { if (hong) throw new Error('mạng'); gui.push([uid, text]) } })
  } finally { console.log = goc }
  return { gui, log: log.join('\n'), moc }
}

test('ngày CÓ phát sinh → mỗi người một DM, định dạng y như cũ (ô ngày serial + chuỗi không đệm số 0 đều đọc được)', async () => {
  const { gui } = await chay(SO, '15/10/2026')
  const TIN = `📋 **SỔ QUỸ TIỀN MẶT GWT — 15/10/2026**

💵 **Quỹ chị Trang**
• Hôm nay — Thu: **0đ** · Chi: **50.000đ**
• Tồn quỹ: **950.000đ**
• Chưa hoàn ứng: 50.000đ (1 khoản)

💵 **Tiền mặt — chị Trang**
• Hôm nay — Thu: **0đ** · Chi: **0đ**
• Tồn quỹ: **0đ**
• CÓ HĐ chưa hoàn ứng: 0đ (0 khoản)

💵 **Tiền mặt — chị Hiền**
• Hôm nay — Thu: **0đ** · Chi: **0đ**
• Tồn quỹ: **0đ**
• CÓ HĐ chưa hoàn ứng: 0đ (0 khoản)

💵 **Tạm ứng — chị Hiền**
• Hôm nay — Thu: **0đ** · Chi: **200.000đ**
• Tồn quỹ: **-300.000đ**
• CÓ HĐ chưa hoàn ứng: 200.000đ (1 khoản)

⏰ Nhắc **tick cột "Đã hoàn ứng"** khi công ty hoàn tiền cho quỹ.

📊 Sổ Trang: https://docs.google.com/spreadsheets/d/${BOOKS.trang.sheetId}
📊 Sổ Hiền (2 tab): https://docs.google.com/spreadsheets/d/${BOOKS.hien.sheetId}`
  assert.deepEqual(gui, NGUOI.map((u) => [u, TIN]))
})

test('ngày KHÔNG phát sinh (không phải Chủ nhật) → 0 DM, kể cả dòng tồn quỹ / nhắc hoàn ứng', async () => {
  const r = await chay(SO, '16/10/2026')
  assert.deepEqual(r.gui, []); assert.match(r.log, /Không phát sinh 16\/10\/2026 — không gửi/)
})

// Tuần 12/10 (T2) – 18/10/2026 (CN). Dòng 11/10 (CN trước) và 19/10 (T2 sau) nằm NGOÀI tuần.
const TUAN_TRONG = { trang: [dong('11/10/2026', 500000, 0), dong(serial(2026, 10, 19), 0, 20000)], hien_tienmat: [], hien_tamung: [] }

test('Chủ nhật, cả tuần trống → đúng 1 tin tổng kết (mỗi quỹ một dòng); chạy lại cùng tuần → 0', async () => {
  const r = await chay(TUAN_TRONG, '18/10/2026')
  const TIN = `📋 **SỔ QUỸ TIỀN MẶT GWT — tuần 12/10–18/10/2026**

Tuần này không phát sinh thu/chi:
• Quỹ chị Trang: không phát sinh · tồn quỹ **480.000đ**
• Tiền mặt — chị Trang: không phát sinh · tồn quỹ **0đ**
• Tiền mặt — chị Hiền: không phát sinh · tồn quỹ **0đ**
• Tạm ứng — chị Hiền: không phát sinh · tồn quỹ **0đ**`
  assert.deepEqual(r.gui, NGUOI.map((u) => [u, TIN]))
  assert.ok(existsSync(join(r.moc, 'admin-tuan-2026-10-12')))
  assert.deepEqual((await chay(TUAN_TRONG, '18/10/2026', { moc: r.moc })).gui, [])
  assert.deepEqual((await chay(TUAN_TRONG, '18/10/2026', { moc: r.moc, laDry: true })).gui, [])
})

test('tuần CÓ phát sinh (dòng thứ Hai đầu tuần), Chủ nhật trống → không báo cáo ngày, không tổng kết', async () => {
  const so = { ...TUAN_TRONG, hien_tienmat: [dong('12/10/2026', 0, 30000)] }
  const r = await chay(so, '18/10/2026')
  assert.deepEqual(r.gui, []); assert.ok(!existsSync(join(r.moc, 'admin-tuan-2026-10-12')))
})

test('Chủ nhật có phát sinh → chỉ báo cáo ngày như cũ, không tổng kết', async () => {
  const r = await chay({ ...TUAN_TRONG, hien_tamung: [dong('18/10/2026', 0, 1000)] }, '18/10/2026')
  assert.equal(r.gui.length, 2); assert.match(r.gui[0][1], /^📋 \*\*SỔ QUỸ TIỀN MẶT GWT — 18\/10\/2026\*\*/)
})

test('tổng kết tuần: không ai nhận được → xoá mốc, lượt chạy lại gửi tiếp', async () => {
  const r = await chay(TUAN_TRONG, '18/10/2026', { hong: true })
  assert.ok(!existsSync(join(r.moc, 'admin-tuan-2026-10-12'))); assert.match(r.log, /✗ /)
  assert.equal((await chay(TUAN_TRONG, '18/10/2026', { moc: r.moc })).gui.length, 2)
})

test('--dry: không phát sinh → in dòng "không gửi", không DM, không tạo mốc; có phát sinh → in tin sẽ gửi', async () => {
  let r = await chay(TUAN_TRONG, '16/10/2026', { laDry: true })
  assert.deepEqual(r.gui, []); assert.match(r.log, /\[DRY\] Không phát sinh 16\/10\/2026 — không gửi/)
  r = await chay(TUAN_TRONG, '18/10/2026', { laDry: true })
  assert.deepEqual(r.gui, []); assert.match(r.log, /\[DRY\] sẽ gửi tổng kết tuần[\s\S]*tuần 12\/10–18\/10\/2026/); assert.ok(!existsSync(join(r.moc, 'admin-tuan-2026-10-12')))
  r = await chay(SO, '15/10/2026', { laDry: true })
  assert.deepEqual(r.gui, []); assert.match(r.log, /\[DRY\] sẽ gửi tới 111111111111111111, 222222222222222222\n📋/)
})

// ── Kỳ của lệnh hỏi: lịch VN của lúc hỏi (now ms), không lệ thuộc TZ máy ──
const luc = (iso) => Date.parse(iso)
test('khoangKy: từng kỳ + ranh giới ngày (00:30 VN = 17:30 UTC hôm trước), tháng, năm', () => {
  const t = luc('2026-09-30T17:30:00Z') // 00:30 ngày 01/10/2026 giờ VN, thứ Năm
  assert.deepEqual(khoangKy('hien_tai', t), { tu: '', den: '', nhan: 'đến hiện tại' })
  assert.deepEqual(khoangKy('hom_nay', t), { tu: '01/10/2026', den: '01/10/2026', nhan: 'hôm nay 01/10/2026' })
  assert.deepEqual(khoangKy('hom_qua', t), { tu: '30/09/2026', den: '30/09/2026', nhan: 'hôm qua 30/09/2026' })
  assert.deepEqual(khoangKy('tuan_nay', t), { tu: '28/09/2026', den: '01/10/2026', nhan: 'tuần này 28/09–01/10/2026' })
  assert.deepEqual(khoangKy('thang_nay', t), { tu: '01/10/2026', den: '01/10/2026', nhan: 'tháng này 01/10/2026' })
  const tet = luc('2025-12-31T18:00:00Z') // 01:00 ngày 01/01/2026 VN
  assert.equal(khoangKy('hom_qua', tet).tu, '31/12/2025')
  assert.equal(khoangKy('tuan_nay', tet).nhan, 'tuần này 29/12/2025–01/01/2026')
  assert.equal(khoangKy('hom_nay', luc('2026-10-19T16:59:00Z')).tu, '19/10/2026') // 23:59 VN vẫn là hôm đó
  assert.deepEqual(khoangKy('khoang', t, { tu: '1/9/2026', den: '30/09/2026' }), { tu: '01/09/2026', den: '30/09/2026', nhan: '01/09–30/09/2026' })
  assert.equal(khoangKy('khoang', t, { tu: '05/10/2026' }).nhan, '05/10/2026')
  assert.equal(khoangKy('khoang', t, { tu: '01/01/2025', den: '01/01/2026' }).den, '01/01/2026') // đúng 366 ngày tính cả hai đầu: được
  for (const k of [{ tu: '31/02/2026' }, { tu: '10/10/2026', den: '01/10/2026' }, { tu: '01/01/2025', den: '02/01/2026' }, {}])
    assert.throws(() => khoangKy('khoang', t, k), /khoảng ngày/, JSON.stringify(k))
  assert.throws(() => khoangKy('nam_nay', t), /kỳ không hợp lệ/)
})

test('tomTatQuy: đúng số theo kỳ — ô serial, chuỗi không đệm, ngoài kỳ không tính; tồn = mọi dòng', () => {
  const rows = [dong(serial(2026, 9, 30), 0, 10000), dong('1/10/2026', 300000, 0), dong('31/10/2026', 0, 5000, 'Có'), dong('01/11/2026', 0, 7000), dong('', 1000, 0)]
  assert.deepEqual(tomTatQuy(rows, '01/10/2026', '31/10/2026'), { ton: 279000, thu: 300000, chi: 5000, soKhoan: 2, coUnpaid: 5000, coUnpaidCount: 1 })
  assert.deepEqual(tomTatQuy(rows, '30/09/2026'), { ton: 279000, thu: 0, chi: 10000, soKhoan: 1, coUnpaid: 5000, coUnpaidCount: 1 })
  assert.equal(tomTatQuy(rows).soKhoan, 0) // hien_tai: không tính kỳ
})

// ── Lệnh bao_cao_quy (mot-tin.baoCao): người hỏi lấy từ tin thật ──
const KCHI = '1524362634768547851', DMKENH = '1700000000000000009', MID = '1600000000000000001'
const DUNG = '333333333333333333', LA = '444444444444444444'
const ENV = { REPORT_RECIPIENTS: NGUOI.join(','), DUNG_USER_ID: DUNG }
const NOW = () => luc('2026-10-15T05:00:00Z') // 12:00 VN 15/10/2026
function moiHoi({ tac = NGUOI[0], kenh = KCHI, che_do = 'that', dmVe = DMKENH, bot = false } = {}) {
  const goi = []
  const m = { id: MID, channel_id: kenh, content: 'tồn quỹ tuần này', timestamp: '2026-10-15T05:00:00Z', author: { id: tac, username: 'x', ...(bot && { bot }) } }
  const discord = { layTin: async (...a) => { goi.push(['layTin', ...a]); return m }, reply: async (...a) => { goi.push(['reply', ...a]); return '9' } }
  const bao = { docSo: async () => { goi.push(['docSo']); return SO }, dm: async (uid, text) => { goi.push(['dm', uid, text]); return dmVe } }
  return { goi, s: taoSoQuy({ discord, books: {}, drive: {}, mirror: async () => {}, bao, che_do, now: NOW, env: ENV }) }
}

test('bao_cao_quy: người nhận báo cáo hỏi trong kênh → DM riêng người hỏi đúng số tuần này, kênh chỉ nhận một dòng', async () => {
  const { goi, s } = moiHoi()
  assert.match(await s.baoCao(KCHI, MID, 'tuan_nay'), /^đã gửi báo cáo quỹ \(tuần này 12\/10–15\/10\/2026\)/)
  const [, uid, text] = goi.find((x) => x[0] === 'dm')
  assert.equal(uid, NGUOI[0])
  assert.match(text, /^📋 \*\*SỔ QUỸ TIỀN MẶT GWT — tuần này 12\/10–15\/10\/2026\*\*/)
  assert.match(text, /Quỹ chị Trang\*\*\n• Trong kỳ — Thu: \*\*0đ\*\* · Chi: \*\*50\.000đ\*\*\n• Tồn quỹ hiện tại: \*\*950\.000đ\*\*/)
  assert.match(text, /Tiền mặt — chị Trang\*\*\n• Trong kỳ — Thu: \*\*0đ\*\* · Chi: \*\*0đ\*\*/) // bao_cao_quy cũng đọc Quỹ tiền mặt Trang
  assert.match(text, /Tạm ứng — chị Hiền\*\*\n• Trong kỳ — Thu: \*\*0đ\*\* · Chi: \*\*200\.000đ\*\*/)
  assert.deepEqual(goi.filter((x) => x[0] === 'reply'), [['reply', KCHI, MID, DA_GUI_DM, { mentions: [] }]])
})

test('bao_cao_quy: hỏi trong tin nhắn riêng (anh Dũng) → trả ngay trong DM đó, không thêm dòng; hien_tai bỏ dòng thu/chi', async () => {
  const { goi, s } = moiHoi({ tac: DUNG, kenh: DMKENH })
  await s.baoCao(DMKENH, MID, 'hien_tai')
  const text = goi.find((x) => x[0] === 'dm')[2]
  assert.match(text, /— đến hiện tại\*\*/); assert.doesNotMatch(text, /Thu:/); assert.match(text, /Tồn quỹ hiện tại: \*\*950\.000đ\*\*/)
  assert.deepEqual(goi.filter((x) => x[0] === 'reply'), [])
})

test('bao_cao_quy: người KHÔNG được phép (hoặc bot) → từ chối ngắn dưới tin, không đọc sổ, không DM', async () => {
  for (const o of [{ tac: LA }, { tac: NGUOI[1], bot: true }]) {
    const { goi, s } = moiHoi(o)
    assert.match(await s.baoCao(KCHI, MID, 'hom_nay'), /^đã từ chối/)
    assert.deepEqual(goi.filter((x) => x[0] !== 'layTin'), [['reply', KCHI, MID, TU_CHOI_BAO_CAO, { mentions: [] }]])
  }
})

test('bao_cao_quy: tin không thuộc kênh đã hỏi / kỳ sai → lỗi, không gửi gì', async () => {
  let t = moiHoi({ kenh: '1524362923881791509' })
  await assert.rejects(t.s.baoCao(KCHI, MID, 'hom_nay'), /không thấy tin/)
  t = moiHoi()
  await assert.rejects(t.s.baoCao(KCHI, MID, 'khoang', { tu: '40/10/2026' }), /khoảng ngày/)
  assert.deepEqual(t.goi, [])
})

test('bao_cao_quy chế độ nháp: không DM người hỏi, không trả lời kênh — trả bản nháp cho anh Dũng', async () => {
  let t = moiHoi({ che_do: 'nhap' })
  const r = await t.s.baoCao(KCHI, MID, 'hom_qua')
  assert.equal(r.nhap.viec, 'bao_cao_quy'); assert.deepEqual(t.goi.filter((x) => x[0] === 'dm' || x[0] === 'reply'), [])
  assert.match(dmNhap(r.nhap), /Sẽ gửi báo cáo quỹ\*\* \(hôm qua 14\/10\/2026\)[\s\S]*> 📋/)
  t = moiHoi({ che_do: 'nhap', tac: LA })
  assert.match(dmNhap((await t.s.baoCao(KCHI, MID, 'hom_nay')).nhap), /Sẽ từ chối/)
  assert.deepEqual(t.goi.filter((x) => x[0] !== 'layTin'), [])
})

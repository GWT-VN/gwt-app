// admin/so-quy/trang-quy.test.mjs — sổ chị Trang 2 quỹ (chị Trang chốt 2026-10-23, bản cuối): tab 1 "Quỹ chị Trang" (ghi RÕ
// "quỹ chị Trang" — tiền chị tự ứng, công ty phải hoàn; tab có lịch sử từ trước), tab 2 "Quỹ tiền mặt" (KHÔNG ghi gì — công ty trả).
// Bảng route ở test-parser.mjs (ROUTE-trang-*); file này canh cột I · đè quỹ · Drive · báo cáo · mirror · lùi config.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { route, parseEntry, BOOKS, khaiQuy } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
const { archiveTransaction } = await import('../bo-may/xet-duyet-chi-phi/drive.mjs')
const { SOURCES, tomTat, coPhatSinh, buildMessage, theTuan } = await import('../bo-may/xet-duyet-chi-phi/report.mjs')
const { mirror, SOURCES: NGUON_MIRROR } = await import('../bo-may/xet-duyet-chi-phi/mirror.mjs')

const CH = JSON.parse(readFileSync(new URL('../bo-may/xet-duyet-chi-phi/channels.json', import.meta.url), 'utf8'))
const TRANG = CH['1524362923881791509']
const HIEN = CH['1524362634768547851']
const it = (cfg, content) => ({ content, date: '2026-10-12', authorId: '1479777814046834750', author: 'T', cfg, book: cfg.book, images: [{}], hasDirectImg: true })
const rt = (cfg, content, de) => { const x = it(cfg, content); return route(x, parseEntry(x), '', de) }

test('channels.json: Trang tab default "Quỹ chị Trang" + tienmat "Quỹ tiền mặt", cờ quyTienMatTuChu, không splitQuy', () => {
  assert.deepEqual(CH._books.trang.tabs, { default: 'Quỹ chị Trang', tienmat: 'Quỹ tiền mặt' })
  assert.equal(TRANG.quyTienMatTuChu, true); assert.equal(TRANG.splitQuy, undefined)
  assert.equal(TRANG.chuKenh, '1479777814046834750') // chị Trang: tin của chị không số tiền = hướng dẫn, im
})

test('cột I: Quỹ chị Trang — MỌI dòng chi "Chưa", thu "—"; Quỹ tiền mặt Trang + Hiền giữ luật cũ (Chi + HĐ Có)', () => {
  assert.equal(rt(TRANG, 'chi Mua giấy 350k quỹ chị Trang').row[8], 'Chưa')
  assert.equal(rt(TRANG, 'chi Mua giấy 350k quỹ chị Trang có hóa đơn').row[8], 'Chưa')
  assert.equal(rt(TRANG, 'thu Công ty hoàn 2tr quỹ chị Trang').row[8], '—')
  assert.equal(rt(TRANG, 'chi Mua giấy 350k').row[8], '—')
  assert.equal(rt(TRANG, 'chi Mua giấy 350k có hóa đơn').row[8], 'Chưa')
  assert.equal(rt(HIEN, 'Mua giấy 350k tạm ứng').row[8], '—')
  assert.equal(rt(HIEN, 'Mua giấy 350k có hóa đơn').row[8], 'Chưa')
})

test('đè quỹ kênh Trang: bộ máy tự quyết hết → mọi lời đè bị chặn; khaiQuy(Trang) luôn true; Hiền giữ nguyên', () => {
  const KHONG = { skip: true, reason: 'quỹ đè không hợp lệ' }
  for (const [c, quy] of [['chi Mua mực 350k tạm ưng', 'tamung'], ['chi Mua mực 350k tien mat', 'tienmat'], ['chi Mua mực 350k', 'default']])
    assert.deepEqual(rt(TRANG, c, { quy }), KHONG, c)
  assert.equal(khaiQuy(TRANG, 'chi Mua mực 350k'), true)
  assert.equal(khaiQuy(HIEN, 'Mua mực 350k có hóa đơn'), true)
  assert.equal(khaiQuy(HIEN, 'Mua mực 350k'), false)
})

test('lùi config (thiếu tabs.tienmat) → kênh Trang luôn tab default, cột I như cũ', () => {
  const goc = BOOKS.trang.tabs.tienmat
  delete BOOKS.trang.tabs.tienmat
  try {
    const r = rt(TRANG, 'chi Mua giấy 350k')
    assert.equal(r.tab, 'Quỹ chị Trang'); assert.equal(r.quy, 'default'); assert.equal(r.row[8], '—')
  } finally { BOOKS.trang.tabs.tienmat = goc }
})

// Drive giả: ghi tên folder tạo theo thứ tự (cây rỗng → mọi cấp đều tạo mới).
function driveGia() {
  const ten = []
  const drive = { files: {
    list: async () => ({ data: { files: [] } }),
    create: async ({ requestBody: rb }) => { if (rb.mimeType) ten.push(rb.name); return { data: { id: `id-${ten.length}`, name: rb.name } } },
  } }
  return { drive, ten }
}
test('Drive: Quỹ chị Trang giữ đường cũ (không cấp quỹ — nối tiếp lịch sử); Quỹ tiền mặt → 01. Sổ tiền mặt/<YYYY.MM>/…', async () => {
  const luu = async (r) => { const g = driveGia(); await archiveTransaction(g.drive, 'ROOT', { quy: r.quy, loai: r.loai, dmy: '12/10/2026', msgId: '1', desc: 'Mua giấy', buffers: [{ buffer: Buffer.from('x'), name: 'a.jpg' }] }); return g.ten }
  assert.deepEqual(await luu(rt(TRANG, 'chi Mua giấy 350k quỹ chị Trang')), ['2026.10', '02. Chi', '01. Mua giấy'])
  assert.deepEqual(await luu(rt(TRANG, 'chi Mua giấy 350k')), ['01. Sổ tiền mặt', '2026.10', '02. Chi', '01. Mua giấy'])
})

// Dòng sổ: Ngày idx1 · Hóa đơn idx4 · Thu idx5 · Chi idx6 · Đã hoàn ứng idx8.
const dong = (ngay, thu, chi, hd = 'Không', hoan = '') => ['', ngay, '', '', hd, thu, chi, '', hoan]
test('báo cáo: "Quỹ chị Trang" chưa hoàn = MỌI dòng chi chưa "Đã hoàn"; "Tiền mặt — chị Trang" ngay sau, luật HĐ như cũ', () => {
  assert.deepEqual(SOURCES.map((s) => s.key), ['trang', 'trang_tienmat', 'hien_tienmat', 'hien_tamung'])
  assert.deepEqual(SOURCES.slice(0, 2).map(({ key, label, tab, hoanMoiChi }) => ({ key, label, tab, hoanMoiChi: !!hoanMoiChi })), [
    { key: 'trang', label: 'Quỹ chị Trang', tab: 'Quỹ chị Trang', hoanMoiChi: true },
    { key: 'trang_tienmat', label: 'Tiền mặt — chị Trang', tab: 'Quỹ tiền mặt', hoanMoiChi: false },
  ])
  const so = { trang: [dong('15/10/2026', 2000000, 0, '—', '—'), dong('15/10/2026', 0, 300000, 'Không', 'Chưa'), dong('14/10/2026', 0, 100000, 'Có', 'Đã hoàn')],
    trang_tienmat: [dong('15/10/2026', 0, 40000, 'Không', '—')] }
  const s = tomTat(so, '15/10/2026', '15/10/2026')
  assert.deepEqual(s.trang, { ton: 1600000, thu: 2000000, chi: 300000, soKhoan: 2, coUnpaid: 300000, coUnpaidCount: 1 })
  assert.equal(s.trang_tienmat.coUnpaid, 0)
  assert.equal(coPhatSinh(s), true)
  assert.match(buildMessage(s, { tieuDe: '15/10/2026' }), /💵 \*\*Quỹ chị Trang\*\*\n• Hôm nay — Thu: \*\*2\.000\.000đ\*\* · Chi: \*\*300\.000đ\*\*\n• Tồn quỹ: \*\*1\.600\.000đ\*\*\n• Chưa hoàn ứng: 300\.000đ \(1 khoản\)\n\n💵 \*\*Tiền mặt — chị Trang\*\*/)
  assert.deepEqual(theTuan('trang', tomTat({}, '12/10/2026', '18/10/2026'), { tu: '12/10/2026', den: '18/10/2026' }).embeds[0].fields.map((f) => f.name), ['Quỹ chị Trang', 'Tiền mặt — chị Trang'])
})

test('mirror: trang/so_quy ← Quỹ chị Trang (nối tiếp lịch sử), trang/tien_mat ← Quỹ tiền mặt; tab chưa có → bỏ qua, không ném', async () => {
  assert.deepEqual(NGUON_MIRROR[0], { fund: 'trang', book: 'so_quy', sheetId: BOOKS.trang.sheetId, tab: 'Quỹ chị Trang' })
  assert.deepEqual(NGUON_MIRROR.at(-1), { fund: 'trang', book: 'tien_mat', sheetId: BOOKS.trang.sheetId, tab: 'Quỹ tiền mặt', tuyChon: true })
  const xoa = []
  const sheets = { spreadsheets: { values: { get: async ({ spreadsheetId, range }) => {
    if (spreadsheetId === BOOKS.trang.sheetId && range.startsWith("'Quỹ tiền mặt'")) throw new Error('Unable to parse range')
    return { data: { values: [[1, '12/10/2026', 'x', 'T', 'Không', '', 5, -5, '—', '', '', '', '']] } }
  } } } }
  const r = await mirror({ sheets, xoa: async (f, b) => xoa.push(`${f}/${b}`), chen: async () => 0 })
  assert.deepEqual(xoa, ['trang/so_quy', 'hien/tien_mat', 'hien/tam_ung'])
  assert.match(String(r.summary['trang/tien_mat']), /bỏ qua/)
})

test('chặn ghi trùng đọc CẢ hai tab sổ Trang', async () => {
  const { taoChanTrungLuot } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
  const doc = []
  const xet = taoChanTrungLuot([], { docDongSo: async (...a) => { doc.push(a); return [] } })
  const x = it(TRANG, 'chi Mua giấy 350k'), p = parseEntry(x)
  await xet(x, { loai: 'ghi', p, rt: route(x, p) })
  assert.deepEqual(doc, [[BOOKS.trang.sheetId, ['Quỹ chị Trang', 'Quỹ tiền mặt']]])
})

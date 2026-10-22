// admin/so-quy/trang-tam-ung.test.mjs — sổ chị Trang thêm quỹ tạm ứng (Dũng 2026-10-22): chữ "tạm ứng" → tab Sổ tạm ứng.
// Bảng route ở test-parser.mjs (ROUTE-trang-*); file này canh cột I · đè quỹ · Drive · báo cáo · mirror · lùi config.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { route, parseEntry, BOOKS, khaiQuy } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
const { buildFundRow } = await import('../bo-may/xet-duyet-chi-phi/books.mjs')
const { archiveTransaction } = await import('../bo-may/xet-duyet-chi-phi/drive.mjs')
const { SOURCES, tomTat, coPhatSinh, buildMessage, tinTuan } = await import('../bo-may/xet-duyet-chi-phi/report.mjs')
const { mirror, SOURCES: NGUON_MIRROR } = await import('../bo-may/xet-duyet-chi-phi/mirror.mjs')

const CH = JSON.parse(readFileSync(new URL('../bo-may/xet-duyet-chi-phi/channels.json', import.meta.url), 'utf8'))
const TRANG = CH['1524362923881791509']
const HIEN = CH['1524362634768547851']
const it = (cfg, content) => ({ content, date: '2026-10-12', authorId: '1479777814046834750', author: 'T', cfg, book: cfg.book, images: [{}], hasDirectImg: true })
const rt = (cfg, content, de) => { const x = it(cfg, content); return route(x, parseEntry(x), '', de) }

test('channels.json: Trang có tab tamung + cờ quyTamUngTuChu, giữ khoá default "Sổ quỹ", không splitQuy', () => {
  assert.deepEqual(CH._books.trang.tabs, { default: 'Sổ quỹ', tamung: 'Sổ tạm ứng' })
  assert.equal(TRANG.quyTamUngTuChu, true); assert.equal(TRANG.splitQuy, undefined)
})

test('cột I: Trang tạm ứng — MỌI dòng chi "Chưa", thu "—"; Sổ quỹ Trang + Hiền giữ luật cũ (Chi + HĐ Có)', () => {
  assert.equal(rt(TRANG, 'chi Mua giấy 350k tạm ứng').row[8], 'Chưa')
  assert.equal(rt(TRANG, 'chi Mua giấy 350k tạm ứng có hóa đơn').row[8], 'Chưa')
  assert.equal(rt(TRANG, 'thu Công ty hoàn tạm ứng 2tr').row[8], '—')
  assert.equal(rt(TRANG, 'chi Mua giấy 350k').row[8], '—')
  assert.equal(rt(TRANG, 'chi Mua giấy 350k có hóa đơn').row[8], 'Chưa')
  assert.equal(rt(HIEN, 'Mua giấy 350k tạm ứng').row[8], '—')
  assert.equal(rt(HIEN, 'Mua giấy 350k có hóa đơn').row[8], 'Chưa')
  assert.equal(buildFundRow({ loai: 'chi', ngay: '12/10/2026', hoaDon: 'Không', amount: 1, hoanMoiChi: true })[8], 'Chưa')
  assert.equal(buildFundRow({ loai: 'thu', ngay: '12/10/2026', amount: 1, hoanMoiChi: true })[8], '—')
})

test('đè quỹ kênh Trang: chỉ tamung, chỉ khi tin chưa khai "tạm ứng"; hóa đơn không phải lời khai quỹ ở kênh Trang', () => {
  const KHONG = { skip: true, reason: 'quỹ đè không hợp lệ' }
  assert.equal(rt(TRANG, 'chi Mua mực 350k tạm ưng', { quy: 'tamung' }).tab, 'Sổ tạm ứng')
  assert.deepEqual(rt(TRANG, 'chi Mua mực 350k tien mat', { quy: 'tienmat' }), KHONG)
  assert.deepEqual(rt(TRANG, 'chi Mua mực 350k tạm ứng', { quy: 'tamung' }), KHONG) // đã khai
  assert.deepEqual(rt(TRANG, 'chi Mua mực 350k tạm ưng', { quy: 'default' }), KHONG)
  assert.deepEqual(rt({ ...TRANG, quyTamUngTuChu: undefined }, 'chi Mua mực 350k tạm ưng', { quy: 'tamung' }), KHONG)
  assert.equal(khaiQuy(TRANG, 'chi Mua mực 350k có hóa đơn'), false)
  assert.equal(khaiQuy(TRANG, 'chi Mua mực 350k tạm ứng'), true)
  assert.equal(khaiQuy(HIEN, 'Mua mực 350k có hóa đơn'), true) // Hiền giữ nguyên detectQuy().khai
})

test('lùi config (thiếu tabs.tamung) → kênh Trang y như cũ: luôn Sổ quỹ, đè tamung bị chặn', () => {
  const goc = BOOKS.trang.tabs.tamung
  delete BOOKS.trang.tabs.tamung
  try {
    const r = rt(TRANG, 'chi Mua giấy 350k tạm ứng')
    assert.equal(r.tab, 'Sổ quỹ'); assert.equal(r.quy, 'default'); assert.equal(r.row[8], '—')
    assert.deepEqual(rt(TRANG, 'chi Mua mực 350k tạm ưng', { quy: 'tamung' }), { skip: true, reason: 'quỹ đè không hợp lệ' })
  } finally { BOOKS.trang.tabs.tamung = goc }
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
test('Drive: Trang tạm ứng → 02. Sổ tạm ứng/<YYYY.MM>/…; Sổ quỹ Trang KHÔNG chèn cấp quỹ', async () => {
  const luu = async (r) => { const g = driveGia(); await archiveTransaction(g.drive, 'ROOT', { quy: r.quy, loai: r.loai, dmy: '12/10/2026', msgId: '1', desc: 'Mua giấy', buffers: [{ buffer: Buffer.from('x'), name: 'a.jpg' }] }); return g.ten }
  assert.deepEqual(await luu(rt(TRANG, 'chi Mua giấy 350k tạm ứng')), ['02. Sổ tạm ứng', '2026.10', '02. Chi', '01. Mua giấy'])
  assert.deepEqual(await luu(rt(TRANG, 'chi Mua giấy 350k')), ['2026.10', '02. Chi', '01. Mua giấy'])
})

// Dòng sổ: Ngày idx1 · Hóa đơn idx4 · Thu idx5 · Chi idx6 · Đã hoàn ứng idx8.
const dong = (ngay, thu, chi, hd = 'Không', hoan = '') => ['', ngay, '', '', hd, thu, chi, '', hoan]
test('báo cáo: nguồn "Tạm ứng — chị Trang" ngay sau Quỹ chị Trang; chưa hoàn = MỌI dòng chi chưa "Đã hoàn"', () => {
  assert.deepEqual(SOURCES.map((s) => s.key), ['trang', 'trang_tamung', 'hien_tienmat', 'hien_tamung'])
  const { key, label, book, tab } = SOURCES[1]
  assert.deepEqual({ key, label, book, tab }, { key: 'trang_tamung', label: 'Tạm ứng — chị Trang', book: 'trang', tab: 'Sổ tạm ứng' })
  const so = { trang_tamung: [dong('15/10/2026', 2000000, 0, '—', '—'), dong('15/10/2026', 0, 300000, 'Không', 'Chưa'), dong('14/10/2026', 0, 100000, 'Có', 'Đã hoàn')] }
  const s = tomTat(so, '15/10/2026', '15/10/2026')
  assert.deepEqual(s.trang_tamung, { ton: 1600000, thu: 2000000, chi: 300000, soKhoan: 2, coUnpaid: 300000, coUnpaidCount: 1 })
  assert.equal(coPhatSinh(s), true)
  assert.match(buildMessage(s, { tieuDe: '15/10/2026' }), /💵 \*\*Quỹ chị Trang\*\*[\s\S]*💵 \*\*Tạm ứng — chị Trang\*\*\n• Hôm nay — Thu: \*\*2\.000\.000đ\*\* · Chi: \*\*300\.000đ\*\*\n• Tồn quỹ: \*\*1\.600\.000đ\*\*\n• Chưa hoàn ứng: 300\.000đ \(1 khoản\)\n\n💵 \*\*Tiền mặt — chị Hiền\*\*/)
  assert.equal(coPhatSinh(tomTat({}, '15/10/2026', '15/10/2026')), false)
  assert.match(tinTuan(tomTat({}, '12/10/2026', '18/10/2026'), { tu: '12/10/2026', den: '18/10/2026' }), /• Tạm ứng — chị Trang: không phát sinh/)
})

test('mirror: thêm nguồn trang/tam_ung; tab chưa có trên sheet → bỏ qua nguồn đó, không ném, không xoá bản chiếu', async () => {
  assert.deepEqual(NGUON_MIRROR.at(-1), { fund: 'trang', book: 'tam_ung', sheetId: BOOKS.trang.sheetId, tab: 'Sổ tạm ứng', tuyChon: true })
  const xoa = [], chen = []
  const sheets = { spreadsheets: { values: { get: async ({ spreadsheetId, range }) => {
    if (spreadsheetId === BOOKS.trang.sheetId && range.startsWith("'Sổ tạm ứng'")) throw new Error('Unable to parse range')
    return { data: { values: [[1, '12/10/2026', 'x', 'T', 'Không', '', 5, -5, '—', '', '', '', '']] } }
  } } } }
  const r = await mirror({ sheets, xoa: async (f, b) => xoa.push(`${f}/${b}`), chen: async (rows) => chen.push(rows.length) })
  assert.deepEqual(xoa, ['trang/so_quy', 'hien/tien_mat', 'hien/tam_ung'])
  assert.match(String(r.summary['trang/tam_ung']), /bỏ qua/)
  // Tab có mà rỗng → xoá bản chiếu cũ, chèn 0 dòng, không ném.
  const xoa2 = []
  await mirror({ sheets: { spreadsheets: { values: { get: async () => ({ data: {} }) } } }, xoa: async (f, b) => xoa2.push(`${f}/${b}`), chen: async () => 0 })
  assert.deepEqual(xoa2, ['trang/so_quy', 'hien/tien_mat', 'hien/tam_ung', 'trang/tam_ung'])
})

test('chặn ghi trùng đọc CẢ hai tab sổ Trang (Sổ quỹ + Sổ tạm ứng)', async () => {
  const { taoChanTrungLuot } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
  const doc = []
  const xet = taoChanTrungLuot([], { docDongSo: async (...a) => { doc.push(a); return [] } })
  const x = it(TRANG, 'chi Mua giấy 350k tạm ứng'), p = parseEntry(x)
  await xet(x, { loai: 'ghi', p, rt: route(x, p) })
  assert.deepEqual(doc, [[BOOKS.trang.sheetId, ['Sổ quỹ', 'Sổ tạm ứng']]])
})

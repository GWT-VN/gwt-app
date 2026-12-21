// node --test admin/so-quy/lenh.test.mjs : 4 lệnh MCP sổ quỹ qua client MCP thật, mot-tin giả (không Discord/Google thật).
import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServer } from '../mcp.mjs'

const K = '1524362634768547851', M = '1600000000000000001', G = '1484009253831315456'
const ENV = { DISCORD_BOT_TOKEN: 'MTIzNDU2Nzg5.token-that-bi-mat', GOOGLE_OAUTH_TOKEN_JSON: '{"refresh_token":"1//refresh-bi-mat-dai"}', SUPABASE_SERVICE_ROLE_KEY: 'eyJsupabase-khoa-bi-mat',
  CASHBOOK_SHEET_ID: '1AbcSheetIdGiaKhongDung', DRIVE_FOLDER_ID: '1XyzFolderIdGiaKhongDung', SUPABASE_URL: 'https://gia-du-an.supabase.co' }

async function moi({ che_do = 'that', may = {}, dm = async () => true } = {}) {
  const goi = [], dms = []
  const gia = { xem: async (...a) => { goi.push(['xem', ...a]); return { ket_qua: 'ghi', du_kien: { so_tien: 350000 } } },
    ghi: async (...a) => { goi.push(['ghi', ...a]); return 'đã ghi: x' }, nhac: async (...a) => { goi.push(['nhac', ...a]); return 'đã nhắc tin x' },
    chuaXuLy: async () => ({ ds: [{ chat_id: K, message_id: M }], loi: ['Kênh hỏng'] }), ...may }
  const s = taoServer({ che_do, env: ENV, guildId: G, dm: async (t) => { dms.push(t); return dm(t) }, may: { 'so-quy': async () => gia } })
  const [a, b] = InMemoryTransport.createLinkedPair(); await s.connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const goiLenh = async (name, args) => { const r = await c.callTool({ name, arguments: args }); return { loi: !!r.isError, text: r.content[0].text } }
  return { goi, dms, goiLenh, c }
}

test('xem_tin_quy: trả kết quả bộ máy dạng JSON', async () => {
  const t = await moi()
  const r = await t.goiLenh('xem_tin_quy', { chat_id: K, message_id: M })
  assert.equal(r.loi, false); assert.deepEqual(JSON.parse(r.text), { ket_qua: 'ghi', du_kien: { so_tien: 350000 } })
  assert.deepEqual(t.goi, [['xem', K, M]])
})

test('ghi_tin_quy: snake_case → tham số mot-tin (quy, loai, ghiChuThem); không đè thì không truyền giá trị', async () => {
  const t = await moi()
  await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M, quy: 'tamung', ghi_chu_them: 'tam ung' })
  await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M, loai: 'chi' })
  await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })
  assert.deepEqual(t.goi, [['ghi', K, M, { quy: 'tamung', loai: undefined, ghiChuThem: 'tam ung' }],
    ['ghi', K, M, { quy: undefined, loai: 'chi', ghiChuThem: undefined }], ['ghi', K, M, { quy: undefined, loai: undefined, ghiChuThem: undefined }]])
})

test('nhac_sua_quy: loi_nhan → nhac(chat_id, message_id, loiNhan)', async () => {
  const t = await moi()
  const r = await t.goiLenh('nhac_sua_quy', { chat_id: K, message_id: M, loi_nhan: 'Thiếu số tiền.' })
  assert.equal(r.text, 'đã nhắc tin x'); assert.deepEqual(t.goi, [['nhac', K, M, 'Thiếu số tiền.']])
})

test('zod chặn đầu vào sai TRƯỚC khi gọi mot-tin: id không phải số, quy/loai ngoài danh sách, lời nhắn/ghi chú quá dài', async () => {
  const t = await moi()
  for (const [ten, a] of [['xem_tin_quy', { chat_id: '../x', message_id: M }], ['ghi_tin_quy', { chat_id: K, message_id: M, quy: 'quykhac' }],
    ['ghi_tin_quy', { chat_id: K, message_id: M, loai: 'vay' }], ['ghi_tin_quy', { chat_id: K, message_id: M, ghi_chu_them: 'x'.repeat(61) }],
    ['nhac_sua_quy', { chat_id: K, message_id: M, loi_nhan: 'x'.repeat(1501) }], ['nhac_sua_quy', { chat_id: K, message_id: 12 }]])
    assert.equal((await t.goiLenh(ten, a)).loi, true, `${ten} ${JSON.stringify(a)}`)
  assert.deepEqual(t.goi, [])
})

const TIN = { kenh: 'sổ-chi-chị-hiền', tac_gia: 'Thanh Hiền', luc: '2026-10-13T00:28:00Z', so_anh: 2, chu: 'Pancake CRM có hoá đơn: 720.000đ', ten: { 7: 'Thanh Hiền' } }
const GHI = { viec: 'ghi_quy', so: 'Quỹ chị Hiền', tab: 'Sổ tạm ứng', loai: 'chi', tien: '720.000đ', hoa_don: 'Có', dien_giai: 'Pancake CRM có hoá đơn', ngay: '13/10/2026', ghi_chu: '', tin: TIN }

test('chế độ nháp: bản nháp → DM anh Dũng dạng dễ đọc (kênh theo tên, tin gốc, "Sẽ ghi", link ẩn [Mở tin]); Claude chỉ được báo đã gửi', async () => {
  const t = await moi({ che_do: 'nhap', may: { ghi: async () => ({ nhap: GHI }), nhac: async () => ({ nhap: { viec: 'nhac', loi_nhac: '<@7> ⚠️ ...', tin: TIN } }) } })
  const r = await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })
  assert.equal(r.loi, false); assert.equal(r.text, 'chế độ nháp: đã gửi anh Dũng xem, không ghi gì — không react, không trả lời trong kênh.')
  assert.equal(t.dms[0], `📝 **NHÁP · #sổ-chi-chị-hiền**\n**Thanh Hiền** · 07:28 13/10 · 2 ảnh\n> Pancake CRM có hoá đơn: 720.000đ\n**Sẽ ghi:**\n` +
    `• Sổ: Quỹ chị Hiền › Sổ tạm ứng\n• Chi: **720.000đ**\n• Hoá đơn: Có\n• Diễn giải: Pancake CRM có hoá đơn\n• Ngày: 13/10/2026\n` +
    `[Mở tin](<https://discord.com/channels/${G}/${K}/${M}>)\n──────────────`)
  await t.goiLenh('nhac_sua_quy', { chat_id: K, message_id: M, loi_nhan: 'x' })
  assert.match(t.dms[1], /\*\*Sẽ nhắc\*\* \(⚠️ \+ trả lời dưới tin\):\n> @Thanh Hiền ⚠️ \.\.\./)
  for (const dm of t.dms) assert.doesNotMatch(dm.replace(/\[Mở tin\]\(<[^>]*>\)/, ''), /\d{15,}/) // id chỉ nằm trong link ẩn
})

test('chế độ nháp, DM hỏng → nói rõ trong kết quả (không giả là đã gửi)', async () => {
  const t = await moi({ che_do: 'nhap', dm: async () => false, may: { ghi: async () => ({ nhap: GHI }) } })
  const r = await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })
  assert.match(r.text, /KHÔNG gửi được DM/); assert.doesNotMatch(r.text, /đã gửi anh Dũng/)
})

test('chế độ thật / kết quả không phải bản nháp → không DM', async () => {
  const t = await moi({ che_do: 'that' })
  await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })
  const n = await moi({ che_do: 'nhap', may: { ghi: async () => 'da_xu_ly: tin x đã có trong sổ — không ghi lại' } })
  assert.match((await n.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })).text, /^da_xu_ly/)
  assert.deepEqual([...t.dms, ...n.dms], [])
})

test('lỗi mot-tin → isError, che token Discord / khoá Google / Supabase; ném chuỗi trơn cũng không làm sập', async () => {
  const t = await moi({ may: {
    ghi: async () => { throw new Error(`hỏng ${ENV.DISCORD_BOT_TOKEN} · 1//refresh-bi-mat-dai · ${ENV.SUPABASE_SERVICE_ROLE_KEY}`) },
    nhac: async () => { throw 'chuỗi trơn' } } }) // eslint-disable-line no-throw-literal
  const r = await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })
  assert.equal(r.loi, true); assert.match(r.text, /hỏng/)
  for (const bm of ['token-that-bi-mat', 'refresh-bi-mat-dai', 'supabase-khoa-bi-mat']) assert.doesNotMatch(r.text, new RegExp(bm))
  const r2 = await t.goiLenh('nhac_sua_quy', { chat_id: K, message_id: M, loi_nhan: 'x' })
  assert.equal(r2.loi, true); assert.match(r2.text, /chuỗi trơn/)
  assert.equal((await t.goiLenh('xem_tin_quy', { chat_id: K, message_id: M })).loi, false) // server vẫn sống
})

test('lỗi kéo theo ID sổ / thư mục Drive / URL Supabase → che (ràng buộc: không lộ ID sheet)', async () => {
  const t = await moi({ may: { ghi: async () => { throw new Error(`hỏng ${ENV.CASHBOOK_SHEET_ID} · ${ENV.DRIVE_FOLDER_ID} · ${ENV.SUPABASE_URL}/rest`) } } })
  const r = await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })
  assert.equal(r.loi, true); assert.doesNotMatch(r.text, /SheetIdGia|FolderIdGia|gia-du-an/)
})

test('chế độ nháp: chữ DM gửi anh Dũng cũng được che bí mật', async () => {
  const t = await moi({ che_do: 'nhap', may: { ghi: async () => ({ nhap: { ...GHI, dien_giai: `x ${ENV.DISCORD_BOT_TOKEN} ${ENV.CASHBOOK_SHEET_ID}` } }) } })
  await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M })
  assert.match(t.dms[0], /Diễn giải: x \*\*\* \*\*\*/); assert.doesNotMatch(t.dms[0], /token-that-bi-mat|SheetIdGia/)
})

test('tin_chua_xu_ly_quy: trả { ds, loi }', async () => {
  const t = await moi()
  assert.deepEqual(JSON.parse((await t.goiLenh('tin_chua_xu_ly_quy', {})).text), { ds: [{ chat_id: K, message_id: M }], loi: ['Kênh hỏng'] })
})

test('tạo mot-tin thật lười: nạp lỗi lần đầu → isError, lần sau thử nạp lại (không nhớ lỗi)', async () => {
  let lan = 0
  const s = taoServer({ env: {}, may: { 'so-quy': async () => { if (++lan === 1) throw new Error('chưa nạp được'); return { chuaXuLy: async () => ({ ds: [], loi: [] }) } } } })
  const [a, b] = InMemoryTransport.createLinkedPair(); await s.connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  assert.equal((await c.callTool({ name: 'tin_chua_xu_ly_quy', arguments: {} })).isError, true)
  assert.equal((await c.callTool({ name: 'tin_chua_xu_ly_quy', arguments: {} })).isError, undefined)
  assert.equal(lan, 2)
})

// ── Dũng 2026-10-14: xem_anh_quy + so_tien_anh + ca_thieu_so_tien ──
test('xem_anh_quy: khối chữ + khối image (base64, mimeType); id sai bị chặn trước mot-tin; lỗi → isError, không có ảnh', async () => {
  const t = await moi({ may: { anh: async (...a) => { t.goi.push(['anh', ...a]); return { chu: 'Cước FPT', anh: [{ data: 'QUJD', mimeType: 'image/jpeg' }], bo_qua: [] } } } })
  const r = await t.c.callTool({ name: 'xem_anh_quy', arguments: { chat_id: K, message_id: M } })
  assert.deepEqual(r.content.map((x) => x.type), ['text', 'image'])
  assert.deepEqual(JSON.parse(r.content[0].text), { chu: 'Cước FPT', so_anh: 1 })
  assert.deepEqual(r.content[1], { type: 'image', data: 'QUJD', mimeType: 'image/jpeg' })
  assert.deepEqual(t.goi, [['anh', K, M]])
  assert.equal((await t.goiLenh('xem_anh_quy', { chat_id: 'abc', message_id: M })).loi, true); assert.equal(t.goi.length, 1)
  const t2 = await moi({ may: { anh: async () => { throw new Error('kênh x không phải kênh sổ quỹ') } } })
  const r2 = await t2.c.callTool({ name: 'xem_anh_quy', arguments: { chat_id: K, message_id: M } })
  assert.equal(r2.isError, true); assert.deepEqual(r2.content.map((x) => x.type), ['text'])
  const t3 = await moi({ may: { anh: async () => ({ chu: '', anh: [], bo_qua: ['a.heic: không phải ảnh xem được'] }) } })
  assert.deepEqual(JSON.parse((await t3.goiLenh('xem_anh_quy', { chat_id: K, message_id: M })).text), { chu: '', so_anh: 0, bo_qua: ['a.heic: không phải ảnh xem được'] })
})

test('ghi_tin_quy so_tien_anh → soTienAnh (chỉ khi có); zod chặn số không nguyên / ≤ 0 / chuỗi', async () => {
  const t = await moi()
  await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M, so_tien_anh: 54194 })
  assert.deepEqual(t.goi, [['ghi', K, M, { quy: undefined, loai: undefined, ghiChuThem: undefined, soTienAnh: 54194 }]])
  for (const so of [0, -1, 1.5, '54194']) assert.equal((await t.goiLenh('ghi_tin_quy', { chat_id: K, message_id: M, so_tien_anh: so })).loi, true, String(so))
  assert.equal(t.goi.length, 1)
})

test('tin_chua_xu_ly_quy: ca_thieu_so_tien → chuaXuLy({ caThieuSoTien: true }); không có → như cũ', async () => {
  const goi = []
  const t = await moi({ may: { chuaXuLy: async (...a) => { goi.push(a); return { ds: [], loi: [] } } } })
  await t.goiLenh('tin_chua_xu_ly_quy', {}); await t.goiLenh('tin_chua_xu_ly_quy', { ca_thieu_so_tien: true })
  assert.deepEqual(goi, [[{ caThieuSoTien: false }], [{ caThieuSoTien: true }]])
})

// ── Dũng 2026-10-19: bao_cao_quy (hỏi báo cáo quỹ theo kỳ, chỉ đọc) ──
test('bao_cao_quy: tham số → baoCao(chat_id, message_id, ky, { tu, den }); zod chặn kỳ lạ / ngày sai dạng trước mot-tin', async () => {
  const goi = []
  const t = await moi({ may: { baoCao: async (...a) => { goi.push(a); return 'đã gửi báo cáo quỹ (x)' } } })
  assert.equal((await t.goiLenh('bao_cao_quy', { chat_id: K, message_id: M, ky: 'tuan_nay' })).text, 'đã gửi báo cáo quỹ (x)')
  await t.goiLenh('bao_cao_quy', { chat_id: K, message_id: M, ky: 'khoang', tu: '1/10/2026', den: '15/10/2026' })
  assert.deepEqual(goi, [[K, M, 'tuan_nay', { tu: undefined, den: undefined }], [K, M, 'khoang', { tu: '1/10/2026', den: '15/10/2026' }]])
  for (const a of [{ ky: 'nam_nay' }, { ky: 'khoang', tu: '2026-10-01' }, { ky: 'hom_nay', message_id: 'x' }])
    assert.equal((await t.goiLenh('bao_cao_quy', { chat_id: K, message_id: M, ...a })).loi, true, JSON.stringify(a))
  assert.equal(goi.length, 2)
})

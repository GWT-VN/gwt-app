// admin/so-quy/gom-cum.test.mjs — bộ máy (Dũng 2026-10-21): gộp cụm tin gửi liền cùng người (≤5 phút, không ai chen) có đúng 1 tin chữ
// + các tin chỉ ảnh thành MỘT khoản. Hàm thuần gomCum / dongCum dùng chung lượt quét (buildWorklist) và đường từng tin (mot-tin).
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { gomCum, dongCum, dungItem, quyetDinh, xepHang, CHANS, GOM_CUM_MS } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')

const KCHI = '1524362634768547851'
const NOW = Date.parse('2026-10-21T03:00:00Z')
const anh = (n) => Array.from({ length: n }, (_, i) => ({ url: `https://cdn.discordapp.com/attachments/1/2/${i}.jpg`, filename: `${i}.jpg`, content_type: 'image/jpeg' }))
// phut = số phút TRƯỚC NOW
const tin = (id, phut, content = '', nAnh = 0, o = {}) => ({ id: `16000000000000001${String(id).padStart(2, '0')}`, channel_id: KCHI,
  timestamp: new Date(NOW - phut * 60_000).toISOString(), content, author: { id: '7', username: 'binh', global_name: 'Ngọc Bình' }, attachments: anh(nAnh), ...o })
const dung = (m) => dungItem(m, KCHI, CHANS[KCHI], { rep: m.rep || null })
const gom = (msgs, { seen = [], now = NOW } = {}) => gomCum(dongCum(msgs, { seen: new Set(seen), dung }), { now })
const P = { payers: [] }

test('Bình 21/10: A (2 ảnh) + B (1 ảnh) + C "Mua bảo ôn 110k" trong 1 phút → MỘT khoản: tin chính C, 3 ảnh theo thứ tự, cumIds A,B', () => {
  const [A, B, C] = [tin(1, 31, '', 2), tin(2, 30.7, '', 1), tin(3, 30.4, 'Mua bảo ôn 110k')]
  const { items, cho } = gom([C, B, A]) // Discord trả mới → cũ
  assert.equal(items.length, 1); assert.equal(cho.size, 0)
  const [k] = items
  assert.deepEqual([k.id, k.content, k.cumIds, k.hasDirectImg], [C.id, 'Mua bảo ôn 110k', [A.id, B.id], true])
  assert.deepEqual(k.images.map((x) => x.name), ['0.jpg', '1.jpg', '0.jpg'])
  const v = quyetDinh(k, P)
  assert.equal(v.loai, 'ghi'); assert.equal(v.p.amount, 110000); assert.equal(v.p.noiDung, 'Mua bảo ôn')
})
test('không gộp: cách > 5 phút · người khác chen · 2 tin chữ · tin đã xử lý chen · tin ghim chen · reply không vào cụm', () => {
  const ids = (r) => r.items.map((x) => [x.id.slice(-2), x.cumIds?.length ?? 0])
  assert.deepEqual(ids(gom([tin(1, 30, '', 1), tin(2, 24, 'Mua bảo ôn 110k')])), [['01', 0], ['02', 0]]) // 6 phút
  assert.deepEqual(ids(gom([tin(1, 30, '', 1), tin(2, 29.9, 'ok', 0, { author: { id: '8', username: 'x' } }), tin(3, 29.8, 'Mua bảo ôn 110k')])), [['01', 0], ['02', 0], ['03', 0]])
  assert.deepEqual(ids(gom([tin(1, 30, 'Mua dây 50k'), tin(2, 29.9, '', 1), tin(3, 29.8, 'Mua bảo ôn 110k')])), [['01', 0], ['02', 0], ['03', 0]])
  const daGhi = tin(2, 29.9, 'Mua dây 50k', 1)
  assert.deepEqual(ids(gom([tin(1, 30, '', 1), daGhi, tin(3, 29.8, 'Mua bảo ôn 110k')], { seen: [daGhi.id] })), [['01', 0], ['03', 0]])
  assert.deepEqual(ids(gom([tin(1, 30, '', 1), tin(2, 29.9, 'nội quy 50k', 1, { pinned: true }), tin(3, 29.8, 'Mua bảo ôn 110k')])), [['01', 0], ['03', 0]])
  const rep = tin(2, 29.9, 'Mua bảo ôn 110k', 0, { message_reference: { message_id: '1500' } })
  assert.deepEqual(ids(gom([tin(1, 30, '', 1), rep])), [['01', 0], ['02', 0]])
})
test('tin bot ở giữa không tính liền kề; tin từng bị ⚠️ (_rep) vẫn vào cụm làm tin ảnh', () => {
  const A = tin(1, 30, '', 1, { rep: { repMsgId: '555', reason: 'không thấy số tiền — x' } })
  const bot = tin(2, 29.9, '⚠️ Khoản này CHƯA vào sổ', 0, { author: { id: '1', bot: true } })
  const { items } = gom([A, bot, tin(3, 29.8, 'Mua bảo ôn 110k')])
  assert.equal(items.length, 1); assert.deepEqual(items[0].cumIds, [A.id])
  assert.equal(items[0].cum[0].repMsgId, '555'); assert.equal(items[0].cum[0].wasRepped, true)
})
test('cụm mới (tin mới nhất < 5 phút) → mọi tin trong cụm vào cho (lượt quét bỏ qua lượt này); cũ hơn → xét bình thường', () => {
  assert.equal(GOM_CUM_MS, 5 * 60_000)
  const A = tin(1, 6, '', 1), B = tin(2, 4, '', 1)
  assert.deepEqual([...gom([A, B]).cho], [A.id, B.id]) // B mới 4 phút → cả cụm chờ
  assert.deepEqual([...gom([tin(1, 10, '', 1), tin(2, 9, 'Mua bảo ôn 110k')]).cho], [])
  const r = gom([tin(1, 2, '', 1), tin(2, 1, 'Mua bảo ôn 110k')]) // cụm đủ nhưng còn mới → lượt quét vẫn bỏ qua
  assert.equal(r.items.length, 1); assert.equal(r.cho.size, 2)
})
test('trần ảnh khoản gộp: tối đa 10', () => {
  const { items } = gom([tin(1, 30, '', 5), tin(2, 29.9, '', 5), tin(3, 29.8, '', 5), tin(4, 29.7, 'Mua bảo ôn 110k')])
  assert.equal(items[0].images.length, 10); assert.equal(items[0].cumIds.length, 3)
})
test('xepHang khoản gộp: _state + ✅ cho cả tin chính và tin ảnh CÙNG khoá sổ; một dòng; đánh dấu cụm để gỡ 📷', () => {
  const A = tin(1, 31, '', 2, { rep: { repMsgId: '555', reason: 'x' } }), B = tin(2, 30.7, '', 1), C = tin(3, 30.4, 'Mua bảo ôn 110k')
  const [k] = gom([A, B, C]).items
  const perBook = {}; xepHang(perBook, k, quyetDinh(k, P).rt)
  const d = perBook['hien|Sổ tiền mặt']
  assert.equal(d.rows.length, 1); assert.deepEqual(d.msgIds, [C.id, A.id, B.id])
  assert.deepEqual(d.reactions.map((x) => [x.id, x.emoji, x.cum, x.wasRepped, x.repMsgId]),
    [[C.id, '✅', true, false, ''], [A.id, '✅', true, true, '555'], [B.id, '✅', true, false, '']])
  // tin lẻ: không cờ cụm (không gỡ 📷 thừa)
  const [l] = gom([tin(5, 30, 'Mua mực 350k', 1)]).items; const pb = {}; xepHang(pb, l, quyetDinh(l, P).rt)
  assert.equal(pb['hien|Sổ tiền mặt'].reactions[0].cum, undefined)
})

test('chữ C rồi ảnh A +20s, ảnh B +40s: lúc cụm còn mới → cả ba trong cho; 6 phút sau → MỘT khoản C với cumIds A,B, 3 ảnh', () => {
  const C = tin(1, 10, 'Mua bảo ôn 110k'), A = tin(2, 10 - 20 / 60, '', 2), B = tin(3, 10 - 40 / 60, '', 1)
  const non = gom([B, A, C], { now: NOW - 9 * 60_000 })
  assert.deepEqual([...non.cho].sort(), [C.id, A.id, B.id])
  const { items, cho } = gom([B, A, C], { now: NOW - 4 * 60_000 })
  assert.equal(cho.size, 0); assert.equal(items.length, 1)
  assert.deepEqual([items[0].id, items[0].cumIds, items[0].images.length], [C.id, [A.id, B.id], 3])
  assert.equal(quyetDinh(items[0], P).loai, 'ghi')
})

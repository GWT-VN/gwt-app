// admin/so-quy/tra-loi-chi.test.mjs — bộ máy (Dũng 2026-12-07): nhân viên gửi tin xin chi CHƯA có số tiền (ảnh QR / hoá đơn / hàng),
// người chi (chị Hiền) TRẢ LỜI tin đó bằng ảnh chuyển khoản + chữ có số tiền → MỘT khoản: tin gốc + reply (+ tin cùng người gửi liền
// tin gốc ≤ 5 phút, chưa có số tiền). Số tiền + diễn giải lấy từ chữ reply; Người = người xin chi; ngày = ngày reply (ngày chi).
// Ca thật 07/12/2026 kênh sổ-chi-chị-hiền: DPLinh "Giúp em mục này chị nhé" (3 ảnh) + "Lấy hàng Xuân Thưởng" (1 ảnh);
// chị Hiền reply ảnh CK VCB + "Vật tư lắp đặt Xuân Thưởng, bit: 40.000đ" → trước đây 40.000đ bị bỏ, bot ⚠️ cả hai tin DPLinh.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { gomCum, dongCum, dungItem, quyetDinh, xepHang, CHANS, PAYERS } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')

const KCHI = '1524362634768547851'
const HIEN = '1481522492966305882'
const NOW = Date.parse('2026-12-07T04:00:00Z') // 11:00 VN
const anh = (n, tien = 'a') => Array.from({ length: n }, (_, i) => ({ url: `https://cdn.discordapp.com/attachments/1/2/${tien}${i}.jpg`, filename: `${tien}${i}.jpg`, content_type: 'image/jpeg' }))
const LINH = { id: '7', username: 'dplinh', global_name: 'DPLinh' }
const CHI_HIEN = { id: HIEN, username: 'hien', global_name: 'Thanh Hiền' }
// phut = số phút TRƯỚC NOW
const tin = (id, phut, content = '', nAnh = 0, o = {}) => ({ id: `17000000000000001${String(id).padStart(2, '0')}`, channel_id: KCHI,
  timestamp: new Date(NOW - phut * 60_000).toISOString(), content, author: LINH, attachments: anh(nAnh, `t${id}-`), ...o })
// Reply Discord: message_reference + referenced_message (tin gốc thô, như API trả)
const traLoi = (id, phut, goc, content, nAnh = 1, o = {}) => tin(id, phut, content, nAnh, { author: CHI_HIEN,
  message_reference: { message_id: goc.id, channel_id: KCHI }, referenced_message: goc, ...o })
const dung = (m) => dungItem(m, KCHI, CHANS[KCHI], { rep: m.rep || null })
const gom = (msgs, { seen = [], now = NOW, payers = PAYERS } = {}) => gomCum(dongCum(msgs, { seen: new Set(seen), dung }), { now, payers })
const P = { payers: PAYERS }
const ids = (r) => r.items.map((x) => [x.id.slice(-2), (x.cumIds ?? []).map((y) => y.slice(-2))])

// 09:11 / 09:11+20s / 09:14 VN
const caThat = () => {
  const A = tin(1, 109, `<@${HIEN}> Giúp em mục này chị nhé`, 3, { rep: { repMsgId: '901', reason: 'không thấy số tiền — x' } })
  const B = tin(2, 108.7, 'Lấy hàng Xuân Thưởng', 1, { rep: { repMsgId: '902', reason: 'không thấy số tiền — x' } })
  const R = traLoi(3, 106, A, 'Vật tư lắp đặt Xuân Thưởng, bit: 40.000đ')
  return { A, B, R }
}

test('ca thật 07/12: tin xin chi + tin gửi liền + reply CK chị Hiền → MỘT khoản 40.000đ, Người = DPLinh, ảnh cả ba tin', () => {
  const { A, B, R } = caThat()
  const r = gom([R, B, A]) // Discord trả mới → cũ
  assert.deepEqual(ids(r), [['01', ['02', '03']]])
  const [k] = r.items
  assert.equal(k.content, 'Vật tư lắp đặt Xuân Thưởng, bit: 40.000đ')
  assert.equal(k.authorId, '7'); assert.equal(k.replyToId, ''); assert.equal(k.images.length, 5)
  assert.equal(k.wasRepped, true); assert.equal(k.repMsgId, '901')
  const v = quyetDinh(k, P)
  assert.equal(v.loai, 'ghi'); assert.equal(v.p.amount, 40000); assert.equal(v.p.noiDung, 'Vật tư lắp đặt Xuân Thưởng, bit')
  assert.equal(v.rt.tab, 'Sổ tiền mặt'); assert.equal(v.rt.row[3], 'DPLinh')
})

test('xepHang khoản gộp reply: một dòng; _state + ✅ cả tin gốc, tin gửi liền, reply; lời nhắc cũ của tin gốc / tin liền được dọn', () => {
  const { A, B, R } = caThat()
  const [k] = gom([A, B, R]).items
  const perBook = {}; xepHang(perBook, k, quyetDinh(k, P).rt)
  const d = perBook['hien|Sổ tiền mặt']
  assert.equal(d.rows.length, 1); assert.deepEqual(d.msgIds, [A.id, B.id, R.id])
  assert.deepEqual(d.reactions.map((x) => [x.id, x.emoji, x.wasRepped, x.repMsgId]),
    [[A.id, '✅', true, '901'], [B.id, '✅', true, '902'], [R.id, '✅', false, '']])
})

test('ngày ghi = ngày chị Hiền chuyển (reply), không phải ngày tin xin chi', () => {
  const A = tin(1, 60 * 24 + 30, 'Giúp em mua van chị nhé', 1) // hôm trước
  const [k] = gom([A, traLoi(3, 10, A, 'Van giảm áp 210.000đ')]).items
  assert.deepEqual([k.cumIds.length, quyetDinh(k, P).p.ngay], [1, '07/12/2026'])
})

test('reply vào tin ẢNH của cụm gửi liền (gomCum) → gộp vào cả cụm', () => {
  const A = tin(1, 30, '', 1), C = tin(2, 29.8, 'Giúp em mục này chị nhé')
  const R = traLoi(3, 20, A, 'Mua ống 120.000đ')
  const r = gom([A, C, R])
  assert.deepEqual(ids(r), [['02', ['01', '03']]])
  assert.equal(quyetDinh(r.items[0], P).p.amount, 120000)
})

test('KHÔNG gộp (giữ luật cũ, reply xét lẻ)', () => {
  const A = tin(1, 30, 'Giúp em mục này chị nhé', 1)
  const le = (msgs, o) => ids(gom(msgs, o))
  // không truyền payers (gọi gomCum kiểu cũ)
  assert.deepEqual(ids(gomCum(dongCum([A, traLoi(3, 20, A, 'Mua ống 120.000đ')], { seen: new Set(), dung }), { now: NOW })), [['01', []], ['03', []]])
  // reply của người không phải người chi
  assert.deepEqual(le([A, traLoi(3, 20, A, 'Mua ống 120.000đ', 1, { author: { id: '8', username: 'x' } })]), [['01', []], ['03', []]])
  // reply không ảnh / reply không có số tiền / reply nhiều số tiền
  assert.deepEqual(le([A, traLoi(3, 20, A, 'Mua ống 120.000đ', 0)]), [['01', []], ['03', []]])
  assert.deepEqual(le([A, traLoi(3, 20, A, 'chị chuyển rồi nhé')]), [['01', []], ['03', []]])
  assert.deepEqual(le([A, traLoi(3, 20, A, 'Ống 120.000đ, van 80.000đ')]), [['01', []], ['03', []]])
  // tin gốc ĐÃ có số tiền → reply là đính chứng từ như cũ
  const G = tin(1, 30, 'Mua ống 120.000đ', 1)
  const r = gom([G, traLoi(3, 20, G, 'CK 120.000đ')])
  assert.deepEqual(ids(r), [['01', []], ['03', []]]); assert.equal(quyetDinh(r.items[1], P).loai, 'reply_chung_tu')
  // tin gốc đã vào sổ (_state) hoặc ngoài lô → không thấy tin gốc
  assert.deepEqual(le([A, traLoi(3, 20, A, 'Mua ống 120.000đ')], { seen: [A.id] }), [['03', []]])
  // tin gốc quá cửa sửa 7 ngày
  const cu = tin(1, 60 * 24 * 8, 'Giúp em mục này chị nhé', 1)
  const gomHan = (msgs) => gomCum(dongCum(msgs, { seen: new Set(), dung: (m) => dungItem(m, KCHI, CHANS[KCHI], { expired: m === cu }) }), { now: NOW, payers: PAYERS })
  assert.deepEqual(ids(gomHan([cu, traLoi(3, 20, cu, 'Mua ống 120.000đ')])), [['01', []], ['03', []]])
})

test('tin gửi liền tin gốc: chỉ gộp tin CÙNG người, ≤ 5 phút liên tiếp, không ai chen, chưa có số tiền riêng', () => {
  const A = tin(1, 30, 'Giúp em mục này chị nhé', 1)
  const R = (goc) => traLoi(9, 10, goc, 'Mua ống 120.000đ')
  // cách 6 phút
  assert.deepEqual(ids(gom([A, tin(2, 24, 'Lấy hàng', 1), R(A)])), [['01', ['09']], ['02', []]])
  // người khác chen
  const chen = tin(2, 29.9, 'ok em', 0, { author: { id: '8', username: 'x' } })
  assert.deepEqual(ids(gom([A, chen, tin(3, 29.8, 'Lấy hàng', 1), R(A)])), [['01', ['09']], ['02', []], ['03', []]])
  // tin liền có số tiền riêng = khoản khác
  assert.deepEqual(ids(gom([A, tin(2, 29.9, 'Ship 30k', 1), R(A)])), [['01', ['09']], ['02', []]])
  // chuỗi liền: mỗi tin ≤ 5 phút sau tin trước
  assert.deepEqual(ids(gom([A, tin(2, 26, 'Lấy hàng', 1), tin(3, 22, '', 1), R(A)])), [['01', ['02', '03', '09']]])
})

test('2 tin xin chi liền nhau, chị Hiền reply TỪNG tin → HAI khoản (tin gốc của reply khác không bị nuốt làm tin gửi liền), mọi thứ tự reply', () => {
  const A = tin(1, 30, 'Giúp em mua ống chị nhé', 1), B = tin(2, 28, 'Giúp em mua van chị nhé', 1)
  for (const [n1, n2] of [[3, 4], [4, 3]]) { // R1 trước R2 / R2 trước R1
    const r = gom([A, B, traLoi(n1, 20, A, 'Ống 40.000đ'), traLoi(n2, 19, B, 'Van 60.000đ')])
    assert.deepEqual(r.items.map((k) => [k.id.slice(-2), quyetDinh(k, P).p?.amount]), [['01', 40000], ['02', 60000]], `${n1},${n2}`)
  }
})
test('ảnh chuyển khoản của reply luôn được giữ khi khoản gộp vượt trần 10 ảnh', () => {
  const A = tin(1, 30, '', 5), A2 = tin(2, 29.9, '', 5), C = tin(5, 29.8, 'Giúp em chị nhé')
  const [k] = gom([A, A2, C, traLoi(9, 20, C, 'Mua ống 120.000đ', 1)]).items
  assert.equal(k.images.length, 10); assert.ok(k.images.some((x) => x.name.startsWith('t9-')))
})

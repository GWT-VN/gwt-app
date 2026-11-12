// admin/bo-may/cham-cong/run.test.mjs — lượt run / nhac 00:30 với I/O giả: bù xa hỏi lại + xác nhận bằng trả lời "bù"
// (Dũng chốt 2026-10-13). I/O truyền vào run(args, io) / nhac(args, io); mặc định là hàm thật của module.
process.env.TZ = 'Asia/Ho_Chi_Minh'
import test from 'node:test'
import assert from 'node:assert/strict'
const { run, nhac } = await import('./chamcong.mjs')

const NOW = Date.parse('2026-10-12T05:00:00Z') // 12:00 VN 12/10/2026
const cfg = { roots: { official: { sheetId: 'S' } }, stateSheetId: 'ST', members: [
  { userId: 'A', name: 'An', type: 'official', tab: 'An', imageFolderId: 'F' },
  { userId: 'B', name: 'Bình', type: 'official', tab: 'Bình', imageFolderId: 'FB' }] }
const sf = (iso, k) => String((BigInt(Date.parse(iso) - 1420070400000) << 22n) + BigInt(k))
const tin = (k, iso, content, o = {}) => ({ id: sf(iso, k), authorId: 'A', content, timestamp: new Date(Date.parse(iso)).toISOString(), editedAt: null, attachments: [], replyTo: null, ...o })
const ANH = [{ id: 'a', filename: 'a.jpg', contentType: 'image/jpeg', url: 'https://cdn/a', size: 1 }]

// moi = lô sau con trỏ (lần đọc 1), ganDay = 7 ngày (lần đọc 2), mot = tin đọc riêng theo id.
function gia({ moi = [], ganDay = moi, processed = [], reps = new Map(), mot = {}, hongGanDay = false, hongMot = false, hongRep = false } = {}) {
  const tr = []; let ket
  const io = {
    loadConfig: () => structuredClone(cfg), getSheets: () => ({}), getDrive: () => ({}),
    getCursor: async () => 'CUR', setCursor: async (s, id, x) => tr.push(['setCursor', x]),
    // con trỏ 'CUR' → lô mới; 'none' → 7 ngày (run đọc sau, nhac chỉ đọc cái này)
    readChannel: (a) => { if (a !== 'none') return { messages: structuredClone(moi) }; if (hongGanDay) throw new Error('đọc kênh hỏng'); return { messages: structuredClone(ganDay) } },
    readOne: (id) => { tr.push(['readOne', id]); if (hongMot) throw new Error('GET hỏng'); return structuredClone(mot[id] ?? null) },
    getProcessed: async () => new Set(processed), loadReps: async () => { tr.push(['loadReps']); if (hongRep) throw new Error('Sheets hỏng'); return new Map(reps) },
    saveReps: async (s, id, m) => tr.push(['saveReps', [...m]]), readMemberDays: async () => new Map(),
    deleteMsg: (id) => { tr.push(['deleteMsg', id]); return true }, replyGetId: (id, text) => { tr.push(['reply', id, text]); return 'R-moi' },
    react: (id, e) => tr.push(['react', id, e]), unreact: (id, e) => tr.push(['unreact', id, e]),
    getGid: async () => 1, uploadEvidence: async (d, f, date, msgId, atts) => { tr.push(['upload', date, msgId, atts.length]); return `L:${date}` },
    upsert: async (s, sid, tab, gid, schema, rec, ev) => { tr.push(['upsert', tab, `${rec.type}@${rec.date}`, ev]); return { rowNum: 3, action: 'update' } },
    markProcessed: async (s, id, ids) => tr.push(['markProcessed', ids]),
    out: (o) => { ket = o },
  }
  return { io, tr, ket: () => ket }
}
async function voiGio(fn) { const cu = Date.now; Date.now = () => NOW; try { return await fn() } finally { Date.now = cu } }
const chayRun = (g, args = []) => voiGio(async () => { await run(args, g.io); return g })
const chayNhac = (g, args = []) => voiGio(async () => { await nhac(args, g.io); return g })
const lay = (g, k) => g.tr.filter((x) => x[0] === k).map((x) => x.slice(1))
const daDanhDau = (g) => lay(g, 'markProcessed').flatMap((x) => x[0])

const GOC = tin(1, '2026-10-11T02:00:00Z', '1/9-checkin-9h') // gửi 11/10, chấm 1/9: lệch 40 ngày
const TL = tin(2, '2026-10-11T03:00:00Z', 'bù', { replyTo: GOC.id })
const NHAC = sf('2026-10-11T17:30:00Z', 9) // id lời nhắc 00:30 của bot (bot: không bao giờ có trong lô đã lọc)
const REP = (type = 'bu-xa') => new Map([[`msg|${GOC.id}`, { repMsgId: NHAC, type, date: '11/10/2026', name: 'An' }]])
const GHI_1_9 = [['An', 'checkin@01/09/2026', 'L:01/09/2026']]

test('run: bù xa trơn → 0 ghi, ⚠️ (không ✅), failed=1, đánh dấu đã xử lý', async () => {
  const g = await chayRun(gia({ moi: [GOC] }))
  assert.deepEqual(lay(g, 'upsert'), []); assert.deepEqual(lay(g, 'react'), [[GOC.id, '⚠️']])
  assert.equal(g.ket().failed, 1); assert.deepEqual(daDanhDau(g), [GOC.id])
})
test('run xac_nhan_bu: gốc + trả lời "bù" cùng lô → ghi 1/9 MỘT lần (ghiTin: ảnh 1 lần/ngày + link), ✅ cả hai, đánh dấu cả hai, không ⚠️', async () => {
  const g = await chayRun(gia({ moi: [GOC, TL] }))
  assert.deepEqual(lay(g, 'upsert'), GHI_1_9); assert.deepEqual(lay(g, 'upload'), [['01/09/2026', GOC.id, 0]])
  assert.deepEqual(lay(g, 'react'), [[GOC.id, '✅'], [TL.id, '✅']]); assert.deepEqual(lay(g, 'unreact'), [])
  assert.deepEqual(daDanhDau(g), [GOC.id, TL.id])
})
test('run xac_nhan_bu: trả lời tới lượt sau (gốc đã xử lý, trong 7 ngày) → ghi gốc, gỡ ⚠️ + ✅ gốc, ✅ trả lời, chỉ đánh dấu trả lời', async () => {
  const g = await chayRun(gia({ moi: [TL], ganDay: [GOC, TL], processed: [GOC.id] }))
  assert.deepEqual(lay(g, 'upsert'), GHI_1_9)
  assert.deepEqual(lay(g, 'unreact'), [[GOC.id, '⚠️']]); assert.deepEqual(lay(g, 'react'), [[GOC.id, '✅'], [TL.id, '✅']])
  assert.deepEqual(daDanhDau(g), [TL.id])
})
test('I1: đọc 7 ngày hỏng → trả lời KHÔNG ✅, KHÔNG đánh dấu, 0 ghi; lượt sau đọc được → ghi (không mất xác nhận)', async () => {
  const g = await chayRun(gia({ moi: [TL], processed: [GOC.id], hongGanDay: true }))
  assert.deepEqual(lay(g, 'upsert'), []); assert.deepEqual(lay(g, 'react'), []); assert.ok(!daDanhDau(g).includes(TL.id))
  const g2 = await chayRun(gia({ moi: [], ganDay: [GOC, TL], processed: [GOC.id] })) // con trỏ đã qua: trả lời chỉ còn trong 7 ngày
  assert.deepEqual(lay(g2, 'upsert'), GHI_1_9); assert.deepEqual(daDanhDau(g2), [TL.id])
})
test('I1: trả lời vào lời nhắc ĐÃ XOÁ (replyTo = id lời nhắc) → tìm gốc qua _rep → ghi', async () => {
  const tl = { ...TL, replyTo: NHAC }
  const g = await chayRun(gia({ moi: [tl], ganDay: [GOC, tl], processed: [GOC.id], reps: REP() }))
  assert.deepEqual(lay(g, 'upsert'), GHI_1_9); assert.deepEqual(daDanhDau(g), [TL.id])
})
test('I1: đọc _rep hỏng khi tìm gốc qua lời nhắc → KHÔNG làm sập cả lượt: trả lời để nguyên, tin khác vẫn ghi', async () => {
  const tl = { ...TL, replyTo: NHAC }, thuong = tin(9, '2026-10-12T02:00:00Z', '12/10 in 8:00')
  const g = await chayRun(gia({ moi: [tl, thuong], ganDay: [GOC, tl, thuong], processed: [GOC.id], reps: REP(), hongRep: true }))
  assert.deepEqual(lay(g, 'upsert').map((x) => x[1]), ['checkin@12/10/2026']); assert.deepEqual(daDanhDau(g), [thuong.id])
})
test('I1: gốc cũ hơn lô 7 ngày → đọc riêng MỘT lần theo id → ghi; đọc riêng hỏng → trả lời để nguyên', async () => {
  const cu = tin(1, '2026-10-01T02:00:00Z', '1/9 in 9h'), tl = { ...TL, replyTo: cu.id }
  const g = await chayRun(gia({ moi: [tl], ganDay: [tl], processed: [cu.id], mot: { [cu.id]: cu } }))
  assert.deepEqual(lay(g, 'readOne'), [[cu.id]]); assert.deepEqual(lay(g, 'upsert'), GHI_1_9); assert.deepEqual(daDanhDau(g), [TL.id])
  const g2 = await chayRun(gia({ moi: [tl], ganDay: [tl], processed: [cu.id], hongMot: true }))
  assert.deepEqual(lay(g2, 'upsert'), []); assert.deepEqual(lay(g2, 'react'), []); assert.deepEqual(daDanhDau(g2), [])
})
test('M2: trả lời "bù" vào tin chấm hộ / tin không còn dòng bị giữ / tin bị --month loại → không xác nhận: 0 ghi, không ✅, không đánh dấu', async () => {
  for (const [goc, args] of [[tin(1, '2026-10-11T02:00:00Z', 'cả 2 in 1/9 8:00'), []], [tin(1, '2026-10-11T02:00:00Z', '1/9 bù in 9h'), []],
    [tin(1, '2026-10-11T02:00:00Z', '11/10 in 8:00'), []], [GOC, ['--month=10']]]) {
    const g = await chayRun(gia({ moi: [TL], ganDay: [goc, TL], processed: [goc.id] }), args)
    assert.deepEqual(lay(g, 'upsert'), [], goc.content); assert.deepEqual(lay(g, 'react'), [], goc.content); assert.deepEqual(daDanhDau(g), [], goc.content)
  }
})
test('I2: trả lời "bù check in" / "bù" + ảnh → y như tin KHÔNG trả lời (BASE): ⚠️ + nhắc syntax / img', async () => {
  for (const o of [{ content: 'bù check in' }, { content: 'bù', attachments: ANH }]) {
    const r = tin(3, '2026-10-11T04:00:00Z', '', o), a = await chayRun(gia({ moi: [{ ...r, replyTo: GOC.id }], ganDay: [GOC, { ...r, replyTo: GOC.id }], processed: [GOC.id] }))
    const b = await chayRun(gia({ moi: [r], ganDay: [GOC, r], processed: [GOC.id] }))
    assert.deepEqual(a.tr, b.tr, o.content); assert.deepEqual(a.ket(), b.ket(), o.content); assert.deepEqual(lay(a, 'react'), [[r.id, '⚠️']], o.content)
  }
})
test('conGiu (quét lại tin SỬA): còn dòng bù xa chưa xác nhận → ghi dòng hợp lệ, ⚠️ ở lại; sửa thêm "bù" → ghi cả hai + gỡ ⚠️', async () => {
  const sua = (content) => ({ ...tin(1, '2026-10-11T02:00:00Z', content), editedAt: '2026-10-11T05:00:00.000Z' })
  const g = await chayRun(gia({ moi: [], ganDay: [sua('11/10 in 8:00\n1/9 out 17:00')], processed: [GOC.id] }))
  assert.deepEqual(lay(g, 'upsert').map((x) => x[1]), ['checkin@11/10/2026']); assert.deepEqual(lay(g, 'unreact'), []); assert.deepEqual(lay(g, 'react'), [[GOC.id, '✅']])
  const g2 = await chayRun(gia({ moi: [], ganDay: [sua('11/10 in 8:00\n1/9 out 17:00 bù')], processed: [GOC.id] }))
  assert.deepEqual(lay(g2, 'upsert').map((x) => x[1]), ['checkin@11/10/2026', 'checkout@01/09/2026']); assert.deepEqual(lay(g2, 'unreact'), [[GOC.id, '⚠️']])
})
test('quét lại tin SỬA tôn trọng --only và --month/--year như vòng chính (backfill hẹp không ghi lại tin sửa của người khác / tháng khác)', async () => {
  const sua = (k, iso, content, o = {}) => tin(k, iso, content, { editedAt: '2026-10-11T05:00:00.000Z', ...o })
  const b = sua(5, '2026-10-11T02:00:00Z', '11/10 in 8:00', { authorId: 'B' }), a = sua(6, '2026-10-11T02:00:00Z', '11/10 out 17:00')
  const a9 = sua(7, '2026-10-06T01:00:00Z', '30/9 out 17:00')
  const ups = async (args) => lay(await chayRun(gia({ moi: [], ganDay: [b, a, a9] }), args), 'upsert').map((x) => `${x[0]}:${x[1]}`)
  assert.deepEqual(await ups([]), ['Bình:checkin@11/10/2026', 'An:checkout@11/10/2026', 'An:checkout@30/09/2026'])
  assert.deepEqual(await ups(['--only=A']), ['An:checkout@11/10/2026', 'An:checkout@30/09/2026'])
  assert.deepEqual(await ups(['--month=10', '--year=2026']), ['Bình:checkin@11/10/2026', 'An:checkout@11/10/2026'])
  assert.deepEqual(await ups(['--month=10', '--year=2025']), [])
  assert.deepEqual(await ups(['--month=9', '--only=B']), [])
})
test('ghiTin: tin 2 dòng cùng ngày + ảnh → upload MỘT lần cho ngày đó, 2 upsert mang link', async () => {
  const m = tin(4, '2026-10-11T10:00:00Z', '11/10 in 8:00\n11/10 out 17:00', { attachments: ANH })
  const g = await chayRun(gia({ moi: [m] }))
  assert.deepEqual(lay(g, 'upload'), [['11/10/2026', m.id, 1]])
  assert.deepEqual(lay(g, 'upsert'), [['An', 'checkin@11/10/2026', 'L:11/10/2026'], ['An', 'checkout@11/10/2026', 'L:11/10/2026']])
})

// ── nhac 00:30 ─────────────────────────────────────────────────────────────
const textNhac = (g) => lay(g, 'reply').map((x) => x[1])
test('nhac: bù xa → lời nhắc nói CHƯA ghi + hai cách sửa, _rep kiểu bu-xa', async () => {
  const g = await chayNhac(gia({ ganDay: [GOC] }))
  assert.deepEqual(lay(g, 'reply').map((x) => x[0]), [GOC.id]); assert.match(textNhac(g)[0], /nên em chưa ghi\. .*trả lời "bù" vào tin này/)
  assert.equal(textNhac(g)[0].split('\n').at(-1), '📊 [Mở bảng chấm công](<https://docs.google.com/spreadsheets/d/S/edit>)')
  assert.equal(lay(g, 'saveReps')[0][0].find(([k]) => k === `msg|${GOC.id}`)[1].type, 'bu-xa')
})
test('I1 nhac: trả lời "bù" CHƯA được run ghi (chưa xử lý) → lời nhắc bù xa GIỮ; đã xử lý (đã ghi) → xoá — kể cả trả lời vào lời nhắc', async () => {
  const g = await chayNhac(gia({ ganDay: [GOC, TL], reps: REP() }))
  assert.deepEqual(lay(g, 'deleteMsg'), []); assert.deepEqual(lay(g, 'reply'), [])
  const g2 = await chayNhac(gia({ ganDay: [GOC, TL], reps: REP(), processed: [TL.id] }))
  assert.deepEqual(lay(g2, 'deleteMsg'), [[NHAC]])
  const tl = { ...TL, replyTo: NHAC }
  const g3 = await chayNhac(gia({ ganDay: [GOC, tl], reps: REP(), processed: [TL.id] }))
  assert.deepEqual(lay(g3, 'deleteMsg'), [[NHAC]])
})
test('M1 nhac: lý do đổi (ngay-sai → bu-xa, cùng khoá msg|<id>) → xoá lời nhắc cũ, đăng lời nhắc mới đúng loại', async () => {
  const g = await chayNhac(gia({ ganDay: [GOC], reps: REP('ngay-sai') }))
  assert.deepEqual(lay(g, 'deleteMsg'), [[NHAC]]); assert.deepEqual(lay(g, 'reply').map((x) => x[0]), [GOC.id]); assert.match(textNhac(g)[0], /nên em chưa ghi/)
  assert.deepEqual(lay(g, 'saveReps')[0][0].find(([k]) => k === `msg|${GOC.id}`)[1], { repMsgId: 'R-moi', type: 'bu-xa', date: '11/10/2026', name: 'An' })
  const g2 = await chayNhac(gia({ ganDay: [GOC], reps: REP('bu-xa') })) // cùng loại → im, không đăng lại
  assert.deepEqual(lay(g2, 'deleteMsg'), []); assert.deepEqual(lay(g2, 'reply'), [])
})

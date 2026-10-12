// admin/cham-cong/mot-tin.test.mjs — chấm công từng tin: xem / ghi / nhac / chuaXuLy (+ nháp). Mọi I/O là đối tượng giả.
process.env.TZ = 'Asia/Ho_Chi_Minh' // giờ máy VN (như Mac mini) — "12/10" không thành tương lai
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
process.env.HOME = mkdtempSync(join(tmpdir(), 'h-'))
process.env.DISCORD_BOT_TOKEN ||= 'gia' // adapter thật báo thiếu token trước khi fetch (final M5)
const KENH = '1500000000000000000', AN = '11', LA = '99'
process.env.ATTENDANCE_CHANNEL_ID = KENH // kenh mặc định đọc env lúc gọi
const { taoChamCong, phuThuocChamCongThat, next00h30VN } = await import('./mot-tin.mjs')
const { quyetDinhTin, duongAnhTam, ganLinkNgay, ngayDaCo, schemaFor } = await import('../bo-may/cham-cong/chamcong.mjs')
const { KHOA_GHI } = await import('../chung/khoa.mjs')
const cfg = { roots: { official: { sheetId: 'S' } }, stateSheetId: 'ST', members: [{ userId: AN, name: 'An', type: 'official', tab: 'An', imageFolderId: 'F' }] }
const tin = (content, o = {}) => ({ id: '1600000000000000005', channel_id: KENH, timestamp: '2026-10-12T01:15:00+00:00', content,
  author: { id: AN, username: 'an' }, attachments: [{ url: 'https://x/a.jpg', filename: 'a.jpg', content_type: 'image/jpeg', size: 9 }], ...o })
const NOW = () => Date.parse('2026-10-12T05:00:00Z') // ghim "bây giờ" — test không hỏng sau tháng 10/2026
function moi(m, { processed = [], che_do = 'that', reps = new Map(), lanCan = [], hong = {}, kenh, ganDay = [], coDong = false, linkKq = 'dien', repId = '777', bayGio = NOW } = {}) {
  const goi = [], doc = [], anh = []
  const ghi = (ten) => async (...a) => {
    goi.push([ten, ...a]); if (hong[ten]) throw new Error(`${ten} hỏng`)
    return ten === 'reply' ? repId : ten === 'getGid' ? 1 : ten === 'ganLink' ? linkKq : undefined
  }
  const discord = { layTin: async (...a) => { doc.push(['layTin', ...a]); return m }, lanCan: async () => lanCan,
    layGanDay: async (...a) => { doc.push(['layGanDay', ...a]); if (ganDay instanceof Error) throw ganDay; return ganDay },
    react: ghi('react'), reply: ghi('reply') }
  const so = { getProcessed: async (...a) => { doc.push(['getProcessed', ...a]); return new Set(processed) }, loadReps: async () => reps,
    markProcessed: ghi('markProcessed'), getGid: ghi('getGid'), upsert: ghi('upsert'),
    sortSheet: ghi('sortSheet'), recomputeSummary: ghi('recomputeSummary'), appendRep: ghi('appendRep'), dongBoNguoi: ghi('dongBoNguoi'), setCursor: ghi('setCursor'),
    ngayDaCo: async (...a) => { doc.push(['ngayDaCo', ...a]); return coDong }, ganLink: ghi('ganLink') }
  const drive = { luuAnh: async (...a) => { anh.push(a); return 'https://drive/d' } }
  return { goi, doc, anh, c: taoChamCong({ discord, so, drive, cfg, che_do, now: typeof bayGio === 'function' ? bayGio : () => bayGio, ...(kenh !== undefined && { kenh }) }) }
}
const ten = (t) => t.goi.map((g) => g[0])
const ID = '1600000000000000005'

// ── Ca trong brief (giữ nguyên) ──────────────────────────────────────────────
test('đúng cú pháp → upsert, ✅, markProcessed, sắp + tổng ĐÚNG 1 tab, đồng bộ 1 người; KHÔNG dời con trỏ', async () => {
  const t = moi(tin('12/10 - check in - 8:12')); assert.equal((await t.c.xem(KENH, '1600000000000000005')).ket_qua, 'ghi')
  await t.c.ghi(KENH, '1600000000000000005')
  assert.deepEqual(ten(t).filter((x) => x !== 'getGid'), ['upsert', 'react', 'markProcessed', 'sortSheet', 'recomputeSummary', 'dongBoNguoi'])
  assert.ok(!ten(t).includes('setCursor')); assert.equal(t.goi.find((g) => g[0] === 'sortSheet')[3], 'An')
})
test('chấm hộ → nhac kiểu cham-ho; ngày tương lai → ngay-sai; người ngoài danh sách → im; đã xử lý → da_xu_ly', async () => {
  assert.equal((await moi(tin('in 2kt 12/10 8:00')).c.xem(KENH, '1600000000000000005')).kieu, 'cham-ho')
  assert.equal((await moi(tin('15/10 - check in - 8:12')).c.xem(KENH, '1600000000000000005')).kieu, 'ngay-sai')
  assert.equal((await moi(tin('12/10 - check in - 8:12', { author: { id: LA } })).c.xem(KENH, '1600000000000000005')).ket_qua, 'im')
  assert.equal((await moi(tin('12/10 - check in - 8:12'), { processed: ['1600000000000000005'] }).c.xem(KENH, '1600000000000000005')).ket_qua, 'da_xu_ly')
})
test('nhac: ⚠️ → reply lời Claude → append _rep khoá msg|<id> đúng kiểu, ngày gửi, tên', async () => {
  const t = moi(tin('check in 8h12')); await t.c.nhac(KENH, '1600000000000000005', 'Gõ thêm ngày nhé, vd "12/10 - check in - 8:12".')
  assert.deepEqual(ten(t), ['react', 'reply', 'appendRep'])
  const [, , dong] = t.goi[2]; assert.equal(dong[0], 'msg|1600000000000000005'); assert.equal(dong[2], 'syntax'); assert.equal(dong[4], 'An')
})
test('chế độ nháp: không gọi gì có ghi', async () => {
  const t = moi(tin('12/10 - check in - 8:12'), { che_do: 'nhap' }); assert.match(await t.c.ghi(KENH, '1600000000000000005'), /sẽ ghi/)
  assert.deepEqual(ten(t), [])
})

// ── xem / ghi ───────────────────────────────────────────────────────────────
test('xem ghi: bản dự kiến tên/ngày/vào-ra/giờ; tin bot hoặc không ảnh không từ in/out → im', async () => {
  const x = await moi(tin('12/10 - check in - 8:12\n12/10 - check out - 17:30')).c.xem(KENH, ID)
  assert.deepEqual(x.du_kien, { ten: 'An', ban_ghi: [{ loai: 'vào', ngay: '12/10/2026', gio: '8:12' }, { loai: 'ra', ngay: '12/10/2026', gio: '17:30' }] })
  assert.equal((await moi(tin('12/10 - check in - 8:12', { author: { id: AN, bot: true } })).c.xem(KENH, ID)).ket_qua, 'im')
  assert.equal((await moi(tin('chào cả nhà', { attachments: [] })).c.xem(KENH, ID)).ket_qua, 'im')
})
test('ghi: thứ tự đủ, upsert đúng sheet/tab/bản ghi + link ảnh, markProcessed CHỈ tin này, đồng bộ tháng của bản ghi', async () => {
  const t = moi(tin('12/10 - check out - 17:30')); const kq = await t.c.ghi(KENH, ID)
  assert.match(kq, /^đã ghi: An · ra 12\/10\/2026 17:30/); assert.doesNotMatch(kq, /lưu ý/)
  const up = t.goi.find((g) => g[0] === 'upsert')
  assert.deepEqual([up[2], up[3], up[4], up[6].type, up[6].time, up[7]], ['S', 'An', 1, 'checkout', '17:30', 'https://drive/d'])
  assert.equal(typeof up[6].postMs, 'number')
  assert.deepEqual(t.goi.find((g) => g[0] === 'markProcessed').slice(2), ['ST', [ID]])
  assert.deepEqual(t.goi.find((g) => g[0] === 'dongBoNguoi').slice(1), [cfg.members[0], [{ m: 10, y: 2026 }]])
  assert.deepEqual(t.anh[0].slice(1), ['12/10/2026', ID, [{ url: 'https://x/a.jpg', filename: 'a.jpg', name: `${ID}-0.jpg` }]])
})
test('ghi: mượn ảnh gửi RỜI cùng người cùng ngày gửi (lanCan); người khác / ngày khác không mượn', async () => {
  const anhTin = (id, o) => tin('', { id, ...o })
  const t = moi(tin('12/10 - check in - 8:12', { attachments: [] }), { lanCan: [
    anhTin('1600000000000000004'),                                              // cùng người, cùng ngày → mượn
    anhTin('1600000000000000003', { author: { id: LA } }),                      // người khác
    anhTin('1600000000000000002', { timestamp: '2026-10-11T01:00:00+00:00' }),  // gửi ngày khác
  ] })
  await t.c.ghi(KENH, ID)
  assert.deepEqual(t.anh[0][3], [{ url: 'https://x/a.jpg', filename: 'a.jpg', name: '1600000000000000004-0.jpg' }])
})
test('ghi: tin có cả dòng ngày tương lai → vẫn ghi dòng hợp lệ + thả thêm ⚠️ (như lượt 00:30)', async () => {
  const t = moi(tin('12/10 - check in - 8:12\n15/10 - check out - 17:00')); const kq = await t.c.ghi(KENH, ID)
  assert.deepEqual(ten(t).filter((x) => x !== 'getGid'), ['upsert', 'react', 'react', 'markProcessed', 'sortSheet', 'recomputeSummary', 'dongBoNguoi'])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'react').map((g) => g[3]), ['✅', '⚠️']); assert.match(kq, /ngay-sai/)
})
test('ghi trên tin bộ máy báo nhac → từ chối, không ghi gì', async () => {
  const t = moi(tin('check in 8h12')); await assert.rejects(t.c.ghi(KENH, ID), /bộ máy báo "nhac"/); assert.equal(t.goi.length, 0)
})
test('ghi: lượt 00:30 đã xử lý tin trước khi lấy được khoá → da_xu_ly, không upsert (đọc lại processed TRONG khoá)', async () => {
  const t = moi(tin('12/10 - check in - 8:12'), { processed: [ID] })
  assert.match(await t.c.ghi(KENH, ID), /^da_xu_ly/); assert.equal(t.goi.length, 0)
})
test('ghi chờ khoá chung KHOA_GHI', async () => {
  mkdirSync(KHOA_GHI, { recursive: true }); let mo = false
  setTimeout(() => { mo = true; rmdirSync(KHOA_GHI) }, 300)
  const t = moi(tin('12/10 - check in - 8:12')); await t.c.ghi(KENH, ID)
  assert.equal(mo, true); assert.ok(ten(t).includes('upsert'))
})
test('ghi: lỗi SAU upsert (react/sắp/tổng/Supabase) → không ném, trả "đã ghi … — lưu ý:"; upsert đầu lỗi → ném', async () => {
  const t = moi(tin('12/10 - check in - 8:12'), { hong: { react: 1, sortSheet: 1, dongBoNguoi: 1 } })
  const kq = await t.c.ghi(KENH, ID)
  assert.match(kq, /^đã ghi: .* — lưu ý: react ✅ lỗi: react hỏng; sắp tab lỗi: sortSheet hỏng; đồng bộ Supabase lỗi: dongBoNguoi hỏng$/)
  assert.ok(ten(t).includes('markProcessed') && ten(t).includes('recomputeSummary'))
  const t2 = moi(tin('12/10 - check in - 8:12'), { hong: { upsert: 1 } })
  await assert.rejects(t2.c.ghi(KENH, ID), /upsert hỏng/); assert.deepEqual(ten(t2).filter((x) => x !== 'getGid'), ['upsert'])
})
test('ghi: Drive lỗi → vẫn ghi giờ, link trống + lưu ý (như lượt 00:30)', async () => {
  const t = moi(tin('12/10 - check in - 8:12')); t.c = taoChamCong({ discord: { layTin: async () => tin('12/10 - check in - 8:12'), lanCan: async () => [],
    react: async () => {}, reply: async () => '' }, so: { getProcessed: async () => new Set(), getGid: async () => 1, upsert: async (...a) => t.goi.push(['upsert', ...a]),
    markProcessed: async () => {}, sortSheet: async () => {}, recomputeSummary: async () => {}, dongBoNguoi: async () => {} },
  drive: { luuAnh: async () => { throw new Error('drive 500') } }, cfg, che_do: 'that', now: NOW })
  assert.match(await t.c.ghi(KENH, ID), /lưu ý: lưu ảnh 12\/10\/2026 lỗi, link trống: drive 500/); assert.equal(t.goi[0][7], '')
})

// ── nhac ────────────────────────────────────────────────────────────────────
test('nhac: lời nhắn có tên người gửi như lượt 00:30, CHỈ ping tác giả; ngày _rep = ngày gửi; id rep lưu cột B', async () => {
  const t = moi(tin('check in 8h12')); assert.match(await t.c.nhac(KENH, ID, 'An ơi, gõ thêm ngày nhé.'), /^đã nhắc/)
  const [, ch, id, text, opts] = t.goi[1]
  assert.deepEqual([ch, id, text, opts], [KENH, ID, 'An ơi, gõ thêm ngày nhé.', { mentions: [AN] }]) // không lặp "An ơi, An ơi"
  assert.deepEqual(t.goi[2].slice(1), ['ST', [`msg|${ID}`, '777', 'syntax', '12/10/2026', 'An']])
  const t2 = moi(tin('check in 8h12')); await t2.c.nhac(KENH, ID, 'gõ thêm ngày nhé.')
  assert.equal(t2.goi[1][3], 'An ơi, gõ thêm ngày nhé.')
})
test('nhac: kiểu _rep theo luật lệnh nhac 00:30 — chấm hộ → syntax, ngày tương lai → ngay-sai, ảnh kèm chữ không cú pháp → img', async () => {
  for (const [noi, kieu] of [['in 2kt 12/10 8:00', 'syntax'], ['15/10 - check in - 8:12', 'ngay-sai'], ['ảnh sáng nay', 'img']]) {
    const t = moi(tin(noi)); await t.c.nhac(KENH, ID, 'x'); assert.equal(t.goi[2][2][2], kieu, noi)
  }
})
test('nhac: lời nhắn rỗng / quá 1500 ký tự → từ chối, không ghi gì', async () => {
  const t = moi(tin('check in 8h12'))
  await assert.rejects(t.c.nhac(KENH, ID, ''), /thiếu lời nhắn/)
  await assert.rejects(t.c.nhac(KENH, ID, 'x'.repeat(1501)), /quá 1500/)
  assert.equal(t.goi.length, 0)
})
test('nhac: _rep đã có msg|<id> → "đã nhắc rồi", không ghi gì', async () => {
  const t = moi(tin('check in 8h12'), { reps: new Map([[`msg|${ID}`, { repMsgId: '5' }]]) })
  assert.match(await t.c.nhac(KENH, ID, 'x'), /^đã nhắc rồi/); assert.equal(t.goi.length, 0)
})
test('nhac trên tin bộ máy báo ghi / da_xu_ly → từ chối, không ghi gì', async () => {
  const t = moi(tin('12/10 - check in - 8:12')); await assert.rejects(t.c.nhac(KENH, ID, 'x'), /bộ máy báo "ghi"/)
  const t2 = moi(tin('check in 8h12'), { processed: [ID] }); await assert.rejects(t2.c.nhac(KENH, ID, 'x'), /da_xu_ly/)
  assert.equal(t.goi.length + t2.goi.length, 0)
})
test('nhac: reply được mà _rep lỗi → không ném (ném là Claude nhắc lại), có lưu ý', async () => {
  const t = moi(tin('check in 8h12'), { hong: { appendRep: 1 } })
  assert.match(await t.c.nhac(KENH, ID, 'x'), /^đã nhắc .* — lưu ý: ghi _rep lỗi: appendRep hỏng/)
})
test('nháp: nhac → "sẽ nhắc", ghi → tóm tắt tên/ngày/vào-ra/giờ; 0 lần ghi, không lưu ảnh', async () => {
  const t = moi(tin('check in 8h12'), { che_do: 'nhap' })
  assert.equal(await t.c.nhac(KENH, ID, 'gõ thêm ngày nhé.'), 'sẽ nhắc: An ơi, gõ thêm ngày nhé.')
  const t2 = moi(tin('12/10 - check in - 8:12'), { che_do: 'nhap' })
  assert.equal(await t2.c.ghi(KENH, ID), `sẽ ghi: An · vào 12/10/2026 8:12 (tin ${ID})`)
  assert.equal(t.goi.length + t2.goi.length + t.anh.length + t2.anh.length, 0)
  // che_do mặc định = nháp
  const c3 = taoChamCong({ discord: { layTin: async () => tin('12/10 - check in - 8:12') }, // không react/reply/upsert nào để gọi
    so: { getProcessed: async () => new Set() }, drive: {}, cfg, now: NOW })
  assert.match(await c3.ghi(KENH, ID), /^sẽ ghi/)
})

// ── Đầu vào không tin được (chat_id / msgId từ Claude) ──────────────────────
test('id không phải snowflake → từ chối TRƯỚC khi gọi Discord', async () => {
  const t = moi(tin('12/10 - check in - 8:12'))
  for (const [c, id] of [[KENH, '../../999/messages/1600000000000000009'], [KENH, '123'], ['../' + KENH, ID]])
    for (const f of ['xem', 'ghi']) await assert.rejects(t.c[f](c, id), /id Discord/)
  await assert.rejects(t.c.nhac(KENH, '1/../2', 'x'), /id Discord/)
  assert.equal(t.doc.length + t.goi.length, 0)
})
test('chat_id không phải kênh chấm công → từ chối, không đọc', async () => {
  const t = moi(tin('12/10 - check in - 8:12'))
  for (const f of ['xem', 'ghi']) await assert.rejects(t.c[f]('1524362634768547851', ID), /không phải kênh chấm công/)
  await assert.rejects(t.c.nhac('1524362634768547851', ID, 'x'), /không phải kênh chấm công/)
  assert.equal(t.doc.length + t.goi.length, 0)
})
test('tin trả về thuộc kênh khác / id khác → từ chối, không ghi', async () => {
  const t = moi(tin('12/10 - check in - 8:12', { channel_id: '1524362634768547851' }))
  await assert.rejects(t.c.ghi(KENH, ID), /không thuộc kênh/)
  const t2 = moi(tin('12/10 - check in - 8:12', { id: '1600000000000000009' }))
  await assert.rejects(t2.c.ghi(KENH, ID), /không thuộc kênh/)
  const t3 = moi(null); await assert.rejects(t3.c.xem(KENH, ID), /không thấy tin/)
  assert.equal(t.goi.length + t2.goi.length, 0)
})
test('thiếu kenh và ATTENDANCE_CHANNEL_ID → mọi lệnh ném TRƯỚC mọi I/O; có env thì đọc lúc gọi', async () => {
  const cu = process.env.ATTENDANCE_CHANNEL_ID
  delete process.env.ATTENDANCE_CHANNEL_ID
  try {
    const t = moi(tin('12/10 - check in - 8:12'))
    for (const [f, ...a] of [['xem', KENH, ID], ['ghi', KENH, ID], ['nhac', KENH, ID, 'x'], ['chuaXuLy']])
      await assert.rejects(t.c[f](...a), /ATTENDANCE_CHANNEL_ID/, f)
    assert.equal(t.doc.length + t.goi.length, 0)
    process.env.ATTENDANCE_CHANNEL_ID = KENH // tạo xong mới có env → vẫn dùng được (không đóng băng lúc tạo)
    assert.equal((await t.c.xem(KENH, ID)).ket_qua, 'ghi')
  } finally { process.env.ATTENDANCE_CHANNEL_ID = cu }
  const t2 = moi(tin('12/10 - check in - 8:12', { channel_id: '1524362634768547851' }), { kenh: '1524362634768547851' }) // kenh truyền thẳng
  assert.equal((await t2.c.xem('1524362634768547851', ID)).ket_qua, 'ghi')
})

// ── chuaXuLy ─────────────────────────────────────────────────────────────────
test('chuaXuLy: bỏ bot/ghim/người ngoài danh sách/đã xử lý/đã nhắc/ngoài cửa sổ lượt nhac 00:30 kế tiếp/không phải tin chấm công; cũ → mới', async () => {
  const m = (id, o = {}) => tin('12/10 - check in - 8:12', { id, ...o })
  const t = moi(null, { processed: ['1600000000000000002'], reps: new Map([['msg|1600000000000000003', {}]]), ganDay: [
    m('1600000000000000009'), m('1600000000000000001', { author: { id: '9', bot: true } }), m('1600000000000000002'), m('1600000000000000003'),
    m('1600000000000000004', { pinned: true }), m('1600000000000000005', { timestamp: '2026-10-08T17:29:59.999+00:00' }), // 1ms ngoài cửa sổ lượt 00:30 kế tiếp
    m('1600000000000000006', { content: 'chào', attachments: [] }), m('1600000000000000007', { timestamp: '2026-10-08T17:30:00+00:00' }), // đúng mép: (00:30 13/10 VN) − 4×24h
    m('1600000000000000008', { author: { id: LA } }), // người ngoài members.json — run không bao giờ xử lý
  ] })
  assert.deepEqual(await t.c.chuaXuLy(), { ds: [{ chat_id: KENH, message_id: '1600000000000000007' }, { chat_id: KENH, message_id: '1600000000000000009' }], loi: [] })
  assert.deepEqual(t.doc.find((d) => d[0] === 'layGanDay'), ['layGanDay', KENH, 100])
})
test('chuaXuLy: đọc kênh hỏng → { ds: [], loi: [tên kênh] }', async () => {
  assert.deepEqual(await moi(null, { ganDay: new Error('500') }).c.chuaXuLy(), { ds: [], loi: ['chấm-công-in-out'] })
})

// ── quyetDinhTin thuần ──────────────────────────────────────────────────────
test('quyetDinhTin: không đổi đầu vào (đóng băng sâu), gọi lại cho cùng kết quả', () => {
  const dong = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(dong) } return o }
  const byId = new Map(cfg.members.map((x) => [x.userId, x]))
  for (const content of ['12/10 - check in - 8:12\n15/10 - out - 17:00', 'in 2kt 12/10 8:00', 'check in 8h12', '', '1/9 - in - 8:00']) {
    const m = dong({ id: ID, authorId: AN, content, timestamp: '2026-10-12T01:15:00+00:00', attachments: [{ url: 'u', filename: 'a.jpg' }] })
    const ctx = { cfg: dong(structuredClone(cfg)), byId, processed: new Set() }
    const a = quyetDinhTin(m, ctx); assert.deepEqual(quyetDinhTin(m, ctx), a)
  }
})

// ── Adapter thật (không mạng) ───────────────────────────────────────────────
test('phuThuocChamCongThat: đủ hàm thật, cfg = members.json, không gọi mạng', () => {
  const d = phuThuocChamCongThat()
  // Danh sách tên lấy từ CHÍNH mã nguồn mot-tin.mjs (so.x / drive.x / discord.x) → thêm lệnh gọi mới mà quên adapter là đỏ.
  const nguon = readFileSync(new URL('./mot-tin.mjs', import.meta.url), 'utf8')
  for (const nhom of ['so', 'drive', 'discord']) {
    const ten = [...new Set([...nguon.matchAll(new RegExp(`(?<![\\w/.])${nhom}\\.(\\w+)`, 'g'))].map((x) => x[1]))].filter((f) => f !== 'sheets') // sheets = getter mở client Google
    assert.ok(ten.length >= (nhom === 'so' ? 11 : 1), `${nhom}: ${ten}`)
    for (const f of ten) assert.equal(typeof d[nhom][f], 'function', `${nhom}.${f}`)
  }
  assert.ok(Object.getOwnPropertyDescriptor(d.so, 'sheets')?.get); assert.ok(d.cfg.stateSheetId && Array.isArray(d.cfg.members))
})
test('discord.lanCan: ±50 tin quanh tin đó bằng before/after, chặn id lạ', async () => {
  const { lanCan } = phuThuocChamCongThat().discord
  const cu = globalThis.fetch, urls = []
  try {
    globalThis.fetch = async (u) => { urls.push(String(u)); return new Response(JSON.stringify([{ id: String(u).includes('before') ? '1' : '2' }]), { status: 200 }) }
    assert.deepEqual((await lanCan(KENH, ID)).map((x) => x.id).sort(), ['1', '2'])
    await assert.rejects(lanCan(KENH, '../1'), /id Discord/)
  } finally { globalThis.fetch = cu }
  assert.deepEqual(urls.sort(), [`https://discord.com/api/v10/channels/${KENH}/messages?limit=50&after=${ID}`,
    `https://discord.com/api/v10/channels/${KENH}/messages?limit=50&before=${ID}`])
})
test('ảnh tạm của drive.luuAnh nằm dưới ROOT bộ máy dù cwd ở đâu', () => {
  const cu = process.cwd(); const ROOT = fileURLToPath(new URL('../bo-may/', import.meta.url)).replace(/\/$/, '')
  try { process.chdir(tmpdir()); assert.equal(duongAnhTam('1-0.jpg'), join(ROOT, 'tmp', 'chamcong', '1-0.jpg')) } finally { process.chdir(cu) }
})

// ── Fix round 1: ảnh gửi SAU khi ngày đã có dòng (I1/I2), reply hỏng (M1), cửa sổ nhắc (M3) ─────────
const anh = (content = '', o = {}) => tin(content, { id: '1600000000000000007', timestamp: '2026-10-12T01:40:00+00:00', ...o })
test('chữ đã ghi rồi ảnh tới sau (chỉ ảnh / ảnh kèm chữ không cú pháp), ngày đã có dòng → gan_anh: lưu ảnh đúng folder ngày, điền link, ✅, đã xử lý, KHÔNG reply', async () => {
  for (const noi of ['', 'ảnh sáng nay']) {
    const t = moi(anh(noi), { coDong: true })
    assert.deepEqual(await t.c.xem(KENH, '1600000000000000007'), { ket_qua: 'gan_anh', ten: 'An', ngay: '12/10/2026', so_anh: 1 })
    assert.deepEqual(t.doc.find((d) => d[0] === 'ngayDaCo').slice(1), [cfg.members[0], '12/10/2026'])
    const kq = await t.c.ghi(KENH, '1600000000000000007')
    assert.equal(kq, 'đã gắn ảnh: An · 1 ảnh → ngày 12/10/2026 (tin 1600000000000000007)')
    assert.deepEqual(t.anh[0].slice(1), ['12/10/2026', '1600000000000000007', [{ url: 'https://x/a.jpg', filename: 'a.jpg', name: '1600000000000000007-0.jpg' }]])
    assert.deepEqual(ten(t), ['ganLink', 'react', 'markProcessed'])
    assert.deepEqual(t.goi[0].slice(1), [cfg.members[0], '12/10/2026', 'https://drive/d'])
    assert.deepEqual(t.goi[1].slice(1), [KENH, '1600000000000000007', '✅']); assert.deepEqual(t.goi[2].slice(2), ['ST', ['1600000000000000007']])
    await assert.rejects(moi(anh(noi), { coDong: true }).c.nhac(KENH, '1600000000000000007', 'x'), /bộ máy báo "gan_anh"/)
  }
})
test('ảnh tới khi ngày CHƯA có dòng → như cũ: kèm chữ không cú pháp = nhac img, chỉ ảnh = im', async () => {
  const x = await moi(anh('ảnh sáng nay')).c.xem(KENH, '1600000000000000007'); assert.deepEqual([x.ket_qua, x.kieu], ['nhac', 'img'])
  assert.equal((await moi(anh('')).c.xem(KENH, '1600000000000000007')).ket_qua, 'im')
  const t = moi(anh('ảnh sáng nay')); await t.c.nhac(KENH, '1600000000000000007', 'x'); assert.equal(t.goi[2][2][2], 'img')
})
test('gan_anh: ô link đã có link khác → không ghi đè, báo lưu ý; nháp → "sẽ gắn ảnh", 0 lần ghi', async () => {
  const t = moi(anh(''), { coDong: true, linkKq: 'giu-link-cu' })
  assert.match(await t.c.ghi(KENH, '1600000000000000007'), /— lưu ý: ảnh đã lưu vào thư mục, ô link đã có$/)
  const t2 = moi(anh(''), { coDong: true, che_do: 'nhap' })
  assert.equal(await t2.c.ghi(KENH, '1600000000000000007'), 'sẽ gắn ảnh: An · 1 ảnh → ngày 12/10/2026 (tin 1600000000000000007)')
  assert.equal(t2.goi.length + t2.anh.length, 0)
})
test('ganLinkNgay (bộ máy): ô link trống → điền như upsert; cùng link → thôi; link khác → GIỮ, không ghi đè; ngày không có dòng → không ghi', async () => {
  const sc = schemaFor('official'), mem = cfg.members[0]
  const luoi = (link) => { const r = Array(sc.ncol).fill(''); r[0] = '12/10/2026'; r[1] = '8:12'; r[sc.linkCol0] = link; return [['Tháng 10'], sc.headers, r] }
  const giaSheets = (grid, ghiLai) => ({ spreadsheets: { values: { get: async () => ({ data: { values: grid } }) },
    get: async () => ({ data: { sheets: [{ properties: { title: 'An', sheetId: 42 } }] } }), batchUpdate: async (p) => { ghiLai.push(p) } } })
  const L = 'https://drive.google.com/drive/folders/X'
  let g = []; assert.equal(await ganLinkNgay(giaSheets(luoi(''), g), cfg, mem, '12/10/2026', L), 'dien')
  const cell = g[0].requestBody.requests[0].updateCells
  assert.equal(cell.rows[0].values[0].userEnteredValue.stringValue, L); assert.deepEqual([cell.range.sheetId, cell.range.startRowIndex, cell.range.startColumnIndex], [42, 2, sc.linkCol0])
  g = []; assert.equal(await ganLinkNgay(giaSheets(luoi(L), g), cfg, mem, '12/10/2026', L), 'da-co'); assert.equal(g.length, 0)
  g = []; assert.equal(await ganLinkNgay(giaSheets(luoi('https://khac'), g), cfg, mem, '12/10/2026', L), 'giu-link-cu'); assert.equal(g.length, 0)
  g = []; assert.equal(await ganLinkNgay(giaSheets(luoi(''), g), cfg, mem, '11/10/2026', L), 'khong-co-dong'); assert.equal(g.length, 0)
  assert.equal(await ngayDaCo(giaSheets(luoi(''), []), cfg, mem, '12/10/2026'), true)
  assert.equal(await ngayDaCo(giaSheets(luoi(''), []), cfg, mem, '11/10/2026'), false)
})
test('nhac: Discord không trả id tin nhắc / reply ném → KHÔNG ghi _rep, báo lỗi để thử lại', async () => {
  const t = moi(tin('check in 8h12'), { repId: '' })
  await assert.rejects(t.c.nhac(KENH, ID, 'x'), /chưa nhắc được/); assert.ok(!ten(t).includes('appendRep'))
  const t2 = moi(tin('check in 8h12'), { hong: { reply: 1 } })
  await assert.rejects(t2.c.nhac(KENH, ID, 'x'), /reply hỏng/); assert.ok(!ten(t2).includes('appendRep'))
})
test('nhac: chỉ khi lượt nhac 00:30 KẾ TIẾP còn thấy tin (≥ 00:30 VN kế tiếp − 4×24h; mép tính vào), ngoài → từ chối, không ghi', async () => {
  // NOW = 12/10 12:00 VN → 00:30 kế tiếp = 13/10 00:30 VN (2026-10-12T17:30Z) → mép 2026-10-08T17:30Z
  const t = moi(tin('check in 8h12', { timestamp: '2026-10-08T17:30:00+00:00' })); assert.match(await t.c.nhac(KENH, ID, 'x'), /^đã nhắc/)
  const t2 = moi(tin('check in 8h12', { timestamp: '2026-10-08T17:29:59.999+00:00' }))
  await assert.rejects(t2.c.nhac(KENH, ID, 'x'), /ngoài cửa sổ 4 ngày/); assert.equal(t2.goi.length, 0)
  // Ca reviewer: gửi 07/10 10:00 VN, nhắc 11/10 09:00 VN (mới 95h) → lượt 12/10 00:30 chỉ thấy tin từ 08/10 00:30 VN → từ chối
  const t3 = moi(tin('check in 8h12', { timestamp: '2026-10-07T03:00:00+00:00' }), { bayGio: Date.parse('2026-10-11T02:00:00Z') })
  await assert.rejects(t3.c.nhac(KENH, ID, 'x'), /ngoài cửa sổ/); assert.equal(t3.goi.length, 0)
})
test('next00h30VN: đúng 00:30 VN → chính nó; 1ms sau → 00:30 hôm sau; giữa ngày → 00:30 đêm nay; cửa sổ lúc đúng 00:30', async () => {
  const L = Date.parse('2026-10-11T17:30:00Z') // 12/10 00:30 VN
  assert.equal(next00h30VN(L), L); assert.equal(next00h30VN(L + 1), L + 86400000); assert.equal(next00h30VN(L - 1), L)
  assert.equal(next00h30VN(Date.parse('2026-10-11T02:00:00Z')), L) // 11/10 09:00 VN
  assert.equal(next00h30VN(Date.parse('2026-10-11T17:00:00Z')), L) // 12/10 00:00 VN
  // now đúng 00:30: cửa sổ = lượt đang chạy (L − 4×24h = 08/10 00:30 VN)
  const okT = moi(tin('check in 8h12', { timestamp: '2026-10-07T17:30:00Z' }), { bayGio: L }); assert.match(await okT.c.nhac(KENH, ID, 'x'), /^đã nhắc/)
  const ngoai = moi(tin('check in 8h12', { timestamp: '2026-10-07T17:29:59.999Z' }), { bayGio: L }); await assert.rejects(ngoai.c.nhac(KENH, ID, 'x'), /ngoài cửa sổ/)
})

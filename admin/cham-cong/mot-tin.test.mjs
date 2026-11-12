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
const { taoChamCong, phuThuocChamCongThat, next00h30VN, nhanRaNguoi } = await import('./mot-tin.mjs')
const { quyetDinhTin, duongAnhTam, ganLinkNgay, ngayDaCo, schemaFor } = await import('../bo-may/cham-cong/chamcong.mjs')
const { KHOA_GHI } = await import('../chung/khoa.mjs')
const cfg = { roots: { official: { sheetId: 'S' } }, stateSheetId: 'ST', members: [{ userId: AN, name: 'An', type: 'official', tab: 'An', imageFolderId: 'F' }] }
const tin = (content, o = {}) => ({ id: '1600000000000000005', channel_id: KENH, timestamp: '2026-10-12T01:15:00+00:00', content,
  author: { id: AN, username: 'an' }, attachments: [{ url: 'https://x/a.jpg', filename: 'a.jpg', content_type: 'image/jpeg', size: 9 }], ...o })
const NOW = () => Date.parse('2026-10-12T05:00:00Z') // ghim "bây giờ" — test không hỏng sau tháng 10/2026
function moi(m, { processed = [], che_do = 'that', reps = new Map(), lanCan = [], hong = {}, kenh, ganDay = [], coDong = false, linkKq = 'dien', repId = '777', bayGio = NOW,
  gio = {}, cfgX = cfg, taiAnh, thuNho, hongLan = {}, tins = {} } = {}) {
  const goi = [], doc = [], anh = [], dem = {}
  const ghi = (ten) => async (...a) => {
    goi.push([ten, ...a]); dem[ten] = (dem[ten] ?? 0) + 1
    if (hong[ten] || hongLan[ten] === dem[ten]) throw new Error(`${ten} hỏng`)
    return ten === 'reply' ? repId : ten === 'getGid' ? 1 : ten === 'ganLink' ? linkKq : undefined
  }
  const discord = { layTin: async (...a) => { doc.push(['layTin', ...a]); return a[1] in tins ? tins[a[1]] : m }, lanCan: async () => lanCan, // tins: tin khác theo id (tin gốc / lời nhắc)
    layGanDay: async (...a) => { doc.push(['layGanDay', ...a]); if (ganDay instanceof Error) throw ganDay; return ganDay },
    react: ghi('react'), unreact: ghi('unreact'), reply: ghi('reply') }
  const so = { getProcessed: async (...a) => { doc.push(['getProcessed', ...a]); return new Set(processed) }, loadReps: async () => reps,
    markProcessed: ghi('markProcessed'), getGid: ghi('getGid'), upsert: ghi('upsert'),
    sortSheet: ghi('sortSheet'), recomputeSummary: ghi('recomputeSummary'), appendRep: ghi('appendRep'), dongBoNguoi: ghi('dongBoNguoi'), setCursor: ghi('setCursor'),
    ngayDaCo: async (...a) => { doc.push(['ngayDaCo', ...a]); return coDong }, ganLink: ghi('ganLink'),
    gioNgay: async (mem, ngay) => { doc.push(['gioNgay', mem.tab, ngay]); return gio[`${mem.tab}|${ngay}`] } }
  // như uploadEvidence thật: người chưa có thư mục ảnh → link rỗng
  const drive = { luuAnh: async (...a) => { anh.push(a); return a[0]?.imageFolderId ? 'https://drive/d' : '' } }
  return { goi, doc, anh, c: taoChamCong({ discord, so, drive, cfg: cfgX, che_do, now: typeof bayGio === 'function' ? bayGio : () => bayGio, ...(kenh !== undefined && { kenh }),
    nhatKy: ghi('nhatKy'), ...(taiAnh && { taiAnh }), ...(thuNho && { thuNho }) }) }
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
  const t = moi(tin('12/10 - check in - 8:12'), { che_do: 'nhap' }); assert.equal((await t.c.ghi(KENH, '1600000000000000005')).nhap.viec, 'ghi_cong')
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
  assert.deepEqual([ch, id, text, opts], [KENH, ID, 'An ơi, gõ thêm ngày nhé.\n📊 [Mở bảng chấm công](<https://docs.google.com/spreadsheets/d/S/edit>)', { mentions: [AN] }]) // không lặp "An ơi, An ơi"
  assert.deepEqual(t.goi[2].slice(1), ['ST', [`msg|${ID}`, '777', 'syntax', '12/10/2026', 'An']])
  const t2 = moi(tin('check in 8h12')); await t2.c.nhac(KENH, ID, 'gõ thêm ngày nhé.')
  assert.equal(t2.goi[1][3], 'An ơi, gõ thêm ngày nhé.\n📊 [Mở bảng chấm công](<https://docs.google.com/spreadsheets/d/S/edit>)')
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
  assert.deepEqual(await t.c.nhac(KENH, ID, 'gõ thêm ngày nhé.'), { nhap: { viec: 'nhac', loi_nhac: 'An ơi, gõ thêm ngày nhé.', tin: { kenh: 'chấm-công-in-out', tac_gia: 'an', luc: '2026-10-12T01:15:00+00:00', so_anh: 1, chu: 'check in 8h12', ten: { [AN]: 'an' } } } })
  const t2 = moi(tin('12/10 - check in - 8:12'), { che_do: 'nhap' })
  assert.deepEqual(await t2.c.ghi(KENH, ID), { nhap: { viec: 'ghi_cong', ban_ghi: [{ ten: 'An', loai: 'checkin', gio: '8:12', ngay: '12/10/2026' }], tin: { kenh: 'chấm-công-in-out', tac_gia: 'an', luc: '2026-10-12T01:15:00+00:00', so_anh: 1, chu: '12/10 - check in - 8:12', ten: { [AN]: 'an' } } } })
  assert.equal(t.goi.length + t2.goi.length + t.anh.length + t2.anh.length, 0)
  // che_do mặc định = nháp
  const c3 = taoChamCong({ discord: { layTin: async () => tin('12/10 - check in - 8:12') }, // không react/reply/upsert nào để gọi
    so: { getProcessed: async () => new Set() }, drive: {}, cfg, now: NOW })
  assert.equal((await c3.ghi(KENH, ID)).nhap.viec, 'ghi_cong')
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
  const n = (await t2.c.ghi(KENH, '1600000000000000007')).nhap
  assert.deepEqual({ ...n, tin: undefined }, { viec: 'gan_anh', ten: 'An', so_anh: 1, ngay: '12/10/2026', tin: undefined }); assert.equal(n.tin.kenh, 'chấm-công-in-out')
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

// ── Bắp đọc tin gõ nhầm (brief 2026-10-12-cham-cong-doc-tin): chữ trước, ảnh sau; tin thường; chấm hộ có tên ──────
const VAO9 = { loai: 'in', ngay: '12/10', gio: '9:00' }
const DOC_XONG = ['upsert', 'react', 'markProcessed', 'appendRep', 'nhatKy', 'sortSheet', 'recomputeSummary', 'dongBoNguoi']
test('Bắp đọc "12/10 check bình 9h" (bộ máy: nhac img) → ghi vào 9:00 12/10 qua đúng chuỗi bộ máy, ✅ như tin thường, KHÔNG trả lời, _rep chặn lượt 00:30', async () => {
  const t = moi(tin('12/10 check bình 9h'))
  const x = await t.c.xem(KENH, ID); assert.deepEqual([x.ket_qua, x.kieu, x.chu], ['nhac', 'img', '12/10 check bình 9h']) // chữ để Claude đọc lại
  const kq = await t.c.ghi(KENH, ID, { doc: VAO9 })
  assert.equal(kq, 'đã ghi (Bắp đọc): check-in 9:00 ngày 12/10')
  assert.deepEqual(ten(t).filter((x) => x !== 'getGid'), DOC_XONG)
  const up = t.goi.find((g) => g[0] === 'upsert')
  assert.deepEqual([up[2], up[3], up[6].type, up[6].date, up[6].time, up[6].month, up[6].year, up[7]], ['S', 'An', 'checkin', '12/10/2026', '9:00', 10, 2026, 'https://drive/d'])
  assert.equal(up[6].postMs, Number((BigInt(ID) >> 22n) + 1420070400000n)) // như quyetDinhTin gắn cho bản ghi thường
  assert.deepEqual(t.goi.find((g) => g[0] === 'appendRep').slice(1), ['ST', [`msg|${ID}`, '', 'img', '12/10/2026', 'An']])
  assert.deepEqual(t.goi.find((g) => g[0] === 'nhatKy')[1], { tool: 'ghi_tin_cham_cong', pha: 'bap-doc', chat_id: KENH, message_id: ID,
    doc: [{ nguoi: 'An', loai: 'in', ngay: '12/10/2026', gio: '9:00', da_co: false }] })
})
test('Bắp đọc "6/10 check ib bình 9h" gửi 06/10 → ghi vào 9:00 06/10', async () => {
  const t = moi(tin('6/10 check ib bình 9h', { timestamp: '2026-10-06T01:15:00+00:00' }), { bayGio: Date.parse('2026-10-06T05:00:00Z') })
  assert.match(await t.c.ghi(KENH, ID, { doc: { loai: 'in', ngay: '6/10', gio: '9:00' } }), /^đã ghi \(Bắp đọc\): check-in 9:00 ngày 6\/10$/)
  assert.deepEqual(t.goi.find((g) => g[0] === 'upsert')[6].date, '06/10/2026')
})
test('doc chỉ nhận khi bộ máy báo nhac syntax / img / cham-ho: tin đúng cú pháp, ngày tương lai, đã xử lý → từ chối, không ghi', async () => {
  for (const [noi, o] of [['12/10 - check in - 9:00', {}], ['15/10 check bình 9h - check in', {}], ['12/10 check bình 9h', { processed: [ID] }]]) {
    const t = moi(tin(noi), o)
    await assert.rejects(t.c.ghi(KENH, ID, { doc: VAO9 }), /không được đọc/, noi); assert.equal(t.goi.length, 0, noi)
  }
})
test('doc: ngày / giờ phải có trong chữ (9h ↔ 9:00, 8h35, 9g, 12.10, 12-10, số 0 đầu); không có → từ chối, không ghi', async () => {
  for (const [noi, d, re] of [['12/10 check bình 9h', { ...VAO9, ngay: '13/10' }, /ngày 13\/10 không có trong chữ/],
    ['12/10 check bình 9h', { ...VAO9, gio: '10:00' }, /giờ 10:00 không có trong chữ/], ['12/10 check bình 9h', { ...VAO9, gio: '9:30' }, /giờ 9:30/],
    ['check bình 9h', VAO9, /ngày 12\/10 không có trong chữ/], ['12/10 check bình', VAO9, /giờ 9:00 không có trong chữ/],
    ['12/10 check bình 9h', { ...VAO9, ngay: '12/10/2025' }, /năm/], ['12/10 check bình 9h', { ...VAO9, gio: '25:00' }, /giờ/],
    // chữ số của NGÀY không phải giờ (ca thật "6/10: check out bình 18h" 2026-10-07): "10:" của "12/10:" không chứng cho 10:00
    ['12/10: check bình 9h', { ...VAO9, gio: '10:00' }, /giờ 10:00 không có trong chữ/], ['12-10 : check bình 9h', { ...VAO9, gio: '10:00' }, /giờ 10:00 không có trong chữ/],
    ['12.10: check bình 9h', { ...VAO9, gio: '10:00' }, /giờ 10:00 không có trong chữ/]]) {
    const t = moi(tin(noi)); await assert.rejects(t.c.ghi(KENH, ID, { doc: d }), re, `${noi} ${JSON.stringify(d)}`); assert.equal(t.goi.length, 0)
  }
  for (const [noi, d] of [['12.10 chek bình 8h35', { ...VAO9, gio: '8:35' }], ['12-10 chek bình 9g', VAO9], ['12/10/2026 chek bình 09:00', { ...VAO9, ngay: '12/10/2026' }],
    ['ngày 12/10 vào ca lúc 9 h', { ...VAO9, ngay: '12/10' }], ['12/10 chek 18h', { loai: 'out', ngay: '12/10', gio: '18:00' }], ['12/10: chek bình 9h', VAO9], ['12-10-chek bình 9h', VAO9]]) {
    const t = moi(tin(noi)); assert.match(await t.c.ghi(KENH, ID, { doc: d }), /^đã ghi \(Bắp đọc\)/, noi)
  }
})
test('doc: cắt ngày KHÔNG ăn vào khoảng giờ — "8:30-17:30" giữ 8:30 / 17:30, không đẻ ra 8:00; "9-10h" đọc như ngày 9/10 → từ chối cả hai giờ', async () => {
  for (const d of [{ ...VAO9, gio: '8:30' }, { loai: 'out', ngay: '12/10', gio: '17:30' }]) {
    const t = moi(tin('12/10 8:30-17:30')); assert.match(await t.c.ghi(KENH, ID, { doc: d }), /^đã ghi \(Bắp đọc\)/, JSON.stringify(d))
  }
  for (const [noi, d] of [['12/10 8:30-17:30', { ...VAO9, gio: '8:00' }], ['12/10 8h30-17h30', { ...VAO9, gio: '8:00' }],
    ['12/10 check bình 9-10h', VAO9], ['12/10 check bình 9-10h', { ...VAO9, gio: '10:00' }], ['check bình12/10: 9h', { ...VAO9, gio: '10:00' }],
    ['ngày:12/10: check bình 9h', { ...VAO9, gio: '10:00' }], ['bình;12/10: check 9h', { ...VAO9, gio: '10:00' }]]) {
    const t = moi(tin(noi)); await assert.rejects(t.c.ghi(KENH, ID, { doc: d }), /không có trong chữ/, `${noi} ${JSON.stringify(d)}`); assert.equal(t.goi.length, 0)
  }
})
test('doc: bù xa hơn ngưỡng bù-xa của bộ máy (7 ngày) → từ chối (để luật bu-xa của bộ máy lo)', async () => {
  const t = moi(tin('1/10 check bình 9h')); await assert.rejects(t.c.ghi(KENH, ID, { doc: { ...VAO9, ngay: '1/10' } }), /bù xa/); assert.equal(t.goi.length, 0)
  const t2 = moi(tin('5/10 check bình 9h')); assert.match(await t2.c.ghi(KENH, ID, { doc: { ...VAO9, ngay: '5/10' } }), /^đã ghi/) // đúng 7 ngày: bộ máy vẫn ghi thường
})
test('doc: ngày đó đã có giờ vào → từ chối, không ghi đè; có giờ ra thì vẫn ghi giờ vào', async () => {
  const t = moi(tin('12/10 check bình 9h'), { gio: { 'An|12/10/2026': { inT: '8:00', outT: '' } } })
  await assert.rejects(t.c.ghi(KENH, ID, { doc: VAO9 }), /đã có giờ vào ngày 12\/10\/2026/); assert.equal(t.goi.length, 0)
  const t2 = moi(tin('12/10 check bình 9h'), { gio: { 'An|12/10/2026': { inT: '', outT: '17:00' } } })
  assert.match(await t2.c.ghi(KENH, ID, { doc: VAO9 }), /^đã ghi/)
})
test('doc nháp: 0 lần ghi, trả bản nháp Bắp đọc (bản ghi + tin gốc)', async () => {
  const t = moi(tin('12/10 check bình 9h'), { che_do: 'nhap' })
  assert.deepEqual(await t.c.ghi(KENH, ID, { doc: VAO9 }), { nhap: { viec: 'ghi_cong', bap_doc: true,
    ban_ghi: [{ ten: 'An', loai: 'checkin', gio: '9:00', ngay: '12/10/2026' }], tin: { kenh: 'chấm-công-in-out', tac_gia: 'an', luc: '2026-10-12T01:15:00+00:00', so_anh: 1, chu: '12/10 check bình 9h', ten: { [AN]: 'an' } } } })
  assert.deepEqual(t.goi, []); assert.deepEqual(t.anh, [])
})
test('doc: bước phụ sau khi ghi hỏng (react / _rep / nhật ký) → không ném, "lưu ý"', async () => {
  const t = moi(tin('12/10 check bình 9h'), { hong: { react: 1, appendRep: 1, nhatKy: 1 } })
  assert.match(await t.c.ghi(KENH, ID, { doc: VAO9 }), /^đã ghi \(Bắp đọc\): check-in 9:00 ngày 12\/10 — lưu ý: react ✅ lỗi: react hỏng; ghi _rep lỗi: appendRep hỏng; nhật ký lỗi: nhatKy hỏng$/)
  assert.ok(ten(t).includes('markProcessed'))
})
test('doc: _rep đã có khoá msg|<id> (đã nhắc trước) → giữ dòng cũ, không thêm dòng rỗng', async () => {
  const t = moi(tin('12/10 check bình 9h'), { reps: new Map([[`msg|${ID}`, { repMsgId: '555' }]]) })
  await t.c.ghi(KENH, ID, { doc: VAO9 }); assert.ok(!ten(t).includes('appendRep'))
})
test('doc và tin_thuong cùng lúc / doc sai dạng → từ chối, không đọc Discord', async () => {
  const t = moi(tin('12/10 check bình 9h'))
  await assert.rejects(t.c.ghi(KENH, ID, { doc: VAO9, tin_thuong: true }), /một trong/)
  for (const d of [{ ...VAO9, loai: 'vao' }, { ...VAO9, ngay: '12-10' }, { ...VAO9, gio: '9h' }, []])
    await assert.rejects(t.c.ghi(KENH, ID, { doc: d }), /doc/, JSON.stringify(d))
  assert.equal(t.doc.length + t.goi.length, 0)
})

// Tin thường (không phải chấm công) → chỉ ghi dấu: đã xử lý (lượt run 00:30 bỏ qua) + _rep msg|<id> (lượt nhac 00:30 coi là đã nhắc).
test('tin_thuong: nhac img/syntax → _rep rỗng + đã xử lý, KHÔNG react, KHÔNG trả lời; nháp → bản nháp bo_qua kèm chữ gốc', async () => {
  const noi = 'Anh nay có việc riêng, đến muộn khoảng 1h'
  const t = moi(tin(noi)); assert.equal((await t.c.xem(KENH, ID)).kieu, 'img')
  assert.equal(await t.c.ghi(KENH, ID, { tin_thuong: true }), `đã bỏ qua (tin thường): tin ${ID}`)
  assert.deepEqual(ten(t), ['appendRep', 'markProcessed', 'nhatKy'])
  assert.deepEqual(t.goi[0].slice(1), ['ST', [`msg|${ID}`, '', 'img', '12/10/2026', 'An']])
  assert.deepEqual(t.goi[1].slice(2), ['ST', [ID]])
  const t2 = moi(tin('in ra giấy giúp anh', { attachments: [] })); assert.equal((await t2.c.xem(KENH, ID)).kieu, 'syntax')
  await t2.c.ghi(KENH, ID, { tin_thuong: true }); assert.equal(t2.goi[0][2][2], 'syntax')
  const t3 = moi(tin(noi), { che_do: 'nhap' })
  assert.deepEqual(await t3.c.ghi(KENH, ID, { tin_thuong: true }), { nhap: { viec: 'bo_qua', tin: { kenh: 'chấm-công-in-out', tac_gia: 'an', luc: '2026-10-12T01:15:00+00:00', so_anh: 1, chu: noi, ten: { [AN]: 'an' } } } }); assert.deepEqual(t3.goi, [])
})
test('tin_thuong: chỉ cho nhac syntax / img / cham-ho — ngày tương lai, tin ghi được, bù xa → từ chối, không ghi', async () => {
  for (const noi of ['15/10 - check in - 8:12', '12/10 - check in - 8:12', '1/10 - check in - 8:12']) {
    const t = moi(tin(noi)); await assert.rejects(t.c.ghi(KENH, ID, { tin_thuong: true }), /không được đọc/, noi); assert.equal(t.goi.length, 0, noi)
  }
})
test('tin_thuong: tin chấm hộ là chuyện thường ("Linh và Bình nghỉ") → _rep rỗng kiểu syntax (như 00:30 cho chấm hộ) + đã xử lý, im lặng', async () => {
  const t = moi(tin('Linh và Bình nghỉ'), { cfgX: cfgHo() }); assert.equal((await t.c.xem(KENH, ID)).kieu, 'cham-ho')
  assert.equal(await t.c.ghi(KENH, ID, { tin_thuong: true }), `đã bỏ qua (tin thường): tin ${ID}`)
  assert.deepEqual(ten(t), ['appendRep', 'markProcessed', 'nhatKy']); assert.equal(t.goi[0][2][2], 'syntax')
})
test('tin_thuong: _rep đã có khoá → chỉ đánh dấu đã xử lý (gọi lại sau lỗi giữa chừng an toàn)', async () => {
  const t = moi(tin('ảnh đi chơi'), { reps: new Map([[`msg|${ID}`, { repMsgId: '' }]]) })
  await t.c.ghi(KENH, ID, { tin_thuong: true }); assert.deepEqual(ten(t), ['markProcessed', 'nhatKy'])
})

// Chấm hộ có tên (2 kỹ thuật ở văn phòng khác): mỗi người phải nhận ra được trong chữ (tên bỏ dấu, bỏ Anh/Chị/Em) hoặc nhóm `nhom` khai trong members.json.
const BINH = { name: 'Anh Bình', type: 'official', tab: 'Anh Bình', imageFolderId: 'FB' }
const LINH = { userId: '22', name: 'Anh Linh', type: 'official', tab: 'Anh Linh', imageFolderId: 'FL' }
const NHU = { userId: '33', name: 'Anh Như', type: 'official', tab: 'Anh Như', imageFolderId: 'FN' }
const cfgHo = (nhom) => ({ ...cfg, members: [...cfg.members, BINH, LINH, NHU, { name: 'Khách', type: 'khac', tab: 'K' }], ...(nhom && { nhom }) })
const VAO8 = (nguoi) => ({ nguoi, loai: 'in', ngay: '12/10', gio: '8:00' })
const HO = '2kt anh linh + anh bình in 12/10 8h'
test('chấm hộ có tên: "2kt anh linh + anh bình in 12/10 8h" → ghi vào 8:00 cho từng người (tab + thư mục ảnh của người đó), ✅, không trả lời', async () => {
  const t = moi(tin(HO), { cfgX: cfgHo() }); assert.equal((await t.c.xem(KENH, ID)).kieu, 'cham-ho')
  assert.equal(await t.c.ghi(KENH, ID, { doc: [VAO8('Anh Linh'), VAO8('anh binh')] }), 'đã ghi (Bắp đọc): check-in 8:00 ngày 12/10 cho Anh Linh, Anh Bình')
  assert.deepEqual(t.goi.filter((g) => g[0] === 'upsert').map((g) => [g[3], g[6].type, g[6].date, g[6].time]), [['Anh Linh', 'checkin', '12/10/2026', '8:00'], ['Anh Bình', 'checkin', '12/10/2026', '8:00']])
  assert.deepEqual(t.anh.map((a) => [a[0].imageFolderId, a[1], a[2], a[3].map((x) => x.name)]), [['FL', '12/10/2026', ID, [`${ID}-0.jpg`]], ['FB', '12/10/2026', ID, [`${ID}-0.jpg`]]])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'sortSheet').map((g) => g[3]), ['Anh Linh', 'Anh Bình'])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'dongBoNguoi').map((g) => g[1].tab), ['Anh Linh', 'Anh Bình'])
  assert.ok(!ten(t).includes('reply'))
  assert.deepEqual(t.goi.find((g) => g[0] === 'appendRep')[2], [`msg|${ID}`, '', 'syntax', '12/10/2026', 'An'])
  assert.equal(t.goi.filter((g) => g[0] === 'react').length, 1)
})
test('chấm hộ: tên không có trong chữ / người không có trong danh sách / không phải nhân sự / không nêu ai → từ chối, không ghi', async () => {
  for (const [d, re] of [[[VAO8('Anh Linh'), VAO8('Anh Như')], /không thấy Anh Như trong chữ/], [[VAO8('Anh Tuấn')], /Anh Tuấn không có trong danh sách chấm công/],
    [[VAO8('Khách')], /Khách không có trong danh sách chấm công/], [[{ loai: 'in', ngay: '12/10', gio: '8:00' }], /chấm hộ phải nêu tên/],
    [[VAO8('Anh Linh'), VAO8('Anh Linh')], /trùng/]]) {
    const t = moi(tin(HO), { cfgX: cfgHo() })
    await assert.rejects(t.c.ghi(KENH, ID, { doc: d }), re, JSON.stringify(d)); assert.equal(t.goi.length, 0)
  }
})
test('chấm hộ: nhóm "kt" chỉ dùng khi members.json khai `nhom`, và chỉ cho người trong nhóm', async () => {
  const d = [VAO8('Anh Bình'), VAO8('Anh Linh')]
  await assert.rejects(moi(tin('in 2kt 12/10 8:00'), { cfgX: cfgHo() }).c.ghi(KENH, ID, { doc: d }), /không thấy Anh Bình trong chữ/)
  const t = moi(tin('in 2kt 12/10 8:00'), { cfgX: cfgHo({ kt: ['Anh Bình', 'Anh Linh'] }) })
  assert.match(await t.c.ghi(KENH, ID, { doc: d }), /cho Anh Bình, Anh Linh$/)
  await assert.rejects(moi(tin('in 2kt 12/10 8:00'), { cfgX: cfgHo({ kt: ['Anh Bình', 'Anh Linh'] }) }).c.ghi(KENH, ID, { doc: [VAO8('Anh Như')] }), /không thấy Anh Như trong chữ/)
  // "2 kt" có cách cũng nhận; "kt" trơn hay "10 kt" của ngày "12/10 kt" thì không (M5)
  assert.match(await moi(tin('in 2 kt 12/10 8:00'), { cfgX: cfgHo({ kt: ['Anh Bình', 'Anh Linh'] }) }).c.ghi(KENH, ID, { doc: d }), /^đã ghi/)
  for (const chu of ['12/10 kt lại giờ 8h giúp', 'in kt 12/10 8:00', 'kte 2kte 12/10']) assert.equal(nhanRaNguoi(chu, BINH, { kt: ['Anh Bình'] }), false, chu)
})
test('chấm hộ: ngày đó người kia đã có giờ vào → từ chối cả tin, không ghi ai', async () => {
  const t = moi(tin(HO), { cfgX: cfgHo(), gio: { 'Anh Bình|12/10/2026': { inT: '7:55', outT: '' } } })
  await assert.rejects(t.c.ghi(KENH, ID, { doc: [VAO8('Anh Linh'), VAO8('Anh Bình')] }), /Anh Bình đã có giờ vào ngày 12\/10\/2026/); assert.equal(t.goi.length, 0)
})
test('members.json THẬT: nhóm kt = Anh Bình + Anh Linh → "in 2kt 12/10 8:00" đọc được cho hai người (nháp, 0 lần ghi)', async () => {
  const that = phuThuocChamCongThat().cfg
  assert.deepEqual(that.nhom?.kt, ['Anh Bình', 'Anh Linh'])
  const tac = that.members.find((x) => x.tab === 'Anh Như')
  const t = moi(tin('in 2kt 12/10 8:00', { author: { id: tac.userId } }), { cfgX: that, che_do: 'nhap' })
  const n = (await t.c.ghi(KENH, ID, { doc: [VAO8('Anh Bình'), VAO8('Anh Linh')] })).nhap
  assert.equal(n.bap_doc, true); assert.equal(n.tin.chu, 'in 2kt 12/10 8:00')
  assert.deepEqual(n.ban_ghi, ['Anh Bình', 'Anh Linh'].map((ten) => ({ ten, loai: 'checkin', gio: '8:00', ngay: '12/10/2026' })))
  assert.deepEqual(t.goi, [])
})

// xem_anh: chỉ đọc; cùng rào id/kênh/tin; ảnh jpeg/png/gif/webp ≤ 4,5 MB, tối đa 4, từ CDN Discord.
const CDN = 'https://cdn.discordapp.com/attachments/1/2/'
const tep = (filename, content_type, size = 9, url = CDN + filename) => ({ url, filename, content_type, size })
test('anh: id lạ / sai kênh → từ chối TRƯỚC khi đọc Discord hay tải ảnh', async () => {
  const tai = []; const t = moi(tin('x'), { taiAnh: async (u) => { tai.push(u) } })
  await assert.rejects(t.c.anh(KENH, '123'), /id Discord/); await assert.rejects(t.c.anh('1524362634768547851', ID), /không phải kênh chấm công/)
  assert.equal(t.doc.length + tai.length, 0)
  const t2 = moi(tin('x', { channel_id: '1524362634768547851' }), { taiAnh: async (u) => { tai.push(u) } })
  await assert.rejects(t2.c.anh(KENH, ID), /không thuộc kênh/); assert.equal(tai.length, 0)
})
const RES = (chu, o) => new Response(typeof chu === 'string' ? new TextEncoder().encode(chu) : chu, o)
test('anh: trả chữ + ảnh base64 (mimeType); bỏ không phải ảnh, ngoài CDN Discord, quá 4 ảnh; tải với redirect manual + hẹn giờ; không ghi gì', async () => {
  const tai = []
  const taiAnh = async (u) => { tai.push(u); return RES(`anh:${u.split('/').pop()}`) }
  const atts = [tep('a.jpg', 'image/jpeg'), tep('b.pdf', 'application/pdf'), tep('d.png', 'image/png', 9, 'https://evil.example/d.png'),
    tep('e.webp', 'image/webp'), tep('f.heic', 'image/heic'), tep('g.gif', 'image/gif'), tep('h.png', ''), tep('i.jpg', 'image/jpeg')]
  const t = moi(tin('12/10 check bình 9h', { attachments: atts }), { taiAnh })
  const r = await t.c.anh(KENH, ID)
  assert.equal(r.chu, '12/10 check bình 9h')
  assert.deepEqual(r.anh.map((x) => [x.mimeType, Buffer.from(x.data, 'base64').toString()]),
    [['image/jpeg', 'anh:a.jpg'], ['image/webp', 'anh:e.webp'], ['image/gif', 'anh:g.gif'], ['image/png', 'anh:h.png']])
  assert.equal(tai.length, 4); assert.deepEqual(t.goi, [])
  // pdf bị bộ lọc ảnh của bộ máy (pickImageAttachments) bỏ từ trước; còn lại: ngoài CDN, heic, ảnh thứ 5
  assert.deepEqual(r.bo_qua, ['d.png: không phải link Discord', 'f.heic: không phải ảnh xem được', 'i.jpg: quá 4 ảnh'])
})
test('anh: > 3,5 MB (base64 vượt 5 MB của API) — jpeg/png thu nhỏ rồi đo lại; webp/gif bỏ; thu nhỏ lỗi / vẫn lớn → bỏ; size khai nhỏ mà tải về lớn vẫn đo', async () => {
  const LON = Math.round(3.6 * 1024 * 1024)
  const taiAnh = async () => RES(new Uint8Array(LON))
  const thu = []
  const thuNho = async (buf, mime) => { thu.push([buf.length, mime]); if (mime === 'image/png') throw new Error('sips 1'); return Buffer.from('nho') }
  const t = moi(tin('x', { attachments: [tep('a.jpg', 'image/jpeg'), tep('b.webp', 'image/webp'), tep('c.png', 'image/png')] }), { taiAnh, thuNho })
  const r = await t.c.anh(KENH, ID)
  assert.deepEqual(r.anh.map((x) => [x.mimeType, Buffer.from(x.data, 'base64').toString()]), [['image/jpeg', 'nho']])
  assert.deepEqual(thu, [[LON, 'image/jpeg'], [LON, 'image/png']]) // metadata size = 9 nhưng đo theo byte thật
  assert.deepEqual(r.bo_qua, ['b.webp: quá 3,5 MB', 'c.png: thu nhỏ lỗi: sips 1'])
  const t2 = moi(tin('x', { attachments: [tep('a.jpg', 'image/jpeg')] }), { taiAnh, thuNho: async (b) => b })
  assert.deepEqual((await t2.c.anh(KENH, ID)).bo_qua, ['a.jpg: quá 3,5 MB sau thu nhỏ'])
})
test('anh: tải lỗi (HTTP 500 / redirect / ném) → bỏ ảnh đó, không ném; thân không đáy → dừng đọc ở trần 25 MB', async () => {
  let keo = 0
  const vo = new ReadableStream({ pull(c) { keo++; c.enqueue(new Uint8Array(1024 * 1024)) } })
  const taiAnh = async (u) => (u.endsWith('a.jpg') ? RES('x', { status: 500 }) : u.endsWith('b.jpg') ? RES('', { status: 302 })
    : u.endsWith('c.jpg') ? Promise.reject(new Error('The operation was aborted due to timeout')) : RES(vo))
  const t = moi(tin('x', { attachments: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'].map((f) => tep(f, 'image/jpeg')) }), { taiAnh })
  const r = await t.c.anh(KENH, ID)
  assert.deepEqual(r.anh, [])
  assert.deepEqual(r.bo_qua, ['a.jpg: tải lỗi 500', 'b.jpg: tải lỗi 302', 'c.jpg: tải lỗi: The operation was aborted due to timeout', 'd.jpg: quá 25 MB'])
  assert.ok(keo <= 30, `đọc ${keo} MB`)
})
test('anh: taiAnh thật — redirect manual + AbortSignal hẹn giờ', async () => {
  const goc = globalThis.fetch; let tuyChon
  globalThis.fetch = async (u, o) => { tuyChon = o; return RES('anh') }
  try {
    const t = moi(tin('x', { attachments: [tep('a.jpg', 'image/jpeg')] }))
    await t.c.anh(KENH, ID)
  } finally { globalThis.fetch = goc }
  assert.equal(tuyChon.redirect, 'manual'); assert.ok(tuyChon.signal instanceof AbortSignal)
})

// Tên trùng từ thường (TU_KHONG_LAM_TEN của bộ máy: nhu, minh, thu, chi, dung…) → phải có danh xưng đi kèm ("anh như") hoặc nhóm.
test('nhanRaNguoi: người KHÁC tác giả luôn phải có danh xưng + tên (anh/chị/em/a./c., danh xưng so trên chữ CÓ dấu) hoặc nhóm', () => {
  const nhan = (chu, mem, nhom) => nhanRaNguoi(chu, mem, nhom)
  assert.equal(nhan('check in như mọi ngày 8h', NHU), false)
  assert.equal(nhan('in anh như 12/10 8:00', NHU), true)
  assert.equal(nhan('IN ANH NHU 12/10 8:00', NHU), true)
  assert.equal(nhan('in 2kt 12/10 8:00', NHU, { kt: ['Anh Như'] }), true)
  assert.equal(nhan('12/10 check bình 9h', BINH), false)              // M6: tên trơn không đủ
  assert.equal(nhan('mọi thứ bình thường, đến 8h', BINH), false)
  assert.equal(nhan('12/10 ảnh như hôm qua 8h', NHU), false)          // M4: "ảnh" không phải "anh"
  assert.equal(nhan('12/10 check anh bình 9h', BINH), true)
  assert.equal(nhan('12/10 check anh binh 9h', BINH), true)           // tên không dấu vẫn nhận
  for (const chu of ['a.bình in 8h', 'a. bình in 8h', 'A. Bình in 8h']) assert.equal(nhan(chu, BINH), true, chu)
  assert.equal(nhan('chị hiền vào 8h', { name: 'Chị Hiền', tab: 'Chị Hiền' }), true)
  assert.equal(nhan('c.hiền vào 8h', { name: 'Chị Hiền', tab: 'Chị Hiền' }), true)
  assert.equal(nhan('em minh ánh 8h', { name: 'Minh Ánh', tab: 'Minh Ánh' }), true)
  assert.equal(nhan('minh ánh 8h', { name: 'Minh Ánh', tab: 'Minh Ánh' }), false)
})
test('chấm hộ tên trùng từ thường: doc cho Anh Như trên "như mọi ngày" → từ chối; trên "anh như" → ghi', async () => {
  const d = [{ nguoi: 'Anh Như', loai: 'in', ngay: '12/10', gio: '8:00' }]
  const t = moi(tin('như mọi ngày 12/10 8h'), { cfgX: cfgHo() }); assert.equal((await t.c.xem(KENH, ID)).kieu, 'img')
  await assert.rejects(t.c.ghi(KENH, ID, { doc: d }), /không thấy Anh Như trong chữ/); assert.equal(t.goi.length, 0)
  const t2 = moi(tin('anh như vào 12/10 8h'), { cfgX: cfgHo() })
  assert.equal(await t2.c.ghi(KENH, ID, { doc: d }), 'đã ghi (Bắp đọc): check-in 8:00 ngày 12/10 cho Anh Như')
})

// ── Fix round 2 ─────────────────────────────────────────────────────────────
test('I1: gan_anh mà chữ có ngày + giờ (gõ nhầm, vd "12/10 check ou 17h") → xem trả chu; doc được nhận: ghi giờ ra + ảnh vào thư mục ngày; không doc → gan_anh như cũ', async () => {
  const t = moi(tin('12/10 check ou 17h'), { coDong: true })
  assert.deepEqual(await t.c.xem(KENH, ID), { ket_qua: 'gan_anh', ten: 'An', ngay: '12/10/2026', so_anh: 1, chu: '12/10 check ou 17h' })
  assert.equal(await t.c.ghi(KENH, ID, { doc: { loai: 'out', ngay: '12/10', gio: '17:00' } }), 'đã ghi (Bắp đọc): check-out 17:00 ngày 12/10 · gắn 1 ảnh → ngày 12/10/2026')
  // ảnh theo ĐÚNG đường gan_anh (lưu thư mục ngày gửi, rồi ganLink: trống → điền, khác → giữ) — upsert KHÔNG đụng ô link (N1/N2)
  assert.deepEqual(ten(t).filter((x) => x !== 'getGid'), ['upsert', 'react', 'markProcessed', 'ganLink', 'appendRep', 'nhatKy', 'sortSheet', 'recomputeSummary', 'dongBoNguoi'])
  const up = t.goi.find((g) => g[0] === 'upsert'); assert.deepEqual([up[6].type, up[6].time, up[7]], ['checkout', '17:00', ''])
  assert.deepEqual(t.goi.find((g) => g[0] === 'ganLink').slice(1), [cfg.members[0], '12/10/2026', 'https://drive/d'])
  assert.deepEqual(t.anh.map((a) => [a[0].imageFolderId, a[1], a[2], a[3].map((x) => x.name)]), [['F', '12/10/2026', ID, [`${ID}-0.jpg`]]])
  assert.deepEqual(t.goi.find((g) => g[0] === 'appendRep')[2], [`msg|${ID}`, '', 'img', '12/10/2026', 'An'])
  // không doc → gan_anh y như cũ
  const t2 = moi(tin('12/10 check ou 17h'), { coDong: true }); assert.match(await t2.c.ghi(KENH, ID), /^đã gắn ảnh/); assert.ok(!ten(t2).includes('upsert'))
  // chữ không có ngày + giờ → không trả chu, doc bị từ chối
  const t3 = moi(tin('ảnh tối nay'), { coDong: true }); assert.equal((await t3.c.xem(KENH, ID)).chu, undefined)
  await assert.rejects(t3.c.ghi(KENH, ID, { doc: { loai: 'out', ngay: '12/10', gio: '17:00' } }), /không được đọc/)
  await assert.rejects(moi(tin('12/10 check ou 17h'), { coDong: true }).c.ghi(KENH, ID, { tin_thuong: true }), /không được đọc/)
})
test('I2: chấm hộ ghi hỏng ở người thứ 2 → gọi lại chỉ ghi người thứ 2 (người 1 đã có ĐÚNG giờ đó = xong); giờ KHÁC vẫn từ chối', async () => {
  const d = [VAO8('Anh Linh'), VAO8('Anh Bình')]
  const t = moi(tin(HO), { cfgX: cfgHo(), hongLan: { upsert: 2 } })
  assert.match(await t.c.ghi(KENH, ID, { doc: d }), /^đã ghi một phần \(Bắp đọc\).*ghi lỗi \(1\/2/); assert.ok(!ten(t).includes('markProcessed'))
  const t2 = moi(tin(HO), { cfgX: cfgHo(), gio: { 'Anh Linh|12/10/2026': { inT: '08:00', outT: '' } } })
  assert.equal(await t2.c.ghi(KENH, ID, { doc: d }), 'đã ghi (Bắp đọc): check-in 8:00 ngày 12/10 cho Anh Linh, Anh Bình (đã có sẵn: check-in 8:00 ngày 12/10 cho Anh Linh)')
  assert.deepEqual(t2.goi.filter((g) => g[0] === 'upsert').map((g) => g[3]), ['Anh Bình'])
  assert.ok(ten(t2).includes('markProcessed'))
  assert.deepEqual(t2.goi.find((g) => g[0] === 'nhatKy')[1].doc.map((x) => [x.nguoi, x.da_co]), [['Anh Linh', true], ['Anh Bình', false]])
  // tất cả đã có đúng giờ → không upsert, vẫn ✅ + đã xử lý
  const t3 = moi(tin('12/10 check bình 9h'), { gio: { 'An|12/10/2026': { inT: '9:00', outT: '' } } })
  assert.match(await t3.c.ghi(KENH, ID, { doc: VAO9 }), /đã có sẵn/); assert.deepEqual(ten(t3), ['react', 'markProcessed', 'appendRep', 'nhatKy'])
})
test('M7: tin_thuong bị từ chối khi chữ có cả ngày lẫn giờ (là tin chấm công gõ nhầm — đọc hoặc nhắc)', async () => {
  for (const noi of ['12/10 check bình 9h', 'Linh và Bình 12/10 8h']) {
    const t = moi(tin(noi), { cfgX: cfgHo() }); await assert.rejects(t.c.ghi(KENH, ID, { tin_thuong: true }), /có ngày và giờ/, noi); assert.equal(t.goi.length, 0)
  }
})

// ── Fix round 3 ─────────────────────────────────────────────────────────────
test('N1: chữ đúng gửi trước, ảnh kèm chú thích gõ nhầm gửi sau (giờ đã có) → ảnh VẪN vào thư mục ngày + link như gan_anh, không ghi trùng giờ, ✅ + đã xử lý', async () => {
  const t = moi(tin('12/10 check ou 17h'), { coDong: true, gio: { 'An|12/10/2026': { inT: '8:00', outT: '17:00' } } })
  assert.equal(await t.c.ghi(KENH, ID, { doc: { loai: 'out', ngay: '12/10', gio: '17:00' } }),
    'đã ghi (Bắp đọc): check-out 17:00 ngày 12/10 (đã có sẵn: check-out 17:00 ngày 12/10) · gắn 1 ảnh → ngày 12/10/2026')
  assert.ok(!ten(t).includes('upsert'))
  assert.deepEqual(t.anh.map((a) => [a[0].imageFolderId, a[1], a[2]]), [['F', '12/10/2026', ID]])
  assert.deepEqual(ten(t), ['react', 'markProcessed', 'ganLink', 'appendRep', 'nhatKy'])
  // nháp: 0 lần ghi, không lưu ảnh
  const t2 = moi(tin('12/10 check ou 17h'), { coDong: true, che_do: 'nhap', gio: { 'An|12/10/2026': { outT: '17:00' } } })
  const n = (await t2.c.ghi(KENH, ID, { doc: { loai: 'out', ngay: '12/10', gio: '17:00' } })).nhap
  assert.deepEqual(n.ban_ghi, [{ ten: 'An', loai: 'checkout', gio: '17:00', ngay: '12/10/2026', da_co: true }])
  assert.deepEqual(n.gan_anh, { so_anh: 1, ngay: '12/10/2026' }); assert.equal(n.tin.chu, '12/10 check ou 17h')
  assert.deepEqual([t2.goi, t2.anh], [[], []])
})
test('N2: gan_anh + doc — ô link theo luật ganLinkNgay: link khác → giữ (lưu ý), không ghi đè qua upsert; lưu ảnh hỏng → ném, chưa ghi gì', async () => {
  const t = moi(tin('12/10 check ou 17h'), { coDong: true, linkKq: 'giu-link-cu' })
  assert.match(await t.c.ghi(KENH, ID, { doc: { loai: 'out', ngay: '12/10', gio: '17:00' } }), /lưu ý: ảnh đã lưu vào thư mục, ô link đã có$/)
  assert.equal(t.goi.find((g) => g[0] === 'upsert')[7], '')
  const t2 = moi(tin('12/10 check ou 17h'), { coDong: true }); t2.c = taoChamCong({ discord: { layTin: async () => tin('12/10 check ou 17h'), lanCan: async () => [], react: async () => {} },
    so: { getProcessed: async () => new Set(), ngayDaCo: async () => true, gioNgay: async () => undefined, upsert: async (...a) => t2.goi.push(['upsert', ...a]) },
    drive: { luuAnh: async () => { throw new Error('drive 500') } }, cfg, che_do: 'that', now: NOW, nhatKy: async () => {} })
  await assert.rejects(t2.c.ghi(KENH, ID, { doc: { loai: 'out', ngay: '12/10', gio: '17:00' } }), /drive 500/); assert.equal(t2.goi.length, 0)
})
test('N5: danh xưng không dấu (anh/chi/em, a/c/e có hay không có chấm) chỉ khi đứng ngay trước tên; "ảnh như" vẫn không', () => {
  const HIEN = { name: 'Chị Hiền', tab: 'Chị Hiền' }
  for (const [chu, mem] of [['chi hien vào 8h', HIEN], ['c hien vào 8h', HIEN], ['a bình in 8h', BINH], ['e bình in 8h', BINH], ['E. Bình in 8h', BINH], ['anh binh 8h', BINH]])
    assert.equal(nanRa(chu, mem), true, chu)
  for (const [chu, mem] of [['12/10 ảnh như hôm qua 8h', NHU], ['chi tiết bình thường', BINH], ['ca bình 8h', BINH], ['chi 8h', HIEN]])
    assert.equal(nanRa(chu, mem), false, chu)
})
const nanRa = (chu, mem) => nhanRaNguoi(chu, mem)

// ── Fix round 4 ─────────────────────────────────────────────────────────────
const cfgKhongAnh = { ...cfg, members: [{ ...cfg.members[0], imageFolderId: '' }] }
test('R4: gan_anh + doc, người chưa có thư mục ảnh → VẪN ghi giờ, lưu ý, không ganLink', async () => {
  const t = moi(tin('12/10 check ou 17h'), { coDong: true, cfgX: cfgKhongAnh })
  const kq = await t.c.ghi(KENH, ID, { doc: { loai: 'out', ngay: '12/10', gio: '17:00' } })
  assert.match(kq, /^đã ghi \(Bắp đọc\): check-out 17:00 ngày 12\/10 · gắn 1 ảnh → ngày 12\/10\/2026 — lưu ý: người này chưa có thư mục ảnh/)
  assert.deepEqual(t.goi.find((g) => g[0] === 'upsert')[6].time, '17:00'); assert.ok(!ten(t).includes('ganLink'))
  assert.ok(ten(t).includes('markProcessed'))
  // gan_anh trơn (không doc) vẫn ném như cũ
  await assert.rejects(moi(tin('12/10 check ou 17h'), { coDong: true, cfgX: cfgKhongAnh }).c.ghi(KENH, ID), /chưa có thư mục ảnh/)
})
test('R4: doc thường, người chưa có thư mục ảnh → ghi với link rỗng', async () => {
  const t = moi(tin('12/10 check bình 9h'), { cfgX: cfgKhongAnh })
  assert.match(await t.c.ghi(KENH, ID, { doc: VAO9 }), /^đã ghi \(Bắp đọc\): check-in 9:00 ngày 12\/10$/)
  assert.equal(t.goi.find((g) => g[0] === 'upsert')[7], '')
})

// ── Bù xa hỏi lại trước (Dũng chốt 2026-10-13: "Đổi luật ngày lệch xa thành hỏi lại trước"; "reply trực tiếp vào là bù
// thay vì phải sửa tin được không" → được). Ca thật: anh Linh gõ "13/9-checkin-9h" ngày 13/10 (ý 13/10) → từng vào sổ tháng 9.
const { xacNhanBu, loiNhacTin, banGhiSuaLai } = await import('../bo-may/cham-cong/chamcong.mjs')
const { chuanHoaTin } = await import('../bo-may/lib/discord.mjs')
const { dmNhap } = await import('../chung/dm-nhap.mjs')
const T13 = '2026-10-13T02:00:00Z', T7 = '2026-10-07T02:00:00Z', GOC = ID, TL = '1600000000000000009', NHAC_ID = '1600000000000000007'
const byIdAn = new Map(cfg.members.map((x) => [x.userId, x]))
const tinGon = (content, timestamp = T13, o = {}) => ({ id: GOC, authorId: AN, content, timestamp, attachments: [], replyTo: null, ...o })
const qd = (content, timestamp = T13, ctx = {}) => quyetDinhTin(tinGon(content, timestamp), { cfg, byId: byIdAn, processed: new Set(), ...ctx })
const BUXA_CAU = 'An ơi, tin này chấm cho ngày **13/09/2026** (cách 30 ngày trước) nên em chưa ghi. Gõ nhầm thì sửa lại ngày trong tin; đúng là chấm bù thì trả lời "bù" vào tin này (hoặc thêm chữ "bù" vào tin) nhé.'

test('bù xa: "13/9-checkin-9h" gửi 13/10 → KHÔNG ghi, nhac kiểu bu-xa (ngày gõ, ngày gửi, cách 30 ngày)', () => {
  const d = qd('13/9-checkin-9h')
  assert.deepEqual([d.ket_qua, d.kieu, d.loaiRep, d.ngay, d.ngayTin, d.buLui], ['nhac', 'bu-xa', 'bu-xa', '13/09/2026', '13/10/2026', 30])
})
test('bù xa có chữ "bù" (bù / bu / chấm bù — nguyên từ, không dấu được) → ghi như cũ, không nhắc', () => {
  const d = qd('15/9 bù checkout 23:20', T7)
  assert.equal(d.ket_qua, 'ghi'); assert.equal(d.nhacKem, undefined)
  assert.deepEqual(d.recs.map((r) => [r.type, r.date, r.time]), [['checkout', '15/09/2026', '23:20']])
  for (const c of ['15/9 checkout 23:20 bu', 'chấm bù 15/9 checkout 23:20', 'CHAM BU 15/9 out 23:20', '15/9 out 23:20 (Bù)'])
    assert.equal(qd(c, T7).ket_qua, 'ghi', c)
  for (const c of ['15/9 out 23:20 bút', '15/9 out 23:20 buổi tối', '15/9 out 23:20 bụi', '15/9 out 23:20 bump'])
    assert.equal(qd(c, T7).kieu, 'bu-xa', c)
})
test('bù xa: biên 7 ngày — đúng 7 → ghi thường; 8 → hỏi lại', () => {
  const d7 = qd('6/10 in 8:00'), d8 = qd('5/10 in 8:00')
  assert.equal(d7.ket_qua, 'ghi'); assert.equal(d7.nhacKem, undefined); assert.equal(d7.recs[0].buLui, 7)
  assert.deepEqual([d8.ket_qua, d8.kieu, d8.buLui], ['nhac', 'bu-xa', 8])
})
test('bù xa: tin nhiều dòng trộn → ghi dòng hợp lệ, GIỮ dòng lệch xa, nhacKem bu-xa (như ngay-sai); có dòng tương lai → ngay-sai trước', () => {
  const d = qd('13/10 in 8:00\n13/9 out 17:00')
  assert.equal(d.ket_qua, 'ghi'); assert.equal(d.nhacKem, 'bu-xa'); assert.deepEqual(d.recs.map((r) => r.date), ['13/10/2026'])
  assert.equal(qd('13/10 in 8:00\n13/9 out 17:00\n15/10 out 17:00').nhacKem, 'ngay-sai')
  assert.equal(qd('13/10 in 8:00\n13/9 out 17:00 bù').nhacKem, undefined)
})
test('bù xa: quét lại tin SỬA (lượt run) — chưa sửa vẫn giữ; thêm "bù" hoặc sửa ngày → ghi', () => {
  const k = (x) => ({ recs: x.recs.map((r) => `${r.type}@${r.date}`), conGiu: x.conGiu })
  assert.deepEqual(k(banGhiSuaLai(tinGon('13/9-checkin-9h'), cfg)), { recs: [], conGiu: true })
  assert.deepEqual(k(banGhiSuaLai(tinGon('13/9-checkin-9h bù'), cfg)), { recs: ['checkin@13/09/2026'], conGiu: false })
  assert.deepEqual(k(banGhiSuaLai(tinGon('13/10-checkin-9h'), cfg)), { recs: ['checkin@13/10/2026'], conGiu: false })
  assert.deepEqual(k(banGhiSuaLai(tinGon('13/10 in 8:00\n13/9 out 17:00'), cfg)), { recs: ['checkin@13/10/2026'], conGiu: true })
  assert.deepEqual(k(banGhiSuaLai(tinGon('13/9-checkin-9h'), cfg, new Map([[GOC, TL]]))), { recs: ['checkin@13/09/2026'], conGiu: false })
})
test('bù xa: lời nhắc 00:30 nói CHƯA ghi + hai cách sửa; đã xác nhận ("bù" trong tin / trả lời "bù") hay đã sửa ngày → hết lỗi', () => {
  const m = tinGon('13/9-checkin-9h')
  assert.deepEqual(loiNhacTin(m, 'An', cfg), { type: 'bu-xa', text: BUXA_CAU })
  assert.equal(loiNhacTin({ ...m, content: '13/9 bù checkin 9h' }, 'An', cfg), null)
  assert.equal(loiNhacTin(m, 'An', cfg, new Map([[GOC, TL]])), null)
  assert.equal(loiNhacTin({ ...m, content: '13/10-checkin-9h' }, 'An', cfg), null)
  // tin trả lời THUẦN "bù" không bao giờ thành lời nhắc; có ảnh thì không còn là xác nhận → như BASE (I2, fix round 1)
  assert.equal(loiNhacTin(tinGon('bù', T13, { id: TL, replyTo: GOC }), 'An', cfg), null)
  assert.equal(loiNhacTin(tinGon('bù', T13, { id: TL, replyTo: GOC, attachments: [{ url: 'u' }] }), 'An', cfg).type, 'img')
  assert.equal(loiNhacTin(tinGon('bù check in', T13, { id: TL, replyTo: GOC }), 'An', cfg).type, 'syntax')
})
test('mot-tin bù xa: xem → nhac bu-xa; doc 13/10 trên "13/9…" → từ chối (không sửa ngày hộ); ghi trơn → từ chối; nhắc được', async () => {
  const goc = tin('13/9-checkin-9h', { timestamp: T13, attachments: [] })
  const x = await moi(goc).c.xem(KENH, ID)
  assert.deepEqual([x.ket_qua, x.kieu, x.ngay, x.ngay_gui, x.cach_ngay], ['nhac', 'bu-xa', '13/09/2026', '13/10/2026', 30])
  const t = moi(goc)
  await assert.rejects(t.c.ghi(KENH, ID, { doc: { loai: 'in', ngay: '13/10', gio: '9:00' } }), /không được đọc tin .* kiểu bu-xa/)
  await assert.rejects(t.c.ghi(KENH, ID, { doc: { loai: 'in', ngay: '13/9', gio: '9:00' } }), /không được đọc tin/)
  await assert.rejects(t.c.ghi(KENH, ID, { tin_thuong: true }), /không được đọc tin/)
  await assert.rejects(t.c.ghi(KENH, ID), /bộ máy báo "nhac"/)
  assert.equal(t.goi.length, 0)
  const t2 = moi(goc, { bayGio: Date.parse('2026-10-13T05:00:00Z') })
  assert.equal(await t2.c.nhac(KENH, ID, BUXA_CAU), `đã nhắc tin ${ID}`)
  assert.deepEqual(t2.goi.find((g) => g[0] === 'appendRep')[2], [`msg|${ID}`, '777', 'bu-xa', '13/10/2026', 'An'])
})
test('mot-tin bù xa: tin trộn → ghi dòng hợp lệ, ✅ + ⚠️ (như ngay-sai), báo lượt 00:30 sẽ hỏi', async () => {
  const t = moi(tin('13/10 in 8:00\n13/9 out 17:00', { timestamp: T13 })); const kq = await t.c.ghi(KENH, ID)
  assert.deepEqual(t.goi.filter((g) => g[0] === 'upsert').map((g) => g[6].date), ['13/10/2026'])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'react').map((g) => g[3]), ['✅', '⚠️']); assert.match(kq, /bu-xa/)
})

// Xác nhận bằng TRẢ LỜI "bù" (vào tin gốc, hoặc vào lời nhắc của bot → đi một bước tới tin gốc).
const traLoi = (content, o = {}) => tin(content, { id: TL, timestamp: '2026-10-13T03:00:00Z', attachments: [], message_reference: { message_id: GOC, channel_id: KENH }, ...o })
const gocBuXa = tin('13/9-checkin-9h', { timestamp: T13, attachments: [] })
const LOI_NHAC = { id: NHAC_ID, channel_id: KENH, timestamp: '2026-10-13T17:30:00Z', content: BUXA_CAU, author: { id: '5', username: 'bap', bot: true },
  attachments: [], message_reference: { message_id: GOC, channel_id: KENH } }
test('chuanHoaTin: replyTo = tin được trả lời (trả lời lời nhắc của bot → tin gốc); forward không phải trả lời; chỉ giữ THÊM tin trả lời "bù" không ngày giờ', () => {
  const r = (content, o) => ({ id: TL, content, timestamp: T13, author: { id: AN }, attachments: [], ...o })
  assert.equal(chuanHoaTin([r('bù', { message_reference: { message_id: GOC } })], KENH)[0].replyTo, GOC)
  assert.equal(chuanHoaTin([r('Bu nhé', { message_reference: { message_id: NHAC_ID }, referenced_message: LOI_NHAC })], KENH)[0].replyTo, GOC)
  assert.deepEqual(chuanHoaTin([r('bù', { message_reference: { message_id: GOC, type: 1 } })], KENH), []) // forward
  assert.deepEqual(chuanHoaTin([r('ok nhé', { message_reference: { message_id: GOC } })], KENH), []) // trả lời thường: bỏ như cũ
  assert.deepEqual(chuanHoaTin([r('bù 14/10 8h', { message_reference: { message_id: GOC } })], KENH), []) // có ngày giờ: không phải xác nhận
  assert.equal(chuanHoaTin([r('13/10 in 8:00')], KENH)[0].replyTo, null)
})
test('trả lời "bù" (cùng tác giả) vào tin bù xa → xem xac_nhan_bu + id gốc; ghi = ghi dòng giữ lại của gốc, ✅ + đánh dấu cả hai, gỡ ⚠️ gốc', async () => {
  for (const chu of ['bù', 'bu', 'chấm bù nhé', 'Bù ạ']) {
    const t = moi(traLoi(chu), { tins: { [GOC]: gocBuXa } })
    assert.deepEqual(await t.c.xem(KENH, TL), { ket_qua: 'xac_nhan_bu', goc: GOC, ten: 'An' }, chu)
  }
  const t = moi(traLoi('bù'), { tins: { [GOC]: gocBuXa } })
  assert.match(await t.c.ghi(KENH, TL), /^đã ghi \(xác nhận bù\): An · vào 13\/09\/2026 9:00/)
  assert.deepEqual(t.goi.filter((g) => g[0] === 'upsert').map((g) => [g[6].date, g[6].time]), [['13/09/2026', '9:00']])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'markProcessed').map((g) => g[3]), [[GOC], [TL]])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'react').map((g) => [g[2], g[3]]), [[GOC, '✅'], [TL, '✅']])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'unreact').map((g) => [g[2], g[3]]), [[GOC, '⚠️']])
})
test('trả lời "bù" của NGƯỜI KHÁC, hoặc vào tin không bù xa → không xác nhận (im), không ghi', async () => {
  const cfgHai = { ...cfg, members: [...cfg.members, { userId: LA, name: 'La', type: 'official', tab: 'La' }] }
  const t = moi(traLoi('bù', { author: { id: LA, username: 'la' } }), { tins: { [GOC]: gocBuXa }, cfgX: cfgHai })
  assert.equal((await t.c.xem(KENH, TL)).ket_qua, 'im'); assert.match(await t.c.ghi(KENH, TL), /^im: /); assert.equal(t.goi.length, 0) // M2: không ném
  const t2 = moi(traLoi('bù'), { tins: { [GOC]: tin('13/10 in 8:00', { timestamp: T13 }) } })
  assert.equal((await t2.c.xem(KENH, TL)).ket_qua, 'im')
})
test('trả lời "bù 14/10 8h" (có ngày/giờ) → KHÔNG phải xác nhận: đi đường đọc thường (có in/out thì là dòng chấm công mới)', async () => {
  const sau = '2026-10-14T03:00:00Z'
  assert.equal((await moi(traLoi('bù 14/10 8h', { timestamp: sau }), { tins: { [GOC]: gocBuXa } }).c.xem(KENH, TL)).ket_qua, 'im')
  const x = await moi(traLoi('bù 14/10 checkin 8h', { timestamp: sau }), { tins: { [GOC]: gocBuXa } }).c.xem(KENH, TL)
  assert.equal(x.ket_qua, 'ghi'); assert.deepEqual(x.du_kien.ban_ghi, [{ loai: 'vào', ngay: '14/10/2026', gio: '8:00' }])
})
test('trả lời "bù" vào LỜI NHẮC của bot → đi một bước tới tin gốc (referenced_message, hoặc đọc lời nhắc)', async () => {
  const t = moi(traLoi('bù', { message_reference: { message_id: NHAC_ID }, referenced_message: LOI_NHAC }), { tins: { [GOC]: gocBuXa, [NHAC_ID]: LOI_NHAC } })
  assert.deepEqual(await t.c.xem(KENH, TL), { ket_qua: 'xac_nhan_bu', goc: GOC, ten: 'An' })
  const t2 = moi(traLoi('bù', { message_reference: { message_id: NHAC_ID } }), { tins: { [GOC]: gocBuXa, [NHAC_ID]: LOI_NHAC } })
  assert.deepEqual(await t2.c.xem(KENH, TL), { ket_qua: 'xac_nhan_bu', goc: GOC, ten: 'An' })
  await t2.c.ghi(KENH, TL); assert.deepEqual(t2.goi.filter((g) => g[0] === 'upsert').map((g) => g[6].date), ['13/09/2026'])
})
test('run: tin gốc bù xa + trả lời "bù" cùng cửa sổ → gốc GHI đủ (không nhacKem), trả lời = xac_nhan_bu, lượt 00:30 không nhắc', () => {
  const goc = tinGon('13/9-checkin-9h'), tl = tinGon('bù', '2026-10-13T03:00:00Z', { id: TL, replyTo: GOC })
  const xn = xacNhanBu([goc, tl], { cfg, byId: byIdAn }); assert.deepEqual([...xn], [[GOC, TL]])
  const ctx = { cfg, byId: byIdAn, processed: new Set(), xacNhan: xn }
  const dg = quyetDinhTin(goc, ctx)
  assert.equal(dg.ket_qua, 'ghi'); assert.equal(dg.nhacKem, undefined); assert.deepEqual(dg.recs.map((r) => r.date), ['13/09/2026'])
  assert.deepEqual(quyetDinhTin(tl, ctx), { ket_qua: 'xac_nhan_bu', goc: GOC, member: cfg.members[0] })
  assert.equal(loiNhacTin(goc, 'An', cfg, xn), null)
  assert.equal(xacNhanBu([goc, { ...tl, authorId: LA }], { cfg, byId: byIdAn }).size, 0) // người khác trả lời → không tính
  // không khớp → im KHÔNG đánh dấu (như BASE: bộ lọc cũ bỏ hẳn tin này) — lượt sau thử lại, không mất xác nhận (I1)
  const lac = quyetDinhTin(tl, { ...ctx, xacNhan: new Map() })
  assert.deepEqual([lac.ket_qua, lac.kieu, lac.danhDau], ['im', 'tra-loi-bu', undefined])
  // M2: gốc chấm hộ / không còn dòng bị giữ → không phải xác nhận
  for (const c of ['cả 2 in 1/9 8:00', '13/9 bù checkin 9h', '13/10 in 8:00']) assert.equal(xacNhanBu([{ ...goc, content: c }, tl], { cfg, byId: byIdAn }).size, 0, c)
})
test('nháp: trả lời "bù" → 0 lần ghi, DM "Sẽ ghi (xác nhận bù)" kèm chữ tin gốc', async () => {
  const t = moi(traLoi('bù'), { tins: { [GOC]: gocBuXa }, che_do: 'nhap' })
  const kq = await t.c.ghi(KENH, TL); assert.deepEqual(t.goi, []); assert.deepEqual(t.anh, [])
  assert.equal(kq.nhap.viec, 'ghi_cong'); assert.equal(kq.nhap.xac_nhan_bu, true)
  assert.match(dmNhap(kq.nhap), /\n> bù\n\*\*Sẽ ghi \(xác nhận bù\):\*\*\n• Tin gốc: "13\/9-checkin-9h"\n• An · check-in 9:00 · 13\/09\/2026$/)
})

// ── Fix round 1 ─────────────────────────────────────────────────────────────
test('M4: chỉ "bù" / "bu" / "bu`" (VIQR) / chữ hoa / dạng tổ hợp là xác nhận; "bú" "bụ" "bũ" "bủ" thì không', () => {
  for (const c of ['15/9 out 23:20 bù', '15/9 out 23:20 bu', '15/9 out 23:20 bu`', '15/9 out 23:20 BÙ', '15/9 out 23:20 Bu', '15/9 out 23:20 bu\u0300'])
    assert.equal(qd(c, T7).ket_qua, 'ghi', c)
  for (const c of ['15/9 out 23:20 bú', '15/9 out 23:20 bụ', '15/9 out 23:20 bũ', '15/9 out 23:20 bủ', '15/9 out 23:20 bư'])
    assert.equal(qd(c, T7).kieu, 'bu-xa', c)
  assert.deepEqual(chuanHoaTin([{ id: TL, content: 'bú', timestamp: T13, author: { id: AN }, attachments: [], message_reference: { message_id: GOC } }], KENH), [])
})
test('I2 mot-tin: trả lời "bù check in" / "bù" + ảnh → xem y như tin không trả lời (BASE)', async () => {
  for (const o of [{ content: 'bù check in', attachments: [] }, { content: 'bù', attachments: [{ url: 'https://x/a.jpg', filename: 'a.jpg', content_type: 'image/jpeg', size: 9 }] }]) {
    const a = await moi(traLoi('', o), { tins: { [GOC]: gocBuXa } }).c.xem(KENH, TL)
    const b = await moi(tin('', { id: TL, timestamp: '2026-10-13T03:00:00Z', ...o })).c.xem(KENH, TL)
    assert.deepEqual(a, b, o.content); assert.equal(a.ket_qua, 'nhac', o.content)
  }
})
test('M2 mot-tin: trả lời "bù" vào tin chấm hộ / tin đã có "bù" → xem KHÔNG ra xac_nhan_bu; ghi không ném, không ghi gì', async () => {
  for (const goc of ['cả 2 in 13/9 8:00', '13/9 bù checkin 9h']) {
    const t = moi(traLoi('bù'), { tins: { [GOC]: tin(goc, { timestamp: T13, attachments: [] }) } })
    assert.equal((await t.c.xem(KENH, TL)).ket_qua, 'im', goc)
    assert.match(await t.c.ghi(KENH, TL), /^im: /, goc); assert.deepEqual(t.goi, [], goc)
  }
})
test('I1 mot-tin: trả lời vào lời nhắc ĐÃ XOÁ (đọc lời nhắc 404) → tìm gốc qua _rep → xac_nhan_bu, ghi được', async () => {
  const reps = new Map([[`msg|${GOC}`, { repMsgId: NHAC_ID, type: 'bu-xa', date: '13/10/2026', name: 'An' }]])
  const t = moi(traLoi('bù', { message_reference: { message_id: NHAC_ID } }), { tins: { [GOC]: gocBuXa, [NHAC_ID]: null }, reps })
  assert.deepEqual(await t.c.xem(KENH, TL), { ket_qua: 'xac_nhan_bu', goc: GOC, ten: 'An' })
  await t.c.ghi(KENH, TL); assert.deepEqual(t.goi.filter((g) => g[0] === 'upsert').map((g) => g[6].date), ['13/09/2026'])
})

// ── Tin SỬA tới realtime (prompt "Tin sửa", chung/nghe-sua.mjs) — như quetLaiTinDaSua của run 00:30 ─────────────────
const SUA = '2026-10-12T04:00:00+00:00'
test('tin đã xử lý (⚠️ lượt 00:30) được SỬA đúng → xem ghi; ghi: upsert KHÔNG lưu ảnh lại (link trống), gỡ ⚠️, ✅', async () => {
  const m = tin('12/10 - check in - 8:12', { edited_timestamp: SUA })
  assert.equal((await moi(m, { processed: [ID] }).c.xem(KENH, ID)).ket_qua, 'ghi')
  const t = moi(m, { processed: [ID] }); const kq = await t.c.ghi(KENH, ID)
  assert.match(kq, /^đã ghi: An · vào 12\/10\/2026 8:12/); assert.equal(t.anh.length, 0)
  const up = t.goi.find((g) => g[0] === 'upsert'); assert.equal(up[7], ''); assert.equal(typeof up[6].postMs, 'number')
  assert.deepEqual(t.goi.filter((g) => g[0] === 'react' || g[0] === 'unreact').map((g) => `${g[0]} ${g[3]}`), ['react ✅', 'unreact ⚠️'])
})
test('tin đã xử lý được sửa mà vẫn sai / chưa sửa / sửa quá 7 ngày → da_xu_ly như cũ; sửa còn dòng bù xa bị giữ → ghi, KHÔNG gỡ ⚠️', async () => {
  assert.equal((await moi(tin('check in 8h12', { edited_timestamp: SUA }), { processed: [ID] }).c.xem(KENH, ID)).ket_qua, 'da_xu_ly')
  assert.equal((await moi(tin('12/10 - check in - 8:12'), { processed: [ID] }).c.xem(KENH, ID)).ket_qua, 'da_xu_ly')
  assert.equal((await moi(tin('12/10 - check in - 8:12', { edited_timestamp: SUA }), { processed: [ID], bayGio: Date.parse('2026-10-20T05:00:00Z') }).c.xem(KENH, ID)).ket_qua, 'da_xu_ly')
  const t = moi(tin('12/10 - check in - 8:12\n1/10 - check out - 17:00', { edited_timestamp: SUA }), { processed: [ID] }); await t.c.ghi(KENH, ID)
  assert.ok(ten(t).includes('upsert')); assert.ok(!ten(t).includes('unreact'))
  // chấm lại tin sửa: KHÔNG thả thêm ⚠️ (như quetLaiTinDaSua — ⚠️ cũ còn thì để yên), chỉ ✅
  assert.deepEqual(t.goi.filter((g) => g[0] === 'react').map((g) => g[3]), ['✅'])
})
test('tin chưa xử lý (đã nhắc trong phiên) được sửa đúng → ghi cũng gỡ ⚠️', async () => {
  const t = moi(tin('12/10 - check in - 8:12', { edited_timestamp: SUA }), { reps: new Map([[`msg|${ID}`, { repMsgId: '5' }]]) }); await t.c.ghi(KENH, ID)
  assert.deepEqual(t.goi.filter((g) => g[0] === 'unreact').map((g) => g[3]), ['⚠️'])
})

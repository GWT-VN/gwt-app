// admin/so-quy/mot-tin.test.mjs — sổ quỹ từng tin: xem / ghi / nhac / chuaXuLy (+ chế độ nháp). Mọi I/O là đối tượng giả.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
process.env.HOME = mkdtempSync(join(tmpdir(), 'h-')) // khoá ghi nằm trong HOME giả
const { taoSoQuy, phuThuocSoQuyThat } = await import('./mot-tin.mjs')
const { KHOA_GHI } = await import('../chung/khoa.mjs')
const KCHI = '1524362634768547851', KTRANG = '1524362923881791509'
const PAYER = '1481522492966305882'
const ID = '1600000000000000001'
const ANH = [{ url: 'https://x/a.jpg', filename: 'a.jpg', content_type: 'image/jpeg', size: 10 }]
const tin = (content, o = {}) => ({ id: ID, channel_id: KCHI, timestamp: '2026-10-12T03:00:00+00:00', content,
  author: { id: '7', username: 'a' }, attachments: ANH, ...o })
const NOW = () => Date.parse('2026-10-12T05:00:00Z')
function moi(m, { seen = [], rep = new Map(), che_do = 'that', ganDay = {}, repId = '999' } = {}) {
  const goi = [], anh = [], doc = []
  const seenSet = new Set(seen)
  const discord = { layTin: async (...a) => { doc.push(a); return m }, layGanDay: async (cid) => { if (ganDay[cid] instanceof Error) throw ganDay[cid]; return ganDay[cid] ?? [] },
    react: async (...a) => goi.push(['react', ...a]), unreact: async (...a) => goi.push(['unreact', ...a]),
    reply: async (...a) => { goi.push(['reply', ...a]); if (repId instanceof Error) throw repId; return repId }, xoa: async (...a) => goi.push(['xoa', ...a]) }
  const books = { loadProcessed: async () => new Set(seenSet), loadRepped: async () => rep,
    commit: async (o) => goi.push(['commit', o.tab, o.rows[0]?.[2], o.msgIds, o.rows[0]?.[12]]), markRepped: async (s, e) => goi.push(['markRepped', e]) }
  const drive = { luuAnh: async (...a) => { anh.push(a); return 'https://drive/x' } }
  return { goi, anh, doc, seenSet, s: taoSoQuy({ discord, books, drive, mirror: async () => goi.push(['mirror']), che_do, now: NOW }) }
}

test('xem: đủ luật → ghi kèm bản dự kiến; đã xử lý → da_xu_ly', async () => {
  const x = await moi(tin('Mua mực in 350k')).s.xem(KCHI, ID)
  assert.equal(x.ket_qua, 'ghi')
  assert.deepEqual(x.du_kien, { so: 'Quỹ chị Hiền', tab: 'Sổ tiền mặt', loai: 'chi', so_tien: 350000, hoa_don: 'Không', dien_giai: 'Mua mực in', ngay: '12/10/2026', ghi_chu: '' })
  assert.equal(x.khai_quy, false)
  assert.equal((await moi(tin('Mua mực in 350k'), { seen: [ID] }).s.xem(KCHI, ID)).ket_qua, 'da_xu_ly')
})
test('xem: tin bot / tin ghim → im; kênh không phải sổ quỹ → lỗi', async () => {
  assert.equal((await moi(tin('Mua mực in 350k', { author: { id: '1', bot: true } })).s.xem(KCHI, ID)).ket_qua, 'im')
  assert.equal((await moi(tin('Mua mực in 350k', { pinned: true })).s.xem(KCHI, ID)).ket_qua, 'im')
  await assert.rejects(moi(tin('x')).s.xem('1500000000000000000', ID), /không phải kênh sổ quỹ/)
})
test('xem/ghi: tin quá 7 ngày → het_han, ghi từ chối', async () => {
  const t = moi(tin('Mua mực in 350k', { timestamp: '2026-10-01T03:00:00+00:00' }))
  assert.equal((await t.s.xem(KCHI, ID)).ket_qua, 'het_han')
  await assert.rejects(t.s.ghi(KCHI, ID), /không ghi được/); assert.equal(t.goi.length, 0)
})
test('ghi: lưu ảnh → commit đúng tab → ✅ → mirror', async () => {
  const t = moi(tin('Mua mực in 350k')); const kq = await t.s.ghi(KCHI, ID)
  assert.deepEqual(t.goi.map((g) => g[0]), ['commit', 'react', 'mirror']); assert.equal(t.goi[0][1], 'Sổ tiền mặt')
  assert.deepEqual(t.goi[0][3], [ID]); assert.deepEqual(t.goi[1].slice(1), [KCHI, ID, '✅']); assert.equal(t.anh.length, 1)
  assert.match(kq, /^đã ghi: /)
})
test('ghi: tin từng ⚠️ → commit → gỡ ⚠️ + xoá rep cũ → ✅ → mirror', async () => {
  const t = moi(tin('Mua mực in 350k'), { rep: new Map([[ID, { repMsgId: '555', reason: 'x' }]]) }); await t.s.ghi(KCHI, ID)
  const ten = (g) => (g[0] === 'commit' || g[0] === 'mirror' ? g[0] : g[0] === 'xoa' ? `xoa ${g[2]}` : `${g[0]} ${g[3]}`)
  assert.deepEqual(t.goi.map(ten), ['commit', 'unreact ⚠️', 'xoa 555', 'react ✅', 'mirror'])
})
test('ghi với quy đè khi tin gõ thiếu dấu → Sổ tạm ứng + "Bot đọc" nối vào Ghi chú; tin ĐÃ khai có dấu → từ chối đè', async () => {
  const t = moi(tin('Mua mực in 350k tạm ưng')); await t.s.ghi(KCHI, ID, { quy: 'tamung', ghiChuThem: 'tạm ưng' })
  assert.equal(t.goi[0][1], 'Sổ tạm ứng'); assert.equal(t.goi[0][4], 'Bot đọc: tạm ưng')
  const t2 = moi(tin('Mua mực in 350k tiền mặt'))
  await assert.rejects(t2.s.ghi(KCHI, ID, { quy: 'tienmat' }), /không được đè.*quỹ đè không hợp lệ/) // khớp cụm nhưng đã khai → route chặn; assert.equal(t2.goi.length, 0)
})
test('ghi với loai đè (kênh Trang thiếu tiền tố) → chạy bộ máy trên bản sao, diễn giải KHÔNG mang tiền tố', async () => {
  const m = tin('chi.50k Mua nước (bàn họp)', { channel_id: KTRANG })
  assert.match((await moi(m).s.xem(KTRANG, ID)).reason, /^kênh Trang: thiếu tiền tố/)
  const t = moi(m); await t.s.ghi(KTRANG, ID, { loai: 'chi', ghiChuThem: 'chi.' })
  assert.equal(t.goi[0][1], 'Sổ quỹ'); assert.equal(t.goi[0][2], 'Mua nước'); assert.doesNotMatch(t.goi[0][2], /chi/)
  assert.equal(t.goi[0][4], 'bàn họp; Bot đọc: chi.')
  assert.equal(m.content, 'chi.50k Mua nước (bàn họp)') // tin gốc không đổi
  const t2 = moi(tin('Thu-200k bán hàng', { channel_id: KTRANG })); assert.match(await t2.s.ghi(KTRANG, ID, { loai: 'thu' }), /^đã ghi: THU 200\.000đ/)
  assert.equal(t2.goi[0][2], 'bán hàng')
})
test('đè phải KHỚP chữ trong tin (review I1): quy cần cụm "tam ung"/"tien mat", loai cần tin mở đầu thu-/chi. đúng loai', async () => {
  const tu = async (m, kenh, de) => { const t = moi(m); await assert.rejects(t.s.ghi(kenh, ID, de), /không được đè/); assert.equal(t.goi.length, 0); assert.equal(t.anh.length, 0) }
  await tu(tin('Mua mực in 350k'), KCHI, { quy: 'tamung' }) // tin không nói gì về quỹ
  await tu(tin('Mua mực in 350k tien mat'), KCHI, { quy: 'tamung' }) // cụm có nhưng là quỹ khác
  await tu(tin('Mua mực in 350k tạm ưng'), KCHI, { quy: 'tienmat' })
  await tu(tin('Phí trung tâm ứng dụng 350k'), KCHI, { quy: 'tamung' }) // phản ví dụ: "tâm" là chữ đúng chính tả khác
  await tu(tin('thu.50k trả lại khách', { channel_id: KTRANG }), KTRANG, { loai: 'chi' }) // tiền tố nói thu
  await tu(tin('ship hàng 50k', { channel_id: KTRANG }), KTRANG, { loai: 'thu' }) // không có tiền tố
  await tu(tin('Mua nước 50k (bàn họp)', { channel_id: KTRANG }), KTRANG, { loai: 'chi' })
  const t = moi(tin('Mua mực in 350k tien mat')); await t.s.ghi(KCHI, ID, { quy: 'tienmat' }); assert.equal(t.goi[0][1], 'Sổ tiền mặt')
  const t2 = moi(tin('Mua mực in 350k TIỀN MAT')); await t2.s.ghi(KCHI, ID, { quy: 'tienmat' }); assert.equal(t2.goi[0][1], 'Sổ tiền mặt')
})
test('loai đè sai chỗ → từ chối "không được đè"', async () => {
  await assert.rejects(moi(tin('Mua mực in 350k')).s.ghi(KCHI, ID, { loai: 'chi' }), /không được đè/) // kênh Hiền
  await assert.rejects(moi(tin('thu bán hàng 50k', { channel_id: KTRANG })).s.ghi(KTRANG, ID, { loai: 'chi' }), /không được đè/) // đã có tiền tố
  await assert.rejects(moi(tin('Mua nước 50k', { channel_id: KTRANG })).s.ghi(KTRANG, ID, { loai: 'xyz' }), /không được đè/)
  // lý do khác "thiếu tiền tố" (vd có số $ thiếu tiền tố, thiếu cả số tiền) → không đè, kể cả khi bản sao sẽ ghi được
  await assert.rejects(moi(tin('Gói Pro $20', { channel_id: KTRANG })).s.ghi(KTRANG, ID, { loai: 'chi' }), /không được đè/)
  await assert.rejects(moi(tin('Mua nước 45000', { channel_id: KTRANG })).s.ghi(KTRANG, ID, { loai: 'chi' }), /không được đè/)
  // ngày ghi đầu tin: thêm tiền tố trước ngày sẽ làm mất ngày ghi bù → không đè
  await assert.rejects(moi(tin('6/8: Mua nước 50k', { channel_id: KTRANG })).s.ghi(KTRANG, ID, { loai: 'chi' }), /không được đè/)
})
test('ghi trên tin bộ máy báo nhac → từ chối, mang lý do bộ máy', async () => {
  await assert.rejects(moi(tin('Mua mực 350k hóa đơn')).s.ghi(KCHI, ID), /không ghi được.*hóa đơn khai chưa rõ/)
})
test('ghi: lượt quét định kỳ đã ghi tin trước khi lấy được khoá → da_xu_ly, không commit', async () => {
  const t = moi(tin('Mua mực in 350k'))
  assert.equal((await t.s.xem(KCHI, ID)).ket_qua, 'ghi')
  t.seenSet.add(ID) // lượt mỗi giờ vừa ghi xong
  assert.match(await t.s.ghi(KCHI, ID), /^da_xu_ly/); assert.equal(t.goi.length, 0)
})
test('ghi chờ khoá chung KHOA_GHI', async () => {
  mkdirSync(KHOA_GHI, { recursive: true }); let mo = false
  setTimeout(() => { mo = true; rmdirSync(KHOA_GHI) }, 300)
  const t = moi(tin('Mua mực in 350k')); await t.s.ghi(KCHI, ID)
  assert.equal(mo, true); assert.equal(t.goi[0][0], 'commit')
})
test('ghi: thieu_anh → gỡ ❌ đời cũ + dán 📷, không commit', async () => {
  const t = moi(tin('Mua mực in 350k', { attachments: [] })); await t.s.ghi(KCHI, ID)
  assert.deepEqual(t.goi.map((g) => `${g[0]} ${g[3]}`), ['unreact ❌', 'react 📷'])
})
test('ghi: reply ảnh của người thanh toán → đính vào giao dịch gốc, commit rows rỗng, ✅, không mirror', async () => {
  const goc = tin('Mua mực in 350k', { id: '1500' })
  const m = tin('', { author: { id: PAYER, username: 'h' }, message_reference: { message_id: '1500' }, referenced_message: goc })
  const t = moi(m); await t.s.ghi(KCHI, ID)
  assert.deepEqual(t.goi.map((g) => g[0]), ['commit', 'react']); assert.deepEqual(t.goi[0][3], [ID]); assert.equal(t.goi[0][2], undefined)
  assert.equal(t.anh[0][3].vaoTin, '1500')
})
test('nhac: ⚠️ → reply lời Claude + câu chuẩn → markRepped với ĐÚNG reason bộ máy', async () => {
  const t = moi(tin('Mua mực 350k hóa đơn')); await t.s.nhac(KCHI, ID, 'Anh/chị ghi rõ "có hóa đơn" hay "không có hóa đơn" nhé.')
  assert.deepEqual(t.goi.map((g) => g[0]), ['react', 'reply', 'markRepped'])
  assert.match(t.goi[1][3], /^<@7> ⚠️/); assert.match(t.goi[1][3], /Sửa thẳng tin này trong vòng 7 ngày/)
  assert.match(t.goi[2][1][0].reason, /^hóa đơn khai chưa rõ/); assert.equal(t.goi[2][1][0].repMsgId, '999')
  assert.deepEqual(t.goi[1][4], { mentions: ['7'] }) // lời Claude chỉ ping được tác giả
})
test('nhac (final M6): reply không trả id / ném → báo lỗi, KHÔNG markRepped (như chấm công) — gọi lại được', async () => {
  for (const repId of ['', null, new Error('429')]) {
    const t = moi(tin('Mua mực 350k hóa đơn'), { repId })
    await assert.rejects(t.s.nhac(KCHI, ID, 'x'), /không nhắc được tin|429/)
    assert.deepEqual(t.goi.map((g) => g[0]), ['react', 'reply'])
  }
})
test('nhac: lời nhắn quá 1500 ký tự → từ chối, không ghi gì', async () => {
  const t = moi(tin('Mua mực 350k hóa đơn')); await assert.rejects(t.s.nhac(KCHI, ID, 'x'.repeat(1501)), /quá 1500/); assert.equal(t.goi.length, 0)
})
test('nhac: đã nhắc ĐÚNG lý do này → "đã nhắc rồi", không xoá/đăng lại', async () => {
  const reason = (await moi(tin('Mua mực 350k hóa đơn')).s.xem(KCHI, ID)).reason
  const t = moi(tin('Mua mực 350k hóa đơn'), { rep: new Map([[ID, { repMsgId: '555', reason }]]) })
  assert.match(await t.s.nhac(KCHI, ID, 'x'), /đã nhắc rồi/); assert.equal(t.goi.length, 0)
})
test('nhac: tin từng ⚠️ → xoá rep cũ trước khi rep mới', async () => {
  const t = moi(tin('Mua mực 350k hóa đơn'), { rep: new Map([[ID, { repMsgId: '555', reason: 'cũ' }]]) }); await t.s.nhac(KCHI, ID, 'x')
  assert.deepEqual(t.goi.map((g) => g[0]), ['react', 'xoa', 'reply', 'markRepped'])
})
test('nhac reply: KHÔNG có câu "sửa thẳng tin này" (giống scanPhase)', async () => {
  const goc = tin('Mua mực in 350k', { id: '1500' })
  const t = moi(tin('thêm 200k', { message_reference: { message_id: '1500' }, referenced_message: goc })); await t.s.nhac(KCHI, ID, 'Gửi tin mới nhé.')
  assert.doesNotMatch(t.goi[1][3], /Sửa thẳng/); assert.match(t.goi[1][3], /Gửi tin mới nhé\.$/)
  assert.equal(t.goi[2][1][0].reason, 'reply không tính là khoản')
})
test('nhac trên tin bộ máy báo ghi → từ chối', async () => {
  await assert.rejects(moi(tin('Mua mực in 350k')).s.nhac(KCHI, ID, 'x'), /không nhắc được/)
})
test('chế độ nháp: ghi/nhac không gọi gì có ghi, trả bản nháp CÓ CẤU TRÚC (việc + trường + tin gốc) cho dm-nhap', async () => {
  const TIN = { kenh: 'sổ-chi-chị-hiền', tac_gia: 'Hiền', luc: '2026-10-12T03:00:00+00:00', so_anh: 1, chu: 'Mua mực in 350k', ten: { 7: 'Hiền' } }
  const t = moi(tin('Mua mực in 350k', { author: { id: '7', username: 'h', global_name: 'Hiền' } }), { che_do: 'nhap' }); const kq = await t.s.ghi(KCHI, ID)
  assert.equal(t.goi.length, 0); assert.equal(t.anh.length, 0)
  assert.deepEqual(kq, { nhap: { viec: 'ghi_quy', so: 'Quỹ chị Hiền', tab: 'Sổ tiền mặt', loai: 'chi', tien: '350.000đ', hoa_don: 'Không',
    dien_giai: 'Mua mực in', ngay: '12/10/2026', ghi_chu: '', tin: TIN } })
  const t2 = moi(tin('Mua mực 350k hóa đơn'), { che_do: 'nhap' }); const kq2 = await t2.s.nhac(KCHI, ID, 'Ghi rõ nhé.')
  assert.equal(t2.goi.length, 0); assert.equal(kq2.nhap.viec, 'nhac'); assert.match(kq2.nhap.loi_nhac, /^<@7> ⚠️ \*\*Khoản này CHƯA vào sổ\.\*\*\nGhi rõ nhé\./)
  assert.equal(kq2.nhap.tin.chu, 'Mua mực 350k hóa đơn'); assert.deepEqual(kq2.nhap.tin.ten, { 7: 'a' })
  const t3 = moi(tin('Mua mực in 350k', { attachments: [] }), { che_do: 'nhap' }) // thieu_anh
  const kq3 = await t3.s.ghi(KCHI, ID)
  assert.equal(kq3.nhap.viec, 'dan_anh_thieu'); assert.equal(kq3.nhap.tin.so_anh, 0); assert.equal(t3.goi.length, 0)
  const goc = tin('Mua mực in 350k', { id: '1500', author: { id: '8', username: 'minh', global_name: 'Minh Ánh' } }) // reply_chung_tu
  const t4 = moi(tin('', { author: { id: PAYER, username: 'h' }, message_reference: { message_id: '1500' }, referenced_message: goc }), { che_do: 'nhap' })
  assert.deepEqual((await t4.s.ghi(KCHI, ID)).nhap, { viec: 'dinh_chung_tu', so: 'Quỹ chị Hiền', tab: 'Sổ tiền mặt', so_anh: 1,
    goc: { tac_gia: 'Minh Ánh', chu: 'Mua mực in 350k' }, tin: { kenh: 'sổ-chi-chị-hiền', tac_gia: 'h', luc: '2026-10-12T03:00:00+00:00', so_anh: 1, chu: '', ten: { [PAYER]: 'h' } } })
  assert.equal(t4.goi.length, 0); assert.equal(t4.anh.length, 0)
  for (const x of [kq, kq2, kq3]) assert.doesNotMatch(JSON.stringify(x), /[A-Za-z0-9_-]{25,}/) // không lộ ID sheet/Drive
  // số ảnh = ảnh đính TRỰC TIẾP của tin (như chấm công) — ảnh tin forward không tính
  const t5 = moi(tin('Mua mực in 350k', { attachments: [{ filename: 'hd.pdf', content_type: 'application/pdf' }], message_snapshots: [{ message: { attachments: ANH } }] }), { che_do: 'nhap' })
  assert.equal((await t5.s.ghi(KCHI, ID)).nhap.tin.so_anh, 0)
})
test('id từ Claude: msgId/chat_id không phải snowflake → từ chối TRƯỚC khi gọi Discord', async () => {
  const t = moi(tin('Mua mực in 350k'))
  for (const [c, id] of [[KCHI, '../../999/messages/1600000000000000009'], [KCHI, '123'], ['../' + KCHI, ID]])
    for (const f of ['xem', 'ghi']) await assert.rejects(t.s[f](c, id), /id Discord/)
  await assert.rejects(t.s.nhac(KCHI, '1/../2', 'x'), /id Discord/)
  assert.equal(t.doc.length, 0); assert.equal(t.goi.length, 0)
})
test('id từ Claude: chat_id không phải kênh sổ quỹ → từ chối', async () => {
  const t = moi(tin('Mua mực in 350k'))
  await assert.rejects(t.s.ghi('1484009253831315456', ID), /không phải kênh sổ quỹ/) // guildId
  await assert.rejects(t.s.ghi('1500000000000000000', ID), /không phải kênh sổ quỹ/)
  assert.equal(t.doc.length, 0)
})
test('tin trả về thuộc kênh khác / id khác → từ chối, không commit', async () => {
  const t = moi(tin('Mua mực in 350k', { channel_id: '1500000000000000000' }))
  await assert.rejects(t.s.ghi(KCHI, ID), /không thuộc kênh/); assert.equal(t.goi.length, 0)
  const t2 = moi(tin('Mua mực in 350k', { id: '1600000000000000009' }))
  await assert.rejects(t2.s.ghi(KCHI, ID), /không thuộc kênh/); assert.equal(t2.goi.length, 0)
})
test('chuaXuLy: bỏ bot/ghim/seen/repped/cũ hơn 7 ngày; trả {chat_id, message_id}', async () => {
  const m = (id, o = {}) => tin('Mua mực in 350k', { id, ...o })
  const t = moi(null, { seen: ['2'], rep: new Map([['3', {}]]), ganDay: {
    [KCHI]: [m('6'), m('1', { author: { id: '9', bot: true } }), m('2'), m('3'), m('4', { pinned: true }), m('5', { timestamp: '2026-10-04T03:00:00+00:00' })],
    [KTRANG]: [m('7', { timestamp: '2026-10-05T06:00:00+00:00' })],
  } })
  assert.deepEqual(await t.s.chuaXuLy(), { ds: [{ chat_id: KCHI, message_id: '6' }, { chat_id: KTRANG, message_id: '7' }], loi: [] })
})
test('chuaXuLy: một kênh đọc hỏng → vẫn trả các kênh còn lại + tên kênh hỏng', async () => {
  const t = moi(null, { ganDay: { [KCHI]: [tin('Mua mực in 350k', { id: '6' })], [KTRANG]: new Error('layGanDay 500') } })
  assert.deepEqual(await t.s.chuaXuLy(), { ds: [{ chat_id: KCHI, message_id: '6' }], loi: ['sổ-chị-trang'] })
})
test('phuThuocSoQuyThat: đủ hàm thật, không gọi mạng', () => {
  const d = phuThuocSoQuyThat()
  for (const f of ['layTin', 'layGanDay', 'react', 'unreact', 'reply', 'xoa']) assert.equal(typeof d.discord[f], 'function', f)
  for (const f of ['loadProcessed', 'loadRepped', 'commit', 'markRepped']) assert.equal(typeof d.books[f], 'function', f)
  assert.equal(typeof d.drive.luuAnh, 'function'); assert.equal(typeof d.mirror, 'function')
})
test('discord.layTin: 404 → null, đúng đường REST; layGanDay đòi mảng', async () => {
  const { layTin, layGanDay } = phuThuocSoQuyThat().discord
  const cu = globalThis.fetch, urls = []
  try {
    globalThis.fetch = async (u) => { urls.push(String(u)); return new Response('{}', { status: 404 }) }
    assert.equal(await layTin(KCHI, ID), null)
    globalThis.fetch = async (u) => { urls.push(String(u)); return new Response(JSON.stringify({ id: ID }), { status: 200 }) }
    assert.deepEqual(await layTin(KCHI, ID), { id: ID })
    await assert.rejects(layGanDay(KCHI), /layGanDay/)
    await assert.rejects(layTin(KCHI, '../../999/messages/1600000000000000009'), /id Discord/) // không fetch
  } finally { globalThis.fetch = cu }
  assert.deepEqual(urls, [`https://discord.com/api/v10/channels/${KCHI}/messages/${ID}`, `https://discord.com/api/v10/channels/${KCHI}/messages/${ID}`,
    `https://discord.com/api/v10/channels/${KCHI}/messages?limit=100`])
})

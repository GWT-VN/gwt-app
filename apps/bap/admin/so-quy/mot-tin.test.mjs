// admin/so-quy/mot-tin.test.mjs — sổ quỹ từng tin: xem / ghi / nhac / chuaXuLy (+ chế độ nháp). Mọi I/O là đối tượng giả.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
process.env.HOME = mkdtempSync(join(tmpdir(), 'h-')) // khoá ghi nằm trong HOME giả
const { taoSoQuy, phuThuocSoQuyThat } = await import('./mot-tin.mjs')
const { repText } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
const { KHOA_GHI } = await import('../chung/khoa.mjs')
const KCHI = '1524362634768547851', KTRANG = '1524362923881791509'
const PAYER = '1481522492966305882'
const ID = '1600000000000000001'
const ANH = [{ url: 'https://x/a.jpg', filename: 'a.jpg', content_type: 'image/jpeg', size: 10 }]
const tin = (content, o = {}) => ({ id: ID, channel_id: KCHI, timestamp: '2026-10-12T03:00:00+00:00', content,
  author: { id: '7', username: 'a' }, attachments: ANH, ...o })
const NOW = () => Date.parse('2026-10-12T05:00:00Z')
function moi(m, { seen = [], rep = new Map(), che_do = 'that', ganDay = {}, repId = '999', dongSo = [], tins = {}, taiAnh, lanCan = [], hongSo } = {}) {
  const goi = [], anh = [], doc = [], docSo = []
  const seenSet = new Set(seen)
  const discord = { layTin: async (...a) => { doc.push(a); const x = tins[a[1]]; if (x instanceof Error) throw x; return x !== undefined ? x : m }, layGanDay: async (cid) => { if (ganDay[cid] instanceof Error) throw ganDay[cid]; return ganDay[cid] ?? [] },
    lanCan: async () => { if (lanCan instanceof Error) throw lanCan; return lanCan },
    react: async (...a) => goi.push(['react', ...a]), unreact: async (...a) => goi.push(['unreact', ...a]),
    reply: async (...a) => { goi.push(['reply', ...a]); if (repId instanceof Error) throw repId; return repId }, xoa: async (...a) => goi.push(['xoa', ...a]) }
  const hongNeu = (ten) => { if (hongSo === ten) throw new Error('Sheets 500') }
  const books = { loadProcessed: async () => { hongNeu('loadProcessed'); return new Set(seenSet) }, loadRepped: async () => { hongNeu('loadRepped'); return rep },
    commit: async (o) => goi.push(['commit', o.tab, o.rows[0]?.[2], o.msgIds, o.rows[0]?.[12], o.rows[0]?.[6]]), markRepped: async (s, e) => goi.push(['markRepped', e]),
    docDongSo: async (...a) => { docSo.push(a); if (dongSo instanceof Error) throw dongSo; return dongSo.map((x) => ({ ...x })) } }
  const drive = { luuAnh: async (...a) => { anh.push(a); return 'https://drive/x' } }
  return { goi, anh, doc, docSo, seenSet, s: taoSoQuy({ discord, books, drive, mirror: async () => goi.push(['mirror']), che_do, now: NOW, ...(taiAnh && { taiAnh }) }) }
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
test('kênh Trang (2026-10-23): bộ máy tự chọn quỹ — mặc định Quỹ tiền mặt, ghi rõ "quỹ chị Trang" → Quỹ chị Trang; mọi lời đè quy bị từ chối; khai_quy luôn true', async () => {
  const tr = (c) => tin(c, { channel_id: KTRANG })
  for (const [c, quy] of [['chi Mua mực in 350k tạm ưng', 'tamung'], ['chi Mua mực in 350k tien mat', 'tienmat'], ['chi Mua mực in 350k', 'default']]) {
    const x = moi(tr(c)); await assert.rejects(x.s.ghi(KTRANG, ID, { quy }), /không được đè/, c); assert.equal(x.goi.length, 0)
  }
  const a = await moi(tr('chi Mua mực in 350k có hóa đơn')).s.xem(KTRANG, ID)
  assert.equal(a.khai_quy, true); assert.equal(a.du_kien.tab, 'Quỹ tiền mặt')
  const b = await moi(tr('chi Mua mực in 350k quỹ chị Trang')).s.xem(KTRANG, ID)
  assert.equal(b.khai_quy, true); assert.equal(b.du_kien.tab, 'Quỹ chị Trang')
  const t = moi(tr('chi Mua mực in 350k')); await t.s.ghi(KTRANG, ID)
  assert.equal(t.goi[0][1], 'Quỹ tiền mặt')
})
test('ghi với loai đè (kênh Trang thiếu tiền tố) → chạy bộ máy trên bản sao, diễn giải KHÔNG mang tiền tố', async () => {
  const m = tin('chi.50k Mua nước (bàn họp)', { channel_id: KTRANG })
  assert.match((await moi(m).s.xem(KTRANG, ID)).reason, /^kênh Trang: thiếu tiền tố/)
  const t = moi(m); await t.s.ghi(KTRANG, ID, { loai: 'chi', ghiChuThem: 'chi.' })
  assert.equal(t.goi[0][1], 'Quỹ tiền mặt'); assert.equal(t.goi[0][2], 'Mua nước'); assert.doesNotMatch(t.goi[0][2], /chi/)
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
  for (const f of ['loadProcessed', 'loadRepped', 'commit', 'markRepped', 'docDongSo']) assert.equal(typeof d.books[f], 'function', f)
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

// ── Dũng 2026-10-14: Bắp đọc số tiền từ ảnh (so_tien_anh) + chặn ghi trùng (nghi trùng / trả lời "khác") ──
const FPT = 'Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển'
const KHONG_SO = "không thấy số tiền — thêm 'đ' hoặc dấu chấm ngăn nghìn (vd 720.000đ)"
// Dòng sổ của tin MỚI 54.194đ (đã ghi hôm sau) — cùng người, cùng số tiền, ngày gần, diễn giải gõ khác chút.
// R1 (fix round 2): gõ lại NGẮN, khác hẳn chữ tin cũ — luật "tin gửi lại" không xét diễn giải nên vẫn bắt.
const DONG_FPT = { tab: 'Sổ tiền mặt', ngay: '13/10/2026', dienGiai: 'Thanh toán FPT T9', nguoi: 'a', thu: 0, chi: 54194 }
const GIU = () => new Map([[ID, { repMsgId: '555', reason: KHONG_SO }]]) // tin cũ đã bị ⚠️ "không thấy số tiền"
test('so_tien_anh: tin "không thấy số tiền" + ảnh → ghi đúng bộ máy từ chữ, chỉ thay số tiền; Ghi chú "Bắp đọc từ ảnh"; dọn ⚠️ + lời nhắc cũ của bot', async () => {
  const t = moi(tin(FPT), { rep: new Map([[ID, { repMsgId: '555', reason: KHONG_SO }]]) })
  assert.equal((await t.s.xem(KCHI, ID)).reason, KHONG_SO)
  const kq = await t.s.ghi(KCHI, ID, { soTienAnh: 54194 })
  const ten = (g) => (g[0] === 'commit' || g[0] === 'mirror' ? g[0] : g[0] === 'xoa' ? `xoa ${g[2]}` : `${g[0]} ${g[3]}`)
  assert.deepEqual(t.goi.map(ten), ['commit', 'unreact ⚠️', 'xoa 555', 'react ✅', 'mirror'])
  assert.deepEqual(t.goi[0].slice(1), ['Sổ tiền mặt', FPT, [ID], 'Bắp đọc từ ảnh: 54.194đ', 54194])
  assert.equal(t.anh.length, 1); assert.match(kq, /^đã ghi: CHI 54\.194đ/)
  assert.equal(t.docSo.length, 1) // đọc dòng sổ MỘT lần cho lần ghi (kiểm trùng)
})
test('so_tien_anh bị từ chối khi bộ máy KHÔNG báo "không thấy số tiền" / tin không có ảnh trực tiếp / số không phải nguyên dương — 0 ghi', async () => {
  const tu = async (m, kenh, so, re) => { const t = moi(m); await assert.rejects(t.s.ghi(kenh, ID, { soTienAnh: so }), re); assert.equal(t.goi.length + t.anh.length, 0) }
  await tu(tin('Mua mực in 350k'), KCHI, 54194, /không ghi được.*số tiền từ ảnh chỉ/) // chữ đã có số
  await tu(tin('Mua mực 350k hóa đơn'), KCHI, 54194, /không ghi được.*hóa đơn khai chưa rõ/)
  await tu(tin('chi cước mạng', { channel_id: KTRANG, attachments: [] }), KTRANG, 54194, /không ghi được.*ảnh/) // không ảnh
  await tu(tin('cước mạng', { channel_id: KTRANG }), KTRANG, 54194, /không ghi được.*kênh Trang/) // lý do khác
  await tu(tin(FPT, { attachments: [], message_snapshots: [{ message: { attachments: ANH } }] }), KCHI, 54194, /không ghi được/) // ảnh forward không tính
  for (const so of [0, -5, 1.5, '54194', NaN]) await tu(tin(FPT), KCHI, so, /số tiền từ ảnh phải là số nguyên VND > 0/)
  // đổi ý sau khi có số: lý do mới (hoá đơn mơ hồ hiện ra khi đã có số) → từ chối, mang lý do bộ máy
  await tu(tin('Cước FPT hoá đơn'), KCHI, 54194, /không ghi được.*hóa đơn khai chưa rõ/)
})
test('so_tien_anh nháp: DM "Sẽ ghi (Bắp đọc số tiền từ ảnh)" dữ liệu đủ, 0 ghi', async () => {
  const t = moi(tin(FPT), { che_do: 'nhap' })
  const { nhap } = await t.s.ghi(KCHI, ID, { soTienAnh: 54194 })
  assert.deepEqual({ ...nhap, tin: undefined }, { viec: 'ghi_quy', so: 'Quỹ chị Hiền', tab: 'Sổ tiền mặt', loai: 'chi', tien: '54.194đ', hoa_don: 'Không',
    dien_giai: FPT, ngay: '12/10/2026', ghi_chu: 'Bắp đọc từ ảnh: 54.194đ', doc_anh: true, tin: undefined })
  assert.equal(t.goi.length + t.anh.length, 0)
})
test('FPT thật: tin mới 54.194đ đã ghi (gõ ngắn "Thanh toán FPT T9") → sửa tin cũ (đã ⚠️) thêm 54.194đ ⇒ "nghi trùng", ghi từ chối', async () => {
  const sua = moi(tin(`${FPT} 54.194đ`), { dongSo: [DONG_FPT], rep: GIU() })
  const x = await sua.s.xem(KCHI, ID)
  assert.deepEqual([x.ket_qua, x.reason], ['nhac', 'nghi trùng: đã có dòng 13/10/2026 · Thanh toán FPT T9 · 54.194đ'])
  await assert.rejects(sua.s.ghi(KCHI, ID), /không ghi được.*nghi trùng/); assert.equal(sua.goi.length + sua.anh.length, 0)
  // cùng tin nhưng CHƯA từng bị giữ (tin mới) → luật gửi đúp: khác diễn giải → ghi
  assert.equal((await moi(tin(`${FPT} 54.194đ`), { dongSo: [DONG_FPT] }).s.xem(KCHI, ID)).ket_qua, 'ghi')
})
test('R1 (b) gửi đúp: tin mới cùng người/số/hướng/ngày + diễn giải bằng nhau (bỏ dấu, hoa, cách) → nghi trùng; khác ngày → ghi', async () => {
  const d = { tab: 'Sổ tiền mặt', ngay: '12/10/2026', dienGiai: 'Mua mực in', nguoi: 'a', thu: 0, chi: 350000 }
  assert.match((await moi(tin('MUA  muc in 350k'), { dongSo: [d] }).s.xem(KCHI, ID)).reason, /^nghi trùng: đã có dòng 12\/10\/2026 · Mua mực in · 350\.000đ/)
  assert.equal((await moi(tin('Mua mực in 350k'), { dongSo: [{ ...d, ngay: '11/10/2026' }] }).s.xem(KCHI, ID)).ket_qua, 'ghi')
})
test('R3: so_tien_anh khác số trơn ≥ 4 chữ số trong chữ → từ chối "số trong chữ khác số đọc từ ảnh", 0 ghi; bằng → ghi', async () => {
  const t = moi(tin('Tạm ứng 500000 cho anh Hùng'))
  await assert.rejects(t.s.ghi(KCHI, ID, { soTienAnh: 5000000 }), /không ghi được.*số trong chữ khác số đọc từ ảnh/)
  assert.equal(t.goi.length + t.anh.length, 0)
  const t2 = moi(tin('Tạm ứng 500000 cho anh Hùng')); await t2.s.ghi(KCHI, ID, { soTienAnh: 500000 }); assert.equal(t2.goi[0][5], 500000)
})
// Fix round 3 (controller N2, thay fix round 1): ảnh đọc ra khoản trùng → GIỮ "nghi trùng" như đường gõ số (không tự đóng).
const TRUNG_FPT = 'nghi trùng: đã có dòng 13/10/2026 · Thanh toán FPT T9 · 54.194đ'
test('FPT thật, đường ảnh: tin cũ không số + ảnh đọc 54.194 trùng dòng 13/10 → GIỮ: ⚠️ + lời nhắc nghi trùng chuẩn, _rep "nghi trùng … · từ ảnh: 54194", 0 dòng, KHÔNG ✅', async () => {
  const t = moi(tin(FPT), { dongSo: [DONG_FPT], rep: GIU(), repId: '777' })
  const kq = await t.s.ghi(KCHI, ID, { soTienAnh: 54194 })
  const ten = (g) => (g[0] === 'markRepped' ? g[0] : g[0] === 'xoa' ? `xoa ${g[2]}` : g[0] === 'reply' ? 'reply' : `${g[0]} ${g[3]}`)
  assert.deepEqual(t.goi.map(ten), ['react ⚠️', 'xoa 555', 'reply', 'markRepped'])
  assert.equal(t.goi[2][3], repText('7', TRUNG_FPT)); assert.deepEqual(t.goi[2][4], { mentions: ['7'] })
  assert.deepEqual(t.goi[3][1], [{ msgId: ID, repMsgId: '777', reason: `${TRUNG_FPT} · từ ảnh: 54194` }])
  assert.ok(!t.goi.some((g) => g[0] === 'commit' || (g[0] === 'react' && g[3] === '✅'))); assert.equal(t.anh.length, 0)
  assert.match(kq, /^đã giữ \(nghi trùng\): tin \d+/)
  // gọi lại (Bắp đọc ảnh lần nữa) → tin đang giữ từ ảnh: số đã ghi nhận là chuẩn → từ chối (fix round 4), 0 ghi
  const t2 = moi(tin(FPT), { dongSo: [DONG_FPT], rep: new Map([[ID, { repMsgId: '777', reason: `${TRUNG_FPT} · từ ảnh: 54194` }]]) })
  await assert.rejects(t2.s.ghi(KCHI, ID, { soTienAnh: 54194 }), /tin đang giữ nghi trùng/); assert.deepEqual(t2.goi, [])
})
test('giữ nghi trùng (ảnh): nháp → DM "Sẽ nhắc" với lời nhắc chuẩn, 0 ghi; Discord không nhận trả lời → ném, không _rep', async () => {
  const n = moi(tin(FPT), { dongSo: [DONG_FPT], rep: GIU(), che_do: 'nhap' })
  const { nhap } = await n.s.ghi(KCHI, ID, { soTienAnh: 54194 })
  assert.equal(nhap.viec, 'nhac'); assert.equal(nhap.loi_nhac, repText('7', TRUNG_FPT)); assert.equal(n.goi.length + n.anh.length, 0)
  const t = moi(tin(FPT), { dongSo: [DONG_FPT], rep: GIU(), repId: '' })
  await assert.rejects(t.s.ghi(KCHI, ID, { soTienAnh: 54194 }), /không giữ được/); assert.ok(!t.goi.some((g) => g[0] === 'markRepped' || g[0] === 'commit'))
})
test('ca review: "Đổ xăng" chỉ ảnh (đã ⚠️) đọc 100k, trùng một dòng xăng 100k hợp lệ ngày sau → GIỮ; tác giả trả lời "khác" → GHI bằng số trên ảnh', async () => {
  const XANG = { tab: 'Sổ tiền mặt', ngay: '14/10/2026', dienGiai: 'Đổ xăng xe máy', nguoi: 'a', thu: 0, chi: 100000 }
  const t = moi(tin('Đổ xăng'), { dongSo: [XANG], rep: GIU(), repId: '1600000000000000005' })
  assert.match(await t.s.ghi(KCHI, ID, { soTienAnh: 100000 }), /^đã giữ/)
  const lyDo = t.goi.find((g) => g[0] === 'markRepped')[1][0].reason
  assert.equal(lyDo, 'nghi trùng: đã có dòng 14/10/2026 · Đổ xăng xe máy · 100.000đ · từ ảnh: 100000')
  const kh = tin('khác', { id: '1600000000000000006', attachments: [], message_reference: { message_id: '1600000000000000005' }, referenced_message: { id: '1600000000000000005', author: { id: '1', bot: true } } })
  const t2 = moi(kh, { tins: { [ID]: tin('Đổ xăng') }, dongSo: [XANG], rep: new Map([[ID, { repMsgId: '1600000000000000005', reason: lyDo }]]) })
  assert.equal((await t2.s.xem(KCHI, '1600000000000000006')).ket_qua, 'xac_nhan_khac')
  await t2.s.ghi(KCHI, '1600000000000000006')
  const c = t2.goi.find((g) => g[0] === 'commit')
  assert.deepEqual([c[2], c[3], c[4], c[5]], ['Đổ xăng', [ID, '1600000000000000006'], 'Bắp đọc từ ảnh: 100.000đ', 100000])
  assert.ok(t2.goi.some((g) => g[0] === 'react' && g[2] === '1600000000000000006' && g[3] === '✅'))
})
test('ship 31k hai lần khác nội dung → KHÔNG nghi trùng, ghi bình thường', async () => {
  const t = moi(tin('Ship hàng cho khách Hà Đông 31k'), { dongSo: [{ ...DONG_FPT, dienGiai: 'Ship hàng cho khách Cầu Giấy', chi: 31000 }] })
  assert.equal((await t.s.xem(KCHI, ID)).ket_qua, 'ghi')
  await t.s.ghi(KCHI, ID); assert.equal(t.goi[0][0], 'commit')
})
test('đọc dòng sổ hỏng → ghi ném (không ghi khi chưa kiểm được trùng), 0 ghi', async () => {
  const t = moi(tin('Mua mực in 350k'), { dongSo: new Error('Sheets 503') })
  await assert.rejects(t.s.ghi(KCHI, ID), /Sheets 503/); assert.equal(t.goi.length + t.anh.length, 0)
})
test('nhac nghi trùng: lời Claude, KHÔNG câu "sửa thẳng tin này"; _rep ghi đúng lý do bộ máy', async () => {
  const t = moi(tin(`${FPT} 54.194đ`), { dongSo: [DONG_FPT], rep: GIU() })
  await t.s.nhac(KCHI, ID, 'Sổ đã có dòng này. Khoản khác thì trả lời `khác`.')
  assert.equal(t.goi.find((g) => g[0] === 'reply')[3], '<@7> ⚠️ **Khoản này CHƯA vào sổ.**\nSổ đã có dòng này. Khoản khác thì trả lời `khác`.')
  assert.match(t.goi.find((g) => g[0] === 'markRepped')[1][0].reason, /^nghi trùng: đã có dòng 13\/10\/2026/)
})
// Trả lời "khác": tin GỐC nghi trùng + trả lời của tác giả (vào tin gốc hoặc vào lời nhắc của bot) → ghi tin gốc.
const ID_REP = '1600000000000000002', ID_KHAC = '1600000000000000003' // R6: "khác" phải SAU lời nhắc nghi trùng
const GIU_TRUNG = (repMsgId = ID_REP) => new Map([[ID, { repMsgId, reason: 'nghi trùng: x' }]])
const goc = (o = {}) => tin(`${FPT} 54.194đ`, { id: ID, ...o })
const khac = (ref, o = {}) => tin('khác', { id: ID_KHAC, attachments: [], message_reference: { message_id: ref }, referenced_message: { id: ref, author: { id: '1', bot: true } }, ...o })
test('khác → xem trả xac_nhan_khac (du_kien của tin gốc); ghi: commit dòng tin gốc + _state cả hai, dọn ⚠️/lời nhắc gốc, ✅ gốc rồi ✅ trả lời', async () => {
  for (const ref of [ID, ID_REP]) { // trả lời thẳng tin gốc · trả lời lời nhắc của bot (repMsgId trong _rep)
    const t = moi(khac(ref), { tins: { [ID]: goc() }, dongSo: [DONG_FPT], rep: GIU_TRUNG() })
    const x = await t.s.xem(KCHI, ID_KHAC)
    assert.equal(x.ket_qua, 'xac_nhan_khac'); assert.deepEqual([x.du_kien.so_tien, x.du_kien.dien_giai], [54194, FPT])
    const kq = await t.s.ghi(KCHI, ID_KHAC)
    const ten = (g) => (g[0] === 'commit' || g[0] === 'mirror' ? g[0] : g[0] === 'xoa' ? `xoa ${g[2]}` : `${g[0]} ${g[2]} ${g[3]}`)
    assert.deepEqual(t.goi.map(ten), ['commit', `unreact ${ID} ⚠️`, `xoa ${ID_REP}`, `react ${ID} ✅`, `react ${ID_KHAC} ✅`, 'mirror'])
    assert.deepEqual(t.goi[0].slice(1, 4), ['Sổ tiền mặt', FPT, [ID, ID_KHAC]])
    assert.equal(t.anh[0][0].id, ID) // ảnh chứng từ của tin GỐC
    assert.match(kq, /^đã ghi: CHI 54\.194đ.*tác giả trả lời "khác"/)
  }
})
test('khác: người khác / gốc đã ghi / kèm chữ khác / TRƯỚC lời nhắc (R6) / gốc chưa từng nhắc nghi trùng → im, ghi từ chối, 0 ghi', async () => {
  const o = { tins: { [ID]: goc() }, dongSo: [DONG_FPT], rep: GIU_TRUNG() }
  const ca = [
    [khac(ID, { author: { id: '8', username: 'b' } }), o],
    [khac(ID), { ...o, seen: [ID] }],
    [khac(ID, { content: 'khác nhé' }), o],
    [khac(ID), { ...o, rep: GIU_TRUNG('1600000000000000004') }], // lời nhắc mới hơn trả lời
    [khac(ID), { ...o, rep: new Map([[ID, { repMsgId: ID_REP, reason: KHONG_SO }]]) }],
  ]
  for (const [m, o] of ca) {
    const t = moi(m, o)
    assert.equal((await t.s.xem(KCHI, ID_KHAC)).ket_qua, 'im', JSON.stringify(m.author) + m.content)
    await assert.rejects(t.s.ghi(KCHI, ID_KHAC), /không ghi được/); assert.equal(t.goi.length + t.anh.length, 0)
  }
})
test('khác: đọc tin gốc hỏng → ném (lượt sau), không ✅ trả lời', async () => {
  const t = moi(khac(ID), { tins: { [ID]: new Error('layTin 500') }, dongSo: [DONG_FPT], rep: GIU_TRUNG() })
  await assert.rejects(t.s.ghi(KCHI, ID_KHAC), /layTin 500/); assert.equal(t.goi.length, 0)
})
test('khác nháp: DM "Sẽ ghi (tác giả trả lời khác)" với tin GỐC, 0 ghi', async () => {
  const t = moi(khac(ID), { tins: { [ID]: goc() }, dongSo: [DONG_FPT], rep: GIU_TRUNG(), che_do: 'nhap' })
  const { nhap } = await t.s.ghi(KCHI, ID_KHAC)
  assert.equal(nhap.khac, true); assert.equal(nhap.tien, '54.194đ'); assert.equal(nhap.tin.chu, `${FPT} 54.194đ`); assert.equal(t.goi.length, 0)
})
test('chuaXuLy({ caThieuSoTien }): CHỈ tin đã nhắc "không thấy số tiền" còn trong 7 ngày, có ảnh trực tiếp, chưa ghi; mặc định giữ nguyên', async () => {
  const m = (id, o = {}) => tin(FPT, { id, ...o })
  const rep = new Map([['2', { repMsgId: '9', reason: KHONG_SO }], ['3', { repMsgId: '9', reason: 'hóa đơn khai chưa rõ: x' }],
    ['4', { repMsgId: '9', reason: KHONG_SO }], ['5', { repMsgId: '9', reason: KHONG_SO }], ['6', { repMsgId: '9', reason: KHONG_SO }]])
  const lo = [m('1'), m('2'), m('3'), m('4', { attachments: [] }), m('5', { timestamp: '2026-10-04T03:00:00+00:00' }), m('6')]
  const t = moi(null, { seen: ['6'], rep, ganDay: { [KCHI]: lo } })
  assert.deepEqual(await t.s.chuaXuLy({ caThieuSoTien: true }), { ds: [{ chat_id: KCHI, message_id: '2' }], loi: [] })
  assert.deepEqual(await t.s.chuaXuLy(), { ds: [{ chat_id: KCHI, message_id: '1' }], loi: [] })
})
// xem_anh_quy: chỉ đọc; rào id/kênh/tin như xem; ảnh ĐÍNH TRỰC TIẾP (ảnh tin forward không tính), rào tải dùng chung chung/anh.mjs.
const CDN = 'https://cdn.discordapp.com/attachments/1/2/'
test('anh: rào id / kênh / tin trước khi tải; chỉ ảnh đính trực tiếp; trả chữ + ảnh base64; không ghi gì', async () => {
  const tai = [], taiAnh = async (u) => { tai.push(u); return new Response(new TextEncoder().encode(`anh:${u.split('/').pop()}`)) }
  const t0 = moi(tin(FPT), { taiAnh })
  await assert.rejects(t0.s.anh(KCHI, '123'), /id Discord/); await assert.rejects(t0.s.anh('1500000000000000000', ID), /không phải kênh sổ quỹ/)
  await assert.rejects(moi(tin(FPT, { channel_id: KTRANG }), { taiAnh }).s.anh(KCHI, ID), /không thuộc kênh/)
  assert.equal(tai.length, 0)
  const atts = [{ url: CDN + 'hd.jpg', filename: 'hd.jpg', content_type: 'image/jpeg', size: 9 }, { url: CDN + 'x.pdf', filename: 'x.pdf', content_type: 'application/pdf', size: 9 },
    { url: 'https://evil.example/y.png', filename: 'y.png', content_type: 'image/png', size: 9 }]
  const t = moi(tin(FPT, { attachments: atts, message_snapshots: [{ message: { attachments: [{ url: CDN + 'fw.jpg', filename: 'fw.jpg', content_type: 'image/jpeg' }] } }] }), { taiAnh })
  const r = await t.s.anh(KCHI, ID)
  assert.equal(r.chu, FPT)
  assert.deepEqual(r.anh.map((x) => [x.mimeType, Buffer.from(x.data, 'base64').toString()]), [['image/jpeg', 'anh:hd.jpg']])
  assert.deepEqual(r.bo_qua, ['y.png: không phải link Discord'])
  assert.deepEqual(tai, [CDN + 'hd.jpg']); assert.equal(t.goi.length, 0)
})
test('đè loai (kênh Trang) cũng qua chặn ghi trùng: bản sao ghi được mà sổ đã có dòng giống → từ chối nghi trùng, 0 ghi', async () => {
  const m = tin('chi.50k Mua nước cho khách', { channel_id: KTRANG })
  const t = moi(m, { dongSo: [{ tab: 'Quỹ chị Trang', ngay: '12/10/2026', dienGiai: 'Mua nước cho khách', nguoi: 'a', thu: 0, chi: 50000 }] })
  await assert.rejects(t.s.ghi(KTRANG, ID, { loai: 'chi', ghiChuThem: 'chi.' }), /không ghi được.*nghi trùng/)
  assert.equal(t.goi.length + t.anh.length, 0)
})

// R8 (fix round 2): "xét lại 1 lần" — Bắp đã xem ảnh rồi nhắc → _rep mang dấu " · đã xét ảnh"; quét bù ca_thieu_so_tien bỏ tin đó.
const XET = ' · đã xét ảnh'
const taiGia = async () => new Response(new TextEncoder().encode('anh'))
const ANH_CDN = [{ url: 'https://cdn.discordapp.com/attachments/1/2/hd.jpg', filename: 'hd.jpg', content_type: 'image/jpeg', size: 9 }]
test('R8: đã xem_anh_quy rồi nhac → lý do lưu kèm dấu; tin đã nhắc cùng lý do → KHÔNG đăng lại, chỉ ghi _rep kèm dấu (giữ id lời nhắc)', async () => {
  const t = moi(tin(FPT, { attachments: ANH_CDN }), { taiAnh: taiGia, repId: '777' })
  await t.s.anh(KCHI, ID); await t.s.nhac(KCHI, ID, 'Chưa đọc rõ số tiền trên ảnh, gõ số nhé.')
  assert.deepEqual(t.goi.find((g) => g[0] === 'markRepped')[1], [{ msgId: ID, repMsgId: '777', reason: KHONG_SO + XET }])
  const t2 = moi(tin(FPT, { attachments: ANH_CDN }), { taiAnh: taiGia, rep: GIU() })
  await t2.s.anh(KCHI, ID)
  assert.match(await t2.s.nhac(KCHI, ID, 'x'), /^đã nhắc rồi.*đã xét ảnh/)
  assert.deepEqual(t2.goi, [['markRepped', [{ msgId: ID, repMsgId: '555', reason: KHONG_SO + XET }]]])
  // đã có dấu → im hẳn; chưa xem ảnh → như cũ (không dấu)
  const t3 = moi(tin(FPT, { attachments: ANH_CDN }), { taiAnh: taiGia, rep: new Map([[ID, { repMsgId: '555', reason: KHONG_SO + XET }]]) })
  await t3.s.anh(KCHI, ID); assert.match(await t3.s.nhac(KCHI, ID, 'x'), /^đã nhắc rồi/); assert.deepEqual(t3.goi, [])
  const t4 = moi(tin(FPT), { repId: '777' }); await t4.s.nhac(KCHI, ID, 'x')
  assert.equal(t4.goi.find((g) => g[0] === 'markRepped')[1][0].reason, KHONG_SO)
})
test('R8: chuaXuLy({ caThieuSoTien }) bỏ tin đã xét ảnh', async () => {
  const m = (id) => tin(FPT, { id })
  const rep = new Map([['2', { repMsgId: '9', reason: KHONG_SO }], ['3', { repMsgId: '9', reason: KHONG_SO + XET }]])
  const t = moi(null, { rep, ganDay: { [KCHI]: [m('2'), m('3')] } })
  assert.deepEqual(await t.s.chuaXuLy({ caThieuSoTien: true }), { ds: [{ chat_id: KCHI, message_id: '2' }], loi: [] })
})
test('nhac trên tin đang GIỮ nghi trùng (chưa sửa từ lần nhắc) → không đổi lý do, không đăng lại', async () => {
  const rem = String(((BigInt(Date.parse('2026-10-12T04:00:00Z')) - 1420070400000n) << 22n))
  const t = moi(tin(FPT), { rep: new Map([[ID, { repMsgId: rem, reason: 'nghi trùng: đã có dòng 13/10/2026 · Thanh toán FPT T9 · 54.194đ · từ ảnh: 54194' }]]) })
  assert.match(await t.s.nhac(KCHI, ID, 'x'), /^đang giữ nghi trùng/); assert.deepEqual(t.goi, [])
})
test('round 4: so_tien_anh bị từ chối khi tin đang giữ nghi trùng từ ảnh (số đã ghi nhận là chuẩn)', async () => {
  const rem = String(((BigInt(Date.parse('2026-10-12T04:00:00Z')) - 1420070400000n) << 22n))
  const t = moi(tin(FPT), { dongSo: [], rep: new Map([[ID, { repMsgId: rem, reason: 'nghi trùng: đã có dòng 13/10/2026 · Thanh toán FPT T9 · 54.194đ · từ ảnh: 54194' }]]) })
  await assert.rejects(t.s.ghi(KCHI, ID, { soTienAnh: 60000 }), /tin đang giữ nghi trùng — chờ 'khác' hoặc sửa tin/)
  assert.equal(t.goi.length + t.anh.length, 0)
})
test('round 4: "khác" giải phóng tin giữ kể cả khi không còn dòng trùng (từng tin)', async () => {
  const t = moi(khac(ID), { tins: { [ID]: goc() }, dongSo: [], rep: GIU_TRUNG() })
  assert.equal((await t.s.xem(KCHI, ID_KHAC)).ket_qua, 'xac_nhan_khac')
  await t.s.ghi(KCHI, ID_KHAC)
  assert.equal(t.goi.filter((g) => g[0] === 'commit').length, 1); assert.deepEqual(t.goi.find((g) => g[0] === 'commit')[3], [ID, ID_KHAC])
})

// ── Dũng 2026-10-21: gộp cụm tin gửi liền (ca chị Bình) — lệnh tự gộp, Bắp không ghép tay ──
const anhCdn = (n, k = 'a') => Array.from({ length: n }, (_, i) => ({ url: `https://cdn.discordapp.com/attachments/1/2/${k}${i}.jpg`, filename: `${k}${i}.jpg`, content_type: 'image/jpeg', size: 9 }))
// phut = số phút TRƯỚC NOW (05:00Z)
const cum = (id, phut, content = '', nAnh = 0, o = {}) => tin(content, { id: `16000000000000002${String(id).padStart(2, '0')}`, timestamp: new Date(NOW() - phut * 60_000).toISOString(), attachments: anhCdn(nAnh, `m${id}-`), ...o })
const KHONG_SO_REP = (repMsgId) => ({ repMsgId, reason: KHONG_SO })
// Bình 21/10 09:35: A (2 ảnh) + B (1 ảnh) + C "Mua bảo ôn 110k" trong một phút; sau khởi động lại A/B đã bị ⚠️ "không thấy số tiền", C đã 📷.
const binh = (phut = 1, chuC = 'Mua bảo ôn 110k') => [cum(1, phut + 0.6, '', 2), cum(2, phut + 0.3, '', 1), cum(3, phut, chuC)]
const ma = (x) => x.id
const tenGoi = (g) => (g[0] === 'commit' || g[0] === 'mirror' ? g[0] : g[0] === 'xoa' ? `xoa ${g[2]}` : `${g[0]} ${g[2].slice(-2)} ${g[3]}`)
test('Bình: A(2 ảnh)+B(1 ảnh)+C "Mua bảo ôn 110k" trong 1 phút → MỘT dòng 110.000đ, 3 ảnh, _state A,B,C, ✅ cả ba, gỡ 📷/⚠️ + xoá lời nhắc cũ', async () => {
  const [A, B, C] = binh()
  const t = moi(C, { lanCan: [B, A], rep: new Map([[A.id, KHONG_SO_REP('555')], [B.id, KHONG_SO_REP('556')]]) })
  const x = await t.s.xem(KCHI, C.id)
  assert.equal(x.ket_qua, 'ghi'); assert.equal(x.du_kien.so_tien, 110000)
  assert.match(await t.s.ghi(KCHI, C.id), /^đã ghi: CHI 110\.000đ/)
  const commit = t.goi.filter((g) => g[0] === 'commit')
  assert.equal(commit.length, 1); assert.deepEqual(commit[0].slice(1, 4), ['Sổ tiền mặt', 'Mua bảo ôn', [C.id, A.id, B.id]]); assert.equal(commit[0][5], 110000)
  assert.equal(t.anh.length, 1); assert.equal(t.anh[0][0].id, C.id); assert.equal(t.anh[0][0].images.length, 3) // Drive: một folder giao dịch, đủ 3 ảnh
  assert.deepEqual(t.goi.map(tenGoi), ['commit', 'unreact 03 📷', 'react 03 ✅', 'unreact 01 ⚠️', 'xoa 555', 'unreact 01 📷', 'react 01 ✅',
    'unreact 02 ⚠️', 'xoa 556', 'unreact 02 📷', 'react 02 ✅', 'mirror'])
})
test('gộp: gọi bằng id tin ẢNH → cùng khoản (tin chính = tin chữ); gọi ghi lần hai → da_xu_ly, chỉ một dòng', async () => {
  const [A, B, C] = binh(30)
  const t = moi(A, { lanCan: [C, B], tins: { [B.id]: B, [C.id]: C } })
  const x = await t.s.xem(KCHI, A.id)
  assert.equal(x.ket_qua, 'ghi'); assert.equal(x.du_kien.dien_giai, 'Mua bảo ôn')
  await t.s.ghi(KCHI, A.id)
  const c = t.goi.find((g) => g[0] === 'commit'); assert.deepEqual(c[3], [C.id, A.id, B.id])
  for (const id of c[3]) t.seenSet.add(id)
  for (const id of [A.id, B.id, C.id]) assert.match(await t.s.ghi(KCHI, id), /^da_xu_ly/)
  assert.equal(t.goi.filter((g) => g[0] === 'commit').length, 1)
})
test('chữ trước, ảnh 2 phút sau: cụm còn mới → cho (ảnh nữa có thể tới); cụm đủ 5 phút → một dòng, tin chính = tin chữ (gọi từ tin ảnh)', async () => {
  const T0 = cum(1, 3, 'Mua bảo ôn 110k'), P0 = cum(2, 1, '', 1)
  assert.equal((await moi(P0, { lanCan: [T0] }).s.xem(KCHI, P0.id)).ket_qua, 'cho')
  const T = cum(1, 8, 'Mua bảo ôn 110k'), Pa = cum(2, 6, '', 1)
  const t = moi(Pa, { lanCan: [T] })
  await t.s.ghi(KCHI, Pa.id)
  const c = t.goi.find((g) => g[0] === 'commit'); assert.deepEqual([c[2], c[3], c[5]], ['Mua bảo ôn', [T.id, Pa.id], 110000])
})
test('không gộp khi cách > 5 phút (chữ → 📷, ảnh → nhắc như cũ) / người khác chen / hai tin chữ', async () => {
  const xem = async (m, lan) => (await moi(m, { lanCan: lan }).s.xem(KCHI, m.id)).ket_qua
  const T = cum(1, 20, 'Mua bảo ôn 110k'), Pa = cum(2, 14, '', 1) // 6 phút
  assert.equal(await xem(T, [Pa]), 'thieu_anh'); assert.equal(await xem(Pa, [T]), 'nhac')
  const A = cum(1, 20, '', 1), X = cum(2, 19.9, 'ok chị', 0, { author: { id: '8', username: 'x' } }), C = cum(3, 19.8, 'Mua bảo ôn 110k')
  assert.equal(await xem(C, [X, A]), 'thieu_anh'); assert.equal(await xem(A, [X, C]), 'nhac')
  const T1 = cum(1, 20, 'Mua dây 50k'), P2 = cum(2, 19.9, '', 1), T3 = cum(3, 19.8, 'Mua bảo ôn 110k')
  assert.deepEqual([await xem(T1, [P2, T3]), await xem(P2, [T1, T3]), await xem(T3, [T1, P2])], ['thieu_anh', 'nhac', 'thieu_anh'])
})
test('chờ: tin chỉ ảnh 1 phút chưa có chữ → cho, không đụng gì; 6 phút → nhắc như cũ', async () => {
  const t = moi(cum(1, 1, '', 1))
  const x = await t.s.xem(KCHI, cum(1, 1).id)
  assert.deepEqual([x.ket_qua, x.reason], ['cho', 'chờ tin gửi liền'])
  await assert.rejects(t.s.ghi(KCHI, x && cum(1, 1).id), /không ghi được/); await assert.rejects(t.s.nhac(KCHI, cum(1, 1).id, 'x'), /không nhắc được/)
  assert.deepEqual(t.goi, []); assert.equal(t.anh.length, 0)
  const cu = cum(1, 6, '', 1); assert.equal((await moi(cu).s.xem(KCHI, cu.id)).ket_qua, 'nhac')
})
test('chờ: tin chữ không ảnh 1 phút chưa có ảnh → cho; 6 phút → thieu_anh 📷', async () => {
  const moiT = cum(1, 1, 'Mua bảo ôn 110k'), cuT = cum(1, 6, 'Mua bảo ôn 110k')
  assert.equal((await moi(moiT).s.xem(KCHI, moiT.id)).ket_qua, 'cho')
  const t = moi(cuT); assert.equal((await t.s.xem(KCHI, cuT.id)).ket_qua, 'thieu_anh')
  await t.s.ghi(KCHI, cuT.id); assert.deepEqual(t.goi.map((g) => `${g[0]} ${g[3]}`), ['unreact ❌', 'react 📷'])
})
test('đọc tin lân cận hỏng → tin cũ hơn 5 phút xét lẻ như cũ (không chặn)', async () => {
  const T = cum(1, 6, 'Mua bảo ôn 110k')
  assert.equal((await moi(T, { lanCan: new Error('lanCan 500') }).s.xem(KCHI, T.id)).ket_qua, 'thieu_anh')
})
test('khoản gộp chữ không có số tiền → nhac "không thấy số tiền"; xem_anh_quy trả ĐỦ ảnh cụm; so_tien_anh ghi một dòng cho cả cụm', async () => {
  const [A, B, C] = binh(30, 'Mua bảo ôn')
  const taiAnh = async (u) => new Response(new TextEncoder().encode(u.split('/').pop()))
  const t = moi(C, { lanCan: [A, B, C], taiAnh, tins: { [A.id]: A } })
  assert.match((await t.s.xem(KCHI, C.id)).reason, /^không thấy số tiền/)
  const r = await t.s.anh(KCHI, A.id) // gọi bằng id tin ảnh vẫn ra cả cụm
  assert.equal(r.chu, 'Mua bảo ôn')
  assert.deepEqual(r.anh.map((x) => Buffer.from(x.data, 'base64').toString()), ['m1-0.jpg', 'm1-1.jpg', 'm2-0.jpg'])
  await t.s.ghi(KCHI, C.id, { soTienAnh: 110000 })
  const c = t.goi.find((g) => g[0] === 'commit'); assert.deepEqual([c[3], c[4], c[5]], [[C.id, A.id, B.id], 'Bắp đọc từ ảnh: 110.000đ', 110000])
})
test('khoản gộp nghi trùng → giữ, ⚠️ + lời nhắc CHỈ trên tin chữ (gọi bằng id tin ảnh)', async () => {
  const [A, B, C] = binh(30)
  const d = { tab: 'Sổ tiền mặt', ngay: '12/10/2026', dienGiai: 'Mua bảo ôn', nguoi: 'a', thu: 0, chi: 110000 }
  const t = moi(A, { lanCan: [B, C], dongSo: [d] })
  assert.match((await t.s.xem(KCHI, A.id)).reason, /^nghi trùng/)
  await t.s.nhac(KCHI, A.id, 'Sổ đã có dòng này.')
  assert.deepEqual(t.goi.map((g) => g[0] === 'markRepped' ? [g[0], g[1][0].msgId] : [g[0], g[2]]), [['react', C.id], ['reply', C.id], ['markRepped', C.id]])
})
test('khoản gộp nhac/thieu_anh: chỉ tin chữ bị nhắc, tin ảnh im', async () => {
  const [A, B, C] = binh(30, 'Mua bảo ôn 110k hóa đơn') // hoá đơn mơ hồ
  const t = moi(B, { lanCan: [A, C] })
  await t.s.nhac(KCHI, B.id, 'Ghi rõ có hay không có hóa đơn nhé.')
  assert.ok(t.goi.every((g) => g[0] === 'markRepped' ? g[1][0].msgId === C.id : g[2] === C.id))
})
test('nháp khoản gộp: số ảnh = ảnh cả cụm, tin = tin chữ', async () => {
  const [A, B, C] = binh(30)
  const { nhap } = await moi(A, { lanCan: [B, C], che_do: 'nhap' }).s.ghi(KCHI, A.id)
  assert.equal(nhap.viec, 'ghi_quy'); assert.equal(nhap.tin.so_anh, 3); assert.equal(nhap.tin.chu, 'Mua bảo ôn 110k'); assert.equal(nhap.tien, '110.000đ')
})
test('tin_chua_xu_ly_quy: cụm chỉ liệt kê MỘT lần theo tin chính; ca_thieu_so_tien xét theo khoản gộp', async () => {
  const [A, B, C] = binh(30)
  const L = cum(9, 2, 'Mua dây 50k', 1, { author: { id: '8', username: 'x' } })
  const t = moi(null, { ganDay: { [KCHI]: [L, C, B, A] } })
  assert.deepEqual((await t.s.chuaXuLy()).ds.map((x) => x.message_id), [C.id, L.id])
  const [A2, B2, C2] = binh(30, 'Mua bảo ôn')
  const rep = new Map([[C2.id, KHONG_SO_REP('9')], [A2.id, KHONG_SO_REP('8')]])
  const t2 = moi(null, { rep, ganDay: { [KCHI]: [C2, B2, A2] } })
  assert.deepEqual((await t2.s.chuaXuLy({ caThieuSoTien: true })).ds.map((x) => x.message_id), [C2.id])
})
test('khoản gộp đang giữ nghi trùng → tác giả trả lời "khác" vào tin chữ → ghi cả cụm, _state + ✅ tin chữ, tin ảnh và trả lời', async () => {
  const [A, B, C] = binh(30)
  const d = { tab: 'Sổ tiền mặt', ngay: '12/10/2026', dienGiai: 'Mua bảo ôn', nguoi: 'a', thu: 0, chi: 110000 }
  const R = cum(5, 20, 'khác', 0, { message_reference: { message_id: C.id }, referenced_message: C })
  const rep = new Map([[C.id, { repMsgId: cum(4, 25).id, reason: 'nghi trùng: x' }]])
  const t = moi(R, { lanCan: [A, B, C, R], tins: { [C.id]: C }, dongSo: [d], rep })
  assert.equal((await t.s.xem(KCHI, R.id)).ket_qua, 'xac_nhan_khac')
  await t.s.ghi(KCHI, R.id)
  const c = t.goi.find((g) => g[0] === 'commit'); assert.deepEqual(c[3], [C.id, A.id, B.id, R.id])
  assert.deepEqual(t.goi.filter((g) => g[0] === 'react').map((g) => g[2]), [C.id, A.id, B.id, R.id])
})

// Prompt "Tin sửa" (chung/nghe-sua.mjs) gọi lại xem/ghi/nhac ngay khi tin ⚠️ được sửa: lệnh ĐỌC LẠI tin theo id, không dừng ở "đã nhắc rồi".
test('tin ⚠️ được SỬA tới realtime: sửa đúng → xem ghi, ghi gỡ ⚠️ + xoá lời nhắc cũ + ✅; sửa vẫn sai cùng lý do → "đã nhắc rồi", không đăng lại', async () => {
  const sai = tin('350k', { edited_timestamp: '2026-10-12T04:00:00+00:00' })
  const { reason } = await moi(sai).s.xem(KCHI, ID)
  assert.match(reason, /^thiếu nội dung/)
  const rep = new Map([[ID, { repMsgId: '555', reason }]])
  const dung = tin('Mua mực in 350k', { edited_timestamp: '2026-10-12T04:00:00+00:00' })
  assert.equal((await moi(dung, { rep }).s.xem(KCHI, ID)).ket_qua, 'ghi')
  const t = moi(dung, { rep }); assert.match(await t.s.ghi(KCHI, ID), /^đã ghi: /)
  assert.deepEqual(t.goi.map((g) => (g[0] === 'xoa' ? `xoa ${g[2]}` : g[0] === 'react' || g[0] === 'unreact' ? `${g[0]} ${g[3]}` : g[0])), ['commit', 'unreact ⚠️', 'xoa 555', 'react ✅', 'mirror'])
  const t2 = moi(sai, { rep }); assert.match(await t2.s.nhac(KCHI, ID, 'Gõ thêm nội dung'), /^đã nhắc rồi/); assert.equal(t2.goi.length, 0)
})

// Review fix: chữ trước rồi ≥ 2 tin ảnh — ghi ngay ở tin ảnh đầu thì tin ảnh sau thành mồ côi (nhắc "không thấy số tiền").
test('chữ C rồi ảnh A +20s, ảnh B +40s, cụm còn mới → xem/ghi trên cả ba trả cho, không đụng gì (lượt quét ghi khi cụm đủ 5 phút)', async () => {
  const C = cum(1, 1, 'Mua bảo ôn 110k'), A = cum(2, 1 - 20 / 60, '', 1), B = cum(3, 1 - 40 / 60, '', 1)
  for (const [m, lan] of [[C, [A, B]], [A, [C, B]], [B, [C, A]]]) {
    const t = moi(m, { lanCan: lan, tins: { [C.id]: C, [A.id]: A, [B.id]: B } })
    assert.equal((await t.s.xem(KCHI, m.id)).ket_qua, 'cho', m.id)
    await assert.rejects(t.s.ghi(KCHI, m.id), /không ghi được/); assert.deepEqual(t.goi, []); assert.equal(t.anh.length, 0)
  }
  // Ảnh trước, chữ sau (ca Bình) vẫn ghi ngay khi chữ tới
  const [A1, B1, C1] = binh(); assert.equal((await moi(C1, { lanCan: [B1, A1] }).s.xem(KCHI, C1.id)).ket_qua, 'ghi')
})
test('đọc tin lân cận hỏng: tin < 5 phút → cho (lượt quét gộp sau); tin cũ hơn → xét lẻ như cũ', async () => {
  const moiT = cum(1, 1, 'Mua bảo ôn 110k', 1)
  assert.equal((await moi(moiT, { lanCan: new Error('lanCan 500') }).s.xem(KCHI, moiT.id)).ket_qua, 'cho')
  const cuT = cum(1, 6, 'Mua bảo ôn 110k', 1)
  assert.equal((await moi(cuT, { lanCan: new Error('lanCan 500') }).s.xem(KCHI, cuT.id)).ket_qua, 'ghi')
})
test('_state / _rep đọc hỏng → lệnh báo lỗi (không bao giờ chấm với tập rỗng), 0 ghi', async () => {
  for (const hong of ['loadProcessed', 'loadRepped']) {
    const t = moi(tin('Mua mực in 350k'), { hongSo: hong })
    await assert.rejects(t.s.xem(KCHI, ID), /Sheets 500/, hong); await assert.rejects(t.s.ghi(KCHI, ID), /Sheets 500/, hong)
    assert.deepEqual(t.goi, [])
  }
})

// ── Dũng 2026-11-27: Bắp đọc tin KHÔNG theo cú pháp ở kênh chị Trang (đối số `doc` của ghi_tin_quy) ──
// Ca thật: người khác nhờ chị Trang chi/thanh toán hộ (đề nghị thanh toán) — không tiền tố "chi", có/không ảnh, kèm STK.
const C3TR = '<@1479777814046834750> Chị thanh toán giúp em chi hải quan và phí làm công bố hợp quy cho lô hàng máy CTD50, CTS20 ạ, số tiền là: 3.000.000đ không có hóa đơn STK: 1122334455 Chủ TK: Nguyễn Văn A Ngân hàng Timo'
const C800 = "<@1479777814046834750> Chị chi giúp em tiền mua token cho công ty Lucy's ạ (không có hóa đơn): 800.000đ ạ, Tk của em không đủ ạ NGUYEN VAN B - 9988776655443 - MBBank"
const trangTin = (content, o = {}) => tin(content, { channel_id: KTRANG, author: { id: PAYER, username: 'hien' }, ...o })
const DOC3 = { loai: 'chi', soTien: 3000000, noiDung: 'Hải quan + phí công bố hợp quy lô CTD50, CTS20', deNghiThanhToan: true }
const DOC8 = { loai: 'chi', soTien: 800000, noiDung: "Mua token cho công ty Lucy's", deNghiThanhToan: true }
const tenGoiDoc = (g) => (g[0] === 'commit' || g[0] === 'mirror' ? g[0] : g[0] === 'xoa' ? `xoa ${g[2]}` : g[0] === 'reply' ? 'reply' : `${g[0]} ${g[3]}`)

test('Bắp đọc — 3tr hải quan (không ảnh, có STK, không tiền tố): bộ máy 📷; doc đề nghị thanh toán → ghi CHI Quỹ tiền mặt, ✅, nhắc bổ sung chứng từ MỘT lần', async () => {
  const m = trangTin(C3TR, { attachments: [] })
  assert.equal((await moi(m).s.xem(KTRANG, ID)).ket_qua, 'thieu_anh')
  const t = moi(m); const kq = await t.s.ghi(KTRANG, ID, { doc: DOC3 })
  assert.deepEqual(t.goi.map(tenGoiDoc), ['commit', `unreact 📷`, 'react ✅', 'reply', 'mirror'])
  const [, tab, dienGiai, ids, ghiChu, chi] = t.goi[0]
  assert.deepEqual([tab, dienGiai, ids, chi], ['Quỹ tiền mặt', DOC3.noiDung, [ID], 3000000])
  assert.match(ghiChu, /Đề nghị thanh toán — chưa có chứng từ/); assert.match(ghiChu, /Bắp đọc/)
  const rep = t.goi.find((g) => g[0] === 'reply'); assert.match(rep[3], /bổ sung chứng từ/); assert.deepEqual(rep[4].mentions, [PAYER])
  assert.match(kq, /^đã ghi: /)
})
test('Bắp đọc — 800k token (có ảnh, không tiền tố, từng ⚠️): doc → ghi CHI, gỡ ⚠️ + xoá rep cũ, ✅, nhắc bổ sung chứng từ', async () => {
  const m = trangTin(C800)
  const x = await moi(m).s.xem(KTRANG, ID); assert.equal(x.ket_qua, 'nhac'); assert.match(x.reason, /^kênh Trang/)
  const t = moi(m, { rep: new Map([[ID, { repMsgId: '555', reason: x.reason }]]) }); await t.s.ghi(KTRANG, ID, { doc: DOC8 })
  assert.deepEqual(t.goi.map(tenGoiDoc), ['commit', 'unreact ⚠️', 'xoa 555', `unreact 📷`, 'react ✅', 'reply', 'mirror'])
  assert.deepEqual([t.goi[0][1], t.goi[0][5]], ['Quỹ tiền mặt', 800000]); assert.equal(t.anh.length, 1)
})
test('Bắp đọc — tin có ảnh, KHÔNG phải đề nghị thanh toán: ghi, không nhắc chứng từ; "quỹ chị Trang" vẫn do bộ máy chọn tab', async () => {
  const t = moi(trangTin('Mua vòi nước 1.407.280đ quỹ chị Trang')); await t.s.ghi(KTRANG, ID, { doc: { loai: 'chi', soTien: 1407280, noiDung: 'Mua vòi nước' } })
  assert.deepEqual(t.goi.map(tenGoiDoc), ['commit', `unreact 📷`, 'react ✅', 'mirror']); assert.equal(t.goi[0][1], 'Quỹ chị Trang')
  assert.doesNotMatch(t.goi[0][4], /Đề nghị thanh toán/)
})
test('Bắp đọc — rào của bộ máy: số tiền phải có trong chữ, không ảnh chỉ khi đề nghị thanh toán, chỉ kênh Trang, không reply/quá hạn/ghi được sẵn/đè kèm', async () => {
  const tu = async (m, kenh, de, re) => { const t = moi(m); await assert.rejects(t.s.ghi(kenh, ID, de), re); assert.deepEqual(t.goi, []) }
  const k3 = trangTin(C3TR, { attachments: [] })
  await tu(k3, KTRANG, { doc: { ...DOC3, soTien: 3500000 } }, /không có trong chữ/)
  await tu(k3, KTRANG, { doc: { ...DOC3, soTien: 1122334455 } }, /không có trong chữ/) // STK không phải số tiền
  await tu(k3, KTRANG, { doc: { ...DOC3, deNghiThanhToan: false } }, /đề nghị thanh toán/)
  await tu(tin(C3TR, { attachments: [] }), KCHI, { doc: DOC3 }, /kênh chị Trang/)
  await tu(trangTin(C800, { message_reference: { message_id: '1500000000000000009' } }), KTRANG, { doc: DOC8 }, /không ghi được/)
  await tu(trangTin(C800, { timestamp: '2026-10-01T03:00:00+00:00' }), KTRANG, { doc: DOC8 }, /không ghi được/)
  await tu(trangTin('chi Mua mực in 350k'), KTRANG, { doc: { loai: 'chi', soTien: 350000, noiDung: 'Mua mực in' } }, /bộ máy tự ghi được/)
  await tu(trangTin(C800), KTRANG, { doc: DOC8, loai: 'chi' }, /không dùng kèm/)
  await tu(trangTin(C800), KTRANG, { doc: { ...DOC8, soTien: 0 } }, /số tiền/)
  await tu(trangTin(C800), KTRANG, { doc: { ...DOC8, noiDung: '  ' } }, /nội dung/)
  await tu(trangTin('Chị chi giúp em 800.000đ tiền token, hóa đơn sau'), KTRANG, { doc: DOC8 }, /hóa đơn khai chưa rõ/)
})
test('Bắp đọc — trùng dòng đã có (cùng người, ngày, số, diễn giải) → từ chối nghi trùng, không ghi', async () => {
  const dongSo = [{ ngay: '12/10/2026', dienGiai: DOC8.noiDung, nguoi: 'Chị Hiền', thu: 0, chi: 800000 }]
  const t = moi(trangTin(C800), { dongSo }); await assert.rejects(t.s.ghi(KTRANG, ID, { doc: DOC8 }), /nghi trùng/); assert.deepEqual(t.goi, [])
})
test('Bắp đọc — chế độ nháp: trả bản nháp ghi_quy (bap_doc, de_nghi_thanh_toan), không ghi gì', async () => {
  const t = moi(trangTin(C3TR, { attachments: [] }), { che_do: 'nhap' }); const r = await t.s.ghi(KTRANG, ID, { doc: DOC3 })
  assert.equal(r.nhap.viec, 'ghi_quy'); assert.equal(r.nhap.bap_doc, true); assert.equal(r.nhap.de_nghi_thanh_toan, true); assert.equal(r.nhap.tien, '3.000.000đ')
  assert.deepEqual(t.goi, [])
})
test('Bắp đọc — đề nghị thanh toán VỪA gửi (bộ máy còn "chờ" ảnh gửi liền): doc bỏ qua chờ, ghi luôn; không doc vẫn chờ', async () => {
  const m = trangTin(C3TR, { attachments: [], timestamp: '2026-10-12T04:59:00+00:00' })
  assert.equal((await moi(m).s.xem(KTRANG, ID)).ket_qua, 'cho')
  const t = moi(m); await t.s.ghi(KTRANG, ID, { doc: DOC3 }); assert.equal(t.goi[0][0], 'commit')
  const t2 = moi(m); await assert.rejects(t2.s.ghi(KTRANG, ID, { doc: { ...DOC3, soTien: 3000000, deNghiThanhToan: false } }), /không ghi được/); assert.deepEqual(t2.goi, [])
})

// ── Dũng 2026-12-07: reply chuyển khoản của người chi vào tin xin chi chưa có số tiền → MỘT khoản (bộ máy gopTraLoiChi) ──
// Ca thật kênh sổ-chi-chị-hiền: DPLinh "Giúp em mục này chị nhé" (3 ảnh) + "Lấy hàng Xuân Thưởng" (1 ảnh), chị Hiền reply ảnh CK + "…40.000đ".
const caChi = () => {
  const A = cum(11, 109, `<@${PAYER}> Giúp em mục này chị nhé`, 3), B = cum(12, 108.7, 'Lấy hàng Xuân Thưởng', 1)
  const R = cum(13, 106, 'Vật tư lắp đặt Xuân Thưởng, bit: 40.000đ', 1, { author: { id: PAYER, username: 'hien' },
    message_reference: { message_id: A.id, channel_id: KCHI }, referenced_message: A })
  return { A, B, R, rep: new Map([[A.id, KHONG_SO_REP('901')], [B.id, KHONG_SO_REP('902')]]) }
}
test('reply CK chị Hiền: gọi bằng id reply → ghi MỘT dòng 40.000đ (người xin chi), _state + ✅ cả ba tin, gỡ ⚠️ + xoá lời nhắc cũ', async () => {
  const { A, B, R, rep } = caChi()
  const t = moi(R, { lanCan: [B, R], rep }) // lanCan quanh tin GỐC A (không trả chính A — A lấy từ referenced_message)
  const x = await t.s.xem(KCHI, R.id)
  assert.equal(x.ket_qua, 'ghi'); assert.equal(x.du_kien.so_tien, 40000); assert.equal(x.du_kien.dien_giai, 'Vật tư lắp đặt Xuân Thưởng, bit')
  assert.match(await t.s.ghi(KCHI, R.id), /^đã ghi: CHI 40\.000đ/)
  const c = t.goi.filter((g) => g[0] === 'commit')
  assert.equal(c.length, 1); assert.deepEqual(c[0][3], [A.id, B.id, R.id]); assert.equal(c[0][5], 40000)
  assert.equal(t.anh[0][0].images.length, 5)
  assert.deepEqual(t.goi.map(tenGoi), ['commit', 'unreact 11 ⚠️', 'xoa 901', 'unreact 11 📷', 'react 11 ✅', 'unreact 12 ⚠️', 'xoa 902', 'unreact 12 📷', 'react 12 ✅',
    'unreact 13 📷', 'react 13 ✅', 'mirror'])
})
test('reply CK chị Hiền: gọi bằng id tin gốc / tin gửi liền → cùng khoản; quét bù thiếu số tiền liệt kê một lần theo tin gốc', async () => {
  const { A, B, R, rep } = caChi()
  for (const [m, lan] of [[A, [B, R]], [B, [A, R]]]) {
    const x = await moi(m, { lanCan: lan, rep }).s.xem(KCHI, m.id)
    assert.deepEqual([x.ket_qua, x.du_kien?.so_tien], ['ghi', 40000], m.content)
  }
  const t = moi(null, { rep, ganDay: { [KCHI]: [R, B, A] } })
  assert.deepEqual((await t.s.chuaXuLy({ caThieuSoTien: true })).ds.map((x) => x.message_id), [A.id])
})
test('reply CK vào tin gốc ĐÃ có số tiền → vẫn là đính chứng từ như cũ; reply của người không phải người chi → nhắc reply như cũ', async () => {
  const A = cum(11, 109, 'Mua ống 120.000đ', 1)
  const R = cum(13, 106, 'CK 120.000đ', 1, { author: { id: PAYER, username: 'hien' }, message_reference: { message_id: A.id }, referenced_message: A })
  assert.equal((await moi(R, { lanCan: [R] }).s.xem(KCHI, R.id)).ket_qua, 'reply_chung_tu')
  const G = cum(11, 109, 'Giúp em mục này chị nhé', 1)
  const K = cum(13, 106, 'Mua ống 120.000đ', 1, { author: { id: '8', username: 'x' }, message_reference: { message_id: G.id }, referenced_message: G })
  assert.equal((await moi(K, { lanCan: [G] }).s.xem(KCHI, K.id)).ket_qua, 'nhac')
})
test('reply CK khi tin xin chi VỪA gửi (< 5 phút): gọi bằng id reply cũng chờ như gọi bằng id tin gốc (người xin chi còn gửi ảnh tiếp)', async () => {
  const A = cum(11, 2, 'Giúp em mục này chị nhé', 1)
  const R = cum(13, 1, 'Mua ống 120.000đ', 1, { author: { id: PAYER, username: 'hien' }, message_reference: { message_id: A.id }, referenced_message: A })
  assert.equal((await moi(R, { lanCan: [R] }).s.xem(KCHI, R.id)).ket_qua, 'cho')
  assert.equal((await moi(A, { lanCan: [R] }).s.xem(KCHI, A.id)).ket_qua, 'cho')
})

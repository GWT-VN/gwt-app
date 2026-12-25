// Tin chưa ghi được → im; tag bot → hỏi xác nhận → ghi (Dũng 2026-12-25). Ca thật: Ngọc Bình xin hoàn ứng 225k + 50k, tin không có số tiền.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
process.env.HOME = mkdtempSync(join(tmpdir(), 'h-'))
const { taoSoQuy } = await import('./mot-tin.mjs')
const { laDongY, laBo, laDongYBo, laGiu, tagBot, botIdTuToken } = await import('./goi-bot.mjs')

const K = '1524362634768547851', KT = '1524362923881791509', BOT = '1536628506610372679', VAI = '1536629356644929619', HIEN = '1481522492966305882'
const T0 = Date.parse('2026-12-25T02:00:00Z')
const id = (phut) => String((BigInt(T0 + phut * 60000) - 1420070400000n) << 22n)
const tin = (phut, content, o = {}) => ({ id: id(phut), channel_id: K, timestamp: new Date(T0 + phut * 60000).toISOString(), content, author: { id: '592', username: 'binh', global_name: 'Ngọc Bình' }, attachments: [], ...o })
const anh = (n) => Array.from({ length: n }, (_, i) => ({ url: `https://cdn.discordapp.com/a/${i}.jpg`, filename: `${i}.jpg`, content_type: 'image/jpeg', size: 10 }))
const dap = (goc, o = {}) => ({ message_reference: { message_id: goc }, ...o })
const A = tin(0, '', { attachments: anh(6) }), B = tin(0.3, `Em mua vật tư đường thải cho bộ hải dươnh <@${HIEN}> thanh toán cho em chị nhé`)
const TAG = tin(60, `<@${BOT}> ghi khoản này nhé`, dap(B.id))
const HIEN_TRA = tin(30, '275.000đ', dap(B.id, { author: { id: HIEN, username: 'hien' }, attachments: anh(1) }))

function moi(tins, { dongSo = [], tepCho = join(mkdtempSync(join(tmpdir(), 'c-')), 'cho.json'), che_do = 'that', gio = 70, seen = new Set() } = {}) {
  const goi = [], rows = [], luu = []; let dem = 0
  const them = (...x) => tins.push(...x)
  const discord = { layTin: async (c, i) => tins.find((x) => x.id === i) ?? null, layGanDay: async () => tins, lanCan: async () => tins,
    react: async (c, i, e) => goi.push(`react ${i} ${e}`), unreact: async (c, i, e) => goi.push(`unreact ${i} ${e}`), xoa: async (c, i) => goi.push(`xoa ${i}`),
    reply: async (c, i, text) => { const m = tin(65 + ++dem, text, dap(i, { channel_id: c, author: { id: BOT, bot: true } })); them(m); goi.push(`reply ${i}`); return m.id } }
  const books = { loadProcessed: async () => new Set(seen), loadRepped: async () => new Map(), docDongSo: async () => dongSo,
    commit: async (o) => { rows.push(...o.rows.map((r) => ({ tab: o.tab, r }))); o.msgIds.forEach((x) => seen.add(x)) },
    xoaDongSo: async (o) => { goi.push(`xoadong ${o.tab} ${o.rowNum} ${o.expectAmount}`); dongSo.splice(dongSo.findIndex((d) => d.dong === o.rowNum), 1) } }
  const s = taoSoQuy({ discord, books, drive: { luuAnh: async (it) => { luu.push(it.images.length); return 'https://drive/x' } }, mirror: async () => {}, che_do, now: () => T0 + gio * 60000, botId: BOT, tepCho,
    taiAnh: async () => new Response(new Uint8Array([1])) })
  return { s, goi, rows, luu, seen, tepCho, them, cuoi: () => tins.at(-1) }
}
const xacNhan = (cau, o = {}) => tin(80, 'xác nhận', dap(cau.id, o))

test('chưa tag: tin Bình không ghi được → từ chối, KHÔNG dấu, KHÔNG trả lời', async () => {
  const t = moi([A, B])
  assert.equal((await t.s.xem(K, B.id)).ket_qua, 'nhac')
  await assert.rejects(t.s.ghi(K, B.id), /không ghi được/); assert.deepEqual(t.goi, [])
})
test('tag → goi_bot (đủ tin gốc, reply chị Hiền, ảnh) → hỏi 275.000đ, chưa ghi → "xác nhận" → đúng MỘT dòng, kèm ảnh chuyển khoản; xác nhận lại không ghi thêm', async () => {
  const t = moi([A, B, HIEN_TRA, TAG])
  const x = await t.s.xem(K, TAG.id)
  assert.equal(x.ket_qua, 'goi_bot'); assert.equal(x.tin_goc.length, 2); assert.deepEqual(x.tra_loi.map((y) => [y.chu, y.nguoi_chi]), [['275.000đ', true]])
  assert.equal((await t.s.anh(K, TAG.id)).anh.length, 7)
  await assert.rejects(t.s.ghi(K, TAG.id), /hỏi xác nhận trước/)
  assert.match(await t.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Mua vật tư đường thải' }), /^đã hỏi/)
  const cau = t.cuoi(); assert.match(cau.content, /275\.000đ/); assert.match(cau.content, /Mua vật tư đường thải/); assert.match(cau.content, /Sổ tiền mặt/); assert.equal(t.rows.length, 0)
  assert.equal((await t.s.xem(K, TAG.id)).ket_qua, 'im') // quét bù không hỏi lần hai
  const ok = xacNhan(cau); t.them(ok)
  assert.equal((await t.s.xem(K, ok.id)).ket_qua, 'xac_nhan_ghi')
  assert.match(await t.s.ghi(K, ok.id), /^đã ghi: CHI 275\.000đ/)
  assert.equal(t.rows.length, 1); assert.equal(t.rows[0].tab, 'Sổ tiền mặt'); assert.equal(t.rows[0].r[6], 275000); assert.match(t.rows[0].r[12], /Xác nhận bởi Ngọc Bình/)
  assert.deepEqual(t.luu, [7]) // 6 ảnh hoá đơn + 1 ảnh chuyển khoản
  for (const m of [A, B, HIEN_TRA, TAG, ok]) assert.ok(t.seen.has(m.id))
  assert.ok(t.goi.includes(`react ${B.id} ✅`))
  assert.match(await t.s.ghi(K, ok.id), /da_xu_ly/); assert.equal(t.rows.length, 1)
})
test('tag bằng vai trò bot; phiên khởi động lại vẫn nhớ câu hỏi; "@Bắp xác nhận" gõ thẳng', async () => {
  const G = tin(60, `<@&${VAI}>`, dap(B.id, { mention_roles: [VAI] })), tins = [A, B, G]
  const t = moi(tins); await t.s.hoi(K, G.id, { soTien: 275000, noiDung: 'Vật tư' })
  const t2 = moi(tins, { tepCho: t.tepCho }); const ok = tin(80, `<@${BOT}> xác nhận`); tins.push(ok)
  assert.match(await t2.s.ghi(K, ok.id), /^đã ghi/); assert.equal(t2.rows.length, 1)
})
test('người ngoài không xác nhận được; chị Hiền thì được', async () => {
  const t = moi([A, B, TAG]); await t.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư' }); const cau = t.cuoi()
  const la = xacNhan(cau, { author: { id: '999', username: 'x' } }); t.them(la)
  assert.equal((await t.s.xem(K, la.id)).ket_qua, 'im'); await t.s.ghi(K, la.id); assert.equal(t.rows.length, 0)
  const h = { ...xacNhan(cau, { author: { id: HIEN, username: 'hien' } }), id: id(81) }; t.them(h)
  assert.match(await t.s.ghi(K, h.id), /^đã ghi/); assert.equal(t.rows.length, 1)
})
test('"bỏ" → không ghi, xoá câu hỏi; nhắn sửa → câu hỏi mới thay câu cũ, ghi theo số mới', async () => {
  const t = moi([A, B, TAG]); await t.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư' })
  const cau = t.cuoi(), bo = tin(80, 'bỏ nhé', dap(cau.id)); t.them(bo)
  assert.match(await t.s.ghi(K, bo.id), /^đã bỏ/); assert.equal(t.rows.length, 0); assert.ok(t.goi.includes(`xoa ${cau.id}`))
  const u = moi([A, B, TAG]); await u.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư' })
  const c1 = u.cuoi(), sua = tin(75, 'tổng 280k mới đúng', dap(c1.id)); u.them(sua)
  const x = await u.s.xem(K, sua.id); assert.equal(x.ket_qua, 'goi_bot'); assert.equal(x.da_hoi.amount, 275000)
  await u.s.hoi(K, sua.id, { soTien: 280000, noiDung: 'Vật tư' }); const c2 = u.cuoi(); assert.ok(u.goi.includes(`xoa ${c1.id}`))
  const ok = xacNhan(c2); u.them(ok); await u.s.ghi(K, ok.id); assert.equal(u.rows[0].r[6], 280000)
})
test('chưa hiểu: không có câu mẫu — lệnh trả lý do cho Bắp, Bắp tự viết loi_nhan; "ok" lúc đó không ghi gì; đã có trong sổ → Bắp nói', async () => {
  const t = moi([A, B, TAG])
  await assert.rejects(t.s.hoi(K, TAG.id, { noiDung: 'Vật tư' }), /chưa rõ số tiền — gọi lại với loi_nhan/); assert.deepEqual(t.goi, [])
  await t.s.hoi(K, TAG.id, { loiNhan: 'Em thấy 2 hoá đơn, tính cả hai ạ?' }); assert.equal(t.cuoi().content, 'Em thấy 2 hoá đơn, tính cả hai ạ?')
  const ok = xacNhan(t.cuoi()); t.them(ok); assert.equal((await t.s.xem(K, ok.id)).ket_qua, 'goi_bot'); await assert.rejects(t.s.ghi(K, ok.id, { xacNhan: true })); assert.equal(t.rows.length, 0)
  const u = moi([A, B, TAG], { seen: new Set([B.id]) }); assert.equal((await u.s.xem(K, TAG.id)).da_co_trong_so, true)
  await assert.rejects(u.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư' }), /đã có trong sổ/)
  await u.s.hoi(K, TAG.id, { loiNhan: 'Khoản này vào sổ rồi ạ.' }); assert.match(u.cuoi().content, /vào sổ rồi/); assert.equal(u.rows.length, 0)
})
test('đang có số mà bot hỏi lại điều khác → "ok" không ghi số cũ', async () => {
  const t = moi([A, B, TAG]); await t.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư' })
  const hoi = tin(75, 'còn khoản kia thì sao', dap(t.cuoi().id)); t.them(hoi); await t.s.hoi(K, hoi.id, { loiNhan: 'Khoản nào ạ?' })
  const ok = xacNhan(t.cuoi()); t.them(ok); await assert.rejects(t.s.ghi(K, ok.id)); await assert.rejects(t.s.ghi(K, ok.id, { xacNhan: true })); assert.equal(t.rows.length, 0)
})
test('đồng ý bằng câu tự nhiên → Bắp truyền xacNhan, ghi đúng số trên câu hỏi; câu có số khác / người ngoài → không ghi', async () => {
  const t = moi([A, B, TAG]); await t.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư', loiNhan: 'Em cộng 225k + 50k.' })
  const cau = t.cuoi(); assert.match(cau.content, /^Em cộng 225k \+ 50k\.\n\n\*\*Ghi khoản chi/)
  const so = tin(76, 'ừ nhưng 280k', dap(cau.id)), la = tin(77, 'ừ đúng rồi đó em', dap(cau.id, { author: { id: '999', username: 'x' } })), ok = tin(78, 'ừ khoản đó đó em', dap(cau.id)); t.them(so, la, ok)
  await assert.rejects(t.s.ghi(K, so.id, { xacNhan: true }), /có số/); await t.s.ghi(K, la.id, { xacNhan: true }); assert.equal(t.rows.length, 0)
  await assert.rejects(t.s.ghi(K, ok.id), /hỏi xác nhận trước/)
  assert.match(await t.s.ghi(K, ok.id, { xacNhan: true }), /^đã ghi: CHI 275\.000đ/); assert.equal(t.rows.length, 1)
})
test('sổ đã có dòng giống → câu hỏi nêu dòng đó; kênh Trang thiếu thu/chi → hỏi; nháp không đăng, không lưu', async () => {
  const d = { tab: 'Sổ tiền mặt', ngay: '25/12/2026', dienGiai: 'Vật tư', nguoi: 'Ngọc Bình', thu: 0, chi: 275000 }
  const t = moi([A, B, TAG], { dongSo: [d] }); await t.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư' }); assert.match(t.cuoi().content, /sổ đã có dòng giống/)
  const TB = { ...B, channel_id: KT }, TT = { ...TAG, channel_id: KT }, u = moi([TB, TT])
  await assert.rejects(u.s.hoi(KT, TT.id, { soTien: 275000, noiDung: 'Vật tư' }), /thu hay chi/)
  const n = moi([A, B, TAG], { che_do: 'nhap' }); const r = await n.s.hoi(K, TAG.id, { soTien: 275000, noiDung: 'Vật tư' })
  assert.match(r.nhap.loi_nhac, /275\.000đ/); assert.deepEqual(n.goi, []); assert.ok(!existsSync(n.tepCho))
})
test('nhận lời đồng ý / bỏ đúng câu, không nhận câu phủ định hay kèm chữ khác', () => {
  for (const s of ['xác nhận', 'Xác nhận nhé', 'ok', 'OK em', 'đúng rồi', `<@${BOT}> xác nhận`, 'ghi đi']) assert.ok(laDongY(s), s)
  for (const s of ['đừng ghi', 'chưa đúng', 'ok nhưng 280k', 'không', 'xác nhận 280k', '']) assert.ok(!laDongY(s), s)
  for (const s of ['bỏ', 'huỷ nhé', 'thôi', 'đừng ghi', 'không ghi']) assert.ok(laBo(s), s)
  assert.ok(!laBo('bỏ dòng 50k thôi')); assert.ok(!tagBot({ content: 'x' }, { botId: '', vaiBot: '' }))
  assert.equal(botIdTuToken(`${Buffer.from(BOT).toString('base64')}.x.y`), BOT); assert.equal(botIdTuToken('gia'), '')
})

// ── Bỏ khoản ghi nhầm (Dũng 2026-12-25) ──
const dong = (n, o = {}) => ({ tab: 'Sổ tiền mặt', dong: n, ngay: '25/12/2026', dienGiai: 'Vật tư', nguoi: 'Ngọc Bình', thu: 0, chi: 275000, hoan: '—', ...o })
const BO = tin(90, `<@${BOT}> ghi nhầm rồi, bỏ khoản này đi`, dap(B.id))
const daGhi = (ds, tins = []) => moi([A, B, BO, ...tins], { dongSo: ds, seen: new Set([A.id, B.id]) })
test('bỏ khoản: tag → thấy dòng sổ → hỏi, chưa xoá → "bỏ đi" = đồng ý → xoá ĐÚNG dòng, gỡ ✅ cả cụm; lượt sau không tự ghi lại; tag lại thì ghi lại được', async () => {
  const ds = [dong(5, { dienGiai: 'Khác', nguoi: 'X' }), dong(9)], t = daGhi(ds)
  const x = await t.s.xem(K, BO.id); assert.equal(x.ket_qua, 'goi_bot'); assert.equal(x.da_co_trong_so, true); assert.equal(x.dong_so[0].ma, 'Sổ tiền mặt#9')
  await assert.rejects(t.s.hoiBo(K, BO.id, { ma: 'Sổ tiền mặt#9', soTien: 1 }), /không khớp số tiền/)
  await t.s.hoiBo(K, BO.id, { ma: 'Sổ tiền mặt#9', soTien: 275000 }); const cau = t.cuoi(); assert.match(cau.content, /Bỏ khoản chi này ra khỏi sổ/); assert.match(cau.content, /275\.000đ/)
  assert.ok(!t.goi.some((g) => g.startsWith('xoadong')))
  ds[1].dong = 10 // ai đó chèn dòng tay phía trên
  const ok = tin(95, 'bỏ đi', dap(cau.id)); t.them(ok); assert.equal((await t.s.xem(K, ok.id)).ket_qua, 'xac_nhan_ghi')
  assert.match(await t.s.ghi(K, ok.id), /^đã bỏ khỏi sổ: 275\.000đ/)
  assert.deepEqual(t.goi.filter((g) => g.startsWith('xoadong')), ['xoadong Sổ tiền mặt 10 275000']); assert.equal(ds.length, 1)
  for (const m of [A, B]) assert.ok(t.goi.includes(`unreact ${m.id} ✅`))
  assert.match(await t.s.ghi(K, B.id), /da_xu_ly/) // _state còn → không tự ghi lại
  const lai = tin(99, `<@${BOT}> ghi lại 225k nhé`, dap(B.id)); t.them(lai); const y = await t.s.xem(K, lai.id); assert.equal(y.da_co_trong_so, false); assert.equal(y.tin_goc.length, 2)
  await t.s.hoi(K, lai.id, { soTien: 225000, noiDung: 'Vật tư' }); const ok2 = { ...xacNhan(t.cuoi()), id: id(101) }; t.them(ok2)
  assert.match(await t.s.ghi(K, ok2.id), /^đã ghi/); assert.equal(t.rows.length, 1)
})
test('bỏ khoản: người ngoài tag được nhưng KHÔNG xác nhận được; chị Hiền được; "giữ" → thôi', async () => {
  const la = { author: { id: '999', username: 'x' } }, T = { ...BO, ...la }, t = moi([A, B, T], { dongSo: [dong(9)], seen: new Set([A.id, B.id]) })
  await t.s.hoiBo(K, T.id, { ma: 'Sổ tiền mặt#9', soTien: 275000 }); const cau = t.cuoi(), k1 = tin(95, 'xác nhận', dap(cau.id, la)), k2 = tin(96, 'xác nhận', dap(cau.id, { author: { id: HIEN, username: 'h' } })); t.them(k1, k2)
  await t.s.ghi(K, k1.id); await t.s.ghi(K, k1.id, { xacNhan: true }); assert.ok(!t.goi.some((g) => g.startsWith('xoadong')))
  assert.match(await t.s.ghi(K, k2.id), /^đã bỏ khỏi sổ/)
  const ds = [dong(9)], u = daGhi(ds); await u.s.hoiBo(K, BO.id, { ma: 'Sổ tiền mặt#9', soTien: 275000 }); const g = tin(95, 'giữ lại', dap(u.cuoi().id)); u.them(g)
  assert.match(await u.s.ghi(K, g.id), /^giữ khoản/); assert.equal(ds.length, 1)
})
test('bỏ khoản: dòng đã hoàn ứng / dòng đầu sổ / dòng bị sửa sau khi hỏi → không xoá; ghi trùng → chỉ mất một dòng', async () => {
  for (const d of [dong(9, { hoan: 'Đã hoàn' }), dong(2)]) await assert.rejects(daGhi([d]).s.hoiBo(K, BO.id, { ma: `Sổ tiền mặt#${d.dong}`, soTien: 275000 }), /sửa tay/)
  const ds = [dong(9)], t = daGhi(ds); await t.s.hoiBo(K, BO.id, { ma: 'Sổ tiền mặt#9', soTien: 275000 }); ds[0].chi = 270000
  const ok = tin(95, 'xác nhận', dap(t.cuoi().id)); t.them(ok); await assert.rejects(t.s.ghi(K, ok.id), /không còn trong sổ/); assert.equal(ds.length, 1)
  const hai = [dong(9), dong(10)], u = daGhi(hai); await u.s.hoiBo(K, BO.id, { ma: 'Sổ tiền mặt#10', soTien: 275000 }); const k = tin(95, 'ok', dap(u.cuoi().id)); u.them(k); await u.s.ghi(K, k.id)
  assert.deepEqual(hai.map((d) => d.dong), [9]); assert.ok(!u.goi.some((g) => g.startsWith('unreact'))) // còn một dòng → vẫn là khoản đã ghi
  const n = tin(99, `<@${BOT}> vào sổ chưa`, dap(B.id)); u.them(n); assert.equal((await u.s.xem(K, n.id)).da_co_trong_so, true)
})
test('trả lời vào câu hỏi cũ của bot (Discord tự tag bot) → lần về đúng tin khoản gốc', async () => {
  const cu = tin(66, 'Ghi khoản chi này…', dap(TAG.id, { author: { id: BOT, bot: true } })), M = tin(90, 'nhầm rồi, bỏ đi em', dap(cu.id, { mentions: [{ id: BOT }] }))
  const x = await moi([A, B, TAG, cu, M], { dongSo: [dong(9)], seen: new Set([A.id, B.id, TAG.id]) }).s.xem(K, M.id)
  assert.equal(x.ket_qua, 'goi_bot'); assert.equal(x.tin_goc.length, 2); assert.equal(x.da_co_trong_so, true)
})
test('"bỏ" / "giữ" / "huỷ" ở câu hỏi bỏ khoản', () => {
  for (const s of ['bỏ', 'bỏ đi em', 'xác nhận', 'ok']) assert.ok(laDongYBo(s), s)
  for (const s of ['ghi đi', 'huỷ', 'không bỏ', 'đừng bỏ', 'giữ', 'bỏ 50k thôi']) assert.ok(!laDongYBo(s), s)
  for (const s of ['giữ lại', 'thôi', 'không bỏ', 'đừng bỏ nhé']) assert.ok(laGiu(s), s)
})

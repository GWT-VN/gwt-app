// node --test shopee/nap-tri-thuc.test.mjs : cổng duyệt nạp kiến thức — nap_nhap (đăng nháp) + nap_duyet (Discord giả, DB giả;
// rào DB thật ở role bap_nap, smoke Masterdata).
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServer } from './mcp-kenh.mjs'
import { slugTu, chiaTin, bangGon, khungNd, theNhap, maKe } from './nap-tri-thuc.mjs'

const KENH = '1600000000000000009', TRANG = '1479777814046834750', HIEN = '1481522492966305882', DUNG = '1199368921485164674'
const LA = '999999999999999', TRAIN = '1484057657043189860', NHU = '1479862507488149617'
const cauHinh = {
  kenh: new Set([KENH]), guild: '1484009253831315456',
  nguoi: { [TRANG]: 'Chị Trang', [HIEN]: 'Chị Hiền', [DUNG]: 'Anh Dũng' },
  duyet: { [TRANG]: 'Chị Trang', [HIEN]: 'Chị Hiền' },
  training: TRAIN, nguon: { [TRANG]: 'Chị Trang', [NHU]: 'Anh Như (Donald)' },
  quanLy: [DUNG], cam: ['1500000000000000001'], hoi: [],
}
const ND = 'Mã máy: CTS10\n- Lõi PP thay 6 tháng một lần theo tài liệu.'

// tins: id → tin Discord trong KENH. Tin bot đăng (POST) lấy id 900001, 900002…
// training: danh sách tin kênh training, MỚI → CŨ như Discord trả; trainCode: mã HTTP cho lệnh đọc danh sách.
// camXuc: id tin → { '✅': [id người], '❌': [...] } — reaction trên tin trong KENH.
async function moi({ tins = {}, kqDb = [{ slug: 'x' }], kenhId = KENH, training = [], trainCode = 200, camXuc = {}, kenhKhac = {}, marketingKit } = {}) {
  const sql = [], dang = [], sua = [], doc = []
  let so = 900000
  const api = async (m, path, body) => {
    if (m === 'POST' && path === `/channels/${KENH}/messages`) { const id = String(++so); dang.push({ id, ...body }); return { status: 200, json: { id } } }
    if (m === 'PATCH') { sua.push({ id: path.split('/').pop(), ...body }); return { status: 200, json: {} } }
    if (m === 'GET' && path.startsWith(`/channels/${TRAIN}/messages?`)) {
      const truoc = new URLSearchParams(path.split('?')[1]).get('before')
      const tu = truoc ? training.findIndex((x) => x.id === truoc) + 1 : 0
      return { status: trainCode, json: training.slice(tu, tu + 100) }
    }
    if (m === 'GET' && path.startsWith(`/channels/${TRAIN}/messages/`)) {
      const x = training.find((y) => y.id === path.split('/').pop())
      return x ? { status: 200, json: x } : { status: 404, json: {} }
    }
    const kk = m === 'GET' && path.match(/^\/channels\/(\d+)(\/messages(\?.*|\/(\d+))?)?$/)
    if (kk && kenhKhac[kk[1]]) { const o = kenhKhac[kk[1]]; const x = !kk[2] ? o : kk[4] ? o.tins?.find((y) => y.id === kk[4]) : (o.tins ?? []); return x ? { status: 200, json: x } : { status: 404, json: {} } }
    const rx = path.match(new RegExp(`^/channels/${KENH}/messages/(\\d+)/reactions/([^?]+)`))
    if (m === 'GET' && rx) return { status: 200, json: (camXuc[rx[1]]?.[decodeURIComponent(rx[2])] ?? []).map((id) => ({ id })) }
    if (m === 'GET' && path.startsWith(`/channels/${KENH}/messages?limit=100`)) { doc.push(path); return { status: 200, json: Object.entries(camXuc).map(([id, cx]) => ({ id, reactions: Object.entries(cx).map(([name, ds]) => ({ emoji: { name }, count: ds.length })) })) } }
    const idTin = path.split('/').pop()
    if (m === 'GET' && path.startsWith(`/channels/${KENH}/messages/`) && camXuc[idTin])
      return { status: 200, json: { id: idTin, author: { id: '1', bot: true }, reactions: Object.entries(camXuc[idTin]).map(([name, ds]) => ({ emoji: { name }, count: ds.length })) } }
    const tin = m === 'GET' && path.startsWith(`/channels/${KENH}/messages/`) && tins[path.split('/').pop()]
    return tin ? { status: 200, json: tin } : { status: 404, json: {} }
  }
  const truyVan = async (q, p) => { sql.push({ q, p }); return kqDb }
  const goc = mkdtempSync(join(tmpdir(), 'nap-')), kenhDir = join(goc, 'kenh'); mkdirSync(kenhDir)
  const [a, b] = InMemoryTransport.createLinkedPair()
  let quet = null
  await taoServer({ kenhId, kenhDir, api, triThuc: {}, nap: { cauHinh, truyVan, marketingKit, chanKenh: (id, loai, cam) => (cam.includes(id) ? 'kênh cấm' : null), now: () => Date.parse('2026-12-21T03:00:00Z'), henGio: (fn) => { quet = fn } } }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const goi = async (name, args) => { const r = await c.callTool({ name, arguments: name === 'nap_nhap' ? { cho_khach: true, ...args } : args }); return { loi: !!r.isError, text: r.content[0].text } }
  const nhap = () => readdirSync(join(kenhDir, 'nap-nhap')).filter((f) => f.endsWith('.json'))
  return { c, doc, goc, kenhDir, sql, dang, sua, goi, nhap, tins, camXuc, quet: () => quet() }
}
const tinGoc = (author = TRANG) => ({ '123456': { id: '123456', author: { id: author }, content: 'CTS10 lõi PP 6 tháng' } })
const reply = (id, author, content, ref = '900001') => ({ id, author: { id: author }, content, message_reference: { message_id: ref } })

test('slug: bỏ dấu, nap/ + id tin', () => assert.equal(slugTu('Lõi lọc CTS10 — chu kỳ', '123'), 'nap/loi-loc-cts10-chu-ky-123'))
test('chia tin dài theo dòng, mỗi phần ≤ 1900 ký tự', () => {
  const p = chiaTin(Array.from({ length: 100 }, (_, i) => `dòng ${i} ${'x'.repeat(50)}`).join('\n'))
  assert.ok(p.length > 1 && p.every((x) => x.length <= 1900))
  assert.equal(p.join('\n').split('\n').length, 100)
})

test('chỉ kênh nạp mới có lệnh; không còn lệnh ghi thẳng nap_tri_thuc', async () => {
  const { c } = await moi({ kenhId: '1600000000000000001' })
  const ten = (await c.listTools()).tools.map((t) => t.name)
  assert.ok(!ten.includes('nap_nhap') && !ten.includes('nap_duyet') && !ten.includes('doc_tai_lieu_gui'))
  const { c: c2 } = await moi()
  const ten2 = (await c2.listTools()).tools.map((t) => t.name)
  assert.ok(ten2.includes('doc_tai_lieu_gui') && ten2.includes('nap_nhap') && ten2.includes('nap_duyet') && !ten2.includes('nap_tri_thuc'))
})

test('nap_nhap: đăng nháp lên kênh, lưu nháp, KHÔNG ghi DB', async () => {
  const { sql, dang, goi, nhap } = await moi({ tins: tinGoc() })
  const r = await goi('nap_nhap', { tin_id: '123456', tieu_de: 'Lõi lọc CTS10', noi_dung_md: ND })
  assert.equal(r.loi, false, r.text)
  assert.equal(sql.length, 0)
  assert.equal(nhap().length, 1)
  // Thẻ (anh Dũng 21/12): MỘT tin embed = tiêu đề + nội dung sẽ ghi + so với kho + chân thẻ trạng thái; không slug.
  assert.equal(dang.length, 1)
  const e = dang[0].embeds[0]
  assert.equal(e.author.name, '📝 KT-001 · bài mới')
  assert.equal(e.title, 'Lõi lọc CTS10')
  assert.ok(e.description.includes('Lõi PP thay 6 tháng'))
  assert.equal(e.footer.text, '🟡 Chờ duyệt · nội dung trên sẽ ghi vào kho · nạp bởi Chị Trang')
  assert.deepEqual(e.fields, [{ name: 'Ai được biết', value: '-# 👥 Cả khách (bot trả lời khách được dùng)' }, { name: 'Nguồn', value: `-# [Tin gốc](https://discord.com/channels/1484009253831315456/${KENH}/123456)` }])
  assert.doesNotMatch(JSON.stringify(e), /nap\/|reply/i)
  assert.deepEqual(dang[0].allowed_mentions, { parse: [] })
})

test('cho_khach false → thẻ ghi "Chỉ nội bộ", nháp lưu loại noi_bo kể cả khi có loai; thiếu cờ → bị từ chối', async () => {
  const m = await moi({ tins: tinGoc() })
  const a = { tin_id: '123456', tieu_de: 'Quy trình nhắn khách', noi_dung_md: ND, loai: 'huong_dan' }
  const r = await m.goi('nap_nhap', { ...a, cho_khach: false })
  assert.equal(r.loi, false, r.text)
  assert.match(m.dang[0].embeds[0].fields[0].value, /Chỉ nội bộ/)
  m.dang.length = 0
  assert.equal((await m.goi('nap_nhap', { ...a, cho_khach: undefined })).loi, true)
  assert.equal(m.dang.length, 0)
  assert.equal((await m.goi('nap_nhap', { ...a, cho_khach: true })).loi, false)
  assert.deepEqual(m.nhap().map((f) => JSON.parse(readFileSync(join(m.kenhDir, 'nap-nhap', f), 'utf8')).loai).sort(), ['huong_dan', 'noi_bo'])
})

test('so_voi_kho hiện thành mục "So với kho" trong thẻ', async () => {
  const { dang, goi } = await moi({ tins: tinGoc() })
  await goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND, so_voi_kho: '- san-pham/CTS10: chưa ghi chu kỳ lõi PP' })
  assert.deepEqual(dang[0].embeds[0].fields[1], { name: 'So với kho', value: '-# san-pham/CTS10: chưa ghi chu kỳ lõi PP' })
})

test('bảng markdown → khối đều cột, nhiều cột hơn dòng thì xoay dọc; chữ thường giữ nguyên', () => {
  const ra = bangGon('Bảng:\n| Mức | 25 °C | 45 °C |\n|---|---|---|\n| Ra vòi | 1,5 | 0,8 |\nhết')
  assert.equal(ra, 'Bảng:\nMức    Ra vòi\n25 °C  1,5\n45 °C  0,8\nhết')
})

test('nháp dài chia nhiều tin (phần sau reply phần đầu); reply vào phần nào cũng duyệt được', async () => {
  const m = await moi({ tins: tinGoc() })
  const dai = Array.from({ length: 120 }, (_, i) => `- ý ${i} ${'x'.repeat(40)}`).join('\n')
  assert.equal((await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'Bài dài', noi_dung_md: dai })).loi, false)
  assert.ok(m.dang.length > 1 && m.dang.slice(1).every((d) => d.message_reference?.message_id === m.dang[0].id))
  m.tins['700070'] = reply('700070', HIEN, 'duyệt', m.dang.at(-1).id)
  const r = await m.goi('nap_duyet', { tin_id: '700070' })
  assert.equal(r.loi, false, r.text)
  assert.ok(m.sql[0].p[3].endsWith(dai))
})

test('nap_nhap: tác giả không có quyền / bot / tin ngoài kênh → không đăng', async () => {
  for (const tins of [tinGoc(LA), { '123456': { id: '123456', author: { id: TRANG, bot: true } } }]) {
    const { dang, goi } = await moi({ tins })
    assert.equal((await goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })).loi, true)
    assert.equal(dang.length, 0)
  }
  const { dang, goi } = await moi({ tins: tinGoc() })
  assert.equal((await goi('nap_nhap', { tin_id: '777777', tieu_de: 'abc', noi_dung_md: ND })).loi, true)
  assert.equal(dang.length, 0)
})

test('nap_nhap slug_cu: bài không có (hoặc không phải bài nạp) → báo lỗi, không đăng', async () => {
  const { sql, dang, goi } = await moi({ tins: tinGoc(), kqDb: [] })
  const r = await goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND, slug_cu: 'nap/abc-1' })
  assert.equal(r.loi, true)
  assert.match(sql[0].q, /^select slug from chatbot\.knowledge_docs where slug = \$1/)
  assert.equal(dang.length, 0)
})

test('duyệt: người duyệt reply "duyệt" vào tin nháp → insert đúng nội dung đã lưu, xoá nháp', async () => {
  const m = await moi({ tins: tinGoc(DUNG) })
  await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'Lõi lọc CTS10', noi_dung_md: ND })
  m.tins['7000555'] = reply('7000555', HIEN, 'Duyệt nhé')
  const r = await m.goi('nap_duyet', { tin_id: '7000555' })
  assert.equal(r.loi, false, r.text)
  assert.match(m.sql[0].q, /^insert into chatbot\.knowledge_docs .*'discord_nap'/)
  assert.equal(m.sql[0].p[0], 'nap/loi-loc-cts10-123456')
  assert.match(m.sql[0].p[3], /^> Nạp bởi Anh Dũng · duyệt bởi Chị Hiền · 2026-12-21 · tin gốc https:\/\/discord\.com\/channels\/1484009253831315456\/1600000000000000009\/123456\n\n/)
  assert.ok(m.sql[0].p[3].endsWith(ND))
  assert.equal(m.nhap().length, 0)
  assert.equal(m.sua[0].id, '900001')
  assert.equal(m.sua[0].embeds[0].footer.text, '✅ Đã vào kho · duyệt bởi Chị Hiền · nạp bởi Anh Dũng')
  assert.equal(m.sua[0].embeds[0].color, 0x2ecc71)
})

test('duyệt bài sửa (slug_cu) → update', async () => {
  const m = await moi({ tins: tinGoc() })
  await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND, slug_cu: 'nap/abc-1' })
  m.tins['7000555'] = reply('7000555', TRANG, 'duyệt', '900001')
  const r = await m.goi('nap_duyet', { tin_id: '7000555' })
  assert.equal(r.loi, false, r.text)
  assert.match(m.sql.at(-1).q, /^update chatbot\.knowledge_docs set/)
  assert.equal(m.sql.at(-1).p[0], 'nap/abc-1')
})

test('không duyệt được: người ngoài danh sách duyệt (kể cả anh Dũng), không reply đúng tin nháp, góp ý', async () => {
  const m = await moi({ tins: tinGoc() })
  await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })
  m.tins['700001'] = reply('700001', DUNG, 'duyệt')
  m.tins['700002'] = reply('700002', HIEN, 'duyệt', '123456')
  m.tins['700003'] = { id: '700003', author: { id: HIEN }, content: 'duyệt' }
  m.tins['700004'] = reply('700004', HIEN, 'sửa lại tốc độ vòi 1 L/phút')
  m.tins['700005'] = reply('700005', HIEN, 'duyệt', '900001')
  m.tins['700005'].author.bot = true
  for (const id of ['700001', '700002', '700003', '700004', '700005']) assert.equal((await m.goi('nap_duyet', { tin_id: id })).loi, true, id)
  assert.equal(m.sql.length, 0)
  assert.equal(m.nhap().length, 1)
})

test('bỏ: reply "bỏ" → xoá nháp, không ghi', async () => {
  const m = await moi({ tins: tinGoc() })
  await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })
  m.tins['700006'] = reply('700006', TRANG, 'Bỏ')
  assert.equal((await m.goi('nap_duyet', { tin_id: '700006' })).loi, false)
  assert.equal(m.sql.length, 0)
  assert.equal(m.nhap().length, 0)
  assert.match(m.sua[0].embeds[0].footer.text, /^⛔ Đã bỏ · Chị Trang/)
})

test('góp ý → nháp mới thay nháp cũ (giữ người nạp + tin gốc); duyệt nháp cũ không còn được', async () => {
  const m = await moi({ tins: tinGoc(DUNG) })
  const r1 = await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })
  const ma = /KT-\d{3}(-v\d+)?/.exec(r1.text)[0]
  m.tins['700004'] = reply('700004', HIEN, 'sửa lại tốc độ vòi 1 L/phút')
  const r2 = await m.goi('nap_nhap', { tin_id: '700004', thay_nhap: ma, tieu_de: 'abc', noi_dung_md: ND + '\n- Tốc độ vòi 1 L/phút.' })
  assert.equal(r2.loi, false, r2.text)
  assert.equal(m.nhap().length, 1)
  const tinMoi = m.dang.find((d) => d.embeds?.[0]?.title && d.id !== '900001').id
  assert.match(m.sua[0].embeds[0].footer.text, new RegExp(`^↪️ Đã thay bằng nháp ${/KT-\d{3}(-v\d+)?/.exec(r2.text)[0]}`))
  m.tins['700007'] = reply('700007', HIEN, 'duyệt', '900001')
  assert.equal((await m.goi('nap_duyet', { tin_id: '700007' })).loi, true)
  m.tins['700008'] = reply('700008', HIEN, 'duyệt', tinMoi)
  const r = await m.goi('nap_duyet', { tin_id: '700008' })
  assert.equal(r.loi, false, r.text)
  assert.match(m.sql[0].p[3], /^> Nạp bởi Anh Dũng · duyệt bởi Chị Hiền/)
  assert.match(m.sql[0].p[3], /Tốc độ vòi 1 L\/phút/)
  assert.equal(m.sql[0].p[0], 'nap/abc-123456')
})

test('góp ý từ người ngoài danh sách nạp → không sửa nháp', async () => {
  const m = await moi({ tins: tinGoc() })
  const ma = /KT-\d{3}(-v\d+)?/.exec((await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })).text)[0]
  m.tins['700009'] = reply('700009', LA, 'sửa đi')
  assert.equal((await m.goi('nap_nhap', { tin_id: '700009', thay_nhap: ma, tieu_de: 'abc', noi_dung_md: ND })).loi, true)
})

// ── Đề xuất từ kênh training ────────────────────────────────────────────────
const tt = (id, author, content, ngay, ref) => ({ id, author: { id: author, global_name: author === LA ? 'Giang' : undefined },
  content, timestamp: `${ngay}T02:00:00.000Z`, ...(ref ? { message_reference: { message_id: ref } } : {}) })
const TRAINING = [ // mới → cũ
  tt('800004', NHU, 'CTS20 cần áp lực 0.1–0.4 mPa, dưới thì lắp bơm tăng áp', '2026-12-20', '800003'),
  tt('800003', LA, 'Khách nhà tầng cao nước yếu có lắp CTS20 được không?', '2026-12-20'),
  { ...tt('800002', LA, 'bot nói', '2026-12-19'), author: { id: LA, bot: true } },
  tt('800001', TRANG, 'Tin cũ quá 7 ngày', '2026-12-01'),
]

test('doc_training: đọc tin trong N ngày, cũ → mới, ★ nguồn chuẩn, ↪ trả lời, bỏ tin bot', async () => {
  const m = await moi({ tins: tinGoc(), training: TRAINING })
  const r = await m.goi('doc_training', { tin_id: '123456' })
  assert.equal(r.loi, false, r.text)
  assert.match(r.text, /^2 tin ở #training:\n\[800003\] 20\/12 09:00 Giang: Khách nhà tầng cao.*\n\[800004\] 20\/12 09:00 Anh Như \(Donald\) ★ ↪800003: CTS20 cần áp lực/)
  assert.doesNotMatch(r.text, /bot nói|Tin cũ/)
  assert.equal(m.dang.length, 0)
})

test('doc_training: người ngoài danh sách nạp bị từ chối; Discord 403 → nói rõ cần bật quyền', async () => {
  assert.equal((await (await moi({ tins: tinGoc(LA), training: TRAINING })).goi('doc_training', { tin_id: '123456' })).loi, true)
  const r = await (await moi({ tins: tinGoc(), trainCode: 403 })).goi('doc_training', { tin_id: '123456' })
  assert.equal(r.loi, true); assert.match(r.text, /View Channel/)
})

test('nap_nhap tin_training: nguồn chuẩn → thẻ ghi người trả lời (#training), duyệt ghi link tin ở kênh training', async () => {
  const m = await moi({ tins: tinGoc(DUNG), training: TRAINING })
  const r = await m.goi('nap_nhap', { tin_id: '123456', tin_training: '800004', tieu_de: 'CTS20 áp lực nước', noi_dung_md: ND })
  assert.equal(r.loi, false, r.text)
  assert.match(m.dang[0].embeds[0].footer.text, /nạp bởi Anh Như \(Donald\) \(#training\)$/)
  const g = `https://discord.com/channels/1484009253831315456/${TRAIN}`
  assert.deepEqual(m.dang[0].embeds[0].fields, [{ name: 'Ai được biết', value: '-# 👥 Cả khách (bot trả lời khách được dùng)' }, { name: 'Nguồn', value: `-# [Câu hỏi](${g}/800003) · [Trả lời](${g}/800004)` }])
  m.tins['700080'] = reply('700080', HIEN, 'duyệt', '900001')
  assert.equal((await m.goi('nap_duyet', { tin_id: '700080' })).loi, false)
  assert.match(m.sql[0].p[3], new RegExp(`^> Nạp bởi Anh Như \\(Donald\\) \\(#training\\) · duyệt bởi Chị Hiền · .* tin gốc https://discord.com/channels/1484009253831315456/${TRAIN}/800004 · câu hỏi https://discord.com/channels/1484009253831315456/${TRAIN}/800003\n`))
})

test('nap_nhap tin_training: lời người hỏi (không ★) bị từ chối, không đăng gì', async () => {
  const m = await moi({ tins: tinGoc(), training: TRAINING })
  const r = await m.goi('nap_nhap', { tin_id: '123456', tin_training: '800003', tieu_de: 'abc', noi_dung_md: ND })
  assert.equal(r.loi, true); assert.match(r.text, /nguồn chuẩn/)
  assert.equal(m.dang.length, 0)
})

test('nap_nhap tin_hoi: câu trả lời không reply thẳng → truyền tin_hoi; tin_hoi lạ hay thiếu tin_training bị từ chối', async () => {
  const tr = [tt('800006', TRANG, 'Lõi CTS10 thay 6 tháng', '2026-12-20'), tt('800005', LA, 'Lõi CTS10 bao lâu thay?', '2026-12-20')]
  const m = await moi({ tins: tinGoc(), training: tr })
  assert.equal((await m.goi('nap_nhap', { tin_id: '123456', tin_training: '800006', tin_hoi: '800005', tieu_de: 'abc', noi_dung_md: ND })).loi, false)
  assert.match(m.dang[0].embeds[0].fields.at(-1).value, /\[Câu hỏi\]\(.*\/800005\) · \[Trả lời\]\(.*\/800006\)/)
  assert.equal((await m.goi('nap_nhap', { tin_id: '123456', tin_training: '800006', tin_hoi: '800099', tieu_de: 'abc', noi_dung_md: ND })).loi, true)
  assert.equal((await m.goi('nap_nhap', { tin_id: '123456', tin_hoi: '800005', tieu_de: 'abc', noi_dung_md: ND })).loi, true)
})

// ── Duyệt bằng emoji ────────────────────────────────────────────────────────
test('emoji: ✅ của người duyệt → ghi kho + thẻ xanh; ✅ của người khác bị bỏ qua', async () => {
  const m = await moi({ tins: tinGoc() })
  await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'Lõi lọc CTS10', noi_dung_md: ND })
  m.camXuc['900001'] = { '✅': [LA] }
  await m.quet()
  assert.equal(m.sql.length, 0); assert.equal(m.nhap().length, 1)
  m.camXuc['900001'] = { '✅': [LA, HIEN] }
  await m.quet()
  assert.equal(m.sql.length, 1); assert.match(m.sql[0].p[3], /duyệt bởi Chị Hiền/)
  assert.equal(m.nhap().length, 0)
  assert.match(m.sua.at(-1).embeds[0].footer.text, /^✅ Đã vào kho · duyệt bởi Chị Hiền/)
  await m.quet() // nháp đã hết → không ghi lần hai
  assert.equal(m.sql.length, 1)
})

test('emoji: ❌ của người duyệt → bỏ, không ghi; ghi lỗi → thẻ báo lỗi, không thử lại', async () => {
  const m = await moi({ tins: tinGoc() })
  await m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })
  m.camXuc['900001'] = { '❌': [TRANG], '✅': [HIEN] }
  await m.quet()
  assert.equal(m.sql.length, 0); assert.equal(m.nhap().length, 0)
  assert.match(m.sua.at(-1).embeds[0].footer.text, /^⛔ Đã bỏ · Chị Trang/)
  const m2 = await moi({ tins: tinGoc(), kqDb: [] })
  await m2.goi('nap_nhap', { tin_id: '123456', tieu_de: 'abc', noi_dung_md: ND })
  m2.camXuc['900001'] = { '✅': [HIEN] }
  await m2.quet(); await m2.quet()
  assert.equal(m2.sql.length, 1)
  assert.match(m2.sua.at(-1).embeds[0].footer.text, /^⚠️ Chưa ghi được: Bài .* đã có trong kho/)
})

test('thẻ: nội dung nằm trọn trong khung, bài dài mỗi phần một khung, không vỡ vì ``` trong bài; icon sáng', () => {
  assert.deepEqual(khungNd('## Tốc độ\n- **Lọc**: 0,26\n```\nx\n```\na ``` b'), ["```ansi\n\x1b[1mTốc độ\x1b[0m\n\n\x1b[1mLọc\x1b[0m\n\x1b[37m0,26\x1b[0m\n\nx\na ''' b\n```"])
  const dai = khungNd(Array.from({ length: 200 }, (_, i) => `- dòng ${i} ${'x'.repeat(40)}`).join('\n'))
  assert.ok(dai.length > 1)
  for (const p of dai) { assert.ok(p.length <= 4096); assert.match(p, /^```ansi\n[^`]+\n```$/) }
  const e = theNhap({ ma: 'N-1', tieu_de: 'CTS20: x', noi_dung_md: 'Mã máy: CTS20', nguoi: 'A', so_voi_kho: '➕ Thêm mới: a\n🟰 Đã có: b' })
  assert.equal(e.description, '```ansi\nMã máy: CTS20\n```')
  assert.equal(e.fields.find((f) => f.name === 'So với kho').value, '-# 🟢 Thêm mới: a\n-# 🔵 Đã có: b')
  assert.equal(theNhap({ ma: 'KT-1', tieu_de: 'x', noi_dung_md: 'x', nguoi: 'A', so_voi_kho: '⚠️ Khác kho: a' }).fields[1].value, '⚠️ Khác kho: a')
})
test('mã nháp: số chạy, góp ý lên phiên bản, nháp mã cũ N-… nhận số mới', () => {
  let so = 11; const lay = () => ++so
  assert.equal(maKe(undefined, lay), 'KT-012'); assert.equal(maKe('KT-012', lay), 'KT-012-v2'); assert.equal(maKe('KT-012-v2', lay), 'KT-012-v3')
  assert.equal(maKe('N-3bb349', lay), 'KT-013'); assert.equal(maKe(undefined, () => 1234), 'KT-1234')
})

// ── Thêm / bớt kênh + Marketing Kit (22/12/2026) ──
const K2 = '1500000000000000002', tinCua = (id, author, content) => ({ [id]: { id, author: { id: author }, content } })
const kenh2 = (them = {}) => ({ [K2]: { id: K2, name: 'hỏi-kỹ-thuật', type: 0, guild_id: '1484009253831315456', tins: [], ...them } })
const file = (m) => JSON.parse(readFileSync(join(m.goc, 'kenh-them.json'), 'utf8'))

test('quan_ly_kenh: chỉ anh Dũng, id phải có trong tin, kênh cấm / ngoài server / chưa có quyền bị từ chối', async () => {
  const m = await moi({ kenhKhac: kenh2(), tins: { ...tinCua('700001', TRANG, `thêm kênh nguồn ${K2}`), ...tinCua('700002', DUNG, 'thêm kênh nguồn'),
    ...tinCua('700003', DUNG, 'thêm kênh nguồn 1500000000000000001'), ...tinCua('700004', DUNG, 'thêm kênh nguồn 1500000000000000003') } })
  const g = (tin_id, kenh_id) => m.goi('quan_ly_kenh', { viec: 'them', loai: 'nguon', tin_id, kenh_id })
  assert.match((await g('700001', K2)).text, /Chỉ anh Dũng/)
  assert.match((await g('700002', K2)).text, /không chứa id/)
  assert.match((await g('700003', '1500000000000000001')).text, /kênh cấm/)
  assert.match((await g('700004', '1500000000000000003')).text, /chưa xem được/)
  const n = await moi({ kenhKhac: kenh2({ guild_id: '1' }), tins: tinCua('700001', DUNG, K2) })
  assert.match((await n.goi('quan_ly_kenh', { viec: 'them', loai: 'nguon', tin_id: '700001', kenh_id: K2 })).text, /không thuộc server/)
  assert.ok(!existsSync(join(m.goc, 'kenh-them.json')))
})

test('kênh nguồn: thêm → chỉ ghi sau "xác nhận" → đọc và nạp được từ kênh đó → bớt', async () => {
  const tra = { id: '810001', author: { id: NHU }, content: 'CTD50 ra vòi 1 lít/phút', timestamp: '2026-12-20T03:00:00Z' }
  const m = await moi({ kenhKhac: kenh2({ tins: [tra] }), tins: { ...tinCua('700001', DUNG, `thêm kênh nguồn ${K2}`), ...tinCua('700002', TRANG, 'xác nhận'), ...tinCua('700003', DUNG, 'Xác nhận'), ...tinCua('700004', DUNG, `bớt ${K2}`), ...tinCua('700005', DUNG, 'xác nhận') } })
  assert.equal((await m.goi('doc_training', { tin_id: '700001', kenh_id: K2 })).loi, true)
  assert.match((await m.goi('quan_ly_kenh', { viec: 'them', loai: 'nguon', tin_id: '700001', kenh_id: K2 })).text, /CHƯA làm.*#hỏi-kỹ-thuật/)
  assert.ok(!existsSync(join(m.goc, 'kenh-them.json')))
  for (const t of ['700001', '700002']) assert.equal((await m.goi('quan_ly_kenh', { viec: 'xac_nhan', tin_id: t })).loi, true)
  assert.equal((await m.goi('quan_ly_kenh', { viec: 'xac_nhan', tin_id: '700003' })).loi, false)
  assert.deepEqual(file(m), { nguon: { [K2]: 'hỏi-kỹ-thuật' }, hoi: {} })
  assert.match((await m.goi('doc_training', { tin_id: '700001', kenh_id: K2 })).text, /\[810001\].*Donald\) ★: CTD50/)
  const r = await m.goi('nap_nhap', { tin_id: '700001', tin_training: '810001', kenh_nguon: K2, tieu_de: 'CTD50: ra vòi', noi_dung_md: ND })
  assert.equal(r.loi, false, r.text)
  const e = m.dang[0].embeds[0]
  assert.match(e.footer.text, /\(#hỏi-kỹ-thuật\)$/); assert.ok(e.fields.at(-1).value.includes(`/${K2}/810001`))
  await m.goi('quan_ly_kenh', { viec: 'bot', loai: 'nguon', tin_id: '700004', kenh_id: K2 })
  await m.goi('quan_ly_kenh', { viec: 'xac_nhan', tin_id: '700005' })
  assert.deepEqual(file(m).nguon, {})
})

test('kênh hỏi đáp: phiên đang có → đánh dấu .mo-lai; đủ trần phiên → từ chối kênh mới', async () => {
  const tins = { ...tinCua('700001', DUNG, K2), ...tinCua('700002', DUNG, 'xác nhận') }
  const m = await moi({ kenhKhac: kenh2(), tins }); mkdirSync(join(m.goc, K2))
  await m.goi('quan_ly_kenh', { viec: 'them', loai: 'hoi_dap', tin_id: '700001', kenh_id: K2 })
  await m.goi('quan_ly_kenh', { viec: 'xac_nhan', tin_id: '700002' })
  assert.deepEqual(file(m).hoi, { [K2]: 'hỏi-kỹ-thuật' }); assert.ok(existsSync(join(m.goc, K2, '.mo-lai')))
  const d = await moi({ kenhKhac: kenh2(), tins })
  for (let i = 0; i < 12; i++) mkdirSync(join(d.goc, String(160000 + i)))
  assert.match((await d.goi('quan_ly_kenh', { viec: 'them', loai: 'hoi_dap', tin_id: '700001', kenh_id: K2 })).text, /đủ 12 phiên/)
})

test('Marketing Kit: tìm không dấu, đọc đúng tệp theo phần, chỉ 3 khu, bỏ _archive, từ chối tệp lạ, báo bản cũ', async () => {
  const r = mkdtempSync(join(tmpdir(), 'mk-')), g = (...a) => execFileSync('git', ['-C', r, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { env: { ...process.env, GIT_COMMITTER_DATE: '2026-11-24T03:00:00Z' } })
  const ghi = (f, s) => { mkdirSync(join(r, f, '..'), { recursive: true }); writeFileSync(join(r, f), s) }
  g('init', '-q', '-b', 'main')
  ghi('san-pham/Máy CTD50/HDSD (1).md', `# CTD50\nTốc độ lọc 0.26L/min\n![](data:image/png;base64,AAAA)\n${'x'.repeat(21000)}\ncuối`)
  ghi('san-pham/_archive/cu.md', 'CTD50 tốc độ lọc cũ'); ghi('du-an/x.md', 'CTD50 tốc độ lọc dự án')
  g('add', '.'); g('commit', '-qm', 'x')
  const m = await moi({ marketingKit: { repo: join(r, '.git'), now: () => Date.parse('2026-12-22T03:00:00Z') } })
  const t = (await m.goi('tim_marketing_kit', { tu_khoa: 'ctd50 toc do loc' })).text
  assert.match(t, /1 tệp khớp/); assert.match(t, /• san-pham\/Máy CTD50\/HDSD \(1\)\.md\n  \[phần 1\] Tốc độ lọc 0\.26L/); assert.match(t, /cũ 28 ngày/)
  const d1 = (await m.goi('doc_marketing_kit', { tep: 'san-pham/Máy CTD50/HDSD (1).md' })).text
  assert.match(d1, /phần 1\/2/); assert.ok(!d1.includes('base64'))
  assert.match((await m.goi('doc_marketing_kit', { tep: 'san-pham/Máy CTD50/HDSD (1).md', phan: 2 })).text, /cuối$/)
  for (const tep of ['du-an/x.md', '../x.md', '--help.md']) assert.equal((await m.goi('doc_marketing_kit', { tep })).loi, true)
})

test('khung nội dung: mỗi ý chính cách nhau một dòng trống, ý con sát ý mẹ, bảng không bị giãn', () => {
  assert.equal(khungNd('Mã máy: X\n- Ý một\n- Ý hai\n  - con a\n  - con b\n- Ý ba\nNguồn: y')[0],
    '```ansi\nMã máy: X\n\nÝ một\n\nÝ hai\n\x1b[37mcon a\x1b[0m\n\x1b[37mcon b\x1b[0m\n\nÝ ba\n\nNguồn: y\n```')
  assert.equal(khungNd('- Ý\n\n| A | B |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |')[0], '```ansi\nÝ\n\n\x1b[1mA\x1b[0m  \x1b[1mB\x1b[0m\n\x1b[1m1\x1b[0m  \x1b[37m2\x1b[0m\n\x1b[1m3\x1b[0m  \x1b[37m4\x1b[0m\n```')
})

test('thẻ: khung thuần nội dung — ẩn mã máy khi tiêu đề đã có, nguồn ra ngoài khung kèm link; bài lưu giữ đủ', () => {
  const md = '**Mã máy:** CTS20 (CTS20NG)\n- Ý một\n- Ý hai\n\nNguồn: ảnh bảng đo'
  const n = { ma: 'KT-001', tieu_de: 'CTS20: x', noi_dung_md: md, nguoi: 'A', lien_ket: '[Tin gốc](u)' }
  const e = theNhap(n)
  assert.equal(e.description, '```ansi\nÝ một\n\nÝ hai\n```'); assert.equal(e.author.name, '📝 KT-001 · bài mới')
  assert.deepEqual(e.fields.map((f) => f.name), ['Ai được biết', 'Nguồn'])
  assert.equal(e.fields[1].value, '-# ảnh bảng đo\n-# [Tin gốc](u)')
  assert.equal(n.noi_dung_md, md)
  assert.match(theNhap({ ...n, tieu_de: 'Tốc độ ra vòi' }).author.name, /bài mới · máy CTS20 \(CTS20NG\)$/)
  assert.match(theNhap({ ...n, tieu_de: 'Chung', noi_dung_md: 'Mã máy: tất cả\n- Ý' }).author.name, /bài mới$/)
})

test('quét emoji: 16 thẻ chờ chỉ tốn MỘT lần đọc danh sách tin, thẻ cuối vẫn được duyệt', async () => {
  const camXuc = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [String(900001 + i), {}])); camXuc['900016'] = { '✅': [TRANG] }
  const m = await moi({ tins: tinGoc(), camXuc })
  for (let i = 0; i < 16; i++) await m.goi('nap_nhap', { tin_id: '123456', tieu_de: `CTS10: bài ${i}`, noi_dung_md: ND })
  await m.quet()
  assert.equal(m.doc.length, 1); assert.equal(m.nhap().length, 15); assert.equal(m.sql.length, 1)
})

test('khung: "Tiêu đề: nội dung" → tiêu đề đậm sáng, nội dung dịu dòng dưới; bảng rộng vẫn là bảng, ngắt chữ trong ô, ≤ 54 ký tự', () => {
  const tran = (s) => s.replace(/\x1b\[[\d;]*m/g, '')
  assert.equal(khungNd('- Vòi tự chảy: ống bí áp\n- Hỏi "có: không" rồi làm\n- Cần gửi:\n  - model')[0],
    '```ansi\n\x1b[1mVòi tự chảy\x1b[0m\n\x1b[37mỐng bí áp\x1b[0m\n\nHỏi "có: không" rồi làm\n\n\x1b[1mCần gửi\x1b[0m\n\x1b[37mmodel\x1b[0m\n```')
  const b = khungNd('| Mã | Nghĩa | Cách xử lý |\n|---|---|---|\n| C1 | Đang xả rửa lần đầu | Chạm nút lấy nước, chờ khoảng 16 phút |\n| C2 | Đang xả rửa sau khi reset lõi | Chạm nút nước thường, chờ 8 phút |')[0]
  const d = tran(b).split('\n')
  assert.ok(d.every((x) => x.length <= 54)); assert.match(d[1], /^Mã {2}Nghĩa +Cách xử lý$/)
  const c1 = d.findIndex((x) => x.startsWith('C1')); assert.equal(d[c1 + 1].indexOf('khoảng'), d[c1].indexOf('Chạm'), 'dòng ngắt nằm đúng cột')
  assert.ok(b.includes('\x1b[1mC1\x1b[0m') && b.includes('\x1b[1mMã\x1b[0m') && b.includes('\x1b[37mĐang'), 'mã và tên cột sáng, ô dịu')
})

test('nap_nhap chặn SĐT di động trong bài; tổng đài 1900 vẫn qua', async () => {
  const m = await moi({ tins: tinGoc() }), n = (nd) => m.goi('nap_nhap', { tin_id: '123456', tieu_de: 'CTS10: x', noi_dung_md: nd })
  const duoi = '1234567' // ghép lúc chạy: số giả, không để máy quét PII tưởng số thật
  for (const so of [`090${duoi}`, `+84 90 123 ${duoi.slice(3)}`, `090.123.${duoi.slice(3)}`]) assert.match((await n(`${ND}\n- Gọi ${so}`)).text, /số điện thoại di động/)
  assert.equal(m.dang.length, 0)
  assert.equal((await n(`${ND}\n- Hotline 1900 3363, mã 20260909123456`)).loi, false)
})

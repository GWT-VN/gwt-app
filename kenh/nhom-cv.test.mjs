// node --test kenh/nhom-cv.test.mjs : phiên nhóm công việc + tin riêng 8h/17h (Discord giả, thư mục tạm, claude giả).
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, lstatSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { snowflakeTu, thayMention, chiaTin, cuaSo, mo, thuTin, guiBan, docKetQua, canChay, kenhNghe } from './nhom-cv.mjs'

const CH = { guild: 'G', kenh: [{ id: '1600000000000000011', ten: 'sales-pou' }, { id: '1600000000000000012', ten: 'lắp-đặt-poe' }],
  them_doc_bao: [{ id: '1600000000000000019', ten: 'tùng-hiệp' }], nguoi: { hiep: '111', dung: '222' }, che_do: 'test', gio: [8, 17] }

test('snowflakeTu: mốc thời gian → id Discord (epoch 2015)', () => {
  assert.equal(snowflakeTu(Date.UTC(2015, 0, 1)), '0')
  assert.equal(snowflakeTu(1420070400000 + 1), String(1n << 22n))
})

test('thayMention: <@id> / <@!id> → @tên theo mentions của tin', () => {
  assert.equal(thayMention({ content: 'nhờ <@111> và <@!222> xem', mentions: [{ id: '111', global_name: 'Hiệp' }, { id: '222', username: 'dun' }] }),
    'nhờ @Hiệp và @dun xem')
})

test('chiaTin: mỗi phần ≤ trần, cắt theo dòng, không mất chữ', () => {
  const s = Array.from({ length: 50 }, (_, i) => `dòng ${i} ${'x'.repeat(80)}`).join('\n')
  const p = chiaTin(s, 500)
  assert.ok(p.every((x) => x.length <= 500))
  assert.equal(p.join('\n'), s)
})

test('cuaSo: từ lần chạy trước (tối đa 72 giờ), chưa có thì 24 giờ', () => {
  const now = Date.UTC(2026, 10, 5, 10)
  assert.equal(cuaSo({}, now), now - 24 * 3600e3)
  assert.equal(cuaSo({ lan_cuoi: now - 9 * 3600e3 }, now), now - 9 * 3600e3)
  assert.equal(cuaSo({ lan_cuoi: now - 200 * 3600e3 }, now), now - 72 * 3600e3)
})

test('canChay: đúng giờ VN trong lịch và chưa gửi đợt đó', () => {
  const luc8 = Date.UTC(2026, 10, 5, 1, 3) // 08:03 VN
  assert.equal(canChay(CH, {}, luc8), '2026-11-05T08')
  assert.equal(canChay(CH, { da_gui: ['2026-11-05T08'] }, luc8), null)
  assert.equal(canChay(CH, {}, Date.UTC(2026, 10, 5, 2)), null) // 09:00 VN
})

test('mo: access.json nghe đủ kênh (requireMention, allowFrom người gọi), DM khoá, .env symlink, thư mục kênh', () => {
  const nha = mkdtempSync(join(tmpdir(), 'nhomcv-'))
  const chung = join(nha, 'channels', 'discord'); mkdirSync(chung, { recursive: true })
  writeFileSync(join(chung, '.env'), 'DISCORD_BOT_TOKEN=x\n')
  writeFileSync(join(chung, 'access.json'), JSON.stringify({ mentionPatterns: ['^bắp'], groups: {} }))
  const goc = join(nha, 'bap-kenh', 'nhom-cv')
  mo({ chung, goc, nguoiGoi: ['9', '8'] }, CH)
  const a = JSON.parse(readFileSync(join(nha, 'channels', 'discord-nhom-cv', 'access.json'), 'utf8'))
  assert.deepEqual(Object.keys(a.groups).sort(), CH.kenh.map((k) => k.id).sort())
  assert.deepEqual(a.groups['1600000000000000011'], { requireMention: true, allowFrom: ['9', '8'] })
  assert.equal(a.dmPolicy, 'allowlist'); assert.deepEqual(a.allowFrom, []); assert.deepEqual(a.mentionPatterns, ['^bắp'])
  assert.ok(lstatSync(join(nha, 'channels', 'discord-nhom-cv', '.env')).isSymbolicLink())
  assert.match(readFileSync(join(goc, 'CLAUDE.md'), 'utf8'), /#sales-pou \(`1600000000000000011`\)/)
  assert.ok(existsSync(join(goc, '1600000000000000012', 'tasklist.md')))
  writeFileSync(join(goc, '1600000000000000012', 'tasklist.md'), 'giữ')
  mo({ chung, goc, nguoiGoi: ['9'] }, CH) // chạy lại: không xoá tasklist cũ
  assert.equal(readFileSync(join(goc, '1600000000000000012', 'tasklist.md'), 'utf8'), 'giữ')
})

test('nghe_kenh: phiên chỉ nghe kênh được chọn (access + CLAUDE.md); không đặt / rỗng → nghe đủ', () => {
  const nha = mkdtempSync(join(tmpdir(), 'nhomcv-'))
  const chung = join(nha, 'channels', 'discord'); mkdirSync(chung, { recursive: true })
  writeFileSync(join(chung, '.env'), 'x\n'); writeFileSync(join(chung, 'access.json'), '{}')
  const goc = join(nha, 'bap-kenh', 'nhom-cv'), ch = { ...CH, nghe_kenh: ['1600000000000000012'] }
  mo({ chung, goc, nguoiGoi: ['9'] }, ch)
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(join(nha, 'channels', 'discord-nhom-cv', 'access.json'), 'utf8')).groups), ['1600000000000000012'])
  const md = readFileSync(join(goc, 'CLAUDE.md'), 'utf8'); assert.match(md, /nghe 1 kênh/); assert.ok(!md.includes('sales-pou'))
  assert.equal(kenhNghe(CH).length, 2); assert.equal(kenhNghe({ ...CH, nghe_kenh: [] }).length, 2)
})

test('thuTin: đọc tin sau mốc ở mọi kênh + thread đang mở của các kênh đó, bỏ kênh 403, ghi kèm tên kênh', async () => {
  const goi = []
  const api = async (m, p) => {
    goi.push(p)
    if (p.startsWith('/guilds/G/threads/active')) return { status: 200, json: { threads: [{ id: '1600000000000000099', name: 'đơn A', parent_id: '1600000000000000011' }, { id: '1700000000000000000', parent_id: 'khac' }] } }
    if (p.startsWith('/channels/1600000000000000011/messages')) return { status: 200, json: [{ id: '1600000000000000102', content: 'giao <@111> lắp máy', timestamp: '2026-11-05T01:00:00Z', author: { global_name: 'Dũng' }, mentions: [{ id: '111', global_name: 'Hiệp' }] }] }
    if (p.startsWith('/channels/1600000000000000099/messages')) return { status: 200, json: [{ id: '1600000000000000103', content: 'xong rồi', timestamp: '2026-11-05T02:00:00Z', author: { global_name: 'Hiệp' } }] }
    if (p.startsWith('/channels/1600000000000000012/messages')) return { status: 403, json: {} }
    return { status: 200, json: [] }
  }
  const { chu, soTin } = await thuTin({ api }, CH, '1600000000000000000')
  assert.equal(soTin, 2)
  assert.match(chu, /## #sales-pou \(kênh 1600000000000000011\)/)
  assert.match(chu, /Dũng: giao @Hiệp lắp máy/)
  assert.match(chu, /## #sales-pou › thread "đơn A" \(kênh 1600000000000000099\)/)
  assert.match(chu, /#lắp-đặt-poe: Bắp chưa đọc được/)
  assert.ok(goi.some((p) => p.startsWith('/channels/1600000000000000019/messages')), 'đọc cả kênh them_doc_bao')
  assert.ok(goi.every((p) => !p.includes('/messages') || p.includes('after=1600000000000000000')))
  assert.ok(!goi.some((p) => p.startsWith('/channels/1700000000000000000')))
})

test('docKetQua: lấy JSON {hiep, dung} trong chữ claude trả (kể cả bọc ```json)', () => {
  assert.deepEqual(docKetQua('```json\n{"hiep":"a","dung":"b"}\n```'), { hiep: 'a', dung: 'b' })
  assert.throws(() => docKetQua('không phải json'))
  assert.throws(() => docKetQua('{"hiep":"a"}'))
})

test('guiBan: test → cả hai bản chỉ tới Hiệp, có nhãn THỬ; that → mỗi người bản của mình', async () => {
  const mk = () => { const gui = []; return { gui, api: async (m, p, b) => {
    if (p === '/users/@me/channels') return { status: 200, json: { id: `dm-${b.recipient_id}` } }
    gui.push([p, b.content, b.allowed_mentions]); return { status: 200, json: { id: '1' } } } } }
  const t = mk()
  await guiBan(t, CH, { hiep: 'việc H', dung: 'việc D' }, '8h')
  assert.ok(t.gui.every(([p]) => p === '/channels/dm-111/messages'))
  assert.match(t.gui[0][1], /THỬ.*Hiệp/s); assert.match(t.gui.at(-1)[1], /THỬ.*anh Dũng[\s\S]*việc D/)
  assert.deepEqual(t.gui[0][2], { parse: [] })
  const r = mk()
  await guiBan(r, { ...CH, che_do: 'that' }, { hiep: 'việc H', dung: 'việc D' }, '8h')
  assert.deepEqual(r.gui.map(([p]) => p), ['/channels/dm-111/messages', '/channels/dm-222/messages'])
  assert.doesNotMatch(r.gui[0][1], /THỬ/)
})

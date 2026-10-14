// node --test admin/chung/dm-nhap.test.mjs — chữ DM nháp: mẫu từng việc, không id, bỏ mention, trần 1990 giữ phần "Sẽ …".
import test from 'node:test'
import assert from 'node:assert/strict'
import { dmNhap, tinNhap, boMention } from './dm-nhap.mjs'

const UID = '1481522492966305882', BINH = '1479777814046834750'
const LINK = 'https://discord.com/channels/1484009253831315456/1524362634768547851/1600000000000000001'
const raw = (content, o = {}) => ({ id: '1600000000000000001', channel_id: '1524362634768547851', timestamp: '2026-10-13T00:28:00+00:00',
  content, author: { id: UID, username: 'hien', global_name: 'Thanh Hiền' }, mentions: [], attachments: [], ...o })
const ANH = (n) => Array.from({ length: n }, (_, i) => ({ filename: `a${i}.jpg`, content_type: 'image/jpeg' }))
const quy = (content, so_anh = 2) => tinNhap(raw(content, { attachments: ANH(so_anh) }), { kenh: 'sổ-chi-chị-hiền' })
const cong = (content) => tinNhap(raw(content, { timestamp: '2026-10-12T01:40:00+00:00', author: { id: BINH, username: 'binh', global_name: 'Ngọc Bình' }, attachments: ANH(1) }),
  { kenh: 'chấm-công-in-out' })
const GHI_QUY = { viec: 'ghi_quy', so: 'Quỹ chị Hiền', tab: 'Sổ tạm ứng', loai: 'chi', tien: '720.000đ', hoa_don: 'Có', dien_giai: 'Pancake CRM có hoá đơn', ngay: '13/10/2026', ghi_chu: '' }
const VAO9 = { ten: 'Anh Bình', loai: 'checkin', gio: '9:00', ngay: '12/10/2026' }

// Mỗi việc một mẫu — chữ DM đúng từng ký tự.
const MAU = {
  'sổ quỹ ghi': [{ ...GHI_QUY, tin: quy('Pancake CRM có hoá đơn: 720.000đ') }, { link: LINK },
    `📝 **NHÁP · #sổ-chi-chị-hiền**
**Thanh Hiền** · 07:28 13/10 · 2 ảnh
> Pancake CRM có hoá đơn: 720.000đ
**Sẽ ghi:**
• Sổ: Quỹ chị Hiền › Sổ tạm ứng
• Chi: **720.000đ**
• Hoá đơn: Có
• Diễn giải: Pancake CRM có hoá đơn
• Ngày: 13/10/2026
[Mở tin](<${LINK}>)`],
  // Dũng 2026-10-14: số tiền Bắp đọc từ ảnh hoá đơn (chữ không có số) — Ghi chú mang dấu vết "Bắp đọc từ ảnh".
  'sổ quỹ Bắp đọc ảnh': [{ ...GHI_QUY, tab: 'Sổ tiền mặt', tien: '54.194đ', hoa_don: 'Không', dien_giai: 'Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển',
    ghi_chu: 'Bắp đọc từ ảnh: 54.194đ', doc_anh: true, tin: quy('Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển') }, { link: LINK },
    `📝 **NHÁP · #sổ-chi-chị-hiền**
**Thanh Hiền** · 07:28 13/10 · 2 ảnh
> Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển
**Sẽ ghi (Bắp đọc số tiền từ ảnh):**
• Sổ: Quỹ chị Hiền › Sổ tiền mặt
• Chi: **54.194đ**
• Hoá đơn: Không
• Diễn giải: Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển
• Ngày: 13/10/2026
• Ghi chú: Bắp đọc từ ảnh: 54.194đ
[Mở tin](<${LINK}>)`],
  // Khoản nghi trùng, tác giả trả lời "khác" → ghi tin GỐC (tin gốc hiện ở phần trích).
  'sổ quỹ xác nhận khác': [{ ...GHI_QUY, khac: true, tin: quy('Pancake CRM có hoá đơn: 720.000đ') }, {},
    `📝 **NHÁP · #sổ-chi-chị-hiền**
**Thanh Hiền** · 07:28 13/10 · 2 ảnh
> Pancake CRM có hoá đơn: 720.000đ
**Sẽ ghi (tác giả trả lời "khác" — không trùng):**
• Sổ: Quỹ chị Hiền › Sổ tạm ứng
• Chi: **720.000đ**
• Hoá đơn: Có
• Diễn giải: Pancake CRM có hoá đơn
• Ngày: 13/10/2026`],
  // Fix round 1: ảnh đọc ra khoản đã ghi → đóng tin, không ghi dòng.
  'sổ quỹ đóng trùng': [{ viec: 'dong_trung', ngay: '13/10/2026', dien_giai: 'Cước mạng FPT T9 kho Nguyễn Xiển', tien: '54.194đ',
    tin: quy('Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển') }, {},
    `📝 **NHÁP · #sổ-chi-chị-hiền**
**Thanh Hiền** · 07:28 13/10 · 2 ảnh
> Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển
**Sẽ đóng (trùng khoản đã ghi)**
• Trùng dòng: 13/10/2026 «Cước mạng FPT T9 kho Nguyễn Xiển» 54.194đ
• Đánh dấu đã xử lý, không ghi dòng, không ✅ — trả lời một câu dưới tin`],
  'chấm công ghi': [{ viec: 'ghi_cong', ban_ghi: [{ ...VAO9, ten: 'Ngọc Bình', gio: '8:40' }], nhac_kem: 'ngay-sai', tin: cong('12/10 check in 8:40') }, {},
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> 12/10 check in 8:40
**Sẽ ghi:**
• Ngọc Bình · check-in 8:40 · 12/10/2026
• Lưu ý: ngày ở tương lai`],
  'Bắp đọc': [{ viec: 'ghi_cong', bap_doc: true, ban_ghi: [VAO9], tin: cong('12/10 check bình 9h') }, { link: LINK },
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> 12/10 check bình 9h
**Sẽ ghi (Bắp tự đọc):**
• Anh Bình · check-in 9:00 · 12/10/2026
[Mở tin](<${LINK}>)`],
  'chấm hộ': [{ viec: 'ghi_cong', bap_doc: true, ban_ghi: [{ ...VAO9, ten: 'Anh Bình', gio: '8:00' }, { ...VAO9, ten: 'Anh Linh', gio: '8:00', da_co: true }],
    gan_anh: { so_anh: 1, ngay: '12/10/2026' }, tin: cong('in 2kt 12/10 8:00') }, {},
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> in 2kt 12/10 8:00
**Sẽ ghi (Bắp tự đọc):**
• Anh Bình · check-in 8:00 · 12/10/2026
• Anh Linh · check-in 8:00 · 12/10/2026 (sổ đã có sẵn)
• Gắn 1 ảnh → ngày 12/10/2026`],
  'nhắc': [{ viec: 'nhac', loi_nhac: `<@${UID}> ⚠️ **Khoản này CHƯA vào sổ.**\nGhi rõ có hay không hoá đơn nhé.`,
    tin: tinNhap(raw('Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển', { timestamp: '2026-10-12T04:48:00Z', attachments: ANH(2) }), { kenh: 'sổ-chi-chị-hiền' }) }, { link: LINK },
    `📝 **NHÁP · #sổ-chi-chị-hiền**
**Thanh Hiền** · 11:48 12/10 · 2 ảnh
> Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển
**Sẽ nhắc** (⚠️ + trả lời dưới tin):
> @Thanh Hiền ⚠️ **Khoản này CHƯA vào sổ.**
> Ghi rõ có hay không hoá đơn nhé.
[Mở tin](<${LINK}>)`],
  'gắn ảnh': [{ viec: 'gan_anh', ten: 'Ngọc Bình', so_anh: 1, ngay: '12/10/2026', tin: cong('') }, {},
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> _(không có chữ)_
**Sẽ gắn ảnh** vào ngày 12/10/2026
• Ngọc Bình · 1 ảnh`],
  'bỏ qua': [{ viec: 'bo_qua', tin: cong('Linh và Bình nghỉ\nchiều nay') }, {},
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> Linh và Bình nghỉ
> chiều nay
**Sẽ bỏ qua** (tin thường)
• Không ghi giờ, không nhắc — chỉ đánh dấu đã xử lý`],
  'đính chứng từ': [{ viec: 'dinh_chung_tu', so: 'Quỹ chị Hiền', tab: 'Sổ tiền mặt', so_anh: 1, goc: { tac_gia: 'Minh Ánh', chu: 'Mua mực in 350k' }, tin: quy('', 1) }, { link: LINK },
    `📝 **NHÁP · #sổ-chi-chị-hiền**
**Thanh Hiền** · 07:28 13/10 · 1 ảnh
> _(không có chữ)_
**Sẽ đính chứng từ** vào khoản gốc:
• Khoản gốc: Minh Ánh — "Mua mực in 350k"
• Sổ: Quỹ chị Hiền › Sổ tiền mặt
• 1 ảnh chứng từ
[Mở tin](<${LINK}>)`],
  '📷': [{ viec: 'dan_anh_thieu', tin: quy('Mua mực in 350k', 0) }, { link: LINK },
    `📝 **NHÁP · #sổ-chi-chị-hiền**
**Thanh Hiền** · 07:28 13/10
> Mua mực in 350k
**Sẽ dán 📷** (thiếu ảnh)
• Có số tiền nhưng không kèm ảnh chứng từ — không ghi sổ
[Mở tin](<${LINK}>)`],
}
const boLink = (s) => s.replace(/\[Mở tin\]\(<[^>]*>\)/, '')

for (const [ten, [n, o, mong]] of Object.entries(MAU)) test(`mẫu: ${ten}`, () => {
  const s = dmNhap(n, o)
  assert.equal(s, mong)
  assert.doesNotMatch(boLink(s), /\d{15,}/) // không id nào ngoài link ẩn
})

test('link tin chỉ dạng [Mở tin](<…>); không link → không có dòng link, không id', () => {
  const s = dmNhap(MAU['sổ quỹ ghi'][0], { link: LINK })
  assert.ok(s.endsWith(`[Mở tin](<${LINK}>)`)); assert.equal(s.split(LINK).length, 2)
  assert.doesNotMatch(dmNhap(MAU['sổ quỹ ghi'][0]), /Mở tin|\d{15,}/)
})

test('mention trong tin gốc → @tên hiển thị (hoặc chữ chung), không còn <@id>/<#id>/emoji id/link tin', () => {
  const t = tinNhap(raw(`<@!${BINH}> chuyển giúp <@999999999999999999> <@&1500000000000000000> ở <#1524362634768547851> <:ok:1500000000000000001> ${LINK}`,
    { mentions: [{ id: BINH, username: 'binh', global_name: 'Ngọc Bình' }] }), { kenh: 'sổ-chi-chị-hiền' })
  const s = dmNhap({ ...GHI_QUY, tin: t })
  assert.match(s, /> @Ngọc Bình chuyển giúp @người dùng @vai trò ở #kênh :ok: \(link tin Discord\)/)
  assert.doesNotMatch(s, /<[@#:]|\d{15,}/)
  assert.equal(boMention(`<@${UID}>`, { [UID]: 'Thanh Hiền' }), '@Thanh Hiền')
})

test('tin gốc dài: trích ≤ 600 ký tự + "…"', () => {
  const dai = dmNhap({ ...GHI_QUY, tin: quy('a'.repeat(900)) }, { link: LINK })
  assert.match(dai, new RegExp(`> ${'a'.repeat(599)}…\n`)); assert.doesNotMatch(dai, /a{600}/)
})

test('mỗi trường trong khối "Sẽ …" cắt ≈ 300 ký tự + "…" (diễn giải, ghi chú, lời nhắc); Ngày + link còn nguyên', () => {
  const s = dmNhap({ ...GHI_QUY, dien_giai: 'd'.repeat(3000), ghi_chu: 'g'.repeat(3000), tin: quy('q'.repeat(2000)) }, { link: LINK })
  assert.ok(s.length <= 1990, String(s.length))
  assert.match(s, new RegExp(`• Diễn giải: d{299}…\n`)); assert.match(s, new RegExp(`• Ghi chú: g{299}…\n`)); assert.match(s, /• Ngày: 13\/10\/2026\n/)
  assert.ok(s.endsWith(`\n[Mở tin](<${LINK}>)`))
  const n = dmNhap({ viec: 'nhac', loi_nhac: `<@${UID}> ⚠️ **Khoản này CHƯA vào sổ.**\n${'n'.repeat(1500)}`, tin: quy('x') }, { link: LINK })
  assert.match(n, /> @Thanh Hiền ⚠️ \*\*Khoản này CHƯA vào sổ\.\*\*\n> n+…\n\[Mở tin\]/); assert.ok(n.length < 700, String(n.length))
})

test('quá 1990: cắt trích tin gốc trước, rồi mới hạ trần từng trường; khối "Sẽ …" đủ dòng, link nguyên hoặc không có', () => {
  const to = 'x'.repeat(2000)
  const s = dmNhap({ viec: 'ghi_quy', so: to, tab: to, loai: 'chi', tien: to, hoa_don: to, dien_giai: to, ngay: to, ghi_chu: to, tin: quy('q'.repeat(2000)) }, { link: LINK })
  assert.ok(s.length <= 1990, String(s.length))
  for (const nhan of ['• Sổ: ', '• Chi: **', '• Hoá đơn: ', '• Diễn giải: ', '• Ngày: ', '• Ghi chú: ']) assert.ok(s.includes(nhan), nhan)
  assert.ok(s.endsWith(`\n[Mở tin](<${LINK}>)`))
  assert.doesNotMatch(s, /q{20}/) // trích bị cắt trước
  // trích tin vừa đủ chỗ → trường giữ trần 300, chỉ trích bị cắt
  const v = dmNhap({ ...GHI_QUY, dien_giai: 'd'.repeat(3000), ghi_chu: 'g'.repeat(3000), tin: quy('q'.repeat(2000)) }, { link: LINK })
  assert.match(v, /d{299}…/)
})

test('link ảnh CDN Discord trong chữ → [ảnh]; số người gửi tự gõ giữ nguyên', () => {
  const t = quy('ck 0123456789012345 https://cdn.discordapp.com/attachments/1524362634768547851/1600000000000000001/a.jpg?ex=1 xem https://media.discordapp.net/attachments/1/2/b.png')
  const s = dmNhap({ ...GHI_QUY, dien_giai: 'xem https://cdn.discordapp.com/attachments/1524362634768547851/1600000000000000002/c.jpg', tin: t })
  assert.match(s, /> ck 0123456789012345 \[ảnh\] xem \[ảnh\]\n/); assert.match(s, /• Diễn giải: xem \[ảnh\]\n/)
  assert.doesNotMatch(s, /discordapp|1524362634768547851/)
})

test('``` trong chữ người dùng (trích + trường) không mở được code block', () => {
  const s = dmNhap({ ...GHI_QUY, dien_giai: 'a ```b', ghi_chu: '````', tin: quy('```js\nx\n```') }, { link: LINK })
  assert.doesNotMatch(s, /```/)
  assert.match(s, /> `\u200d`\u200d`js\n/)
})

test('thiếu trường: không in "undefined", không ném; ghi_cong thiếu ban_ghi → tiêu đề + "(không đủ dữ liệu bản nháp)"', () => {
  for (const n of [{ viec: 'ghi_quy' }, { viec: 'ghi_quy', tien: '1đ', tin: {} }, { viec: 'dinh_chung_tu', tin: quy('x') }, { viec: 'gan_anh', tin: quy('x') },
    { viec: 'nhac', tin: quy('x') }, { viec: 'ghi_cong', ban_ghi: [{ ten: 'An' }], tin: quy('x') }, { viec: 'la_qua', tin: quy('x') }, {}]) {
    const s = dmNhap(n, { link: LINK })
    assert.doesNotMatch(s, /undefined|null|NaN/, JSON.stringify(n))
  }
  assert.equal(dmNhap({ viec: 'ghi_cong', tin: cong('x') }), `📝 **NHÁP · #chấm-công-in-out**\n**Ngọc Bình** · 08:40 12/10 · 1 ảnh\n> x\n**Sẽ ghi:**\n(không đủ dữ liệu bản nháp)`)
  assert.equal(dmNhap({ viec: 'ghi_cong', bap_doc: true, ban_ghi: 'x', tin: cong('x') }).split('\n').slice(-2).join('\n'),
    '**Sẽ ghi (Bắp tự đọc):**\n(không đủ dữ liệu bản nháp)')
  assert.equal(dmNhap({ viec: 'ghi_quy', tien: '1đ', tin: quy('x') }).split('\n').slice(-2).join('\n'), '**Sẽ ghi:**\n• Chi: **1đ**')
  assert.match(dmNhap({ viec: 'ghi_cong', ban_ghi: [{ ten: 'An', gio: '9:00' }], tin: cong('x') }), /\n• An · 9:00$/)
})

test('số ảnh: chỉ ảnh đính TRỰC TIẾP của tin (bỏ file không phải ảnh, bỏ ảnh tin forward)', () => {
  const t = tinNhap(raw('x', { attachments: [{ filename: 'a.PNG' }, { filename: 'b.pdf', content_type: 'application/pdf' }, { filename: 'c', content_type: 'image/webp' }],
    message_snapshots: [{ message: { attachments: ANH(3) } }] }), { kenh: 'k' })
  assert.equal(t.so_anh, 2)
  assert.equal(tinNhap(raw('x'), { kenh: 'k' }).so_anh, 0)
})

test('nhac_kem: mã nội bộ → chữ dễ đọc; mã lạ → bỏ', () => {
  const g = (nhac_kem) => dmNhap({ viec: 'ghi_cong', ban_ghi: [VAO9], nhac_kem, tin: cong('x') })
  assert.match(g('bu-xa'), /\n• Lưu ý: có dòng ngày lệch xa ngày gửi — chưa ghi dòng đó, lượt 00:30 sẽ hỏi lại$/) // bù xa hỏi lại trước (2026-10-13)
  assert.match(g('ngay-sai'), /\n• Lưu ý: ngày ở tương lai$/)
  assert.match(g('ma-la'), /12\/10\/2026$/); assert.doesNotMatch(g('ma-la'), /ma-la|Lưu ý/)
})

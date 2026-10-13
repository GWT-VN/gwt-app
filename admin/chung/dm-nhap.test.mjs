// node --test admin/chung/dm-nhap.test.mjs — chữ DM nháp: mẫu từng việc, không id, bỏ mention, trần 1990 giữ phần "Sẽ …".
import test from 'node:test'
import assert from 'node:assert/strict'
import { dmNhap, tinNhap, boMention } from './dm-nhap.mjs'

const UID = '1481522492966305882', BINH = '1479777814046834750'
const LINK = 'https://discord.com/channels/1484009253831315456/1524362634768547851/1600000000000000001'
const raw = (content, o = {}) => ({ id: '1600000000000000001', channel_id: '1524362634768547851', timestamp: '2026-10-13T00:28:00+00:00',
  content, author: { id: UID, username: 'hien', global_name: 'Thanh Hiền' }, mentions: [], attachments: [], ...o })
const quy = (content, so_anh = 2) => tinNhap(raw(content), { kenh: 'sổ-chi-chị-hiền', so_anh })
const cong = (content) => tinNhap(raw(content, { timestamp: '2026-10-12T01:40:00+00:00', author: { id: BINH, username: 'binh', global_name: 'Ngọc Bình' } }),
  { kenh: 'chấm-công-in-out', so_anh: 1 })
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
  'chấm công ghi': [{ viec: 'ghi_cong', ban_ghi: [{ ...VAO9, ten: 'Ngọc Bình', gio: '8:40' }], nhac_kem: 'ngay-sai', tin: cong('12/10 check in 8:40') }, {},
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> 12/10 check in 8:40
**Sẽ ghi:**
• Ngọc Bình · check-in 8:40 · 12/10/2026
• Lượt 00:30 sẽ nhắc thêm (ngay-sai)`],
  'Bắp đọc': [{ viec: 'ghi_cong', bap_doc: true, ban_ghi: [VAO9], tin: cong('12/10 check bình 9h') }, { link: LINK },
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> 12/10 check bình 9h
**Sẽ ghi (Bắp tự đọc — bộ máy không đọc được):**
• Anh Bình · check-in 9:00 · 12/10/2026
[Mở tin](<${LINK}>)`],
  'chấm hộ': [{ viec: 'ghi_cong', bap_doc: true, ban_ghi: [{ ...VAO9, ten: 'Anh Bình', gio: '8:00' }, { ...VAO9, ten: 'Anh Linh', gio: '8:00', da_co: true }],
    gan_anh: { so_anh: 1, ngay: '12/10/2026' }, tin: cong('in 2kt 12/10 8:00') }, {},
    `📝 **NHÁP · #chấm-công-in-out**
**Ngọc Bình** · 08:40 12/10 · 1 ảnh
> in 2kt 12/10 8:00
**Sẽ ghi (Bắp tự đọc — bộ máy không đọc được):**
• Anh Bình · check-in 8:00 · 12/10/2026
• Anh Linh · check-in 8:00 · 12/10/2026 (sổ đã có sẵn)
• Gắn 1 ảnh → ngày 12/10/2026`],
  'nhắc': [{ viec: 'nhac', loi_nhac: `<@${UID}> ⚠️ **Khoản này CHƯA vào sổ.**\nGhi rõ có hay không hoá đơn nhé.`,
    tin: tinNhap(raw('Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển', { timestamp: '2026-10-12T04:48:00Z' }), { kenh: 'sổ-chi-chị-hiền', so_anh: 2 }) }, { link: LINK },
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

test('tin gốc dài: trích ≤ 600 ký tự + "…"; quá 1990 → cắt trích trước, phần "Sẽ …" và link còn nguyên', () => {
  const dai = dmNhap({ ...GHI_QUY, tin: quy('a'.repeat(900)) }, { link: LINK })
  assert.match(dai, new RegExp(`> ${'a'.repeat(599)}…\n`)); assert.doesNotMatch(dai, /a{600}/)
  const loi = `<@${UID}> ⚠️ **Khoản này CHƯA vào sổ.**\n${'n'.repeat(1500)}`
  const s = dmNhap({ viec: 'nhac', loi_nhac: loi, tin: quy('dòng một\n' + 'b'.repeat(1000)) }, { link: LINK })
  assert.ok(s.length <= 1990, String(s.length))
  assert.ok(s.includes(`**Sẽ nhắc** (⚠️ + trả lời dưới tin):\n> @Thanh Hiền ⚠️ **Khoản này CHƯA vào sổ.**\n> ${'n'.repeat(1500)}\n[Mở tin](<${LINK}>)`))
  assert.match(s, /> dòng một\n> b+…\n/)
})

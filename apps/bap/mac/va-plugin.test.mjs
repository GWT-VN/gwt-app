// node --test mac/va-plugin.test.mjs : vá plugin Discord để thread do CHÍNH Bắp tạo không cần tag.
import test from 'node:test'
import assert from 'node:assert/strict'
import { vaServer, DAU } from './va-plugin.mjs'

const GOC = `async function gate(msg: Message): Promise<GateResult> {
  return { action: 'deliver', access }
}

async function isMentioned(msg: Message, extraPatterns?: string[]): Promise<boolean> {
  if (client.user && msg.mentions.has(client.user)) return true
  return false
}
`

test('vá: chèn kiểm "thread do bot tạo" ngay đầu isMentioned', () => {
  const r = vaServer(GOC)
  assert.equal(r.trangThai, 'vua-va')
  const i = r.text.indexOf('async function isMentioned'), j = r.text.indexOf(DAU), k = r.text.indexOf('msg.mentions.has(client.user)')
  assert.ok(i < j && j < k, 'phần vá phải nằm đầu thân isMentioned')
  assert.match(r.text, /msg\.channel\.isThread\(\)/); assert.match(r.text, /owner === client\.user\.id/)
})

test('chạy lại trên file đã vá → không vá chồng', () => {
  const lan1 = vaServer(GOC).text
  const r = vaServer(lan1)
  assert.equal(r.trangThai, 'da-va'); assert.equal(r.text, lan1)
  assert.equal(r.text.split(DAU).length - 1, 1)
})

test('plugin bản mới đổi code (không thấy chỗ neo) → KHÔNG đụng file, báo khong-khop', () => {
  const khac = GOC.replace('async function isMentioned(msg: Message, extraPatterns?: string[]): Promise<boolean> {', 'function daDoiTen(m) {')
  const r = vaServer(khac)
  assert.equal(r.trangThai, 'khong-khop'); assert.equal(r.text, khac)
})

// Vá 2 (2026-10-06): plugin chỉ đọc m.content → tin của bot khác đăng bằng EMBED ("Bản tin AI" ở #ai: content rỗng,
// 5 embed) hiện ra TRỐNG với Bắp. Ghép tiêu đề/mô tả/trường/link của embed vào nội dung, cả khi tra lịch sử
// (fetch_messages) lẫn khi nhận tin mới.
const GOC_EMBED = `async function isMentioned(msg: Message, extraPatterns?: string[]): Promise<boolean> {
  return false
}
      case 'fetch_messages': {
                  const text = m.content.replace(/[\\r\\n]+/g, ' ⏎ ')
  const content = msg.content || (atts.length > 0 ? '(attachment)' : '')
`
test('vaEmbed: thêm hàm ghép embed, fetch_messages + tin mới đều dùng nó', async () => {
  const { vaEmbed, DAU_EMBED } = await import('./va-plugin.mjs')
  const r = vaEmbed(GOC_EMBED)
  assert.equal(r.trangThai, 'vua-va')
  assert.match(r.text, /function noiDungDayDu\(m: Message\): string/)
  assert.match(r.text, /const text = noiDungDayDu\(m\)\.replace/)
  assert.match(r.text, /const content = noiDungDayDu\(msg\) \|\|/)
  assert.ok(r.text.indexOf(DAU_EMBED) < r.text.indexOf('async function isMentioned'), 'hàm phải khai trước isMentioned (cấp module)')
  const lai = vaEmbed(r.text); assert.equal(lai.trangThai, 'da-va'); assert.equal(lai.text, r.text)
})
test('vaEmbed: thiếu một chỗ neo → không sửa gì (không vá nửa vời)', async () => {
  const { vaEmbed } = await import('./va-plugin.mjs')
  const thieu = GOC_EMBED.replace("const content = msg.content ||", "const content = msg.text ||")
  const r = vaEmbed(thieu); assert.equal(r.trangThai, 'khong-khop'); assert.equal(r.text, thieu)
})

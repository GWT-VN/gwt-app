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

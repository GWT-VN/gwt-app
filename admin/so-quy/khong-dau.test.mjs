// admin/so-quy/khong-dau.test.mjs — nới DUY NHẤT (Dũng 2026-10-12): khai quỹ gõ không dấu → Claude đè `quy` cho route().
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { detectQuy, parseEntry, route } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')

test('detectQuy báo khai=false khi không có từ khoá có dấu (vd "tạm ưng" rớt dấu thanh; "tam ung" thì regex đã đọc được)', () => {
  assert.equal(detectQuy('mua mực 350k tạm ưng').khai, false); assert.equal(detectQuy('mua mực 350k tạm ứng').khai, true)
})
test('route nhận quy đè: tamung → Sổ tạm ứng; tiền mặt mặc định khi không đè', () => {
  const item = { content: 'mua mực 350k tạm ưng', date: '2026-10-12', authorId: '1', author: 'A', cfg: { name: 'sổ-chi-chị-hiền', route: 'fund', book: 'hien', loai: 'chi', splitQuy: true }, book: 'hien', images: [{}], hasDirectImg: true }
  const p = parseEntry(item)
  assert.equal(route(item, p).tab, 'Sổ tiền mặt')
  assert.equal(route(item, p, '', { quy: 'tamung' }).tab, 'Sổ tạm ứng')
})
test('quy đè ngoài danh sách tab của sổ → skip', () => {
  const item = { content: 'chi: nước 50k', date: '2026-10-12', authorId: '1', author: 'A', cfg: { name: 'sổ-chị-trang', route: 'fund', book: 'trang', loaiTuTienTo: true }, book: 'trang', images: [{}], hasDirectImg: true }
  const r = route(item, parseEntry(item), '', { quy: 'tamung' })
  assert.deepEqual(r, { skip: true, reason: 'quỹ đè không hợp lệ' })
})

// Vòng sửa 1: `de.quy` do Claude đưa ra (không tin được) → route() tự chặn.
const HIEN = { name: 'sổ-chi-chị-hiền', route: 'fund', book: 'hien', loai: 'chi', splitQuy: true }
const itemHien = (content) => ({ content, date: '2026-10-12', authorId: '1', author: 'A', cfg: HIEN, book: 'hien', images: [{}], hasDirectImg: true })
const KHONG_HOP_LE = { skip: true, reason: 'quỹ đè không hợp lệ' }
test('quy đè là tab không có (sổ tách quỹ) → skip', () => {
  const it = itemHien('mua mực 350k tạm ưng')
  assert.deepEqual(route(it, parseEntry(it), '', { quy: 'khongco' }), KHONG_HOP_LE)
})
test('quy đè = khoá thừa kế từ prototype ("constructor") → skip', () => {
  const it = itemHien('mua mực 350k tạm ưng')
  assert.deepEqual(route(it, parseEntry(it), '', { quy: 'constructor' }), KHONG_HOP_LE)
})
test('tin ĐÃ khai quỹ có dấu mà vẫn đè → skip (đè chỉ khi tin không khai)', () => {
  const it = itemHien('mua mực 350k tạm ứng')
  assert.deepEqual(route(it, parseEntry(it), '', { quy: 'tienmat' }), KHONG_HOP_LE)
})
test('tin khai mâu thuẫn mà đè → vẫn skip', () => {
  const it = itemHien('mua mực 350k tiền mặt tạm ứng')
  assert.deepEqual(route(it, parseEntry(it), '', { quy: 'tienmat' }), KHONG_HOP_LE)
})
test('de = null hoặc {} giống hệt không truyền de', () => {
  const it = itemHien('mua mực 350k tạm ưng'), p = parseEntry(it)
  const base = route(it, p)
  assert.deepEqual(route(it, p, '', null), base); assert.deepEqual(route(it, p, '', {}), base)
})

// Vòng sửa 2: khai = MỌI tín hiệu quỹ engine dùng, kể cả suy từ hóa đơn ("có hóa đơn" → tạm ứng, "không hóa đơn" → tiền mặt).
test('detectQuy.khai = true khi quỹ suy từ hóa đơn', () => {
  assert.equal(detectQuy('mua mực 350k có hóa đơn').khai, true); assert.equal(detectQuy('mua mực 350k không hóa đơn').khai, true)
})
test('quy đè lên quỹ engine suy từ hóa đơn → skip', () => {
  const co = itemHien('mua mực 350k có hóa đơn'), khong = itemHien('mua mực 350k không hóa đơn')
  assert.deepEqual(route(co, parseEntry(co), '', { quy: 'tienmat' }), KHONG_HOP_LE)
  assert.deepEqual(route(khong, parseEntry(khong), '', { quy: 'tamung' }), KHONG_HOP_LE)
})

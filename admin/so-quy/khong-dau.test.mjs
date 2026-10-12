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

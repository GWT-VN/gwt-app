// admin/so-quy/quyet-dinh.test.mjs — quyetDinh = khối quyết định của scanPhase (cùng thứ tự nhánh, cùng lý do).
// Giá trị mong đợi lấy từ output THẬT của khối cũ (chạy thân vòng lặp scanPhase bản eeb87d8 trên cùng item).
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { quyetDinh } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
const KCHI = '1524362634768547851', KTRANG = '1524362923881791509', KTHU = '1524362785373552660'
const PAYER = '1481522492966305882'
const it = (o) => ({ id: '9', channelId: KCHI, book: 'hien', expired: false, hasDirectImg: true, wasRepped: false, date: '2026-10-12',
  authorId: '1', author: 'A', content: '', images: [{ url: 'x', name: 'a.jpg' }], replyToId: null, refItem: null, ...o,
  cfg: o.cfg ?? { name: 'sổ-chi-chị-hiền', route: 'fund', book: 'hien', loai: 'chi', splitQuy: true } })
const TRANG = { name: 'sổ-chị-trang', route: 'fund', book: 'trang', loaiTuTienTo: true }
const goc = (o) => ({ id: '8', channelId: KCHI, cfg: { name: 'sổ-chi-chị-hiền', route: 'fund', book: 'hien', loai: 'chi', splitQuy: true }, book: 'hien',
  date: '2026-10-11', authorId: '2', author: 'B', content: 'Mua mực in 350k tạm ứng', images: [{ url: 'r', name: 'r.jpg' }], hasDirectImg: true, ...o })
const P = { payers: [] }

test('đủ luật → ghi, đúng tab + số tiền', () => {
  const k = quyetDinh(it({ content: 'Mua mực in 350k tạm ứng' }), P)
  assert.equal(k.loai, 'ghi'); assert.equal(k.p.amount, 350000); assert.equal(k.rt.tab, 'Sổ tạm ứng')
})
test('splitQuy: không khai tạm ứng → Sổ tiền mặt; kênh thu → loai thu', () => {
  assert.equal(quyetDinh(it({ content: 'Mua mực in 350k' }), P).rt.tab, 'Sổ tiền mặt')
  const k = quyetDinh(it({ channelId: KTHU, cfg: { name: 'sổ-thu-chị-hiền', route: 'fund', book: 'hien', loai: 'thu', splitQuy: true }, content: 'Thu tiền khách 2.000.000đ' }), P)
  assert.equal(k.loai, 'ghi'); assert.equal(k.rt.loai, 'thu'); assert.equal(k.rt.tab, 'Sổ tiền mặt')
})
test('ghi: rt dựng KHÔNG link (ảnh tải ở scanPhase)', () => assert.equal(quyetDinh(it({ content: 'Mua mực in 350k' }), P).rt.row[10], ''))
test('kênh Trang có tiền tố, không ghi gì → ghi Quỹ chị Trang', () => {
  const k = quyetDinh(it({ channelId: KTRANG, book: 'trang', cfg: TRANG, content: 'chi mua nước 50k' }), P)
  assert.equal(k.loai, 'ghi'); assert.equal(k.rt.tab, 'Quỹ chị Trang'); assert.equal(k.p.amount, 50000)
})
test('không ảnh đính trực tiếp → thieu_anh (📷)', () => assert.equal(quyetDinh(it({ content: 'Mua mực 350k', hasDirectImg: false, images: [] }), P).loai, 'thieu_anh'))
test('hoá đơn mơ hồ → nhac với lý do bộ máy', () => {
  const k = quyetDinh(it({ content: 'Mua mực 350k hóa đơn' }), P); assert.equal(k.loai, 'nhac'); assert.match(k.reason, /^hóa đơn khai chưa rõ/)
})
test('khai mâu thuẫn (route) → nhac', () => assert.match(quyetDinh(it({ content: 'Mua mực 350k tiền mặt có hóa đơn' }), P).reason, /^khai mâu thuẫn/))
test('parseEntry skip không im → nhac đúng lý do', () => {
  assert.match(quyetDinh(it({ content: '350k' }), P).reason, /^thiếu nội dung/)
  assert.match(quyetDinh(it({ content: 'Mua mực 350k và giấy 100k' }), P).reason, /^thấy 2 số tiền/)
  assert.match(quyetDinh(it({ content: 'Mua mực in' }), P).reason, /^không thấy số tiền/)
})
test('book chưa cấu hình → nhac "chưa cấu hình"', () =>
  assert.equal(quyetDinh(it({ book: 'zz', cfg: { name: 'k', route: 'fund', book: 'zz', loai: 'chi' }, content: 'Mua mực in 350k' }), P).reason, 'chưa cấu hình _books.zz'))
test('opt-out note → im', () => assert.deepEqual(quyetDinh(it({ content: 'note: hôm nay mua 350k' }), P), { loai: 'im', donBaoSai: false }))
test('im mà từng ⚠️ → donBaoSai (dọn báo sai)', () =>
  assert.deepEqual(quyetDinh(it({ content: 'ok cảm ơn', images: [], hasDirectImg: false, wasRepped: true }), P), { loai: 'im', donBaoSai: true }))
test('kênh Trang thiếu tiền tố → nhac', () => {
  const k = quyetDinh(it({ channelId: KTRANG, book: 'trang', cfg: TRANG, content: 'mua nước 50k' }), P)
  assert.equal(k.loai, 'nhac'); assert.match(k.reason, /^kênh Trang: thiếu tiền tố/)
})
test('kênh Trang tin hướng dẫn (không số, không ảnh) → im', () =>
  assert.equal(quyetDinh(it({ book: 'trang', cfg: TRANG, content: 'Gửi bill vào đây nhé', images: [], hasDirectImg: false }), P).loai, 'im'))
test('reply người thanh toán + ảnh → reply_chung_tu kèm p/rt của tin GỐC', () => {
  const k = quyetDinh(it({ authorId: PAYER, replyToId: '8', refItem: goc() }), { payers: [PAYER] })
  assert.equal(k.loai, 'reply_chung_tu'); assert.equal(k.p.amount, 350000); assert.equal(k.rt.tab, 'Sổ tạm ứng')
  // tin gốc chưa route được vẫn là reply_chung_tu (bản cũ vẫn đẩy vào proofs, pha proofs mới "chờ")
  const k2 = quyetDinh(it({ authorId: PAYER, replyToId: '8', refItem: goc({ content: 'Mua mực 350k hóa đơn' }) }), { payers: [PAYER] })
  assert.equal(k2.loai, 'reply_chung_tu'); assert.equal(k2.rt.skip, true)
})
test('reply trông như khoản → nhac "reply không tính là khoản"; reply trò chuyện → im', () => {
  assert.deepEqual(quyetDinh(it({ content: 'thêm 50k nữa', replyToId: '8', refItem: goc() }), P), { loai: 'nhac', reason: 'reply không tính là khoản' })
  assert.deepEqual(quyetDinh(it({ content: 'ok', images: [], hasDirectImg: false, replyToId: '8', refItem: goc(), wasRepped: true }), P), { loai: 'im', donBaoSai: true })
})
test('hết hạn + còn lỗi → het_han', () => assert.equal(quyetDinh(it({ content: 'Mua mực 350k hóa đơn', expired: true, wasRepped: true }), P).loai, 'het_han'))
test('het_han.conLoi: lỗi / hợp lệ nhưng trễ → true; nay im hoặc 📷 → false', () => {
  const c = (o) => quyetDinh(it({ expired: true, wasRepped: true, ...o }), P).conLoi
  assert.equal(c({ content: 'Mua mực 350k hóa đơn' }), true)
  assert.equal(c({ content: 'Mua mực in 350k' }), true)
  assert.equal(c({ content: 'ok cảm ơn', images: [], hasDirectImg: false }), false)
  assert.equal(c({ content: 'Mua mực 350k', images: [], hasDirectImg: false }), false)
  assert.equal(c({ content: 'thêm 50k nữa', replyToId: '8', refItem: goc() }), true)
  assert.equal(c({ content: 'ok', images: [], hasDirectImg: false, replyToId: '8', refItem: goc() }), false)
})
test('không đổi item đầu vào', () => {
  const x = it({ authorId: PAYER, replyToId: '8', refItem: goc() }), truoc = JSON.stringify(x)
  quyetDinh(x, { payers: [PAYER] }); quyetDinh(it({ content: 'Mua mực in 350k' }), P)
  assert.equal(JSON.stringify(x), truoc)
})

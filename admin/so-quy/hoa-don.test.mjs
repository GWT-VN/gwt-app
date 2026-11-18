// admin/so-quy/hoa-don.test.mjs — hóa đơn gõ không dấu / rơi dấu đọc y như có dấu (Dũng chốt 2026-10-13:
// "co hoa don không dấu cũng tính là có hoá đơn"). Luật 3 trạng thái giữ nguyên, chỉ nới cách VIẾT chữ.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { detectHoaDon, detectQuy, parseEntry, route } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')

const HIEN = { name: 'sổ-chi-chị-hiền', route: 'fund', book: 'hien', loai: 'chi', splitQuy: true }
const ghi = (content) => { const it = { content, date: '2026-10-13', authorId: '1', author: 'A', cfg: HIEN, book: 'hien', images: [{}], hasDirectImg: true }; return route(it, parseEntry(it)) }
const ca = (ds, mong) => { for (const t of ds) assert.equal(detectHoaDon(t), mong, t) }

test('khẳng định không dấu / rơi dấu → Có', () => ca([
  'co hoa don', 'Mua mực 350k co hoa don', 'MUA MUC 350K CO HOA DON', 'có hoa don',
  'có hoá don', 'co hoa đơn', 'có hóa don', 'co hoadon', 'Mua mực 25k,co hoa don',
], 'Có'))

test('động từ trong danh sách đóng, không dấu → Có', () => ca([
  'co xuat hoa don', 'co lay hoa don', 'co nhan hoa don', 'co kem hoa don', 'co dinh kem hoa don', 'co du hoa don',
  'có xuất hoa don',
], 'Có'))

// Fix round 1 (R1): danh sách chữ chọn THEO TỪNG CHỖ NHẮC. Nhắc CÓ DẤU (hóa đơn / hoá đơn / hđ) → 4 danh sách CHẶT
// như cũ; chỉ chỗ nhắc không dấu / rơi dấu mới dùng danh sách rơi dấu. Gõ lẫn ("co hóa đơn") → mơ hồ như cũ (hỏi lại).
test('gõ lẫn: chỗ nhắc có dấu + chữ quanh nó không dấu → mơ hồ như engine cũ', () => ca([
  'co hóa đơn', 'Mua mực 350k co hóa đơn', 'có xuat hóa đơn', 'Mua 5 cái co, hóa đơn 200k', 'Mua ống co hóa đơn 200k',
  'có lây hóa đơn',
], 'mơ hồ'))

test('chữ có dấu đúng chính tả cạnh chỗ nhắc có dấu: giữ đúng kết quả engine cũ', () => {
  ca(['Mua sữa chua có hóa đơn 200k', 'Mua dưa chua có hóa đơn', 'túi đeo có hoá đơn', 'vòng eo có hóa đơn', 'Mua dây chăng có hóa đơn 200k',
    'Có hoá đơn, xuất hóa đơn cho công ty', 'Mua xăng 500k có hoá đơn, xuất hóa đơn cho công ty', 'có hóa đơn, hóa đơn nọ 200k'], 'Có')
  ca(['bỏ hóa đơn vào hồ sơ'], 'mơ hồ')
  for (const t of ['Mua sữa chua có hóa đơn 200k', 'túi đeo có hoá đơn']) assert.equal(ghi(t).tab, 'Sổ tạm ứng', t)
})

// Tin KHÔNG DẤU HOÀN TOÀN: "chua" đọc là "chưa" — giới hạn của chữ không dấu, Dũng chấp nhận (engine cũ cũng ra Không
// vì không thấy chỗ nhắc; nay thấy chỗ nhắc + phủ định → Không, khai=true → Sổ tiền mặt).
test('va chạm không dấu trong tin không dấu: "sua chua co hoa don" → Không (chấp nhận)', () => {
  assert.equal(detectHoaDon('mua sua chua co hoa don 200k'), 'Không')
  assert.equal(detectHoaDon('mua tui deo co hoa don 200k'), 'Không')
  assert.equal(detectHoaDon('co hoa don, xuat hoa don cho cong ty'), 'mơ hồ') // "cho" = chờ khi không dấu → treo, hỏi lại
})

test('"hoa đơn giản" không phải chỗ nhắc (R3)', () => {
  ca(['Mua bó hoa đơn giản 200k', 'mua bo hoa don gian 200k', 'Mua bó hoa đơn  giản 200k'], 'Không')
  assert.equal(detectHoaDon('Mua bó hoa đơn giản 200k, co hoa don'), 'Có')
})

// "Không" cũng là kết quả khi KHÔNG nhắc gì → kiểm thêm khai=true để chắc bộ máy THẤY chỗ nhắc rồi mới phủ định
// (khai=false nghĩa là chỉ rơi về mặc định — ca sẽ xanh oan).
test('phủ định không dấu → Không (nhắc hóa đơn + phủ định, không phải mặc định)', () => {
  const ds = ['khong hoa don', 'ko hoa don', 'k hoa don', 'khong co hoa don', 'chua lay hoa don', 'chua xuat hoa don',
    'chang co hoa don', 'deo co hoa don', 'Mua giấy 350k,khong co hoa don', 'chưa co hoa don', 'không có hoa don']
  ca(ds, 'Không')
  for (const t of ds) assert.deepEqual(detectQuy(t), { quy: 'tienmat', conflict: false, khai: true }, t)
})

test('nhắc trơn không dấu → mơ hồ, y như "hóa đơn" một mình', () => {
  assert.equal(detectHoaDon('hóa đơn'), 'mơ hồ')
  ca(['hoa don', 'Mua mực 350k hoa don', 'hoa don 500k', 'hoá don', 'hoa đơn'], 'mơ hồ')
})

test('từ treo không dấu → mơ hồ, và vẫn phủ quyết lời khai "co hoa don"', () => ca([
  'hoa don ve sau', 'Mua bánh 100k, dang cho hoa don', 'quen xin hoa don', 'hoa don gui bo sung',
  'co hoa don, hoa don ve sau', 'co hoa don, dang cho hoa don', 'co hoa don, hoa don toi', 'co hoa don, quen xin hoa don',
  'co hoa don, hoa don no', 'co mua hang, hoa don ve sau',
], 'mơ hồ'))

test('nhắc trần không dấu KHÔNG phủ quyết lời khai rõ', () => ca(['hoa don 500k, co hoa don', 'hoa don 500k, có hóa đơn'], 'Có'))

test('"hd"/"hđ" viết tắt KHÔNG tính (Dũng chốt 2026-11-13: HĐ hay là hợp đồng, chỉ tính viết đủ)', () => {
  ca(['co hd', 'Mua màn hình HD 350k', 'khong hd', 'hd ve sau', 'có hđ', 'ko hđ', 'xuất hđ', 'Mua mực 350k có HĐ'], 'Không')
  // Ca thật 13/11/2026: số hợp đồng "HĐ 001/1126/HĐMB…" làm tin khai rõ "không có hoá đơn đỏ" bị ⚠️ mơ hồ.
  assert.equal(detectHoaDon('chi Vật tư lắp bơm CT 78 Phan Đình Phùng, HĐ 001/1126/HĐMB/GWT-R2C 773.000đ, không có hoá đơn đỏ'), 'Không')
  assert.equal(detectHoaDon('chi Vật tư theo HĐ 001/1126/HĐMB 773k, có hoá đơn đỏ'), 'Có')
  assert.equal(detectQuy('Mua mực 350k co hd').khai, false)
})

test('va chạm khi bỏ dấu: không thành chỗ nhắc hóa đơn', () => ca([
  'Đi đón khách 200k', 'Mua hoa hồng 200k', 'Thuê người dọn kho 300k', 'Mua hoa đón khách 200k', 'hoa dọn kho 200k',
  'Mua hoa 200k don khach', 'khoa don 200k', 'thoa don 200k', 'hoa donut 200k', 'hoa dong 200k',
], 'Không'))

test('va chạm khi bỏ dấu: chữ khác dấu (không phải RƠI dấu) không thành có / phủ định', () => {
  assert.equal(detectHoaDon('Mua 200k cô hoa don'), 'mơ hồ') // cô ≠ có
  assert.equal(detectHoaDon('Mua 200k cỏ hoa don'), 'mơ hồ') // cỏ ≠ có
  assert.equal(detectHoaDon('đi chùa có hóa đơn 200k'), 'Có') // chùa ≠ chưa
})

test('detectQuy: "co hoa don" → tạm ứng, "khong hoa don" → tiền mặt, đều là có khai', () => {
  assert.deepEqual(detectQuy('Mua mực 350k co hoa don'), { quy: 'tamung', conflict: false, khai: true })
  assert.deepEqual(detectQuy('Mua mực 350k khong hoa don'), { quy: 'tienmat', conflict: false, khai: true })
  assert.equal(detectQuy('Mua mực 350k tiền mặt co hoa don').conflict, true)
  assert.equal(detectQuy('Mua mực 350k tạm ứng ko hoa don').conflict, true)
})

test('từ khoá quỹ giữ nguyên: "tien mat" không dấu vẫn không CHỌN quỹ', () => {
  assert.equal(detectQuy('Mua mực 350k tien mat').khai, false)
  assert.deepEqual(detectQuy('Mua mực 350k tien mat'), { quy: 'tienmat', conflict: false, khai: false })
  assert.deepEqual(detectQuy('Mua mực 350k tien mat khong hoa don'), { quy: 'tienmat', conflict: false, khai: true })
  assert.deepEqual(detectQuy('ưu tiên mặt hàng có hóa đơn 350k'), { quy: 'tamung', conflict: false, khai: true }) // "tiên" ≠ "tien"
})

// R2: từ khoá quỹ không dấu không chọn quỹ nhưng ĐƯỢC báo mâu thuẫn với quỹ suy từ hóa đơn (chiều ⚠️, không bao giờ chọn quỹ).
test('mâu thuẫn quỹ: không dấu ngược chiều hóa đơn → conflict', () => {
  for (const t of ['tien mat mua muc 200k co hoa don', 'Mua mực 200k tiền mat có hóa đơn', 'Mua mực 200k tien mặt có hóa đơn'])
    assert.equal(detectQuy(t).conflict, true, t)
  for (const t of ['tam ung mua muc 200k khong hoa don', 'Mua mực 200k tạm ung ko hóa đơn'])
    assert.equal(detectQuy(t).conflict, true, t)
  assert.match(ghi('tien mat mua muc 200k co hoa don').reason, /^khai mâu thuẫn/)
})

test('route: "Mua mực 350k co hoa don" → Sổ tạm ứng, HĐ Có (trước đây: Sổ tiền mặt, HĐ Không)', () => {
  const r = ghi('Mua mực 350k co hoa don'); assert.equal(r.tab, 'Sổ tạm ứng'); assert.match(r.summary, /HĐ:Có/)
  const k = ghi('Mua mực 350k khong co hoa don'); assert.equal(k.tab, 'Sổ tiền mặt'); assert.match(k.summary, /HĐ:Không/)
  assert.match(ghi('Mua mực 350k hoa don').reason, /^hóa đơn khai chưa rõ/)
})

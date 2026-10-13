// admin/so-quy/hoa-don.test.mjs — hóa đơn gõ không dấu / rơi dấu đọc y như có dấu (Dũng chốt 2026-10-13:
// "co hoa don không dấu cũng tính là có hoá đơn"). Luật 3 trạng thái giữ nguyên, chỉ nới cách VIẾT chữ.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { detectHoaDon, detectQuy, parseEntry, route } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')

const ca = (ds, mong) => { for (const t of ds) assert.equal(detectHoaDon(t), mong, t) }

test('khẳng định không dấu / rơi dấu → Có', () => ca([
  'co hoa don', 'Mua mực 350k co hoa don', 'MUA MUC 350K CO HOA DON', 'có hoa don', 'co hóa đơn',
  'có hoá don', 'co hoa đơn', 'có hóa don', 'co hoadon', 'Mua mực 25k,co hoa don',
], 'Có'))

test('động từ trong danh sách đóng, không dấu → Có', () => ca([
  'co xuat hoa don', 'co lay hoa don', 'co nhan hoa don', 'co kem hoa don', 'co dinh kem hoa don', 'co du hoa don',
  'có xuat hóa đơn',
], 'Có'))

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

test('"hd" trần vẫn không nhận; "hđ" có dấu vẫn nhận', () => {
  ca(['co hd', 'Mua màn hình HD 350k', 'khong hd', 'hd ve sau'], 'Không')
  assert.equal(detectHoaDon('co hđ'), 'Có'); assert.equal(detectHoaDon('ko hđ'), 'Không')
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

test('từ khoá quỹ giữ nguyên: "tien mat" vẫn không khai, kể cả cạnh "co hoa don"', () => {
  assert.equal(detectQuy('Mua mực 350k tien mat').khai, false)
  assert.equal(detectQuy('Mua mực 350k tien mat co hoa don').quy, 'tamung')
})

const HIEN = { name: 'sổ-chi-chị-hiền', route: 'fund', book: 'hien', loai: 'chi', splitQuy: true }
const ghi = (content) => { const it = { content, date: '2026-10-13', authorId: '1', author: 'A', cfg: HIEN, book: 'hien', images: [{}], hasDirectImg: true }; return route(it, parseEntry(it)) }
test('route: "Mua mực 350k co hoa don" → Sổ tạm ứng, HĐ Có (trước đây: Sổ tiền mặt, HĐ Không)', () => {
  const r = ghi('Mua mực 350k co hoa don'); assert.equal(r.tab, 'Sổ tạm ứng'); assert.match(r.summary, /HĐ:Có/)
  const k = ghi('Mua mực 350k khong co hoa don'); assert.equal(k.tab, 'Sổ tiền mặt'); assert.match(k.summary, /HĐ:Không/)
  assert.match(ghi('Mua mực 350k hoa don').reason, /^hóa đơn khai chưa rõ/)
})

// admin/so-quy/doc-anh-chong-trung.test.mjs — bộ máy (Dũng chốt 2026-10-14): (A) số tiền Bắp đọc từ ảnh chỉ thay `amount`;
// (B) chặn ghi trùng (cùng sổ + người + số tiền + thu/chi + ngày ≤ 7 + diễn giải giống) và xác nhận "khác" của tác giả.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { quyetDinh, parseEntry, giongDienGiai, chanTrung, laChuKhac, xacNhanKhac, repText, REP_TAIL, NGHI_TRUNG } =
  await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
const { dongSoTuO } = await import('../bo-may/xet-duyet-chi-phi/books.mjs')

const KCHI = '1524362634768547851'
const CHI = { name: 'sổ-chi-chị-hiền', route: 'fund', book: 'hien', loai: 'chi', splitQuy: true }
const TRANG = { name: 'sổ-chị-trang', route: 'fund', book: 'trang', loaiTuTienTo: true }
const it = (o) => ({ id: '9', channelId: KCHI, book: 'hien', expired: false, hasDirectImg: true, wasRepped: false, date: '2026-10-12',
  authorId: '1481522492966305882', author: 'Thanh Hiền', content: '', images: [{ url: 'x', name: 'a.jpg' }], replyToId: '', refItem: null, cfg: CHI, ...o })
const P = { payers: [] }
const FPT = 'Thanh toán cước mạng FPT tháng 9.2026 kho Nguyễn Xiển'

// ── (A) số tiền từ ảnh ──
test('ảnh: "không thấy số tiền" + ảnh đính trực tiếp + soTienAnh → ghi; CHỈ amount khác bản gõ số, Ghi chú nối "Bắp đọc từ ảnh"', () => {
  assert.match(quyetDinh(it({ content: FPT }), P).reason, /^không thấy số tiền/)
  const k = quyetDinh(it({ content: FPT }), { ...P, soTienAnh: 54194 })
  const go = quyetDinh(it({ content: `${FPT} 54.194đ` }), P) // cùng tin, người gửi tự gõ số
  assert.equal(k.loai, 'ghi'); assert.equal(go.loai, 'ghi')
  assert.equal(k.p.amount, 54194)
  assert.equal(k.p.ghiChu, 'Bắp đọc từ ảnh: 54.194đ')
  assert.deepEqual({ ...k.p, ghiChu: '' }, { ...go.p, ghiChu: '' })
  assert.deepEqual(k.rt.row.slice(0, 12), go.rt.row.slice(0, 12)); assert.equal(k.rt.row[12], 'Bắp đọc từ ảnh: 54.194đ')
  // quỹ / hoá đơn / ngày ghi bù / ngoặc ghi chú vẫn đọc từ chữ
  const k2 = quyetDinh(it({ content: '6/10: Cước FPT có hóa đơn (kho NX)' }), { ...P, soTienAnh: 54194 })
  assert.deepEqual([k2.rt.tab, k2.p.hoaDon, k2.p.ngay, k2.p.noiDung, k2.p.ghiChu], ['Sổ tạm ứng', 'Có', '06/10/2026', 'Cước FPT có hóa đơn', 'kho NX; Bắp đọc từ ảnh: 54.194đ'])
  const k3 = quyetDinh(it({ cfg: TRANG, book: 'trang', content: 'thu tiền khách chuyển khoản' }), { ...P, soTienAnh: 1200000 })
  assert.deepEqual([k3.rt.loai, k3.rt.tab, k3.rt.row[5], k3.p.ghiChu], ['thu', 'Sổ quỹ', 1200000, 'Bắp đọc từ ảnh: 1.200.000đ'])
})
test('ảnh: soTienAnh không đổi ca nào khác — có số trong chữ, không ảnh, mơ hồ, chỉ ảnh không chữ', () => {
  for (const c of ['Mua mực in 350k', 'Mua mực 350k hóa đơn', 'Mua mực 350k và giấy 100k', 'note: cước 50k'])
    assert.deepEqual(quyetDinh(it({ content: c }), { ...P, soTienAnh: 54194 }), quyetDinh(it({ content: c }), P), c)
  // kênh Trang có tiền tố, KHÔNG ảnh → vẫn "không thấy số tiền" (số từ ảnh đòi ảnh đính trực tiếp)
  const ko = it({ cfg: TRANG, book: 'trang', content: 'chi cước mạng', hasDirectImg: false, images: [] })
  assert.match(quyetDinh(ko, { ...P, soTienAnh: 54194 }).reason, /^không thấy số tiền/)
  assert.match(quyetDinh(it({ content: 'Cước FPT hoá đơn' }), { ...P, soTienAnh: 54194 }).reason, /^hóa đơn khai chưa rõ/)
  assert.match(parseEntry(it({ content: '' }), { soTienAnh: 54194 }).reason, /^thiếu nội dung/)
})

// ── (B) chặn ghi trùng ──
test('giongDienGiai: tỉ lệ từ chung (Jaccard) sau khi bỏ dấu, bỏ số, bỏ từ 1 chữ', () => {
  assert.equal(giongDienGiai(FPT, FPT), 1)
  assert.equal(giongDienGiai('Thanh toán cước mạng FPT tháng 9', 'thanh toan cuoc mang fpt thang 10'), 1)
  assert.ok(giongDienGiai(FPT, 'Cước mạng FPT T9 kho Nguyễn Xiển') >= 0.6) // 6/9
  assert.equal(giongDienGiai('Ship hàng cho khách Hà Đông', 'Ship hàng cho khách Cầu Giấy'), 0.5) // 4/8 — dưới ngưỡng
  assert.equal(giongDienGiai('T9', 'T10'), 0); assert.equal(giongDienGiai('', 'x y'), 0)
})
const dong = (o) => ({ tab: 'Sổ tiền mặt', ngay: '13/10/2026', dienGiai: FPT, nguoi: 'Chị Hiền', thu: 0, chi: 54194, ...o })
const ghi = (content, o = {}) => quyetDinh(it({ content, date: '2026-10-12', ...o }), P)
test('FPT thật: tin mới 54.194đ đã ghi; sửa tin cũ thêm 54.194đ → nghi trùng (lý do kèm ngày · diễn giải · số tiền)', () => {
  const k = chanTrung(ghi(`${FPT} 54.194đ`), [dong()])
  assert.deepEqual(k, { loai: 'nhac', reason: `nghi trùng: đã có dòng 13/10/2026 · ${FPT} · 54.194đ` })
  assert.ok(k.reason.startsWith(NGHI_TRUNG))
  // đường đọc ảnh cũng bị chặn y vậy
  assert.equal(chanTrung(quyetDinh(it({ content: FPT }), { ...P, soTienAnh: 54194 }), [dong({ dienGiai: 'Cước mạng FPT T9 kho Nguyễn Xiển' })]).loai, 'nhac')
  // tab khác cùng sổ (tạm ứng) vẫn tính
  assert.equal(chanTrung(ghi(`${FPT} 54.194đ`), [dong({ tab: 'Sổ tạm ứng' })]).loai, 'nhac')
})
test('ship 31k hai lần khác nội dung → KHÔNG nghi trùng; lệch một điều kiện → không nghi trùng', () => {
  const k = ghi('Ship hàng cho khách Hà Đông 31k')
  assert.equal(chanTrung(k, [dong({ dienGiai: 'Ship hàng cho khách Cầu Giấy', chi: 31000 })]), k)
  assert.equal(chanTrung(ghi('Ship đơn Shopee chị Lan 31k'), [dong({ dienGiai: 'Mua băng dính', chi: 31000 })]).loai, 'ghi')
  const fpt = ghi(`${FPT} 54.194đ`)
  for (const d of [dong({ chi: 54195 }), dong({ nguoi: 'Chị Trang' }), dong({ chi: 0, thu: 54194 }), dong({ ngay: '04/10/2026' }), dong({ ngay: '20/10/2026' }), dong({ ngay: '' })])
    assert.equal(chanTrung(fpt, [d]), fpt, JSON.stringify(d))
  assert.equal(chanTrung(fpt, [dong({ ngay: '05/10/2026' }), dong({ ngay: '19/10/2026' })]).loai, 'nhac') // đúng 7 ngày vẫn tính
  // dòng $ (memo, amount 0) và verdict không phải ghi → không đụng
  const usd = quyetDinh(it({ cfg: TRANG, book: 'trang', content: 'chi Gói Pro $20' }), P)
  assert.equal(chanTrung(usd, [dong({ chi: 0, dienGiai: 'Gói Pro', nguoi: 'Thanh Hiền' })]), usd)
  const nhac = ghi('Mua mực 350k hóa đơn'); assert.equal(chanTrung(nhac, [dong()]), nhac)
})
test('dòng trùng chọn dòng ĐẦU TIÊN khớp (lý do ổn định giữa các lượt — nenRep so lý do)', () => {
  const k = chanTrung(ghi(`${FPT} 54.194đ`), [dong({ ngay: '11/10/2026' }), dong()])
  assert.match(k.reason, /11\/10\/2026/)
})
test('laChuKhac: đúng một chữ "khác" (có dấu hoặc không dấu "khac"; dấu thanh khác không tính; hoa thường, dấu câu, mention) — không kèm số/ngày/chữ khác', () => {
  for (const s of ['khác', 'Khác.', 'KHÁC!', 'khac', ' khác ', '<@123456789012345678> khác']) assert.equal(laChuKhac(s), true, s)
  for (const s of ['khác 50k', 'khác ngày 6/8', 'khác nhé', 'khách', 'ok khác', 'không khác', '', 'khắc', 'khạc']) assert.equal(laChuKhac(s), false, s)
})
test('xacNhanKhac: trả lời "khác" của TÁC GIẢ vào tin gốc hoặc lời nhắc của bot (_rep) → map tin gốc → trả lời; người khác → bỏ', () => {
  const goc = it({ id: '100', authorId: '7', repMsgId: '555' }), goc2 = it({ id: '200', authorId: '7' })
  const r1 = it({ id: '101', authorId: '7', content: 'khác', replyToId: '555' }) // trả lời lời nhắc của bot
  const r2 = it({ id: '201', authorId: '8', content: 'khác', replyToId: '200' }) // người khác
  const r3 = it({ id: '202', authorId: '7', content: 'khác 31k', replyToId: '200' }) // kèm số tiền
  const m = xacNhanKhac([goc, goc2, r1, r2, r3])
  assert.deepEqual([...m.keys()], ['100']); assert.equal(m.get('100').id, '101')
  assert.deepEqual([...xacNhanKhac([goc2, it({ id: '203', authorId: '7', content: 'Khác', replyToId: '200' })]).keys()], ['200'])
})
test('repText nghi trùng: khuôn bộ máy, nêu dòng đã có + cách xác nhận "khác"; không có câu "sửa thẳng tin này"', () => {
  const s = repText('7', `nghi trùng: đã có dòng 13/10/2026 · ${FPT} · 54.194đ`)
  assert.equal(s, `<@7> ⚠️ **Khoản này CHƯA vào sổ.**\nSổ đã có dòng cùng người, cùng số tiền, ngày gần nhau: 13/10/2026 · ${FPT} · 54.194đ.\n` +
    'Đúng là khoản **khác** → trả lời tin này đúng một chữ `khác`, bot sẽ ghi.\nLà gửi lại cùng khoản → sửa tin, thêm chữ `không ghi sổ` để bot gỡ nhắc.')
  assert.ok(!s.includes(REP_TAIL.trim()))
})
test('dongSoTuO: ô B..G (UNFORMATTED/SERIAL) → { ngay DD/MM/YYYY, dienGiai, nguoi, thu, chi }', () => {
  assert.deepEqual(dongSoTuO('Sổ tiền mặt', [46308, FPT, 'Chị Hiền', 'Không', '', 54194]),
    { tab: 'Sổ tiền mặt', ngay: '13/10/2026', dienGiai: FPT, nguoi: 'Chị Hiền', thu: 0, chi: 54194 })
  assert.deepEqual(dongSoTuO('T', ['3/10/2026', 'x', 'A', '—', '1.200.000', '']), { tab: 'T', ngay: '03/10/2026', dienGiai: 'x', nguoi: 'A', thu: 1200000, chi: 0 })
  assert.deepEqual(dongSoTuO('T', ['Số dư đầu kỳ']), { tab: 'T', ngay: '', dienGiai: '', nguoi: '', thu: 0, chi: 0 })
})

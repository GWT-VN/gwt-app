// admin/so-quy/doc-anh-chong-trung.test.mjs — bộ máy (Dũng chốt 2026-10-14): (A) số tiền Bắp đọc từ ảnh chỉ thay `amount`;
// (B) chặn ghi trùng (cùng sổ + người + số tiền + thu/chi + ngày ≤ 7 + diễn giải giống) và xác nhận "khác" của tác giả.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { quyetDinh, parseEntry, chanTrung, xetMotTinLuot, soTienTuAnh, laChuKhac, xacNhanKhac, repText, repHetHan, nenRep, taoChanTrungLuot, xepHang, REP_TAIL, NGHI_TRUNG, DA_XET_ANH } =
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
  assert.deepEqual([k3.rt.loai, k3.rt.tab, k3.rt.row[5], k3.p.ghiChu], ['thu', 'Quỹ chị Trang', 1200000, 'Bắp đọc từ ảnh: 1.200.000đ'])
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

// R3 (fix round 2): số trơn ≥ 4 chữ số trong chữ phải BẰNG số đọc từ ảnh.
test('ảnh: chữ có số trơn ≥ 4 chữ số khác số trên ảnh → không ghi ("số trong chữ khác số đọc từ ảnh"); bằng → ghi; năm/ngày không tính', () => {
  const k = quyetDinh(it({ content: 'Tạm ứng 500000 cho anh Hùng' }), { ...P, soTienAnh: 5000000 })
  assert.equal(k.loai, 'nhac'); assert.match(k.reason, /^số trong chữ khác số đọc từ ảnh/)
  assert.equal(quyetDinh(it({ content: 'Tạm ứng 500000 cho anh Hùng' }), { ...P, soTienAnh: 500000 }).loai, 'ghi')
  assert.equal(quyetDinh(it({ content: 'Cước FPT, sđt 0912345678' }), { ...P, soTienAnh: 54194 }).loai, 'nhac')
  for (const c of [FPT, 'Cước FPT tháng 9 năm 2026', 'Cước FPT T9/2026 kho 3']) assert.equal(quyetDinh(it({ content: c }), { ...P, soTienAnh: 54194 }).loai, 'ghi', c)
})

// ── (B) chặn ghi trùng — R1 (fix round 2): theo TIN GỬI LẠI, không theo độ giống ──
const dong = (o) => ({ tab: 'Sổ tiền mặt', ngay: '13/10/2026', dienGiai: FPT, nguoi: 'Chị Hiền', thu: 0, chi: 54194, ...o })
const ghi = (content, o = {}) => quyetDinh(it({ content, date: '2026-10-12', ...o }), P)
const GIU = { giu: true }
test('(a) tin từng bị giữ (có _rep): cùng người + số + hướng, dòng ngày từ ngày tin tới +7 → trùng, KHÔNG xét diễn giải (FPT gõ lại ngắn)', () => {
  for (const d of ['Thanh toán FPT T9', 'Cước mạng FPT', 'Cước internet FPT kho NX', 'x'])
    assert.deepEqual(chanTrung(ghi(`${FPT} 54.194đ`), [dong({ dienGiai: d })], GIU), { loai: 'nhac', reason: `nghi trùng: đã có dòng 13/10/2026 · ${d} · 54.194đ` })
  const fpt = ghi(`${FPT} 54.194đ`)
  assert.equal(chanTrung(fpt, [dong({ ngay: '12/10/2026' })], GIU).loai, 'nhac') // cùng ngày
  assert.equal(chanTrung(fpt, [dong({ ngay: '19/10/2026' })], GIU).loai, 'nhac') // +7
  for (const d of [dong({ ngay: '11/10/2026' }), dong({ ngay: '20/10/2026' }), dong({ chi: 54195 }), dong({ nguoi: 'Chị Trang' }), dong({ chi: 0, thu: 54194 }), dong({ ngay: '' }), dong({ tab: 'Sổ tạm ứng', chi: 1 })])
    assert.equal(chanTrung(fpt, [d], GIU), fpt, JSON.stringify(d))
  // đường ảnh: tin cũ không số, ảnh đọc 54.194 → (a)
  assert.equal(chanTrung(quyetDinh(it({ content: FPT }), { ...P, soTienAnh: 54194 }), [dong({ dienGiai: 'Thanh toán FPT T9', tab: 'Sổ tạm ứng' })], GIU).loai, 'nhac')
})
test('(b) tin MỚI: chỉ trùng khi cùng người + số + hướng + CÙNG ngày + diễn giải BẰNG nhau (bỏ dấu/cách/hoa) — gửi đúp', () => {
  assert.equal(chanTrung(ghi('Mua mực in 350k'), [dong({ ngay: '12/10/2026', dienGiai: 'Mua mực in', chi: 350000 })]).loai, 'nhac')
  assert.equal(chanTrung(ghi('MUA  muc in 350k'), [dong({ ngay: '12/10/2026', dienGiai: 'Mua mực in', chi: 350000 })]).loai, 'nhac')
  assert.equal(chanTrung(ghi('Mua mực in 350k'), [dong({ ngay: '13/10/2026', dienGiai: 'Mua mực in', chi: 350000 })]).loai, 'ghi') // khác ngày
  // Dương tính giả của review (cùng người, cùng số, cùng ngày) — tất cả phải QUA
  const ca = [['Tạm ứng lương anh Hùng 2tr', 'Tạm ứng lương anh Tuấn'], ['Ứng lương cho Hùng 2tr', 'Ứng lương cho Tuấn'], ['Ship đơn cho khách Linh 2tr', 'Ship đơn cho khách Hùng'],
    ['Vật tư lắp máy lọc nước nhà anh Nam 2tr', 'Vật tư lắp máy lọc nước nhà chị Hoa'], ['Tiền điện kho NX T9 2tr', 'Tiền nước kho NX T9'], ['Cước FPT tháng 9 2tr', 'Cước FPT tháng 10'],
    ['Ship hàng cho khách Hà Đông 2tr', 'Ship hàng cho khách Cầu Giấy']]
  for (const [moi, cu] of ca) { const k = ghi(moi); assert.equal(chanTrung(k, [dong({ ngay: '12/10/2026', dienGiai: cu, chi: 2000000 })]), k, moi) }
  // việc lặp lại thật ngày khác: đổ xăng / gửi xe / phí chuyển khoản / văn phòng phẩm hôm qua và hôm nay
  for (const d of ['Đổ xăng', 'Gửi xe kho NX', 'Phí chuyển khoản', 'Mua văn phòng phẩm']) { const k = ghi(`${d} 100k`); assert.equal(chanTrung(k, [dong({ ngay: '11/10/2026', dienGiai: d, chi: 100000 })]), k, d) }
  // dòng $ (amount 0) và verdict không phải ghi → không đụng
  const usd = quyetDinh(it({ cfg: TRANG, book: 'trang', content: 'chi Gói Pro $20' }), P)
  assert.equal(chanTrung(usd, [dong({ ngay: '12/10/2026', chi: 0, dienGiai: 'Gói Pro' })], GIU), usd)
  const nhac = ghi('Mua mực 350k hóa đơn'); assert.equal(chanTrung(nhac, [dong()], GIU), nhac)
})
test('dòng trùng chọn dòng ĐẦU TIÊN khớp (lý do ổn định giữa các lượt — nenRep so lý do)', () => {
  assert.match(chanTrung(ghi(`${FPT} 54.194đ`), [dong({ ngay: '14/10/2026' }), dong()], GIU).reason, /14\/10\/2026/)
})
test('laChuKhac: đúng một chữ "khác" (có dấu hoặc không dấu "khac"; dấu thanh khác không tính; hoa thường, dấu câu, mention) — không kèm số/ngày/chữ khác', () => {
  for (const s of ['khác', 'Khác.', 'KHÁC!', 'khac', ' khác ', '<@123456789012345678> khác']) assert.equal(laChuKhac(s), true, s)
  for (const s of ['khác 50k', 'khác ngày 6/8', 'khác nhé', 'khách', 'ok khác', 'không khác', '', 'khắc', 'khạc']) assert.equal(laChuKhac(s), false, s)
})
test('xacNhanKhac (R5, R6): "khác" THUẦN (không ảnh) của TÁC GIẢ, gửi SAU lời nhắc "nghi trùng" mới nhất — vào tin gốc hoặc vào lời nhắc', () => {
  const goc = it({ id: '100', authorId: '7', wasRepped: true, repMsgId: '150', repReason: 'nghi trùng: x' })
  const r = (o) => it({ authorId: '7', content: 'khác', replyToId: '150', images: [], hasDirectImg: false, ...o })
  const m = (...rs) => [...xacNhanKhac([goc, ...rs]).entries()].map(([g, x]) => [g, x.id])
  assert.deepEqual(m(r({ id: '160' })), [['100', '160']]) // vào lời nhắc
  assert.deepEqual(m(r({ id: '161', replyToId: '100' })), [['100', '161']]) // vào tin gốc
  assert.deepEqual(m(r({ id: '140' })), []) // R6: trước lời nhắc
  assert.deepEqual(m(r({ id: '162', authorId: '8' })), []) // người khác
  assert.deepEqual(m(r({ id: '163', images: [{ url: 'x', name: 'a.jpg' }], hasDirectImg: true })), []) // R5: kèm ảnh
  assert.deepEqual(m(r({ id: '164', content: 'khác 31k' })), [])
  // tin gốc không có lời nhắc nghi trùng → không xác nhận được
  assert.deepEqual([...xacNhanKhac([{ ...goc, repReason: 'không thấy số tiền — x' }, r({ id: '165', replyToId: '100' })]).keys()], [])
  assert.deepEqual([...xacNhanKhac([{ ...goc, repMsgId: '' }, r({ id: '166', replyToId: '100' })]).keys()], [])
})
test('repText nghi trùng: khuôn bộ máy, nêu dòng đã có + cách xác nhận "khác"; không có câu "sửa thẳng tin này"', () => {
  const s = repText('7', `nghi trùng: đã có dòng 13/10/2026 · ${FPT} · 54.194đ`)
  assert.equal(s, `<@7> ⚠️ **Khoản này CHƯA vào sổ.**\nSổ đã có dòng cùng người, cùng số tiền, ngày gần nhau: 13/10/2026 · ${FPT} · 54.194đ.\n` +
    'Đúng là khoản **khác** → trả lời tin này đúng một chữ `khác`, bot sẽ ghi.\nLà gửi lại cùng khoản → sửa tin, thêm chữ `không ghi sổ` để bot gỡ nhắc.')
  assert.ok(!s.includes(REP_TAIL.trim()))
})
test('R9: lời nhắc "không thấy số tiền" nói Bắp chỉ đọc ảnh khi rõ ràng (bỏ "không đọc ảnh")', () => {
  const s = repText('7', "không thấy số tiền — thêm 'đ' hoặc dấu chấm ngăn nghìn (vd 720.000đ)")
  assert.match(s, /Bắp chỉ đọc số tiền từ ảnh khi rõ ràng — tốt nhất gõ số tiền vào tin/); assert.doesNotMatch(s, /không đọc ảnh/)
  assert.ok(s.endsWith(REP_TAIL))
})
test('R2: ⌛ của tin giữ vì "nghi trùng" KHÔNG mời gửi lại; lý do khác giữ mẫu cũ', () => {
  assert.equal(repHetHan('7', 'nghi trùng: đã có dòng 13/10/2026 · x · 54.194đ'),
    '<@7> ⌛ Khoản này đã quá hạn và được coi là TRÙNG với dòng đã ghi — không ghi thêm. Nếu đúng là khoản khác, báo chị Hiền ghi tay.')
  assert.equal(repHetHan('7', 'hóa đơn khai chưa rõ: x'), repText('7', 'quá hạn sửa'))
  assert.equal(repHetHan('7', ''), repText('7', 'quá hạn sửa'))
})
test('R8: nenRep so lý do đã bỏ dấu "đã xét ảnh" — cùng lý do + dấu không rep lại', () => {
  const r = "không thấy số tiền — thêm 'đ' hoặc dấu chấm ngăn nghìn (vd 720.000đ)"
  assert.equal(DA_XET_ANH, ' · đã xét ảnh')
  assert.equal(nenRep({ wasRepped: true, repReason: r + DA_XET_ANH, reason: r }), false)
  assert.equal(nenRep({ wasRepped: true, repReason: r, reason: r }), false)
  assert.equal(nenRep({ wasRepped: true, repReason: 'hóa đơn khai chưa rõ' + DA_XET_ANH, reason: r }), true)
})

// ── R4: nối scanPhase — bộ nhớ đệm theo sổ, lỗi đọc, khoản cùng lượt, "khác" ──
const BOOKS_GIA = { hien: { sheetId: 'S-HIEN', tabs: { tienmat: 'Sổ tiền mặt', tamung: 'Sổ tạm ứng' } }, trang: { sheetId: 'S-TRANG', tabs: { default: 'Sổ quỹ' } } }
test('taoChanTrungLuot: đọc MỘT lần mỗi sổ cho cả lượt; khoản vừa xếp hàng được so (gửi đúp cùng lượt bị bắt); không ghi → không đọc', async () => {
  const doc = []
  const xet = taoChanTrungLuot([], { books: BOOKS_GIA, docDongSo: async (...a) => { doc.push(a); return [] } })
  const a = it({ id: '1', content: 'Mua mực in 350k' }), b = it({ id: '2', content: 'Mua mực in 350k' }), c = it({ id: '3', content: 'Mua giấy 50k' })
  assert.equal((await xet(a, quyetDinh(a, P))).k.loai, 'ghi')
  assert.equal((await xet(b, quyetDinh(b, P))).k.loai, 'nhac') // gửi đúp trong cùng lượt
  assert.equal((await xet(c, quyetDinh(c, P))).k.loai, 'ghi')
  const t = it({ id: '4', cfg: TRANG, book: 'trang', content: 'chi mua nước 50k' }); await xet(t, quyetDinh(t, P))
  const n = it({ id: '5', content: 'Mua mực 350k hóa đơn' }); assert.equal((await xet(n, quyetDinh(n, P))).k.loai, 'nhac')
  assert.deepEqual(doc, [['S-HIEN', ['Sổ tiền mặt', 'Sổ tạm ứng']], ['S-TRANG', ['Sổ quỹ']]])
})
test('taoChanTrungLuot: đọc sổ hỏng → bỏ qua mọi khoản của sổ đó (lỗi chỉ báo lần đầu), không đọc lại; sổ khác vẫn chạy', async () => {
  let lan = 0
  const xet = taoChanTrungLuot([], { books: BOOKS_GIA, docDongSo: async (s) => { lan++; if (s === 'S-HIEN') throw new Error('Sheets 503'); return [] } })
  const a = it({ id: '1', content: 'Mua mực in 350k' }), b = it({ id: '2', content: 'Mua giấy 50k' }), t = it({ id: '4', cfg: TRANG, book: 'trang', content: 'chi mua nước 50k' })
  assert.deepEqual((await xet(a, quyetDinh(a, P))).boQua, 'Sheets 503')
  assert.equal((await xet(b, quyetDinh(b, P))).boQua, true)
  assert.equal((await xet(t, quyetDinh(t, P))).k.loai, 'ghi')
  assert.equal(lan, 2)
})
test('taoChanTrungLuot + xepHang: trùng mà tác giả xác nhận "khác" → ghi; trả lời vào msgIds + ✅ CÙNG khoá sổ', async () => {
  const goc = it({ id: '100', authorId: '7', wasRepped: true, repMsgId: '150', repReason: 'nghi trùng: x', content: 'Mua mực in 350k' })
  const kh = it({ id: '160', authorId: '7', content: 'khác', replyToId: '150', images: [], hasDirectImg: false, channelId: KCHI })
  const xet = taoChanTrungLuot([goc, kh], { books: BOOKS_GIA, docDongSo: async () => [dong({ ngay: '12/10/2026', dienGiai: 'Mua mực in', chi: 350000, nguoi: 'Thanh Hiền' })] })
  const r = await xet(goc, quyetDinh(goc, P))
  assert.equal(r.k.loai, 'ghi'); assert.equal(r.khac.id, '160')
  const perBook = {}; xepHang(perBook, goc, r.k.rt, r.khac)
  const d = perBook['hien|Sổ tiền mặt']
  assert.deepEqual(d.msgIds, ['100', '160']); assert.equal(d.rows.length, 1)
  assert.deepEqual(d.reactions.map((x) => [x.id, x.emoji]), [['100', '✅'], ['160', '✅']])
  // không "khác" → giữ nghi trùng
  const xet2 = taoChanTrungLuot([goc], { books: BOOKS_GIA, docDongSo: async () => [dong({ ngay: '12/10/2026', dienGiai: 'Mua mực in', chi: 350000, nguoi: 'Thanh Hiền' })] })
  assert.match((await xet2(goc, quyetDinh(goc, P))).k.reason, /^nghi trùng/)
})
test('dongSoTuO: ô B..G (UNFORMATTED/SERIAL) → { ngay DD/MM/YYYY, dienGiai, nguoi, thu, chi }', () => {
  assert.deepEqual(dongSoTuO('Sổ tiền mặt', [46308, FPT, 'Chị Hiền', 'Không', '', 54194]),
    { tab: 'Sổ tiền mặt', ngay: '13/10/2026', dienGiai: FPT, nguoi: 'Chị Hiền', thu: 0, chi: 54194 })
  assert.deepEqual(dongSoTuO('T', ['3/10/2026', 'x', 'A', '—', '1.200.000', '']), { tab: 'T', ngay: '03/10/2026', dienGiai: 'x', nguoi: 'A', thu: 1200000, chi: 0 })
  assert.deepEqual(dongSoTuO('T', ['Số dư đầu kỳ']), { tab: 'T', ngay: '', dienGiai: '', nguoi: '', thu: 0, chi: 0 })
})

// ── Fix round 3 ──
test('N1: số nhóm phẩy / cách (cả NBSP) trong chữ cũng phải bằng số trên ảnh', () => {
  for (const c of ['Tạm ứng 500,000 cho Hùng', 'Tạm ứng 500 000 cho Hùng', 'Tạm ứng 500 000 cho Hùng']) {
    const k = quyetDinh(it({ content: c }), { ...P, soTienAnh: 5000000 })
    assert.equal(k.loai, 'nhac', c); assert.match(k.reason, /^số trong chữ khác số đọc từ ảnh/)
  }
  assert.equal(quyetDinh(it({ content: 'Tạm ứng 500,000 cho Hùng' }), { ...P, soTienAnh: 500000 }).loai, 'ghi')
  assert.equal(quyetDinh(it({ content: 'Tạm ứng 500 000 cho Hùng' }), { ...P, soTienAnh: 500000 }).loai, 'ghi')
  for (const c of [FPT, 'Cước FPT tháng 9 2026', 'Cước FPT T9/2026']) assert.equal(quyetDinh(it({ content: c }), { ...P, soTienAnh: 54194 }).loai, 'ghi', c)
})
// N2: tin GIỮ "nghi trùng" chưa sửa từ lần nhắc → lượt quét để yên; "khác" (dùng số ảnh đã ghi nhận) và ⌛ vẫn chạy.
const snow = (ms) => String((BigInt(ms) - 1420070400000n) << 22n)
const REM = snow(Date.parse('2026-10-13T05:00:00Z'))
const TRUNG = 'nghi trùng: đã có dòng 13/10/2026 · Thanh toán FPT T9 · 54.194đ'
const giuAnh = (o = {}) => it({ id: snow(Date.parse('2026-10-12T03:00:00Z')), content: FPT, wasRepped: true, repMsgId: REM, repReason: `${TRUNG} · từ ảnh: 54194`, ...o })
const xetVoi = (work, rows) => taoChanTrungLuot(work, { books: BOOKS_GIA, docDongSo: async () => rows })
test('soTienTuAnh: chỉ đọc từ lý do nghi trùng có thẻ "từ ảnh"', () => {
  assert.equal(soTienTuAnh(`${TRUNG} · từ ảnh: 54194`), 54194)
  assert.equal(soTienTuAnh(TRUNG), undefined); assert.equal(soTienTuAnh('không thấy số tiền · từ ảnh: 5'), undefined)
  assert.equal(repText('7', `${TRUNG} · từ ảnh: 54194`), repText('7', TRUNG)) // thẻ không lộ ra lời nhắc
})
test('xetMotTinLuot: tin giữ nghi trùng (ảnh) chưa sửa → để yên (không nhắc lại, không đổi lý do)', async () => {
  const g = giuAnh(), rows = [dong()]
  const r = await xetMotTinLuot(g, { payers: [], xetTrung: xetVoi([g], rows) })
  assert.equal(r.giuNguyen, true)
  // typed-path cũng vậy: lý do nghi trùng không thẻ
  const g2 = giuAnh({ content: `${FPT} 54.194đ`, repReason: TRUNG })
  assert.equal((await xetMotTinLuot(g2, { payers: [], xetTrung: xetVoi([g2], rows) })).giuNguyen, true)
})
test('xetMotTinLuot: "khác" sau lời nhắc → ghi bằng SỐ ẢNH đã ghi nhận (Ghi chú "Bắp đọc từ ảnh"), kèm trả lời', async () => {
  const g = giuAnh()
  const kh = it({ id: snow(Date.parse('2026-10-13T06:00:00Z')), content: 'khác', replyToId: REM, images: [], hasDirectImg: false })
  const r = await xetMotTinLuot(g, { payers: [], xetTrung: xetVoi([g, kh], [dong()]) })
  assert.equal(r.giuNguyen, undefined); assert.equal(r.k.loai, 'ghi'); assert.equal(r.k.p.amount, 54194); assert.equal(r.khac.id, kh.id)
  assert.equal(r.k.rt.row[12], 'Bắp đọc từ ảnh: 54.194đ')
})
test('xetMotTinLuot: tin SỬA sau lời nhắc → đánh giá lại bình thường (không thẻ ảnh); hết hạn → het_han (⌛ chữ không mời gửi lại)', async () => {
  const sua = giuAnh({ editedAt: '2026-10-13T07:00:00Z' })
  const r = await xetMotTinLuot(sua, { payers: [], xetTrung: xetVoi([sua], [dong()]) })
  assert.equal(r.giuNguyen, undefined); assert.equal(r.k.loai, 'nhac'); assert.match(r.k.reason, /^không thấy số tiền/)
  const suaTruoc = giuAnh({ editedAt: '2026-10-13T04:00:00Z' }) // sửa TRƯỚC lời nhắc → vẫn giữ
  assert.equal((await xetMotTinLuot(suaTruoc, { payers: [], xetTrung: xetVoi([suaTruoc], [dong()]) })).giuNguyen, true)
  const hh = giuAnh({ expired: true })
  const r2 = await xetMotTinLuot(hh, { payers: [], xetTrung: xetVoi([hh], [dong()]) })
  assert.equal(r2.k.loai, 'het_han'); assert.equal(r2.k.conLoi, true)
  assert.match(repHetHan('7', hh.repReason), /coi là TRÙNG/)
  // tin không giữ nghi trùng → như cũ
  const thuong = it({ content: 'Mua mực in 350k' })
  assert.deepEqual(await xetMotTinLuot(thuong, { payers: [], xetTrung: xetVoi([thuong], []) }), { k: quyetDinh(thuong, P), khac: null })
})

// ── Fix round 4 ──
test('N1 (round 4): số nhóm có dấu câu theo sau vẫn phải bằng số ảnh', () => {
  for (const c of ['Tạm ứng 500,000.', '500,000, cho Hùng', 'Tạm ứng: 500,000, cho Hùng', '500 000.', '500,000/người', 'Tạm ứng 500000/người'])
    assert.match(quyetDinh(it({ content: c }), { ...P, soTienAnh: 5000000 }).reason ?? '', /^số trong chữ khác số đọc từ ảnh/, c)
  assert.equal(quyetDinh(it({ content: 'Tạm ứng 500,000.' }), { ...P, soTienAnh: 500000 }).loai, 'ghi')
  for (const c of [FPT, 'Cước FPT T9/2026 kho 3', 'Cước 12/10/2026', 'Cước FPT tháng 9 2026']) assert.equal(quyetDinh(it({ content: c }), { ...P, soTienAnh: 54194 }).loai, 'ghi', c)
})
test('N3: tin giữ nghi trùng mà KHÔNG còn dòng trùng → bỏ giữ, ghi theo luồng thường (giữ từ ảnh → ghi bằng số ảnh)', async () => {
  const g = giuAnh()
  const r = await xetMotTinLuot(g, { payers: [], xetTrung: xetVoi([g], []) })
  assert.equal(r.giuNguyen, undefined); assert.equal(r.k.loai, 'ghi'); assert.equal(r.k.p.amount, 54194); assert.equal(r.k.rt.row[12], 'Bắp đọc từ ảnh: 54.194đ')
  // kèm "khác" hợp lệ → ghi MỘT lần, trả lời đi cùng
  const kh = it({ id: snow(Date.parse('2026-10-13T06:00:00Z')), content: 'khác', replyToId: REM, images: [], hasDirectImg: false })
  const r2 = await xetMotTinLuot(g, { payers: [], xetTrung: xetVoi([g, kh], []) })
  assert.equal(r2.k.loai, 'ghi'); assert.equal(r2.khac.id, kh.id)
  const perBook = {}; xepHang(perBook, g, r2.k.rt, r2.khac)
  assert.equal(perBook['hien|Sổ tiền mặt'].rows.length, 1); assert.deepEqual(perBook['hien|Sổ tiền mặt'].msgIds, [g.id, kh.id])
  // còn trùng → vẫn giữ
  assert.equal((await xetMotTinLuot(g, { payers: [], xetTrung: xetVoi([g], [dong()]) })).giuNguyen, true)
})
test('N3: ⌛ "coi là TRÙNG" chỉ khi lúc hết hạn vẫn còn trùng; hết trùng → ⌛ thường', async () => {
  const hh = giuAnh({ expired: true })
  const con = await xetMotTinLuot(hh, { payers: [], xetTrung: xetVoi([hh], [dong()]) })
  assert.equal(con.k.loai, 'het_han'); assert.equal(con.hetHanTrung, true)
  const het = await xetMotTinLuot(hh, { payers: [], xetTrung: xetVoi([hh], []) })
  assert.equal(het.k.loai, 'het_han'); assert.equal(het.hetHanTrung, false)
  // đọc sổ hỏng lúc hết hạn → giữ chữ không mời gửi lại (an toàn)
  const loi = await xetMotTinLuot(hh, { payers: [], xetTrung: taoChanTrungLuot([hh], { books: BOOKS_GIA, docDongSo: async () => { throw new Error('503') } }) })
  assert.equal(loi.hetHanTrung, true)
})

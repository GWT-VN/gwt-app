import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COT, soatSerial, apDung, vietTraLoi, vietBaoCao, tinCanDoc, thuNhoUrl, docDong } from './kiem-kho.mjs'

const SR = new Map([['A20260101N1A00000054', 'CTD50NG'], ['A20260101N1A00000055', 'CTD50NG'], ['A20260909N1A00000001', 'CTS20NG']])
const MA = new Map([['CTD50NG', 'Máy lọc nước GE CTD50'], ['LX-PCF-003-G', 'PCF Filter GN620']])
const TIN = { id: '9', ai: 'Người kiểm', luc: '2026-12-30T02:15:00.000Z', link: 'L9' }
const d = (them = {}) => ({ viec: 'them', dong_so: null, ma: 'CTD50NG', ten: 'CTD50', so_luong: 14, tinh_trang: 'Hàng mới', serial: [], ghi_chu: '', can_xem: null, ...them })
const ap = (rows, ...dong) => apDung(rows, dong, TIN, { ma: MA, serial: SR })

test('thêm dòng: đánh số tiếp, giờ VN, đủ cột', () => {
  const r = ap([{ so: 4 }], d())
  assert.equal(r.length, 1)
  assert.deepEqual([r[0].so, r[0].ma, r[0].sl, r[0].tt, r[0].ai, r[0].gio, r[0].tin], [5, 'CTD50NG', 14, 'Hàng mới', 'Người kiểm', '09:15 30/12', 'L9'])
  assert.equal(COT.length, 11)
})

test('không rõ số lượng, mã lạ → vẫn ghi dòng, bỏ mã lạ, đánh dấu cần xem', () => {
  const [r] = ap([], d({ ma: 'BIA-RA', so_luong: null }))
  assert.equal(r.ma, ''); assert.equal(r.sl, '')
  assert.match(r.xem, /chưa rõ số lượng/); assert.match(r.xem, /chưa khớp mã/)
})

test('sửa: thay đúng dòng, giữ số dòng và link tin đầu; sửa dòng không có → thành cần hỏi, không đẻ dòng', () => {
  const cu = ap([], d())
  const [r] = apDung(cu, [d({ viec: 'sua', dong_so: 1, so_luong: 15 })], { ...TIN, link: 'L10' }, { ma: MA, serial: SR })
  assert.deepEqual([r.so, r.sl, r.tin, r.sua], [1, 15, 'L9', true])
  assert.throws(() => ap(cu, d({ viec: 'sua', dong_so: 7 })), /không có dòng 7/)
})

test('xoá: SL về 0, còn dấu vết', () => {
  const [r] = ap(ap([], d()), d({ viec: 'xoa', dong_so: 1 }))
  assert.equal(r.sl, 0); assert.equal(r.ma, ''); assert.match(r.ghi, /đã bỏ CTD50NG/i); assert.equal(r.xem, '')
})

test('serial: chuẩn hoá, khớp danh sách thì yên; sai model, gần giống, trùng dòng khác → cần xem; không có trong danh sách chỉ ghi chú', () => {
  assert.deepEqual(soatSerial(['a2026 0101n1a 00000054'], 'CTD50NG', SR, []), { serial: ['A20260101N1A00000054'], xem: [], ghi: [] })
  assert.match(soatSerial(['A20260909N1A00000001'], 'CTD50NG', SR, []).xem[0], /CTS20NG/)
  assert.deepEqual(soatSerial(['C1'], 'LX-PCF-003-G', new Map([['C1', 'GT-PCF13-F01G']]), []).xem, []) // lõi có mã cũ GT- và mã mới LX- cho cùng một món
  assert.deepEqual(soatSerial(['A20260101N1A00000057'], 'CTD50NG', SR, []).xem, []) // hai máy liền số khác nhau 1 ký tự là chuyện thường
  assert.deepEqual(soatSerial(['C2'], 'GTEC-15A02-G', new Map([['C2', 'GTEC-15A01-G']]), []).xem, []) // danh sách serial chỉ ghi A01
  assert.match(soatSerial(['A20260101N1A00000O54'], 'CTD50NG', SR, []).xem[0], /gần giống A20260101N1A00000054/)
  assert.match(soatSerial(['A20260101N1A00000054'], 'CTD50NG', SR, [{ so: 3, serial: ['A20260101N1A00000054'] }]).xem[0], /trùng dòng 3/)
  assert.deepEqual(soatSerial(['30004'], '', SR, []), { serial: ['30004'], xem: [], ghi: ['serial chưa có trong danh sách'] })
})

test('báo trùng chỉ khi gửi lặp: cùng mã, cùng số, cách ≤ 5 phút, không có hai serial khác nhau', () => {
  const phut = (n) => ({ ...TIN, luc: new Date(Date.parse(TIN.luc) + n * 6e4).toISOString(), link: `L${n}` })
  const cu = ap([], d({ so_luong: 6 })), xem = (them, n) => apDung(cu, [d(them)], phut(n), { ma: MA, serial: SR })[0].xem
  assert.match(xem({ so_luong: 6 }, 1), /có thể trùng dòng 1/)
  assert.equal(xem({ so_luong: 6 }, 40), '') // cùng mã ở chỗ khác, gửi sau
  assert.equal(xem({ so_luong: 18 }, 1), '') // khác số lượng
  const may = ap([], d({ so_luong: 1, serial: ['A20260101N1A00000054'] }))
  assert.equal(apDung(may, [d({ so_luong: 1, serial: ['A20260101N1A00000099'] })], phut(1), { ma: MA, serial: new Map() })[0].xem, '') // hai máy khác nhau
})

test('sửa chính dòng đó không tự báo trùng serial với mình', () => {
  const cu = ap([], d({ so_luong: 1, serial: ['A20260101N1A00000054'] }))
  assert.equal(ap(cu, d({ viec: 'sua', dong_so: 1, so_luong: 1, serial: ['A20260101N1A00000054'] }))[0].xem, '')
})

test('tin trả lời: mỗi dòng một ý, chỗ cần xem có ⚠️, không quá 2.000 ký tự', () => {
  const t = vietTraLoi([...ap([], d({ so_luong: 1, serial: ['A20260101N1A00000054'] })), ...ap([{ so: 1 }], d({ so_luong: null }))], 'Mỗi thùng mấy cái?')
  assert.match(t, /✅ \*\*1\*\* · CTD50NG · \*\*1\*\* · Hàng mới/); assert.match(t, /serial A20260101N1A00000054/)
  assert.match(t, /⚠️ \*\*2\*\*.*chưa rõ số lượng/); assert.match(t, /Mỗi thùng mấy cái\?/)
  assert.ok(vietTraLoi(Array.from({ length: 60 }, () => ap([], d({ ghi_chu: 'x'.repeat(80) }))[0]), null).length <= 2000)
})

test('báo cáo: tổng, mã chưa đếm, lệch so sổ, dòng cần xem', () => {
  const t = vietBaoCao({ kho: 'Kim Giang', link: 'S', tenSo: 'Sổ VTP 15/12', rows: [...ap([], d()), ...ap([{ so: 1 }], d({ ma: null, so_luong: null }))],
    tong: [{ ma: 'CTD50NG', ten: 'CTD50', dem: 14, so: 15 }, { ma: 'LX-PCF-003-G', ten: 'PCF', dem: null, so: 1 }, { ma: 'X', ten: 'X', dem: null, so: 0 }] })
  assert.match(t, /Đã đếm 1 mã, 14 cái/); assert.match(t, /Lệch so với Sổ VTP 15\/12/); assert.match(t, /CTD50NG: đếm 14, sổ 15 \(−1\)/); assert.match(t, /Chưa thấy đếm.*LX-PCF-003-G/); assert.doesNotMatch(t, /X \(/)
  assert.match(t, /Cần xem lại: dòng 2/); assert.match(t, /S/)
})

test('chọn tin: bỏ tin bot, tin trước mốc, tin đã đọc; tin vừa sửa thì đọc lại; cũ trước mới sau', () => {
  const m = (id, them = {}) => ({ id, author: { id: 'u' }, timestamp: 't', edited_timestamp: null, content: 'a', attachments: [], ...them })
  const ds = [m('103'), m('102', { author: { bot: true } }), m('101', { edited_timestamp: 'e2' }), m('100'), m('99')]
  assert.deepEqual(tinCanDoc(ds, { moc: '99', da: { 100: '', 101: 'e1' } }).map((x) => [x.id, x.daDoc]), [['101', true], ['103', false]])
})

test('ảnh: thu cạnh dài về 2576, ảnh nhỏ giữ nguyên', () => {
  const u = thuNhoUrl({ proxy_url: 'https://media.discordapp.net/a.jpg?ex=1', width: 3468, height: 4624 })
  assert.match(u, /ex=1/); assert.match(u, /width=1932/); assert.match(u, /height=2576/)
  assert.equal(thuNhoUrl({ proxy_url: 'https://x/a.jpg', width: 900, height: 600 }), 'https://x/a.jpg')
})

test('đọc lại dòng từ Sheet: người sửa tay trên Sheet được giữ', () => {
  assert.deepEqual(docDong([COT, ['1', 'CTD50NG', 'CTD50', '1.014', 'Hàng mới', 'A1, A2', 'g', '', 'Hiền', '09:15', 'L']])[0],
    { so: 1, ma: 'CTD50NG', ten: 'CTD50', sl: 1014, tt: 'Hàng mới', serial: ['A1', 'A2'], ghi: 'g', xem: '', ai: 'Hiền', gio: '09:15', tin: 'L' })
})

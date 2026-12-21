// Báo đơn mới vào Discord (admin/sales/bao-don.mjs): chọn đơn chưa báo, soạn tin, lần đầu chỉ ghi nhớ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { donCanBao, tinBaoDon, tongKet, tinTongKet, baoDon, guiTongKetDiscord, donDo, kyDon } from './bao-don.mjs'

const D = (ma, nguon = 'sheet', x = {}) => ({ order_code: ma, nguon, source_tab: 'DON_POU', order_date: '2026-11-04', channel: 'Ecom', channel_detail: 'Shopee',
  customer_name: 'Chị A', province: 'Hà Nội', so_dong: 2, tong_vat: 7290000, san_pham: 'CTD50NG ×1', nguoi_tao: null, tao_luc: '2026-11-04T09:00:00Z',
  tinh_trang_hang: 'Mới', thanh_toan: 'Chờ cọc', ...x })

test('chọn đơn chưa báo; trùng mã Sheet + app → lấy bản app; đã báo → bỏ', () => {
  const r = donCanBao([D('U1'), D('U2', 'sheet'), D('U2', 'app', { nguoi_tao: 'hien@gwt.vn' }), D('U0')], new Set(['U0']))
  assert.deepEqual(r.map((d) => [d.order_code, d.nguon]), [['U1', 'sheet'], ['U2', 'app']])
})

test('tin báo (mẫu CEO): tiền, khách, tỉnh, kênh lên đầu; SP; mã + nguồn + link dòng cuối; không lộ SĐT', () => {
  const s = tinBaoDon(D('261104-U001'))
  const dong = s.split('\n')
  assert.equal(dong[0], '🆕 **Đơn mới · 7.290.000đ**')
  assert.equal(dong[1], '👤 Khách: **Chị A** · 📍 **Hà Nội**')
  assert.equal(dong[2], '🛍️ Kênh: **Ecom (Shopee)**')
  assert.equal(dong[3], '📦 CTD50NG ×1')
  assert.match(dong[4], /^-# 261104-U001 · POU · ngày 04\/11\/2026 · nhập trên Sheet Sales · \[xem đơn\]\(<.*gid=1711217276>\)$/)
  const a = tinBaoDon(D('261104-U002', 'app', { nguoi_tao: 'hien@gwt.vn', order_date: new Date(2026, 10, 5), channel: 'Trực tiếp', channel_detail: null, province: null }))
  assert.match(a, /📍 \*\*chưa ghi tỉnh\*\*/); assert.match(a, /Kênh: \*\*Trực tiếp\*\*\n/)
  assert.match(a, /ngày 05\/11\/2026 · nhập trên app \(hien@gwt\.vn\)/); assert.match(a, /customer-support-three-puce\.vercel\.app\/sales\/don\/261104-U002/)
  assert.ok(!/0\d{9}/.test(s + a))
})

test('tổng kết: ngày + tháng, Sheet thắng app, bỏ Huỷ/Hoàn hàng, gom theo kênh, ngày Date của pg đúng giờ VN', () => {
  const ds = [
    D('N1', 'sheet', { order_date: '2026-11-05', tong_vat: 10e6, channel: 'Ecom' }),
    D('N2', 'app', { order_date: new Date(2026, 10, 5), tong_vat: 5e6, channel: 'Trực tiếp' }),
    D('N3', 'sheet', { order_date: '2026-11-05', tong_vat: 1e6, channel: 'Ecom', tinh_trang_hang: 'Huỷ' }),
    D('T1', 'sheet', { order_date: '2026-11-01', tong_vat: 2e6, channel: 'Ecom' }),
    D('T1', 'app', { order_date: '2026-11-01', tong_vat: 9e9, channel: 'Ecom' }),
    D('C1', 'sheet', { order_date: '2026-10-31', tong_vat: 7e6 }),
  ]
  const k = tongKet(ds, '2026-11-05')
  assert.deepEqual([k.ngay.so, k.ngay.tien, k.thang.so, k.thang.tien, k.huy_ngay], [2, 15e6, 3, 17e6, 1])
  const s = tinTongKet(k, '2026-11-05')
  assert.match(s, /Tổng kết doanh số ngày 05\/11\/2026/)
  assert.match(s, /\*\*Hôm nay: 15\.000\.000đ\*\* · 2 đơn · 1 đơn huỷ\/hoàn/)
  assert.match(s, /\*\*Tháng 11\/2026 \(đến hôm nay\): 17\.000\.000đ\*\* · 3 đơn/)
  assert.match(s, /• Ecom: 12\.000\.000đ \(2 đơn\)/)
  assert.equal(s.split('\n').at(-1), '📊 [Mở Sheet Sales](<https://docs.google.com/spreadsheets/d/1Ih-aXvN2nmqQ5LjNBmhQ4BQ4H3MzQ9qS57263yL2Hpk/edit>)')
})

test('lượt chạy: mỗi đơn một tin (không gộp), báo khi đơn đã yên 10 phút; tổng kết chỉ sau 20:00, một lần mỗi ngày', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bd-')), 'bao-don.json')
  const tin = [], tongKetTin = [], ds = [D('A')]
  const chay = (gio, them = [], phut = 30) => baoDon({ token: 'x', ketNoi: async () => [...ds, ...them], gui: async (_, s) => tin.push(s),
    guiTongKet: async (_, s) => tongKetTin.push(s), file, cho: async () => {},
    bayGio: () => new Date(`2026-11-05T${String(gio - 7).padStart(2, '0')}:${String(phut).padStart(2, '0')}:00Z`) })
  assert.equal((await chay(10)).khoi_tao, 1); assert.equal(tin.length, 0)
  const nhieu = Array.from({ length: 12 }, (_, i) => D(`M${i}`))
  assert.deepEqual(await chay(10, nhieu), { moi: 0, cho: 12 }); assert.equal(tin.length, 0)        // vừa thấy → chờ
  assert.equal((await chay(10, nhieu, 39)).moi, 0)                                                   // mới 9 phút
  assert.equal((await chay(10, nhieu, 40)).moi, 12); assert.equal(tin.length, 12); assert.ok(tin.every((t) => t.startsWith('🆕')))
  assert.equal((await chay(19, nhieu)).tong_ket, undefined)
  assert.equal((await chay(20, nhieu)).tong_ket, '2026-11-05'); assert.equal(tongKetTin.length, 1); assert.match(tongKetTin[0], /^📊/)
  assert.equal((await chay(21, nhieu)).tong_ket, undefined); assert.equal(tin.length, 12); assert.equal(tongKetTin.length, 1)   // tổng kết KHÔNG vào kênh báo đơn
})

test('tổng kết vào kênh riêng; kênh đó chặn bot (403/404) → gửi tạm kênh báo đơn + cảnh báo; lỗi khác → ném', async () => {
  const goi = [], log = []
  const gui = (loi) => async (_, kenh, s) => { goi.push(kenh); if (kenh === 'TK' && loi) throw new Error(`gửi Discord ${loi}: x`) }
  await guiTongKetDiscord('x', '📊', { kenh: 'TK', duPhong: 'BD', gui: gui(null), canhBao: (m) => log.push(m) })
  assert.deepEqual(goi, ['TK']); assert.equal(log.length, 0)
  goi.length = 0
  await guiTongKetDiscord('x', '📊', { kenh: 'TK', duPhong: 'BD', gui: gui(403), canhBao: (m) => log.push(m) })
  assert.deepEqual(goi, ['TK', 'BD']); assert.match(log[0], /chặn bot/)
  goi.length = 0
  await assert.rejects(guiTongKetDiscord('x', '📊', { kenh: 'TK', duPhong: 'BD', gui: gui(500), canhBao: () => {} }), /500/)
  assert.deepEqual(goi, ['TK'])
})

test('cùng mã nhưng KHÁC khách (đơn thử chiếm mã của đơn thật, ca 261105-U001 ngày 05/11) → vẫn báo; cùng khách → không báo lại', () => {
  const daBao = new Set(['U1', 'U2', 'U3'])
  const khach = { U1: 'khach thu bot', U2: 'chi a' }               // U3: mã cũ chưa ghi tên khách → coi như đã báo (như trước)
  const r = donCanBao([D('U1', 'sheet', { customer_name: 'Công ty NVC' }), D('U2', 'sheet', { customer_name: ' Chị  A ' }), D('U3')], daBao, khach)
  assert.deepEqual(r.map((d) => d.order_code), ['U1'])
})

test('lượt chạy: nhớ tên khách theo mã; mã bị đơn khác dùng lại thì báo đơn mới', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bd-')), 'bao-don.json')
  const tin = []
  let ds = [D('Z0')], phut = 0
  const chay = () => baoDon({ token: 'x', ketNoi: async () => ds, gui: async (_, s) => tin.push(s), file, cho: async () => {}, bayGio: () => new Date(Date.UTC(2026, 10, 5, 3, phut)) })
  const hai = async () => { await chay(); phut += 10; await chay(); phut += 10 }   // thấy rồi chờ 10 phút
  await chay()                                                       // lần đầu: chỉ ghi nhớ
  ds = [D('Z0'), D('X1', 'app', { customer_name: 'Khách Thử Bot' })]; await hai(); assert.equal(tin.length, 1)
  ds = [D('Z0'), D('X1', 'sheet', { customer_name: 'Công ty NVC', tong_vat: 151821600 })]; await hai()
  assert.equal(tin.length, 2); assert.match(tin[1], /Công ty NVC/)
  await hai(); assert.equal(tin.length, 2)                           // đã báo bản mới → không báo lại
})

test('dòng dở: "? ×0" / "×0" / chưa có SP là dở; đủ thì không', () => {
  assert.ok(donDo({ san_pham: 'WH30A ECO ×1, Vissoft ×100, ? ×0, ? ×0' }))
  assert.ok(donDo({ san_pham: 'WH30A ×0' })); assert.ok(donDo({ san_pham: '' })); assert.ok(donDo({ san_pham: '? ×1' }))
  assert.ok(!donDo({ san_pham: 'WH30A ECO ×1, Muối ×100' })); assert.ok(!donDo({ san_pham: 'Lõi ×10, Bình ×20' }))
  assert.notEqual(kyDon(D('A', 'sheet', { tong_vat: 1 })), kyDon(D('A', 'sheet', { tong_vat: 2 })))
})

test('ca 261110-E001: đang nhập dở thì CHƯA báo; nhập xong + yên 10 phút → báo đủ 230,9tr; dở mãi quá 60 phút → vẫn báo', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bd-')), 'bao-don.json')
  const tin = []
  let ds = [D('Z0')], phut = 0
  const chay = () => baoDon({ token: 'x', ketNoi: async () => ds, gui: async (_, s) => { tin.push(s); return `m${tin.length}` }, sua: async () => assert.fail('không sửa'), file, cho: async () => {}, bayGio: () => new Date(Date.UTC(2026, 10, 10, 7, phut)) })
  await chay()
  const E = (tien, sp, so) => D('261110-E001', 'sheet', { source_tab: 'DON_POE', tong_vat: tien, san_pham: sp, so_dong: so })
  ds = [D('Z0'), E(151600000, 'WH30A ECO ×1, Vissoft ×100, ? ×0, ? ×0', 4)]
  await chay(); phut = 15; assert.equal((await chay()).moi, 0)        // yên 15 phút nhưng còn dòng dở → chờ
  ds = [D('Z0'), E(230920000, 'WH30A ECO ×1, Vissoft ×100, Tủ inox ×1, PALM 2000L ×1, DN810 ×2, Lắp đặt ×1', 6)]
  phut = 16; assert.equal((await chay()).moi, 0)                       // vừa nhập xong → bắt đầu đếm yên
  phut = 26; assert.equal((await chay()).moi, 1); assert.match(tin[0], /230\.920\.000đ/); assert.ok(!tin[0].includes('? ×0'))
  const file2 = join(mkdtempSync(join(tmpdir(), 'bd-')), 'bao-don.json'); const tin2 = []; phut = 0; ds = [D('Z0')]
  const chay2 = () => baoDon({ token: 'x', ketNoi: async () => ds, gui: async (_, s) => tin2.push(s), file: file2, cho: async () => {}, bayGio: () => new Date(Date.UTC(2026, 10, 10, 7, phut)) })
  await chay2(); ds = [D('Z0'), E(5e6, 'Dịch vụ ×1, ? ×0', 2)]; await chay2()
  phut = 59; assert.equal((await chay2()).moi, 0); phut = 60; assert.equal((await chay2()).moi, 1)
})

test('đơn đã báo rồi đổi tiền/SP → sửa đúng tin cũ khi bản mới yên 10 phút, kèm "đã cập nhật"; không đổi thì không sửa; tin bị xoá (404) → thôi theo dõi', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'bd-')), 'bao-don.json')
  const gui = [], sua = []
  let ds = [D('Z0')], phut = 0, loiSua = null
  const chay = () => baoDon({ token: 'x', ketNoi: async () => ds, gui: async (_, s) => { gui.push(s); return '999' },
    sua: async (_, kenh, id, s) => { if (loiSua) throw new Error(loiSua); sua.push([kenh, id, s]) }, kenhBao: 'KB', file, cho: async () => {}, canhBao: () => {},
    bayGio: () => new Date(Date.UTC(2026, 10, 10, 7, phut)) })
  await chay()
  ds = [D('Z0'), D('N1', 'sheet', { tong_vat: 1e6, san_pham: 'A ×1' })]; await chay(); phut = 10; await chay()
  assert.equal(gui.length, 1); assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')).tin.N1.id, '999')
  phut = 30; await chay(); assert.equal(sua.length, 0)                 // không đổi → không sửa
  ds = [D('Z0'), D('N1', 'sheet', { tong_vat: 3e6, san_pham: 'A ×1, B ×2', so_dong: 2 })]
  phut = 31; await chay(); assert.equal(sua.length, 0)                 // vừa đổi → chờ yên
  phut = 41; const r = await chay(); assert.equal(r.sua, 1); assert.equal(gui.length, 1)
  assert.deepEqual(sua[0].slice(0, 2), ['KB', '999']); assert.match(sua[0][2], /3\.000\.000đ[\s\S]*A ×1, B ×2[\s\S]*-# ✏️ đã cập nhật lúc 14:41$/)
  phut = 50; await chay(); assert.equal(sua.length, 1)                 // đã sửa bản này → thôi
  ds = [D('Z0'), D('N1', 'sheet', { tong_vat: 4e6, san_pham: 'A ×1, B ×3', so_dong: 2 })]; loiSua = 'sửa tin Discord 404: Unknown Message'
  phut = 51; await chay(); phut = 61; await chay()
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).tin.N1, undefined)
})

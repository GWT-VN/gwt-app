import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dongViec, trangThai, theViec, theKenh, goiThe, theBaoCao, MAU } from '../chay/api/the-viec.mjs'

const gioVN = (ms) => new Date(ms + 7 * 3600e3).toISOString()
const o = { guild: '1', homNay: '2026-11-20' }

test('dongViec: "dấu nhỏ Tên việc - Người (trạng thái)", tên là link tin gốc, không chi tiết, không tag', () => {
  assert.equal(dongViec({ viec: 'Sửa biên bản nghiệm thu', chi_tiet: 'dài dòng', ai: 'Thanh Hiền', ai_ids: ['1'], tin: '10/5' }, o),
    '🔹 [Sửa biên bản nghiệm thu](https://discord.com/channels/1/10/5) - Thanh Hiền `mới`')
  assert.equal(dongViec({ viec: 'a', ai: 'S', han: '2026-11-18' }, o), '🔻 a - S `hạn 18/11 · trễ 2 ngày`')
  assert.equal(dongViec({ viec: 'a', ai: 'S', han: '2026-11-20' }, o), '🔸 a - S `hôm nay`')
  assert.equal(dongViec({ viec: 'a', ai: 'S', han: '2026-11-22' }, o), '🔹 a - S `hạn 22/11`')
  assert.equal(dongViec({ viec: 'a', ai: 'S', can_xac_nhan: true, han: '2026-11-22' }, o), '❔ a - S `hạn 22/11`')
  assert.equal(dongViec({ viec: 'a', ai: '' , trang_thai: 'dang_lam' }, o), '🔹 a - chưa rõ `mới`')
  assert.equal(dongViec({ viec: 'a', ai: 'S' }, { ...o, loai: 'xong' }), '✓ ~~a~~ - S `xong`')
  assert.ok(dongViec({ viec: 'x'.repeat(200), ai: 'S' }, o).length < 70)
})

test('theViec (tin nhắc): tiêu đề = dòng việc không dấu, link tin gốc, dòng nhỏ #kênh, chân thẻ', () => {
  const e = theViec({ id: 'v1', viec: 'Soát biên bản', ai: 'Tuyết Trang', can_xac_nhan: true, tin: '10/5' }, { ...o, kenh: 'showroom', mau: MAU.xac_nhan, chan: 'x' })
  assert.equal(e.title, 'Soát biên bản - Tuyết Trang')
  assert.equal(e.url, 'https://discord.com/channels/1/10/5')
  assert.equal(e.description, '`cần xác nhận` `chưa có hạn` · #showroom')
  assert.equal(e.footer.text, 'x')
})

test('theKenh: tiêu đề + mỗi việc một dòng + ghi nhớ; không có việc → "Không còn việc mở"', () => {
  const [e] = theKenh({ ...o, k: { id: '10', ten: 'kho' }, mo: [{ viec: 'a', ai: 'S' }], xong: [{ viec: 'b', ai: 'H' }], nho: ['giá 300k'] })
  assert.equal(e.description, '🔹 a - S `mới`\n✓ ~~b~~ - H `xong`\n\n**Ghi nhớ**\ngiá 300k')
  assert.equal(theKenh({ ...o, k: { id: '10', ten: 'kho' } })[0].description, '_Không còn việc mở._')
})

test('goiThe: ≤ 10 thẻ mỗi tin, content chỉ ở tin đầu', () => {
  const p = goiThe(Array.from({ length: 23 }, (_, i) => ({ title: `t${i}` })), 'đầu')
  assert.deepEqual(p.map((x) => x.embeds.length), [10, 10, 3])
  assert.equal(p[0].content, 'đầu'); assert.equal(p[1].content, undefined)
})

test('theBaoCao: một dòng tóm tắt; mỗi kênh có thay đổi một thẻ "#kênh · N việc"; kênh không có gì thì bỏ', () => {
  const rong = { viec_moi: [], viec_doi: [], viec_xong: [], viec_huy: [], nho_moi: [], nho_bo: [], bo_qua: { so: 4, mau: [] } }
  const tin = theBaoCao({ guild: '1', tu: 0, den: 3600e3, soKenh: 17, soTin: 3, chi: 0.004, gioVN, homNay: '2026-11-20', khongMoi: 16, khongDoc: ['#x (Discord 403)'], loiAI: [],
    ketQua: [{ id: '10', ten: 'sales-poe', soTin: 3, quaHan: 1, bao: { ...rong, viec_moi: [{ id: 'v1', ai: 'Sơn', viec: 'giao máy', han: '2026-11-19', tin: '10/5' }],
      viec_xong: [{ id: 'v0', viec: 'gọi khách', ai: 'Hiền' }], nho_moi: [{ noi_dung: 'giá lắp 300k', han: '', tin: '10/6' }] } },
    { id: '20', ten: 'kho', soTin: 4, quaHan: 0, bao: rong }] })
  assert.equal(tin.length, 1)
  assert.match(tin[0].content, /^📋 \*\*Nho đọc 17 kênh\*\* · .* · 3 tin mới · ~\$0\.004\n⚠️ Chưa đọc được: #x \(Discord 403\)$/)
  assert.equal(tin[0].embeds.length, 1)
  const [k] = tin[0].embeds
  assert.equal(k.title, '#sales-poe · 1 việc · 1 xong'); assert.equal(k.color, MAU.qua_han)
  assert.equal(k.description, '🔻 [giao máy](https://discord.com/channels/1/10/5) - Sơn `hạn 19/11 · trễ 1 ngày`\n✓ ~~gọi khách~~ - Hiền `xong`\n\n**Ghi nhớ**\ngiá lắp 300k')
  assert.equal(trangThai({ han: '' }, { homNay: '2026-11-20' }), 'mới')
})

test('giờ hạn trong khung; thẻ nhắc ghi người giao', async () => {
  const { dongViec, theViec } = await import('../chay/api/the-viec.mjs')
  assert.match(dongViec({ viec: 'a', ai: 'S', han: '2026-11-25', gio: '17:00' }, o), /`hạn 25\/11 17h`$/)
  assert.match(dongViec({ viec: 'a', ai: 'S', han: '2026-11-20', gio: '09:30' }, o), /`hôm nay 9h30`$/)
  assert.equal(theViec({ viec: 'a', ai: 'Dún', han: '2026-11-20', gio: '17:00', giao_boi: 'Tuyết Trang' }, { ...o, kenh: 'design' }).description, '`hạn hôm nay 17h` · Tuyết Trang giao · #design')
})

test('theBaoCao: mục Cần check + Đề xuất wiki trong thẻ kênh; ngày giao trong khung', async () => {
  const { theBaoCao } = await import('../chay/api/the-viec.mjs')
  const rong = { viec_moi: [], viec_doi: [], viec_xong: [], viec_huy: [], nho_moi: [], nho_bo: [], can_xem: [], bo_qua: { so: 0, mau: [] } }
  const [tin] = theBaoCao({ guild: '1', tu: 0, den: 1, soKenh: 1, soTin: 2, chi: 0, gioVN, homNay: '2026-11-20', khongMoi: 0, khongDoc: [], loiAI: [],
    ketQua: [{ id: '10', ten: 'showroom', soTin: 2, quaHan: 0, bao: { ...rong, viec_moi: [{ viec: 'Xem biên bản nghiệm thu', ai: 'Thanh Hiền', ngay_giao: '2026-11-20' }],
      can_xem: [{ noi_dung: 'Khách hỏi lịch bảo trì', nguoi: 'Thanh Hiền', tin: '10/7' }], nho_moi: [{ noi_dung: 'Lắp 30A cần van giảm áp', wiki: true, tin: '10/8' }] } }] })
  const e = tin.embeds[0]
  assert.equal(e.title, '#showroom · 1 việc · 1 cần check')
  assert.equal(e.description, '🔹 Xem biên bản nghiệm thu - Thanh Hiền `từ 20/11`\n\n**Cần check**\n👀 Khách hỏi lịch bảo trì - Thanh Hiền · [tin](https://discord.com/channels/1/10/7)\n\n**Đề xuất wiki**\n📚 Lắp 30A cần van giảm áp · [tin](https://discord.com/channels/1/10/8)')
})

test('napTenGoi: tên gọi ngắn từ sổ đội (theo id hoặc tên); một khung "giao → hạn"', async () => {
  const { napTenGoi, dongViec } = await import('../chay/api/the-viec.mjs')
  const { readFileSync } = await import('node:fs')
  const m = napTenGoi(readFileSync(new URL('../agents/doi.md', import.meta.url), 'utf8'))
  assert.equal(m.get('donald nguyen'), 'anh Như'); assert.equal(m.get('1481522492966305882'), 'chị Hiền'); assert.equal(m.get('tuyết trang'), 'chị Trang')
  assert.equal(dongViec({ viec: 'Giải thích hẹn giờ sục xả', ai: 'Donald Nguyen', ngay_giao: '2026-11-17', han: '2026-11-22' }, o), '🔹 Giải thích hẹn giờ sục xả - anh Như `17 → 22/11`')
  assert.equal(dongViec({ viec: 'Lắp bộ 30A', ai: '', ngay_giao: '2026-11-17', han: '2026-11-22', can_xac_nhan: true }, o), '❔ Lắp bộ 30A - chưa rõ `17 → 22/11`')
  assert.equal(dongViec({ viec: 'Gọi khách', ai: 'X', ai_ids: ['1481522492966305882'], ngay_giao: '2026-11-18', han: '2026-11-20', gio: '17:00' }, o), '🔸 Gọi khách - chị Hiền `18/11 → hôm nay 17h`')
  assert.equal(dongViec({ viec: 'Giao máy', ai: 'Sơn', ngay_giao: '2026-10-28', han: '2026-11-18' }, o), '🔻 Giao máy - Sơn `28/10 → 18/11 · trễ 2 ngày`')
  m.clear()
})

test('gộp việc trùng giữa các kênh: hiện ở kênh đầu kèm "cũng ở #…", kênh sau bỏ; khác người / khác hạn thì không gộp', async () => {
  const { theBaoCao, trungViec } = await import('../chay/api/the-viec.mjs')
  assert.ok(trungViec({ viec: 'Khảo sát nhà anh Dũng – Việt Hưng', ai: 'anh Bình', han: '2026-11-22' }, { viec: 'Khảo sát nhà anh Dũng', ai: 'anh Bình', han: '2026-11-22' }))
  assert.ok(!trungViec({ viec: 'Khảo sát nhà anh Dũng', ai: 'anh Bình', han: '2026-11-22' }, { viec: 'Khảo sát nhà anh Dũng', ai: 'anh Linh', han: '2026-11-22' }))
  assert.ok(!trungViec({ viec: 'Thay lõi chị Hường', ai: 'anh Bình', han: '' }, { viec: 'Khảo sát nhà anh Dũng', ai: 'anh Bình', han: '' }))
  const rong = { viec_moi: [], viec_doi: [], viec_xong: [], viec_huy: [], nho_moi: [], nho_bo: [], can_xem: [], bo_qua: { so: 0, mau: [] } }
  const [tin] = theBaoCao({ guild: '1', tu: 0, den: 1, soKenh: 2, soTin: 2, chi: 0, gioVN, homNay: '2026-11-20', khongMoi: 0, khongDoc: [], loiAI: [], ketQua: [
    { id: '10', ten: 'lich-ky-thuat', soTin: 1, quaHan: 0, bao: { ...rong, viec_moi: [{ viec: 'Khảo sát nhà anh Dũng – Việt Hưng', ai: 'anh Bình', han: '2026-11-22' }] } },
    { id: '20', ten: 'anh-nhu', soTin: 1, quaHan: 0, bao: { ...rong, viec_moi: [{ viec: 'Khảo sát nhà anh Dũng', ai: 'anh Bình', han: '2026-11-22' }] } }] })
  assert.equal(tin.embeds.length, 1)
  assert.match(tin.embeds[0].description, /Khảo sát nhà anh Dũng – Việt Hưng - anh Bình `hạn 22\/11` · cũng ở #anh-nhu$/)
})

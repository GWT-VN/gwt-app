// Bộ đệm theo dấu vân tay (admin/kho/bo-dem.mjs) — sự cố egress Supabase 20/11/2026.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { taoBoDem, bocDb, laLoiHanMuc, demLuuLuong, chotLuuLuong } from './bo-dem.mjs'

const dongHo = (t = 0) => ({ now: () => t, toi: (ms) => { t += ms } })

function gia({ dau = 'a' } = {}) {
  const s = { dau, hoi: 0, doc: 0, ghi: 0, du_lieu: [{ id: 1, luc: new Date('2026-11-20T00:00:00Z') }] }
  s.db = {
    dauVanTay: async () => { s.hoi++; return s.dau },
    ton: async () => { s.doc++; return s.du_lieu },
    tim: async (x) => { s.doc++; return [x] },
    ghiDong: async () => { s.ghi++; s.dau = s.dau + '+' },
  }
  return s
}

test('dấu không đổi → dùng bản đệm; dấu đổi → tải lại', async () => {
  const g = gia(), dh = dongHo()
  const bd = taoBoDem({ layDau: g.db.dauVanTay, tuoiDau: 0, bayGio: dh.now })
  const db = bocDb(g.db, bd, { doc: ['ton'], ghi: ['ghiDong'] })
  await db.ton(); await db.ton(); await db.ton()
  assert.equal(g.doc, 1)
  assert.equal(g.hoi, 3)
  g.dau = 'b'                                  // ai đó sửa trên app → dấu đổi
  await db.ton()
  assert.equal(g.doc, 2)
  assert.deepEqual(bd.thongKe(), { hoi_dau: 4, tai: 2, trung: 2 })
})

test('dấu chỉ hỏi lại sau tuoiDau (60 giây) — vòng 20 giây không hỏi mỗi lượt', async () => {
  const g = gia(), dh = dongHo()
  const db = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now }), { doc: ['ton'] })
  for (let i = 0; i < 9; i++) { await db.ton(); dh.toi(20e3) }   // 3 phút
  assert.equal(g.hoi, 3)
  assert.equal(g.doc, 1)
})

test('ghi → bỏ hết bản đệm, lần đọc sau hỏi dấu mới và tải lại ngay (không chờ 60 giây)', async () => {
  const g = gia(), dh = dongHo()
  const bd = taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now })
  const db = bocDb(g.db, bd, { doc: ['ton'], ghi: ['ghiDong'] })
  await db.ton()
  await db.ghiDong()
  await db.ton()
  assert.equal(g.doc, 2)
  assert.equal(g.hoi, 2)
  assert.equal(g.ghi, 1)
})

test('ghi lỗi vẫn bỏ đệm (có thể đã ghi một phần)', async () => {
  const g = gia(), dh = dongHo()
  g.db.ghiDong = async () => { throw new Error('mạng đứt') }
  const db = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now }), { doc: ['ton'], ghi: ['ghiDong'] })
  await db.ton()
  await assert.rejects(db.ghiDong(), /mạng đứt/)
  await db.ton()
  assert.equal(g.doc, 2)
})

test('tham số khác nhau là bản đệm khác nhau; hàm ngoài danh sách gọi thẳng', async () => {
  const g = gia(), dh = dongHo()
  const db = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now }), { doc: ['tim'] })
  assert.deepEqual(await db.tim('x'), ['x'])
  assert.deepEqual(await db.tim('y'), ['y'])
  assert.deepEqual(await db.tim('x'), ['x'])
  assert.equal(g.doc, 2)
  assert.equal(db.dauVanTay, g.db.dauVanTay)
})

test('chưa áp hàm SQL dấu (null) → đệm theo thời gian 10 phút', async () => {
  const g = gia({ dau: null }), dh = dongHo()
  const db = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now }), { doc: ['ton'] })
  for (let i = 0; i < 30; i++) { await db.ton(); dh.toi(20e3) }   // 10 phút
  assert.equal(g.doc, 1)
  await db.ton()
  assert.equal(g.doc, 2)
})

test('dấu không đổi nhưng quá 6 giờ → vẫn tải lại (phòng bảng lọt khỏi dấu)', async () => {
  const g = gia(), dh = dongHo()
  const db = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now }), { doc: ['ton'] })
  await db.ton(); dh.toi(6 * 3600e3 - 1); await db.ton()
  assert.equal(g.doc, 1)
  dh.toi(1); await db.ton()
  assert.equal(g.doc, 2)
})

test('lỗi khi hỏi dấu (402) ném ra ngoài — không coi là "không đổi"', async () => {
  const g = gia(), dh = dongHo()
  g.db.dauVanTay = async () => { throw new Error('Supabase 402: {"code":"exceed_egress_quota"}') }
  const db = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now }), { doc: ['ton'] })
  await assert.rejects(db.ton(), (e) => laLoiHanMuc(e))
  assert.equal(g.doc, 0)
})

test('người gọi sửa mảng trả về không làm hỏng bản đệm', async () => {
  const g = gia(), dh = dongHo()
  const db = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now }), { doc: ['ton'] })
  const a = await db.ton(); a.push({ id: 99 })
  const b = await db.ton(); b[0].id = 7
  assert.deepEqual((await db.ton()).map((x) => x.id), [1])
})

test('lưu đĩa: khởi động lại (vòng theo-doi mỗi giờ) vẫn dùng bản đệm khi dấu không đổi; giữ được Date, Set', async () => {
  const tep = join(mkdtempSync(join(tmpdir(), 'bo-dem-')), 'md.bin')
  const g = gia(), dh = dongHo()
  g.db.ton = async () => { g.doc++; return { ngay: new Date('2026-11-20T01:02:03Z'), ids: new Set(['a', 'b']) } }
  const db1 = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now, tep }), { doc: ['ton'], ghi: ['ghiDong'] })
  await db1.ton()
  assert.ok(existsSync(tep))
  const db2 = bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now, tep }), { doc: ['ton'] })   // tiến trình mới
  const r = await db2.ton()
  assert.equal(g.doc, 1)
  assert.ok(r.ngay instanceof Date && r.ngay.toISOString() === '2026-11-20T01:02:03.000Z')
  assert.ok(r.ids instanceof Set && r.ids.has('b'))
  g.dau = 'z'
  await bocDb(g.db, taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now, tep }), { doc: ['ton'] }).ton()
  assert.equal(g.doc, 2)
  await db1.ghiDong()                          // ghi → xoá tệp đệm
  assert.ok(!existsSync(tep))
})

test('laLoiHanMuc: 402 egress, 429, quota; lỗi thường thì không', () => {
  assert.ok(laLoiHanMuc(new Error('Supabase 402: {"message":"Service for this project is restricted due to the following violations: exceed_egress_quota"}')))
  assert.ok(laLoiHanMuc(new Error('Discord 429')))
  assert.ok(laLoiHanMuc('remaining connection slots are reserved / too many connections'))
  assert.ok(!laLoiHanMuc(new Error('Supabase 400: invalid input syntax')))
  assert.ok(!laLoiHanMuc(new Error('fetch failed')))
})

test('đếm lưu lượng: chốt mỗi giờ, ước MB/ngày', () => {
  chotLuuLuong(0)                              // xoá số đếm của test khác
  demLuuLuong('masterdata', 1024 * 100); demLuuLuong('app', 1024 * 50)
  assert.equal(chotLuuLuong(3600e3, Date.now()), null)
  const r = chotLuuLuong(0, Date.now() + 3600e3)
  assert.deepEqual(r.kb, { masterdata: 100, app: 50 })
  assert.equal(r.tong_kb, 150)
  assert.equal(r.uoc_mb_ngay, 3.5)              // 150 KB/giờ × 24 ≈ 3,5 MB
})

test('4 lệnh đọc song song lúc dấu hết hạn → chỉ hỏi dấu MỘT lần (log Supabase 20/11: 4 lần cùng 1 giây)', async () => {
  const g = gia(), dh = dongHo()
  let cho
  g.db.dauVanTay = () => new Promise((ok) => { g.hoi++; cho = () => ok('a') })
  const bd = taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now })
  const db = bocDb(g.db, bd, { doc: ['ton', 'tim'] })
  const p = Promise.all([db.ton(), db.tim(1), db.tim(2), db.tim(3)])
  await new Promise((ok) => setImmediate(ok)); cho()
  await p
  assert.equal(g.hoi, 1)
  assert.equal(bd.thongKe().hoi_dau, 1)
})

test('ghi trong lúc đang hỏi dấu → câu trả lời cũ không được dùng làm dấu', async () => {
  const g = gia(), dh = dongHo()
  let cho
  g.db.dauVanTay = () => new Promise((ok) => { g.hoi++; const d = g.dau; cho = () => ok(d) })
  const bd = taoBoDem({ layDau: g.db.dauVanTay, bayGio: dh.now })
  const db = bocDb(g.db, bd, { doc: ['ton'], ghi: ['ghiDong'] })
  const p = db.ton()
  await new Promise((ok) => setImmediate(ok))
  await db.ghiDong()                           // dấu trên DB đổi thành 'a+'
  cho(); await p
  assert.equal(bd.dau(), undefined, 'dấu "a" hỏi trước khi ghi không được giữ')
  setImmediate(() => cho?.())
  await db.ton()
  assert.equal(g.hoi, 2)
})

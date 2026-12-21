// Báo ticket mới lên Discord (admin/ticket/tk-bao-moi.mjs) — chị Trang yêu cầu 25/11/2026. Dữ liệu giả, SĐT không có.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chayBaoMoi, tinTicketMoi, tinBaoBu, tenMay } from './tk-bao-moi.mjs'

const TAG = ['111', '222']
const ch = { kenh: 'k', tag: TAG, ngay: 30 }
const tk = (ma, x = {}) => ({ ticket_code: ma, created_at: '2026-11-25T03:00:00Z', loai: 'Rò rỉ nước', state: 'Open', may: 'Máy lọc nước GE CTS20',
  serial: 'F0000DEMO', tinh: 'Hà Nội', khach: 'Khách Demo', cs: 'Hiền', kt: null, theo_doi: null, khan: false, mo_ta: 'Máy chảy nước đáy', discord_msg_id: null, ...x })

/** DB giả: dấu = danh sách mã; trả "ds" khi dấu khác. */
function dbGia(ds) {
  const s = { ds, hoi: 0 }
  s.q = async (_sql, [dau]) => { s.hoi++; const d = s.ds.map((t) => t.ticket_code).join(','); return [{ r: d === dau ? { dau: d } : { dau: d, ds: s.ds } }] }
  return s
}
const hop = () => { const s = { tin: [] }; s.gui = async (n, tag) => { s.tin.push({ n, tag }) }; return s }

test('lần đầu: chỉ ghi nhớ, KHÔNG báo ticket đang có', async () => {
  const db = dbGia([tk('TK-2611-009'), tk('TK-2611-010')]), h = hop()
  const { tt, kq } = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt: null })
  assert.equal(kq.khoi_tao, 2)
  assert.equal(h.tin.length, 0)
  assert.deepEqual(Object.keys(tt.biet).sort(), ['TK-2611-009', 'TK-2611-010'])
})

test('ticket mới tạo trên app → MỘT tin, tag chị Trang + anh Như; lượt sau không báo lại', async () => {
  const db = dbGia([tk('TK-2611-010')]), h = hop()
  let { tt } = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt: null })
  db.ds = [...db.ds, tk('TK-2611-011', { khan: true })]
  let r = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt }); tt = r.tt
  assert.deepEqual(r.kq.bao, ['TK-2611-011'])
  assert.equal(h.tin.length, 1)
  assert.deepEqual(h.tin[0].tag, TAG)
  assert.match(h.tin[0].n, /TK-2611-011/)
  assert.match(h.tin[0].n, /<@111> <@222>/)
  assert.match(h.tin[0].n, /KHẨN/)
  r = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt })
  assert.equal(h.tin.length, 1)
  assert.deepEqual(r.kq.bao, [])
})

test('ticket tạo từ tin Discord (có discord_msg_id) → không báo ở đây (bot ticket đã trả lời ✅ có tag)', async () => {
  const db = dbGia([]), h = hop()
  const { tt } = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt: null })
  db.ds = [tk('TK-2611-012', { discord_msg_id: '999' })]
  const r = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt })
  assert.equal(h.tin.length, 0)
  assert.deepEqual(r.kq.bo_qua_discord, ['TK-2611-012'])
})

test('nhận ticket mới bằng MÃ, kể cả ngày tạo chọn lùi (created_at cũ)', async () => {
  const db = dbGia([tk('TK-2611-010')]), h = hop()
  const { tt } = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt: null })
  db.ds = [tk('TK-2611-013', { created_at: '2026-11-01T00:00:00Z' }), ...db.ds]
  const r = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt })
  assert.deepEqual(r.kq.bao, ['TK-2611-013'])
})

test('gửi Discord hỏng → giữ dấu cũ, lượt sau gửi nốt, không gửi trùng tin đã gửi', async () => {
  const db = dbGia([]), h = hop()
  let { tt } = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt: null })
  db.ds = [tk('TK-2611-014'), tk('TK-2611-015')]
  let lan = 0
  const guiHong = async (n, tag) => { if (++lan === 2) throw new Error('gửi Discord 500'); h.tin.push({ n, tag }) }
  let r = await chayBaoMoi({ q: db.q, gui: guiHong, ch, tt }); tt = r.tt
  assert.deepEqual(r.kq.bao, ['TK-2611-014'])
  assert.match(r.kq.loi, /500/)
  r = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt })
  assert.deepEqual(r.kq.bao, ['TK-2611-015'])
  assert.deepEqual(h.tin.map((x) => x.n.match(/TK-\d+-\d+/)[0]), ['TK-2611-014', 'TK-2611-015'])
})

test('dấu không đổi → không tải danh sách, không gửi', async () => {
  const db = dbGia([tk('TK-2611-010')]), h = hop()
  const { tt } = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt: null })
  const r = await chayBaoMoi({ q: db.q, gui: h.gui, ch, tt })
  assert.equal(r.tt, tt)
  assert.equal(h.tin.length, 0)
})

test('nội dung tin: gọn tên máy, có link app, không có SĐT; tin báo bù gộp một tin', () => {
  assert.equal(tenMay('Máy lọc nước GE CTD50'), 'CTD50')
  const s = tinTicketMoi(tk('TK-2611-016', { kt: 'Thợ Demo' }), TAG)
  assert.match(s, /customer-support-three-puce\.vercel\.app\/ticket\/TK-2611-016/)
  assert.match(s, /Máy: CTS20 · Hà Nội · Loại: Rò rỉ nước/)
  assert.match(s, /CS: Hiền · Kỹ thuật: Thợ Demo/)
  const b = tinBaoBu([tk('TK-2611-003'), tk('TK-2611-004', { state: 'Done' })], '2026-11-16', TAG)
  assert.match(b, /Báo bù \*\*2 ticket\*\* tạo trên app từ 16\/11/)
  assert.match(b, /Đã xong/)
  assert.equal((b.match(/<@111>/g) ?? []).length, 1)
})

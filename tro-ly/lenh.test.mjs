// node --test tro-ly/lenh.test.mjs : dựng cờ claude -p + đọc stream-json (fixture đo thật ở plan Task 0).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { thamSoClaude, taoDocLuong, ketThucLuong, chuHienThi, cauHoiCoNguCanh, MODEL } from './lenh.mjs'

const O = { sessionId: '11111111-1111-4111-8111-111111111111', mcpPath: '/r/mcp.json', settingsPath: '/s.json', huongDanPath: '/h.md' }
const L = (o) => JSON.stringify(o)
const FX = (f) => new URL(`./fixtures/${f}`, import.meta.url)
const docFixture = (f) => { const d = taoDocLuong(); for (const dong of readFileSync(FX(f), 'utf8').split('\n').filter(Boolean)) d.dong(dong); return d.trangThai() }
const chuDelta = (text) => L({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })

test('hội thoại mới → --session-id, cũ → --resume; khoá cờ an toàn; câu hỏi KHÔNG nằm trong argv', () => {
  const moi = thamSoClaude({ ...O, moi: true }), cu = thamSoClaude({ ...O, moi: false })
  assert.deepEqual(moi.slice(0, 3), ['-p', '--session-id', O.sessionId]); assert.deepEqual(cu.slice(0, 3), ['-p', '--resume', O.sessionId])
  for (const co of ['--strict-mcp-config', '--disable-slash-commands', '--include-partial-messages', '--verbose']) assert.ok(moi.includes(co), co)
  const v = (k) => moi[moi.indexOf(k) + 1]
  assert.equal(v('--model'), MODEL); assert.equal(v('--output-format'), 'stream-json'); assert.equal(v('--tools'), 'WebSearch')
  assert.equal(v('--setting-sources'), 'project'); assert.equal(v('--permission-mode'), 'dontAsk')
  assert.equal(v('--append-system-prompt-file'), O.huongDanPath); assert.equal(v('--mcp-config'), O.mcpPath); assert.equal(v('--settings'), O.settingsPath)
  assert.equal(moi.length, 23) // không có phần tử thừa (vd câu hỏi lọt vào argv)
})
test('đọc luồng: gom text_delta, lấy session_id; result success → chữ cuối', () => {
  const d = taoDocLuong()
  d.dong(L({ type: 'system', subtype: 'init', session_id: 'S1' })); d.dong(chuDelta('Chào ')); d.dong(chuDelta('bạn'))
  assert.equal(chuHienThi(d.trangThai()), 'Chào bạn')
  d.dong(L({ type: 'result', subtype: 'success', is_error: false, result: 'Chào bạn!', session_id: 'S1' }))
  const st = d.trangThai()
  assert.equal(st.sessionId, 'S1'); assert.equal(st.xong, true); assert.equal(st.loi, null); assert.equal(chuHienThi(st), 'Chào bạn!')
})
test('dòng hỏng / sự kiện lạ không làm vỡ; lượt mới sau khi gọi công cụ tách đoạn', () => {
  const d = taoDocLuong()
  d.dong('không phải json'); d.dong(L({ type: 'rate_limit_event', x: 1 })); d.dong('null')
  d.dong(L({ type: 'stream_event', event: { type: 'message_start' } })); d.dong(chuDelta('Để mình tra.'))
  d.dong(L({ type: 'stream_event', event: { type: 'message_start' } })); d.dong(chuDelta('Kết quả: 3 đơn.'))
  assert.equal(chuHienThi(d.trangThai()), 'Để mình tra.\n\nKết quả: 3 đơn.')
})
test('result lỗi: nhận ra hết hạn mức (+ giờ mở lại) và mất phiên', () => {
  const a = taoDocLuong(); a.dong(L({ type: 'result', subtype: 'error_during_execution', is_error: true, result: "You've hit your usage limit · resets 3pm" }))
  assert.equal(a.trangThai().hetHanMuc, true); assert.equal(a.trangThai().moLai, '3pm')
  // Dạng THẬT đo ở Task 0: result lỗi mất phiên KHÔNG có khoá `result`, lỗi nằm trong `errors[]`.
  const b = taoDocLuong(); b.dong(L({ type: 'result', subtype: 'error_during_execution', is_error: true, errors: ['No conversation found with session ID: x'] }))
  assert.equal(b.trangThai().matPhien, true); assert.equal(b.trangThai().hetHanMuc, false); assert.match(b.trangThai().loi, /No conversation found/)
})
test('luồng hết mà không có result: lỗi lấy từ stderr + mã thoát; đã xong thì stderr không đè', () => {
  const st = ketThucLuong(taoDocLuong().trangThai(), { code: 1, loi: 'Error: No conversation found with session ID: abc\n' })
  assert.equal(st.matPhien, true); assert.match(st.loi, /No conversation/)
  assert.match(ketThucLuong(taoDocLuong().trangThai(), { code: 137, loi: '' }).loi, /mã 137/)
  const xong = taoDocLuong(); xong.dong(L({ type: 'result', subtype: 'success', is_error: false, result: 'ok' }))
  assert.equal(ketThucLuong(xong.trangThai(), { code: 0, loi: 'cảnh báo vặt' }).loi, null)
})
test('fixture thật (Task 0): lượt 1 trả lời, lượt resume nhớ ngữ cảnh', { skip: !existsSync(FX('stream-mau-resume.jsonl')) }, () => {
  const a = docFixture('stream-mau.jsonl'), b = docFixture('stream-mau-resume.jsonl')
  for (const st of [a, b]) { assert.equal(st.xong, true); assert.equal(st.loi, null); assert.ok(st.sessionId) }
  assert.match(chuHienThi(a), /42/); assert.match(chuHienThi(b), /17|25|cộng/)
})
test('fixture thật (Task 0): --resume phiên không tồn tại → nhận ra mất phiên', { skip: !existsSync(FX('stream-mat-phien.err')) }, () => {
  const st = ketThucLuong(docFixture('stream-mat-phien.jsonl'), { code: 1, loi: readFileSync(FX('stream-mat-phien.err'), 'utf8') })
  assert.equal(st.matPhien, true, st.loi)
})
test('câu hỏi kèm ngữ cảnh người hỏi (tên, email, giờ VN) ở dòng đầu; câu hỏi giữ nguyên văn', () => {
  const t = cauHoiCoNguCanh({ question: '-- doanh số tháng 9?', full_name: 'Nhân Viên A', staff_email: 'a@gwt.vn' }, Date.UTC(2026, 9, 7, 3, 0))
  assert.equal(t.split('\n')[0], '[Người hỏi: Nhân Viên A <a@gwt.vn> · 10:00 07/10/2026]'); assert.ok(t.endsWith('\n-- doanh số tháng 9?'))
})

// node --test tro-ly/lenh.test.mjs : dựng cờ claude -p + đọc stream-json (fixture đo thật ở plan Task 0).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { thamSoClaude, taoDocLuong, ketThucLuong, chuHienThi, cauHoiCoNguCanh, MODEL } from './lenh.mjs'

const O = { sessionId: '11111111-1111-4111-8111-111111111111', mcpPath: '/r/mcp.json', settingsPath: '/s.json', huongDanPath: '/h.md' }
const L = (o) => JSON.stringify(o)
const FX = (f) => new URL(`./fixtures/${f}`, import.meta.url)
const docFixture = (f) => { const d = taoDocLuong(); for (const dong of readFileSync(FX(f), 'utf8').split('\n').filter(Boolean)) d.dong(dong); return d.trangThai() }
const SE = (event) => L({ type: 'stream_event', event })
const chuDelta = (text) => SE({ type: 'content_block_delta', delta: { type: 'text_delta', text } })
// Luồng THẬT (đo Task 0, xem fixtures/): mỗi tin nhắn trợ lý = message_start → khối chữ (content_block_start text → text_delta… → stop)
// → [khối công cụ] → message_stop; kết quả công cụ về là sự kiện `user`; tin kế tiếp lại message_start. text_delta của tin CUỐI vẫn đi
// qua luồng, còn `result.result` chỉ là chữ của tin CUỐI.
const khoiChu = (index, ...doan) => [SE({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } }), ...doan.map(chuDelta), SE({ type: 'content_block_stop', index })]
const khoiCongCu = (index, name) => [SE({ type: 'content_block_start', index, content_block: { type: 'tool_use', id: 'toolu_1', name, input: {} } }),
  SE({ type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: '{"tu_thang":"09/2026"}' } }), SE({ type: 'content_block_stop', index })]
const tinNhan = (...khoi) => [SE({ type: 'message_start', message: { role: 'assistant', content: [] } }), ...khoi.flat(), SE({ type: 'message_stop' })]
const ketQuaCongCu = L({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: 'ok' }] } })
const docDong = (dong) => { const d = taoDocLuong(); for (const l of dong) d.dong(l); return d }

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
test('đọc luồng: gom text_delta, lấy session_id; result success KHÔNG đổi chữ người dùng đã thấy', () => {
  const d = taoDocLuong()
  d.dong(L({ type: 'system', subtype: 'init', session_id: 'S1' })); d.dong(chuDelta('Chào ')); d.dong(chuDelta('bạn!'))
  assert.equal(chuHienThi(d.trangThai()), 'Chào bạn!')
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
// Vá review cuối (I1): chữ lưu cuối từng là `result.result` = chỉ tin CUỐI → bảng đã stream ra màn hình biến mất khi xong / tải lại.
test('chữ → gọi công cụ → chữ: xong giữ CẢ HAI khối, cách nhau dòng trống, giống hệt chữ đã stream (result chỉ là tin cuối)', () => {
  const bang = '| Tháng | Đơn |\n|---|---|\n| 09/2026 | 34 |'
  const d = docDong([L({ type: 'system', subtype: 'init', session_id: 'S1' }),
    ...tinNhan(khoiChu(0, bang, '\n\nMình xuất thêm ', 'file Excel.'), khoiCongCu(1, 'mcp__troly__xuat_don_hang')),
    ketQuaCongCu, L({ type: 'system', subtype: 'status', status: 'requesting' }),
    ...tinNhan(khoiChu(0, 'Đã tạo file — ', 'bấm Tải về bên dưới.'))])
  const dangChay = chuHienThi(d.trangThai())
  assert.equal(dangChay, `${bang}\n\nMình xuất thêm file Excel.\n\nĐã tạo file — bấm Tải về bên dưới.`)
  d.dong(L({ type: 'result', subtype: 'success', is_error: false, result: 'Đã tạo file — bấm Tải về bên dưới.', session_id: 'S1' }))
  assert.equal(d.trangThai().xong, true); assert.equal(d.trangThai().loi, null)
  assert.equal(chuHienThi(d.trangThai()), dangChay, 'xong không được đổi chữ người dùng đã thấy lúc stream')
})
test('hai khối chữ trong CÙNG một tin nhắn (chữ → công cụ → chữ, không có message_start giữa) vẫn cách nhau dòng trống', () => {
  const d = docDong(tinNhan(khoiChu(0, 'Để mình tra.'), khoiCongCu(1, 'WebSearch'), khoiChu(2, 'Kết quả: 3 đơn.')))
  assert.equal(chuHienThi(d.trangThai()), 'Để mình tra.\n\nKết quả: 3 đơn.')
  d.dong(L({ type: 'result', subtype: 'success', is_error: false, result: 'Kết quả: 3 đơn.' }))
  assert.equal(chuHienThi(d.trangThai()), 'Để mình tra.\n\nKết quả: 3 đơn.')
})
test('claude rơi sang chế độ KHÔNG stream giữa lượt: tin cuối không về qua text_delta → xong lấy bản đủ trong result, không lưu cụt', () => {
  // Claude Code tự rơi sang gọi không stream khi luồng lỗi/treo ("Error streaming, falling back to non-streaming mode"): tin đó chỉ về
  // dưới dạng sự kiện `assistant` trọn vẹn, KHÔNG có text_delta — mà `result.result` vẫn là chữ đủ của tin cuối (review cuối, vòng sửa).
  const tinKhongStream = (text) => L({ type: 'assistant', message: { id: 'msg_2', role: 'assistant', content: [{ type: 'text', text }] } })
  const xong = (text) => L({ type: 'result', subtype: 'success', is_error: false, result: text })
  // (B) tin cuối CHỈ về qua đường không stream, sau lần gọi công cụ → nối sau khối đã stream
  const b = docDong([...tinNhan(khoiChu(0, 'Để mình tra.'), khoiCongCu(1, 'mcp__troly__bao_cao_ban_hang')), ketQuaCongCu,
    tinKhongStream('Tháng 9 có 34 đơn.'), xong('Tháng 9 có 34 đơn.')])
  assert.equal(chuHienThi(b.trangThai()), 'Để mình tra.\n\nTháng 9 có 34 đơn.')
  // (A) tin cuối stream DỞ rồi rơi sang không stream → thay đoạn dở bằng bản đủ, giữ các khối trước
  const a = docDong([...tinNhan(khoiChu(0, 'Để mình tra.'), khoiCongCu(1, 'mcp__troly__bao_cao_ban_hang')), ketQuaCongCu,
    SE({ type: 'message_start', message: { role: 'assistant', content: [] } }),
    SE({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }), chuDelta('Tháng 9 có 3'),
    tinKhongStream('Tháng 9 có 34 đơn.'), xong('Tháng 9 có 34 đơn.')])
  assert.equal(chuHienThi(a.trangThai()), 'Để mình tra.\n\nTháng 9 có 34 đơn.')
})
test('không có text_delta nào → xong rơi về result.result; lỗi thì không lấy chữ lỗi làm câu trả lời', () => {
  const ok = docDong([L({ type: 'result', subtype: 'success', is_error: false, result: 'Tháng 9 có 34 đơn.' })]).trangThai()
  assert.equal(chuHienThi(ok), 'Tháng 9 có 34 đơn.')
  const loi = docDong([L({ type: 'result', subtype: 'error_during_execution', is_error: true, result: "You've hit your usage limit · resets 3pm" })]).trangThai()
  assert.equal(chuHienThi(loi), '')
})
test('result lỗi sau khi đã stream: vẫn giữ chữ đã stream (đường lỗi không tệ đi)', () => {
  const st = docDong([...tinNhan(khoiChu(0, 'Đang tra…'), khoiCongCu(1, 'mcp__troly__tra_don')), ketQuaCongCu,
    ...tinNhan(khoiChu(0, 'Số liệu tháng 9:')),
    L({ type: 'result', subtype: 'error_during_execution', is_error: true, result: "You've hit your usage limit · resets 3pm" })]).trangThai()
  assert.equal(st.hetHanMuc, true); assert.equal(chuHienThi(st), 'Đang tra…\n\nSố liệu tháng 9:')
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
  // Luồng thật: chữ tin cuối VỪA đi qua text_delta VỪA nằm trong result → chữ hiển thị = đúng chữ đã stream, từng ký tự.
  assert.equal(chuHienThi(a), a.chuCuoi); assert.equal(chuHienThi(b), b.chuCuoi)
})
test('fixture thật (Task 0): --resume phiên không tồn tại → nhận ra mất phiên', { skip: !existsSync(FX('stream-mat-phien.err')) }, () => {
  const st = ketThucLuong(docFixture('stream-mat-phien.jsonl'), { code: 1, loi: readFileSync(FX('stream-mat-phien.err'), 'utf8') })
  assert.equal(st.matPhien, true, st.loi)
})
test('câu hỏi kèm ngữ cảnh người hỏi (tên, email, giờ VN) ở dòng đầu; câu hỏi giữ nguyên văn', () => {
  const t = cauHoiCoNguCanh({ question: '-- doanh số tháng 9?', full_name: 'Nhân Viên A', staff_email: 'a@gwt.vn' }, Date.UTC(2026, 9, 7, 3, 0))
  assert.equal(t.split('\n')[0], '[Người hỏi: Nhân Viên A <a@gwt.vn> · 10:00 07/10/2026]'); assert.ok(t.endsWith('\n-- doanh số tháng 9?'))
})

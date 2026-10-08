// node --test tro-ly/worker.test.mjs : vòng nhận việc của trợ lý — DB giả + claude giả (không mạng). Vài test cuối spawn THẬT
// nhưng PATH luôn là thư mục rỗng/giả (spawn tra lệnh theo PATH của tiến trình con) nên không bao giờ chạy claude thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { taoWorker, chayClaudeThat } from './worker.mjs'

const L = (o) => JSON.stringify(o)
const KQ = (o) => L({ type: 'result', ...o })
// Luồng THẬT (fixtures/stream-mau.jsonl): chữ của tin cuối VỪA đi qua text_delta VỪA nằm trong result.result.
const XONG = [L({ type: 'system', subtype: 'init', session_id: 'S' }),
  L({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Tháng 9 có 34 đơn.' } } }),
  KQ({ subtype: 'success', is_error: false, result: 'Tháng 9 có 34 đơn.', session_id: 'S' })]
const viec = (o = {}) => ({ reply_id: 'D1', conversation_id: 'C1', staff_email: 'a@gwt.vn', full_name: 'A', roles: ['work_user'],
  question: '-- tháng 9 bao nhiêu đơn?', claude_session_id: null, ...o })
// claude giả: phát các dòng `dong`; chan = treo tới khi bị dừng; truoc(ban) chạy trước khi phát (vd ghi file vào thư mục RA).
const lanGia = (dong, { chan = false, truoc } = {}) => (ban) => {
  let mo = null
  return {
    dong: (async function* () { if (truoc) truoc(ban); if (chan) { await new Promise((ok) => { mo = ok }); return } yield* dong })(),
    dung: () => { ban.daDung = true; mo?.() },
    xong: Promise.resolve({ code: 0, loi: '' }),
  }
}
function dung({ viecs = [viec()], chayClaude = lanGia(XONG), db: dbThem = {}, tuyChon = {} } = {}) {
  const goi = { ghi: [], phien: [], tep: [], nhan: [], chay: [], thuTu: [], goKet: [] } // goKet = số phút của MỖI lần gọi releaseStuck
  const db = {
    claimJobs: async (n) => { goi.thuTu.push('claim'); goi.nhan.push(n); return viecs.splice(0, n) },
    writeReply: async (...a) => { goi.ghi.push(a); return true },
    setSession: async (...a) => { goi.phien.push(a) },
    attachFile: async (...a) => { goi.tep.push(a); return 'F1' },
    heartbeat: async () => { goi.thuTu.push('heartbeat') },
    releaseStuck: async (phut) => { goi.thuTu.push('release'); goi.phutGo = phut; goi.goKet.push(phut); return 0 },
    ...dbThem,
  }
  const chay = (o) => {
    const ban = { ...o, mcp: JSON.parse(readFileSync(o.args[o.args.indexOf('--mcp-config') + 1], 'utf8')) }
    goi.chay.push(ban)
    return chayClaude(ban)
  }
  const goc = mkdtempSync(join(tmpdir(), 'tl-')); mkdirSync(join(goc, 'phien'))
  const w = taoWorker({ db, chayClaude: chay, toiDa: 2, hanMs: 50, ghiMoiMs: 0, nghiHanMucMs: 60_000, taoUuid: () => 'UUID-MOI',
    thuMuc: { phien: join(goc, 'phien'), mcp: '/x/tro-ly/mcp.mjs', settings: '/x/settings.json', huongDan: '/x/huong-dan.md' }, ...tuyChon })
  return { w, goi }
}

test('hội thoại mới: tạo phiên (--session-id + setSession), câu hỏi qua STDIN, quyền tài chính theo vai, ghi xong chữ cuối', async () => {
  const { w, goi } = dung()
  await w.xuLy(viec())
  const c = goi.chay[0]
  assert.deepEqual(goi.phien, [['C1', 'UUID-MOI']]); assert.deepEqual(c.args.slice(1, 3), ['--session-id', 'UUID-MOI'])
  assert.ok(!c.args.some((a) => a.includes('tháng 9')), 'câu hỏi không nằm trong argv'); assert.ok(c.stdin.endsWith('-- tháng 9 bao nhiêu đơn?'))
  assert.equal(c.mcp.mcpServers.troly.env.TRO_LY_TAI_CHINH, '0'); assert.deepEqual(c.mcp.mcpServers.troly.args, ['/x/tro-ly/mcp.mjs'])
  // Đo 2026-10-08: Homebrew tự nâng node, xoá thư mục Cellar cũ → process.execPath của worker đang chạy trỏ vào file đã mất,
  // MCP troly không bật được (ENOENT posix_spawn). Lệnh phải là 'node' tìm qua PATH lúc chạy, không phải đường dẫn tuyệt đối.
  assert.equal(c.mcp.mcpServers.troly.command, 'node')
  assert.ok(c.cwd.endsWith('phien'))
  assert.deepEqual(goi.ghi.at(-1), ['D1', 'Tháng 9 có 34 đơn.', 'done', null])
})
test('hội thoại cũ → --resume đúng phiên; người có vai tai_chinh → TRO_LY_TAI_CHINH=1', async () => {
  const { w, goi } = dung()
  await w.xuLy(viec({ claude_session_id: 'S-CU', roles: ['work_user', 'tai_chinh'] }))
  assert.deepEqual(goi.chay[0].args.slice(1, 3), ['--resume', 'S-CU']); assert.equal(goi.phien.length, 0)
  assert.equal(goi.chay[0].mcp.mcpServers.troly.env.TRO_LY_TAI_CHINH, '1')
})
test('cờ quyền theo vai của người hỏi (spec ERP 2026-10-08 §4): không vai → cả ba "0"; wiki_reader → TRO_LY_WIKI; work_user → TRO_LY_SHOPEE', async () => {
  const co = async (roles) => {
    const { w, goi } = dung(); await w.xuLy(viec({ roles }))
    const e = goi.chay[0].mcp.mcpServers.troly.env
    return [e.TRO_LY_TAI_CHINH, e.TRO_LY_WIKI, e.TRO_LY_SHOPEE]
  }
  assert.deepEqual(await co([]), ['0', '0', '0'])
  assert.deepEqual(await co(null), ['0', '0', '0']) // staff.roles NULL từ DB
  assert.deepEqual(await co(['wiki_reader']), ['0', '1', '0'])
  assert.deepEqual(await co(['work_user', 'tai_chinh']), ['1', '0', '1'])
})
test('chữ ghi dần (status answering) trước khi ghi xong', async () => {
  const { w, goi } = dung()
  await w.xuLy(viec())
  assert.deepEqual(goi.ghi[0], ['D1', 'Tháng 9 có 34 đơn.', 'answering', null])
  assert.deepEqual(goi.ghi.map((g) => g[2]), ['answering', 'done'])
})
test('quá hạn giờ (3 phút; ở test 50ms) → dừng claude, ghi error "Quá thời gian"', async () => {
  const { w, goi } = dung({ chayClaude: lanGia([], { chan: true }) })
  await w.xuLy(viec())
  assert.equal(goi.chay[0].daDung, true); const g = goi.ghi.at(-1); assert.equal(g[2], 'error'); assert.match(g[3], /Quá thời gian/)
})
test('hết hạn mức gói → error có giờ mở lại + tạm ngừng nhận việc', async () => {
  const { w, goi } = dung({ chayClaude: lanGia([KQ({ subtype: 'error_during_execution', is_error: true, result: "You've hit your usage limit · resets 3pm" })]) })
  await w.xuLy(viec())
  assert.match(goi.ghi.at(-1)[3], /hết lượt/); assert.match(goi.ghi.at(-1)[3], /3pm/)
  await w.buocVong(); assert.equal(goi.nhan.length, 0, 'đang nghỉ hạn mức → không nhận việc')
})
test('mất phiên khi --resume → chạy lại 1 lần với phiên mới, báo "bắt đầu lại ngữ cảnh"', async () => {
  let lan = 0
  const matPhien = [KQ({ subtype: 'error_during_execution', is_error: true, result: 'No conversation found with session ID: S-CU' })]
  const { w, goi } = dung({ chayClaude: (ban) => lanGia(++lan === 1 ? matPhien : XONG)(ban) })
  await w.xuLy(viec({ claude_session_id: 'S-CU' }))
  assert.equal(lan, 2); assert.deepEqual(goi.chay[1].args.slice(1, 3), ['--session-id', 'UUID-MOI'])
  assert.deepEqual(goi.phien, [['C1', 'UUID-MOI']])
  assert.match(goi.ghi.at(-1)[1], /bắt đầu lại ngữ cảnh/); assert.equal(goi.ghi.at(-1)[2], 'done')
})
test('file .xlsx trong thư mục RA → gắn vào câu trả lời; file .json đi kèm bỏ qua', async () => {
  const truoc = (b) => { const ra = b.mcp.mcpServers.troly.env.TRO_LY_RA
    writeFileSync(join(ra, 'don-hang-2026-09-2026-09-ab12.xlsx'), 'PK'); writeFileSync(join(ra, 'don-hang-2026-09-2026-09-ab12.json'), '{}') }
  const { w, goi } = dung({ chayClaude: lanGia(XONG, { truoc }) })
  await w.xuLy(viec())
  assert.equal(goi.tep.length, 1)
  assert.deepEqual(goi.tep[0].slice(0, 3), ['D1', 'don-hang-2026-09-2026-09-ab12.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
  assert.equal(String(goi.tep[0][3]), 'PK')
})
test('gắn file lỗi (vd quá 5 MB) → câu trả lời vẫn xong, kèm ghi chú', async () => {
  const truoc = (b) => writeFileSync(join(b.mcp.mcpServers.troly.env.TRO_LY_RA, 'to.xlsx'), 'PK')
  const { w, goi } = dung({ chayClaude: lanGia(XONG, { truoc }), db: { attachFile: async () => { throw new Error('value too long') } } })
  await w.xuLy(viec())
  const g = goi.ghi.at(-1); assert.equal(g[2], 'done'); assert.match(g[1], /Không gắn được file to\.xlsx/)
})
test('khởi động: gỡ câu kẹt TRƯỚC khi nhận việc; mỗi vòng chỉ nhận đủ chỗ trống (tối đa 2)', async () => {
  const { w, goi } = dung({ chayClaude: lanGia([], { chan: true }),
    viecs: [viec({ reply_id: 'D1', conversation_id: 'C1' }), viec({ reply_id: 'D2', conversation_id: 'C2' }), viec({ reply_id: 'D3', conversation_id: 'C3' })] })
  await w.batDau({ lap: false })
  assert.deepEqual(goi.thuTu, ['release', 'heartbeat', 'claim']); assert.deepEqual(goi.nhan, [2]); assert.equal(w.dangChay(), 2)
  assert.equal(goi.phutGo, 0, 'một tiến trình duy nhất → mọi câu answering lúc khởi động đều mồ côi, gỡ hết (KeepAlive khởi động lại sau vài giây)')
  await w.buocVong(); assert.deepEqual(goi.nhan, [2], 'đầy chỗ → không gọi claimJobs')
})

// ── Vá sau review Task 6: lỗi giữa luồng · ghi dần có giới hạn · spawn hỏng · EPIPE ──
const dongChu = (text) => L({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
const thuMucTam = (tien) => mkdtempSync(join(tmpdir(), tien))

test('lỗi giữa luồng (ghi dần ném lỗi) → dừng claude ngay, không để chạy mồ côi; câu trả lời kết thúc error', async () => {
  const ghi = []
  // claude giả: phát một đoạn chữ rồi treo như đang chạy tiếp (không tự kết thúc — chỉ dung() mới thả).
  const treoSauMotDoan = (ban) => { let mo = null
    return { dong: (async function* () { yield XONG[1]; await new Promise((ok) => { mo = ok }) })(),
      dung: () => { ban.daDung = true; mo?.() }, xong: Promise.resolve({ code: 0, loi: '' }) } }
  const { w, goi } = dung({ chayClaude: treoSauMotDoan,
    db: { writeReply: async (...a) => { ghi.push(a); if (a[2] === 'answering') throw new Error('mất kết nối DB'); return true } } })
  await w.xuLy(viec())
  assert.equal(goi.chay[0].daDung, true, 'claude phải bị dừng, không chạy không giới hạn')
  assert.deepEqual(ghi.at(-1), ['D1', '', 'error', 'Lỗi máy chủ trợ lý: mất kết nối DB'])
})
test('ghi dần ≤ 1 lần/giây: nhiều đoạn chữ trong cùng 1 giây chỉ ghi 1 lần; qua 1 giây mới ghi tiếp', async () => {
  let t = 1_000_000 // đồng hồ giả: chỉ tiến khi luồng giả cho tiến
  const ghi = []
  const chayClaude = (ban) => ({
    dong: (async function* () {
      yield dongChu('Một')                 // +0 ms    → ghi (lần đầu)
      t += 300; yield dongChu(' hai')      // +300 ms  → bỏ qua
      t += 300; yield dongChu(' ba')       // +600 ms  → bỏ qua
      t += 500; yield dongChu(' bốn')      // +1100 ms → ghi lần 2 (đã qua 1 giây kể từ lần ghi đầu)
      t += 100; yield dongChu(' năm.')     // +1200 ms → bỏ qua (mới 100 ms sau lần ghi 2)
      yield KQ({ subtype: 'success', is_error: false, result: 'Một hai ba bốn năm.', session_id: 'S' }) // luồng thật: result = đúng chữ đã stream
    })(), dung: () => { ban.daDung = true }, xong: Promise.resolve({ code: 0, loi: '' }) })
  const { w } = dung({ chayClaude, tuyChon: { now: () => t, ghiMoiMs: 1000, hanMs: 5000 },
    db: { writeReply: async (id, chu, trangThai) => { ghi.push([t - 1_000_000, chu, trangThai]); return true } } })
  await w.xuLy(viec())
  assert.deepEqual(ghi, [[0, 'Một', 'answering'], [1100, 'Một hai ba bốn', 'answering'], [1200, 'Một hai ba bốn năm.', 'done']])
})
// ── Vá review cuối (I1): chữ lưu cuối = MỌI khối chữ đã stream (người dùng đã thấy chúng), không phải result.result (= chỉ tin CUỐI) ──
const SE = (event) => L({ type: 'stream_event', event })
const tinMoi = () => SE({ type: 'message_start', message: { role: 'assistant', content: [] } })
const hetTin = () => SE({ type: 'message_stop' })
const khoiChu = (index, ...doan) => [SE({ type: 'content_block_start', index, content_block: { type: 'text', text: '' } }), ...doan.map(dongChu), SE({ type: 'content_block_stop', index })]
const khoiCongCu = (index, name) => [SE({ type: 'content_block_start', index, content_block: { type: 'tool_use', id: 'toolu_1', name, input: {} } }),
  SE({ type: 'content_block_delta', index, delta: { type: 'input_json_delta', partial_json: '{"tu_thang":"09/2026"}' } }), SE({ type: 'content_block_stop', index })]
const ketQuaCongCu = L({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: 'ok' }] } })
const BANG = '| Tháng | Đơn |\n|---|---|\n| 09/2026 | 34 |'

test('chữ → gọi công cụ → chữ: ghi dần luôn là tiền tố của chữ xong (không giật lại), chữ xong giữ CẢ HAI khối (result chỉ là tin cuối)', async () => {
  const dong = [L({ type: 'system', subtype: 'init', session_id: 'S' }),
    tinMoi(), ...khoiChu(0, BANG, '\n\nMình xuất thêm ', 'file Excel.'), ...khoiCongCu(1, 'mcp__troly__xuat_don_hang'), hetTin(),
    ketQuaCongCu, L({ type: 'system', subtype: 'status', status: 'requesting' }),
    tinMoi(), ...khoiChu(0, 'Đã tạo file — ', 'bấm Tải về bên dưới.'), hetTin(),
    KQ({ subtype: 'success', is_error: false, result: 'Đã tạo file — bấm Tải về bên dưới.', session_id: 'S' })]
  const { w, goi } = dung({ chayClaude: lanGia(dong) })
  await w.xuLy(viec())
  const day = `${BANG}\n\nMình xuất thêm file Excel.\n\nĐã tạo file — bấm Tải về bên dưới.`
  assert.deepEqual(goi.ghi.at(-1), ['D1', day, 'done', null])
  const dan = goi.ghi.slice(0, -1)
  assert.ok(dan.length >= 2 && dan.every((g) => g[2] === 'answering'), 'có ghi dần trước khi ghi xong')
  for (const g of dan) assert.ok(day.startsWith(g[1]), `ghi dần phải là tiền tố của chữ xong: ${JSON.stringify(g[1])}`)
  assert.equal(dan.at(-1)[1], day, 'khối sau đã ghi dần kèm đúng dòng trống ngăn cách — ghi xong không đổi một ký tự nào')
})
test('quá hạn giờ sau khi đã stream chữ → câu error vẫn giữ chữ đã stream (đường lỗi không tệ đi)', async () => {
  const treoSauChu = (ban) => { let mo = null
    return { dong: (async function* () { yield tinMoi(); yield* khoiChu(0, 'Đang tra số liệu'); await new Promise((ok) => { mo = ok }) })(),
      dung: () => { ban.daDung = true; mo?.() }, xong: Promise.resolve({ code: 0, loi: '' }) } }
  const { w, goi } = dung({ chayClaude: treoSauChu })
  await w.xuLy(viec())
  assert.deepEqual(goi.ghi.at(-1).slice(0, 3), ['D1', 'Đang tra số liệu', 'error']); assert.match(goi.ghi.at(-1)[3], /Quá thời gian/)
})
test('spawn thật: claude không có trong PATH → xong báo ENOENT, luồng dòng vẫn kết thúc, tiến trình không sập', { timeout: 10_000 }, async () => {
  const tam = thuMucTam('tl-enoent-'); const rong = join(tam, 'rong'); mkdirSync(rong)
  try {
    const lan = chayClaudeThat({ args: ['-p'], stdin: 'x', cwd: tam, env: { PATH: rong } })
    for await (const _ of lan.dong) { /* spawn hỏng: không có dòng nào */ }
    const kq = await lan.xong
    assert.equal(kq.code, 'ENOENT'); assert.match(kq.loi, /ENOENT/)
  } finally { rmSync(tam, { recursive: true, force: true }) }
})
test('spawn thật: claude chết ngay khi stdin dài chưa ghi hết (EPIPE) → không sập, xong báo mã thoát thật', { timeout: 10_000 }, async () => {
  // "claude" giả = liên kết tới node, chạy với cờ không tồn tại → node in lỗi rồi thoát ngay (mã 9) mà không đọc stdin.
  // (Đừng dùng `-p` trần: node đọc script từ stdin nên nuốt hết chữ, không bao giờ EPIPE.)
  const tam = thuMucTam('tl-epipe-'); symlinkSync(process.execPath, join(tam, 'claude'))
  try {
    const lan = chayClaudeThat({ args: ['--co-khong-ton-tai'], stdin: 'x'.repeat(2_000_000), cwd: tam, env: { PATH: tam } })
    for await (const _ of lan.dong) { /* không có dòng nào */ }
    const kq = await lan.xong
    assert.equal(typeof kq.code, 'number'); assert.notEqual(kq.code, 0)
  } finally { rmSync(tam, { recursive: true, force: true }) }
})
test('worker + spawn thật hỏng (PATH rỗng): câu trả lời kết thúc error có chữ ENOENT, worker không sập', { timeout: 10_000 }, async () => {
  const rong = thuMucTam('tl-path-')
  try {
    const { w, goi } = dung({ chayClaude: (ban) => chayClaudeThat({ ...ban, env: { PATH: rong } }), tuyChon: { hanMs: 5000 } })
    await w.xuLy(viec())
    const g = goi.ghi.at(-1); assert.equal(g[2], 'error'); assert.match(g[3], /ENOENT/)
  } finally { rmSync(rong, { recursive: true, force: true }) }
})

// ── Vá vòng 1 sau review (I2): gỡ câu `answering` bị bỏ rơi ĐỊNH KỲ khi worker vẫn sống — đồng hồ giả, không đợi thật ──
// Bắt chữ ghi ra stderr cho tới khi gọi tra() (luôn gọi trong finally để không nuốt lỗi của test).
const batStderr = () => {
  const goc = process.stderr.write, dong = []
  process.stderr.write = (s) => { dong.push(String(s)); return true }
  return { dong, tra: () => { process.stderr.write = goc } }
}
const doiHetViec = async (w) => { while (w.dangChay() > 0) await new Promise((ok) => setTimeout(ok, 2)) }

test('gỡ câu kẹt định kỳ: khởi động release(0) → heartbeat → claim; sau đó releaseStuck(10) tối đa 1 lần/60 s, không phải mỗi nhịp 2 s', async () => {
  let t = 5_000_000
  const { w, goi } = dung({ viecs: [], tuyChon: { now: () => t, goKetMoiMs: 60_000, goKetPhut: 10 } })
  t += 90_000 // dựng worker xong mới khởi động chậm 90 s: lần gỡ lúc khởi động phải tính là lần gỡ đầu, không gỡ thêm ngay sau đó
  await w.batDau({ lap: false })
  assert.deepEqual(goi.thuTu, ['release', 'heartbeat', 'claim']); assert.deepEqual(goi.goKet, [0])
  for (const buoc of [2_000, 2_000, 26_000, 29_999]) { t += buoc; await w.buocVong() } // +2 s, +4 s, +30 s, +59,999 s
  assert.deepEqual(goi.goKet, [0], 'chưa đủ 60 s kể từ lần gỡ lúc khởi động → không gỡ')
  t += 1; await w.buocVong() // đúng +60 s
  assert.deepEqual(goi.goKet, [0, 10])
  for (const buoc of [2_000, 57_999]) { t += buoc; await w.buocVong() } // +62 s, +119,999 s
  assert.deepEqual(goi.goKet, [0, 10], 'vừa gỡ xong → 60 s sau mới gỡ tiếp')
  t += 1; await w.buocVong() // +120 s
  assert.deepEqual(goi.goKet, [0, 10, 10])
  assert.equal(goi.nhan.length, 1 + 8, 'mọi nhịp (và lúc khởi động) vẫn nhận việc — gỡ không thay cho nhận')
})
test('gỡ câu kẹt định kỳ ném lỗi → ghi 1 dòng stderr, VẪN nhận việc, không thử lại mỗi nhịp, buocVong không ném', async () => {
  let t = 5_000_000; const viecs = [], goiGo = []
  const { w, goi } = dung({ viecs, tuyChon: { now: () => t, goKetMoiMs: 60_000, goKetPhut: 10, hanMs: 5000 },
    db: { releaseStuck: async (phut) => { goiGo.push(phut); if (phut !== 0) throw new Error('pooler không trả lời'); return 0 } } })
  await w.batDau({ lap: false }) // release(0) lúc khởi động chạy bình thường
  t += 60_000; viecs.push(viec())
  const bat = batStderr()
  try { await w.buocVong() } finally { bat.tra() } // không ném
  assert.deepEqual(goiGo, [0, 10]); assert.equal(goi.nhan.length, 2, 'lỗi gỡ không chặn nhận việc'); assert.equal(w.dangChay(), 1, 'việc vừa nhận đang chạy')
  const dong = bat.dong.join('').split('\n').filter(Boolean)
  assert.equal(dong.length, 1, 'đúng 1 dòng stderr'); assert.match(dong[0], /gỡ câu kẹt/); assert.match(dong[0], /pooler không trả lời/)
  t += 2_000; await w.buocVong()
  assert.deepEqual(goiGo, [0, 10], 'đã thử ở nhịp trước → 60 s sau mới thử lại, không dội mỗi nhịp 2 s')
  await doiHetViec(w); assert.equal(goi.ghi.at(-1)[2], 'done', 'việc nhận được vẫn trả lời xong')
})
test('gỡ câu kẹt định kỳ vẫn chạy khi đang nghỉ vì hết hạn mức (không nằm sau lối thoát sớm của buocVong)', async () => {
  let t = 5_000_000
  const { w, goi } = dung({ chayClaude: lanGia([KQ({ subtype: 'error_during_execution', is_error: true, result: "You've hit your usage limit · resets 3pm" })]),
    tuyChon: { now: () => t, goKetMoiMs: 60_000, goKetPhut: 10, nghiHanMucMs: 600_000, hanMs: 5000 } })
  await w.xuLy(viec()) // chạm hạn mức → nghỉ nhận việc 10 phút
  t += 60_000; await w.buocVong()
  assert.deepEqual(goi.goKet, [10], 'đang nghỉ vẫn phải gỡ câu kẹt'); assert.equal(goi.nhan.length, 0, 'nhưng vẫn không nhận việc trong lúc nghỉ')
})

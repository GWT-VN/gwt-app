// Lõi THUẦN của worker trợ lý: dựng cờ `claude -p` và đọc luồng `--output-format stream-json`.
// Đo thật 2026-10-07 (plan Task 0): luật deny Read chặn nạp CLAUDE.md → hướng dẫn đi bằng --append-system-prompt-file;
// --setting-sources project + --strict-mcp-config + --disable-slash-commands: không nạp hook/plugin/skill/MCP của máy.
// Câu hỏi KHÔNG nằm trong cờ: worker đưa qua stdin (chữ bắt đầu bằng "-" sẽ bị hiểu là cờ).
export const MODEL = 'claude-sonnet-5-5'

export function thamSoClaude({ sessionId, moi, mcpPath, settingsPath, huongDanPath }) {
  return ['-p', moi ? '--session-id' : '--resume', sessionId,
    '--model', MODEL, '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--strict-mcp-config', '--mcp-config', mcpPath, '--settings', settingsPath, '--setting-sources', 'project',
    '--disable-slash-commands', '--tools', 'WebSearch', '--append-system-prompt-file', huongDanPath, '--permission-mode', 'dontAsk']
}

const HET_HAN_MUC = /usage limit|hit your (usage )?limit|limit reached|rate limit|quota/i
const MAT_PHIEN = /no conversation found|session.*not found/i
const MO_LAI = /resets?\s+(?:at\s+)?([^·\n]{1,40})/i

function danhDauLoi(st, loi) {
  st.loi = String(loi).trim().slice(0, 500)
  st.hetHanMuc = HET_HAN_MUC.test(st.loi)
  st.matPhien = MAT_PHIEN.test(st.loi)
  st.moLai = st.hetHanMuc ? (MO_LAI.exec(st.loi)?.[1]?.trim() || null) : null
}

export function taoDocLuong() {
  const st = { chu: '', chuCuoi: null, sessionId: null, xong: false, loi: null, hetHanMuc: false, matPhien: false, moLai: null }
  function dong(line) {
    let e
    try { e = JSON.parse(line) } catch { return st }
    if (!e || typeof e !== 'object') return st
    if (e.session_id && !st.sessionId) st.sessionId = String(e.session_id)
    if (e.type === 'stream_event') {
      const ev = e.event || {}
      if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') st.chu += String(ev.delta.text ?? '')
      else if (ev.type === 'message_start' && st.chu && !st.chu.endsWith('\n\n')) st.chu = `${st.chu.trimEnd()}\n\n`
    } else if (e.type === 'result') {
      st.xong = true
      st.chuCuoi = typeof e.result === 'string' ? e.result : null
      // Lỗi có thể nằm ở `result` (chuỗi) hoặc `errors[]` (đo Task 0: mất phiên chỉ có errors[]).
      const loi = e.result || (Array.isArray(e.errors) && e.errors.join('; ')) || e.subtype || 'lỗi không rõ'
      if (e.is_error || (e.subtype && e.subtype !== 'success')) danhDauLoi(st, loi)
    }
    return st
  }
  return { dong, trangThai: () => st }
}

// Luồng hết mà KHÔNG có sự kiện `result` (claude chết, --resume phiên không còn…): lấy lỗi từ stderr + mã thoát.
export function ketThucLuong(st, { code, loi }) {
  if (!st.xong && !st.loi) danhDauLoi(st, String(loi || '').trim() || `claude thoát mã ${code}`)
  return st
}

// Đang chạy: chữ gom dần (gồm câu dẫn trước khi gọi công cụ). Xong không lỗi: chữ cuối (`result`) gọn hơn.
export const chuHienThi = (st) => (st.xong && !st.loi && st.chuCuoi ? st.chuCuoi : st.chu.trim())

const p2 = (n) => String(n).padStart(2, '0')
const gioVN = (ms) => { // tự định dạng, không phụ thuộc ICU; Việt Nam không đổi giờ mùa hè
  const d = new Date(ms + 7 * 3600e3)
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())} ${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
}
// Ngữ cảnh người hỏi để Claude XƯNG HÔ và hiểu "hôm nay/tháng này" — KHÔNG để cấp quyền (quyền nằm ở env MCP).
export const cauHoiCoNguCanh = (v, nowMs = Date.now()) =>
  `[Người hỏi: ${v.full_name || 'nhân viên'} <${v.staff_email}> · ${gioVN(nowMs)}]\n\n${v.question}`

// Nhật ký lớp 2 của phiên Admin (chép NP): một dòng JSONL mỗi lần gọi công cụ, vào admin/bot/logs/cong-cu-<ngày>.jsonl
// (logs/ bị gitignore). CHỈ ghi mã (tên lệnh, chat_id, message_id) — KHÔNG ghi nội dung tin, lời nhắn, kết quả lệnh.
// Không in stdout. Chạy trực tiếp = hook PostToolUse / PostToolUseFailure.
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const LOGS = join(dirname(fileURLToPath(import.meta.url)), '..', 'logs')

// NHAT_KY_DIR: chỉ cho test (khỏi rơi dòng giả vào logs thật).
export function ghiNhatKy(dong, thuMuc = process.env.NHAT_KY_DIR || LOGS) {
  mkdirSync(thuMuc, { recursive: true })
  const ngay = new Date().toISOString().slice(0, 10)
  appendFileSync(join(thuMuc, `cong-cu-${ngay}.jsonl`), JSON.stringify({ ts: new Date().toISOString(), ...dong }) + '\n')
}

// Trường được ghi — chọn từng mã, không trải tool_input (loi_nhan, ghi_chu_them, text là nội dung).
export function dongTu(e) {
  const i = e?.tool_input ?? {}
  return {
    pha: e?.hook_event_name === 'PostToolUseFailure' ? 'loi' : 'xong',
    tool: e?.tool_name,
    chat_id: i.chat_id ?? i.channel ?? null,
    message_id: i.message_id ?? i.reply_to ?? null,
    ok: e?.hook_event_name !== 'PostToolUseFailure',
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let raw = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (c) => { raw += c })
  process.stdin.on('end', () => {
    try { ghiNhatKy(dongTu(JSON.parse(raw))) } catch {}
    process.exit(0) // nhật ký hỏng không được làm hỏng lượt trả lời
  })
}

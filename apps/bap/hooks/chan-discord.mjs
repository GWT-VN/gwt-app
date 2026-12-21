// Hook PreToolUse cho công cụ Discord của bot (nạp qua bot-settings.json).
// Chặn: đính kèm file (plugin tự đọc file trên máy, lách deny Read) — trừ file do lệnh Bắp tạo (xem laFileDuocGui), mention (ping người/role/@everyone),
// tự viết theo khuôn câu trả lời ERP (giả mạo nguồn), sửa tin, tải tệp đính kèm (trừ kênh nạp kiến thức — anh Dũng cho phép 21/12/2026).
// FAIL-CLOSED: input hỏng hay hook tự lỗi đều exit 2 (hook mặc định không fail-closed).
import { pathToFileURL, fileURLToPath } from 'node:url'
import { realpathSync, readFileSync } from 'node:fs'
import { dirname, join, isAbsolute, basename } from 'node:path'
import { ghiNhatKy } from './nhat-ky.mjs'

// Phiếu vận đơn PDF (Dũng cho phép 2026-10-06) — ngoại lệ DUY NHẤT của luật "không đính kèm": file phải là .pdf tên
// theo mã đơn Shopee, nằm ĐÚNG thư mục phiếu mà lệnh MCP `in_phieu_van_don` ghi ra. So bằng đường dẫn THẬT
// (realpath) để `..` hay symlink trỏ ra ngoài không lách được; file không tồn tại cũng chặn. Thẻ `<mã>.json` cạnh phiếu
// (lệnh MCP ghi lúc in) ghim KÊNH được gửi + HẠN 30 phút — phiếu có thông tin người nhận, không gửi sang kênh khác hay
// gửi lại phiếu cũ (review I3, 2026-10-06).
export const THU_MUC_VAN_DON = join(dirname(dirname(fileURLToPath(import.meta.url))), 'shopee', 'van-don')
// File xuất đơn hàng .xlsx (lệnh xuat_don_hang, Dũng cho phép 2026-10-06) — cùng luật thẻ kênh + hạn, thư mục riêng.
export const THU_MUC_XUAT = join(dirname(dirname(fileURLToPath(import.meta.url))), 'shopee', 'xuat')
const TEN_PHIEU = /^[0-9A-Z]{6,32}\.pdf$/
const TEN_XUAT = /^[a-z0-9-]{3,80}\.xlsx$/
function trongThuMuc(f, thuMuc, ten, chatId, now) {
  if (typeof f !== 'string' || !isAbsolute(f) || !ten.test(basename(f))) return false
  try {
    const that = realpathSync(f), goc = realpathSync(thuMuc)
    if (dirname(that) !== goc || !ten.test(basename(that))) return false
    const the = JSON.parse(readFileSync(that.replace(/\.[a-z]+$/, '.json'), 'utf8'))
    return String(the.chat_id) === String(chatId) && Number(the.het_han) > now
  } catch { return false }
}
export function laPhieuVanDon(f, thuMuc = THU_MUC_VAN_DON, chatId = null, now = Date.now()) {
  return trongThuMuc(f, thuMuc, TEN_PHIEU, chatId, now)
}
export function laFileDuocGui(f, { thuMucVanDon = THU_MUC_VAN_DON, thuMucXuat = THU_MUC_XUAT } = {}, chatId = null, now = Date.now()) {
  return trongThuMuc(f, thuMucVanDon, TEN_PHIEU, chatId, now) || trongThuMuc(f, thuMucXuat, TEN_XUAT, chatId, now)
}

// Kênh nạp kiến thức (kenh/nap.json kenh_nap) được tải ảnh/tệp đính kèm để bóc kiến thức; settings kênh đó cũng đã mở (start-kenh.sh).
const FILE_NAP = join(dirname(dirname(fileURLToPath(import.meta.url))), 'kenh', 'nap.json')
export function kenhNap(file = FILE_NAP) {
  try { return new Set((JSON.parse(readFileSync(file, 'utf8')).kenh_nap ?? []).map(String)) } catch { return new Set() }
}

const KHUON_ERP = [/m[aã]\s*:\s*L-\d+/i, /·\s*H[aạ]ng\s+[A-D]\b/i, /T[aà]i li[eệ]u đ[aã] duy[eệ]t/i, /\bGWT ERP\b/i]
const MENTION = /<@|@everyone|@here/i

export function xet(e, { thuMucVanDon = THU_MUC_VAN_DON, thuMucXuat = THU_MUC_XUAT, kenhTaiTep = kenhNap() } = {}) {
  if (!e || typeof e !== 'object' || typeof e.tool_name !== 'string') return 'input hook không hợp lệ'
  const t = e.tool_name
  if (t.endsWith('__edit_message')) return 'bot không được sửa tin đã gửi'
  if (t.endsWith('__download_attachment'))
    return kenhTaiTep.has(String(e.tool_input?.chat_id ?? '')) ? null : 'bot không được tải tệp đính kèm (chỉ kênh nạp kiến thức)'
  if (t.endsWith('__reply')) {
    const i = e.tool_input
    if (!i || typeof i !== 'object') return 'input reply không hợp lệ'
    if (i.files != null && !(Array.isArray(i.files) && i.files.every((f) => laFileDuocGui(f, { thuMucVanDon, thuMucXuat }, i.chat_id))))
      return 'không được đính kèm file (chỉ phiếu vận đơn PDF / file xuất .xlsx do lệnh của Bắp tạo, đúng kênh, trong 30 phút)'
    const text = String(i.text ?? '')
    if (MENTION.test(text)) return 'không được mention người, role, @everyone hay @here'
    if (KHUON_ERP.some((r) => r.test(text))) return 'không được tự viết theo khuôn câu trả lời ERP'
  }
  return null
}

function chan(lyDo, e) {
  try { ghiNhatKy({ pha: 'pre', tool: e?.tool_name, chat_id: e?.tool_input?.chat_id, chan: lyDo }) } catch {}
  process.stderr.write(`Bị chặn: ${lyDo}.\n`)
  process.exit(2)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let raw = ''
  process.stdin.setEncoding('utf8')
  process.stdin.on('data', (c) => { raw += c })
  process.stdin.on('end', () => {
    let e
    try { e = JSON.parse(raw) } catch { chan('input hook không đọc được') }
    try {
      const lyDo = xet(e)
      if (lyDo) chan(lyDo, e)
      process.exit(0)
    } catch (err) { chan(`hook lỗi: ${err?.message ?? err}`, e) }
  })
}

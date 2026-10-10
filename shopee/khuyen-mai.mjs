import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { gioNgay } from './ban-tin-logic.mjs'

const che = (s) => String(s).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
// ── Làm mới bảng khuyến mại theo yêu cầu ─────────────────────────────────────
// Lịch launchd vẫn xuất mỗi 2 giờ (đủ: sheet ít đổi). Lệnh này cho trường hợp người dùng NÓI vừa sửa sheet.
// Chạy chính script xuất (venv .venv) — Bắp không cầm token Google. Chặn gọi dồn: thành công trong 2 phút thì dùng lại.
const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
const CACH_NHAU_MS = 120_000
const _lanCuoi = { ms: 0 }
const chayXuatKhuyenMai = () => new Promise((ok, loi) =>
  execFile(join(GOC, '.venv', 'bin', 'python'), [join(GOC, 'scripts', 'xuat-khuyen-mai.py')], { cwd: GOC, timeout: 90_000 },
    (e, out, err) => (e ? loi(new Error(String(err || e.message).split('\n').filter((l) => /LỖI|Error/.test(l)).pop() || e.message)) : ok(out))))

export async function capNhatKhuyenMai({ chay = chayXuatKhuyenMai, now = () => Date.now(), lanCuoi = _lanCuoi } = {}) {
  const t = now()
  if (t - lanCuoi.ms < CACH_NHAU_MS)
    return chu(`Bảng khuyến mại vừa cập nhật lúc ${gioNgay(lanCuoi.ms)} — dùng bản đó (đọc lại du-lieu/khuyen-mai.md).`)
  try {
    await chay()
    lanCuoi.ms = t
    return chu(`Đã cập nhật bảng khuyến mại lúc ${gioNgay(t)}. Đọc lại du-lieu/khuyen-mai.md để trả lời.`)
  } catch (e) {
    return chu(`Không cập nhật được bảng khuyến mại (${che(e?.message ?? e)}). File hiện có là BẢN CŨ — trả lời theo bản cũ và nói rõ giờ cập nhật ghi ở đầu file.`, true)
  }
}

// Router mcp.mjs gọi.
export function dangKy(s) {
  s.registerTool('cap_nhat_khuyen_mai', { description: 'Đọc lại Google Sheet khuyến mại NGAY (khi người hỏi nói vừa sửa sheet / yêu cầu cập nhật). Không gọi cho câu hỏi thường.',
    inputSchema: {} },
  () => capNhatKhuyenMai())
}

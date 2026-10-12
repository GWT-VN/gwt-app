// admin/chung/khoa.mjs — khoá ghi CHUNG giữa phiên MCP và job launchd (R3). mkdir nguyên tử; shell dùng cùng thư mục.
import { mkdirSync, rmdirSync, statSync } from 'node:fs'
export const KHOA_GHI = `${process.env.HOME}/Bots/.khoa/admin-ghi`
const CHET_MS = 20 * 60e3
export async function voiKhoa(duong, fn, { choMs = 300e3 } = {}) {
  const het = Date.now() + choMs
  for (;;) {
    try { mkdirSync(duong, { recursive: false }); break } catch (e) {
      if (e.code === 'ENOENT') { mkdirSync(duong.replace(/\/[^/]+$/, ''), { recursive: true }); continue }
      if (e.code !== 'EEXIST') throw e
      try { if (Date.now() - statSync(duong).mtimeMs > CHET_MS) { rmdirSync(duong); continue } } catch {}
      if (Date.now() > het) throw new Error('bận: lượt định kỳ đang ghi sổ — thử lại sau ít phút')
      await new Promise((r) => setTimeout(r, 500))
    }
  }
  try { return await fn() } finally { try { rmdirSync(duong) } catch {} }
}

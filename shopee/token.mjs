// Kho bí mật Shopee của Bắp + làm mới token CÓ KHOÁ FILE.
// Vì sao cần khoá: bản tin (launchd) và MCP tra đơn (trong phiên Bắp) là HAI tiến trình. Shopee XOAY refresh_token
// mỗi lần làm mới: hai bên cùng làm mới thì một bên cầm refresh_token đã chết → kết nối hỏng, phải cấp quyền lại.
// Luật: chỉ làm mới khi access còn < 10 phút; giữ khoá rồi ĐỌC LẠI file (bên kia có thể vừa làm mới xong).
import { readFileSync, writeFileSync, renameSync, chmodSync } from 'node:fs'
import { mkdir, rm, stat } from 'node:fs/promises'

const DU_PHONG_S = 600            // làm mới khi access còn dưới 10 phút
const REFRESH_SONG_S = 30 * 86400 // refresh_token sống 30 ngày (Shopee)

export function docBiMat(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function ghiBiMat(path, obj) {
  const tam = `${path}.tam-${process.pid}-${Date.now()}`
  writeFileSync(tam, JSON.stringify(obj, null, 2) + '\n', { mode: 0o600 })
  chmodSync(tam, 0o600)
  renameSync(tam, path) // rename là nguyên tử: không ai đọc phải file ghi dở
}

const ngu = (ms) => new Promise((r) => setTimeout(r, ms))

// Khoá = thư mục (mkdir nguyên tử trên mọi tiến trình). Khoá cũ quá `cu` ms = tiến trình giữ khoá đã chết → gỡ.
export async function voiKhoa(lockPath, fn, { cu = 60_000, choToiDa = 30_000 } = {}) {
  const batDau = Date.now()
  for (;;) {
    try { await mkdir(lockPath); break } catch (e) {
      if (e.code !== 'EEXIST') throw e
      const s = await stat(lockPath).catch(() => null)
      if (s && Date.now() - s.mtimeMs > cu) { await rm(lockPath, { recursive: true, force: true }); continue }
      if (Date.now() - batDau > choToiDa) throw new Error('chờ khoá token Shopee quá lâu')
      await ngu(100)
    }
  }
  try { return await fn() } finally { await rm(lockPath, { recursive: true, force: true }) }
}

const conHan = (bm, nowS) => bm.access_token && Number(bm.access_het_han) - nowS >= DU_PHONG_S

// Trả cả bản bí mật (cần partner_id/key/shop_id để ký) với access_token còn hạn.
export async function layAccessToken({ path, lockPath, now = () => Date.now(), lamMoi }) {
  let bm = docBiMat(path)
  if (conHan(bm, now() / 1000)) return bm
  return voiKhoa(lockPath, async () => {
    bm = docBiMat(path) // đọc LẠI sau khi giữ khoá
    const nowS = now() / 1000
    if (conHan(bm, nowS)) return bm
    if (!bm.refresh_token) throw new Error('chưa có refresh_token — chạy node shopee/cap-quyen.mjs')
    const r = await lamMoi(bm.refresh_token, bm.shop_id)
    if (!r?.access_token || !r?.refresh_token) throw new Error('Shopee không trả token khi làm mới')
    const moi = { ...bm, access_token: r.access_token, refresh_token: r.refresh_token,
      access_het_han: nowS + (Number(r.expire_in) || 14400), refresh_het_han: nowS + REFRESH_SONG_S }
    ghiBiMat(path, moi)
    return moi
  })
}

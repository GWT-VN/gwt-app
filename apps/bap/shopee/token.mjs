// Kho bí mật Shopee của Bắp + làm mới token CÓ KHOÁ FILE.
// Vì sao cần khoá: bản tin (launchd) và MCP tra đơn (trong phiên Bắp) là HAI tiến trình. Shopee XOAY refresh_token
// mỗi lần làm mới: hai bên cùng làm mới thì một bên cầm refresh_token đã chết → kết nối hỏng, phải cấp quyền lại.
// Luật: chỉ làm mới khi access còn < 10 phút; giữ khoá rồi ĐỌC LẠI file (bên kia có thể vừa làm mới xong).
import { readFileSync, writeFileSync, renameSync, chmodSync } from 'node:fs'
import { mkdir, rm, stat, readFile, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'

const DU_PHONG_S = 600            // làm mới khi access còn dưới 10 phút
const REFRESH_SONG_S = 30 * 86400 // refresh_token sống 30 ngày (Shopee)

// Lỗi đọc file bí mật KHÔNG được mang nội dung file: JSON.parse của Node ≥ 22 trích một đoạn nguồn vào message, mà
// message đó đi thẳng lên Discord (dòng lỗi bản tin) và vào câu trả lời MCP (review 2026-10-05).
export function docBiMat(path) {
  let tho
  try { tho = readFileSync(path, 'utf8') } catch (e) {
    if (e.code === 'ENOENT') throw new Error('chưa có file bí mật Shopee — chạy node shopee/cap-quyen.mjs trên Mac mini')
    throw new Error(`không đọc được file bí mật Shopee (${e.code}) — kiểm quyền file, hoặc chạy lại cap-quyen.mjs`)
  }
  try { return JSON.parse(tho) } catch { throw new Error('file bí mật Shopee hỏng (không phải JSON) — chạy lại node shopee/cap-quyen.mjs') }
}

export function ghiBiMat(path, obj) {
  const tam = `${path}.tam-${process.pid}-${Date.now()}`
  writeFileSync(tam, JSON.stringify(obj, null, 2) + '\n', { mode: 0o600 })
  chmodSync(tam, 0o600)
  renameSync(tam, path) // rename là nguyên tử: không ai đọc phải file ghi dở
}

const ngu = (ms) => new Promise((r) => setTimeout(r, ms))

// Khoá = thư mục (mkdir nguyên tử giữa các tiến trình) + file "chu" chứa mã ngẫu nhiên của người giữ.
//   - Gỡ khoá CHỈ khi "chu" còn là của mình: người giữ chậm quá 60s bị coi là chết và bị chiếm khoá → lúc nó xong,
//     không được xoá khoá của người đang giữ thật (review 2026-10-05).
//   - Chiếm khoá cũ phải qua khoá phụ "<khoá>.chiem" (mkdir nguyên tử) rồi KIỂM LẠI còn cũ không mới xoá. Bản cũ
//     (rename thẳng) có lỗ: B thấy khoá cũ, A chiếm xong và tạo khoá MỚI, rồi B mới rename → B xoá mất khoá mới của A,
//     hai bên cùng làm mới token → Shopee vô hiệu một refresh_token (test đo được 10/30 lần, 2026-10-05).
export async function voiKhoa(lockPath, fn, { cu = 60_000, choToiDa = 30_000 } = {}) {
  const toi = randomUUID()
  const batDau = Date.now()
  for (;;) {
    try { await mkdir(lockPath); await writeFile(`${lockPath}/chu`, toi); break } catch (e) {
      if (e.code !== 'EEXIST') throw e
      const s = await stat(lockPath).catch(() => null)
      if (s && Date.now() - s.mtimeMs > cu) {
        const chiem = `${lockPath}.chiem`
        if (await mkdir(chiem).then(() => true, () => false)) {
          try {
            const s2 = await stat(lockPath).catch(() => null) // kiểm LẠI dưới khoá phụ: có thể đã có người chiếm xong
            if (s2 && Date.now() - s2.mtimeMs > cu) await rm(lockPath, { recursive: true, force: true })
          } finally { await rm(chiem, { recursive: true, force: true }) }
        } else {
          // Khoá phụ chỉ giữ vài ms; còn sót > 10s nghĩa là người chiếm chết giữa chừng → dọn.
          const sc = await stat(chiem).catch(() => null)
          if (sc && Date.now() - sc.mtimeMs > 10_000) await rm(chiem, { recursive: true, force: true })
          await ngu(20)
        }
        continue
      }
      if (Date.now() - batDau > choToiDa) throw new Error('chờ khoá token Shopee quá lâu')
      await ngu(100)
    }
  }
  try { return await fn() } finally {
    if ((await readFile(`${lockPath}/chu`, 'utf8').catch(() => '')) === toi) await rm(lockPath, { recursive: true, force: true })
  }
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

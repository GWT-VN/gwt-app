// admin/chung/anh.mjs — tải ảnh của MỘT tin Discord cho Claude xem (chỉ đọc): xem_anh_cham_cong + xem_anh_quy dùng chung rào.
// Chỉ CDN Discord, loại Claude xem được, ≤ 3,5 MB (thu nhỏ nếu cần), tối đa 4 ảnh; tải redirect manual + hẹn giờ, đếm byte.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

// API nhận ảnh base64 ≤ 5 MB ⇒ ảnh thô ≤ 3,5 MB (base64 ×4/3 ≈ 4,7 MB). Lớn hơn: jpeg/png thu nhỏ bằng sips (macOS). Tải tối đa 25 MB.
const ANH_MAX = 4, ANH_BYTE_MAX = 3.5 * 1024 * 1024, TAI_MAX = 25 * 1024 * 1024, THU_NHO_DUOC = new Set(['image/jpeg', 'image/png'])
// Đọc thân với trần chạy theo từng mẩu: thiếu/sai size khai báo không kéo được file khổng lồ vào bộ nhớ. Quá trần → null.
async function docThan(r, tran) {
  if (!r.body) return Buffer.alloc(0)
  const rd = r.body.getReader(), ds = []
  let n = 0
  for (;;) {
    const { done, value } = await rd.read()
    if (done) return Buffer.concat(ds)
    if ((n += value.length) > tran) { await rd.cancel().catch(() => {}); return null }
    ds.push(value)
  }
}
// Thu nhỏ cạnh dài về 1600px bằng `sips` (execFile, không shell) qua file tạm dưới tmp/ của bộ máy (gitignore); luôn dọn file tạm.
const TAM = fileURLToPath(new URL('../bo-may/tmp/xem-anh/', import.meta.url))
const chayFile = promisify(execFile)
export async function thuNhoSips(buf, mimeType) {
  const ext = mimeType === 'image/png' ? '.png' : '.jpg', id = randomUUID()
  const vao = `${TAM}xem-${id}${ext}`, ra = `${TAM}xem-${id}-nho${ext}`
  try {
    await mkdir(TAM, { recursive: true })
    await writeFile(vao, buf)
    await chayFile('sips', ['-Z', '1600', vao, '--out', ra], { timeout: 30000 })
    return await readFile(ra)
  } finally { await Promise.all([vao, ra].map((f) => rm(f, { force: true }))) }
}
export const taiAnhThat = (url) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) })
const MIME_ANH = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' } // loại Claude xem được
const CDN_DISCORD = /^(cdn\.discordapp\.com|media\.discordapp\.net)$/
// File đính có dáng ảnh (như pickImageAttachments của bộ máy chấm công): loại nào Claude xem được thì layAnh lọc tiếp.
export const laTepAnh = (a) => String(a?.content_type ?? a?.contentType ?? '').toLowerCase().startsWith('image/') || /\.(jpe?g|png|webp|gif|heic)$/i.test(String(a?.filename ?? ''))

// atts = [{ filename, contentType, url, size }] → { anh: [{ data (base64), mimeType }], bo_qua: ['<tên>: <lý do>'] }. Không ném.
export async function layAnh(atts, { taiAnh = taiAnhThat, thuNho = thuNhoSips, che = (e) => e, toiDa = ANH_MAX } = {}) {
  const ds = [], bo = []
  for (const a of atts ?? []) {
    const ext = (String(a.filename ?? '').match(/\.[a-z0-9]+$/i)?.[0] ?? '').toLowerCase()
    const mimeType = String(a.contentType ?? '').toLowerCase().split(';')[0] || MIME_ANH[ext] || ''
    let host = ''
    try { const u = new URL(a.url); if (u.protocol === 'https:') host = u.hostname } catch {}
    const lyDo = !Object.values(MIME_ANH).includes(mimeType) ? 'không phải ảnh xem được' : !CDN_DISCORD.test(host) ? 'không phải link Discord'
      : Number(a.size) > TAI_MAX ? 'quá 25 MB' : ds.length >= toiDa ? `quá ${toiDa} ảnh` : null
    if (lyDo) { bo.push(`${a.filename}: ${lyDo}`); continue }
    // redirect manual: 3xx = lỗi (link không được dẫn ra ngoài CDN); hẹn giờ ở taiAnh; đếm byte khi đọc.
    let buf
    try {
      const r = await taiAnh(a.url)
      if (!r?.ok) { bo.push(`${a.filename}: tải lỗi ${r?.status ?? ''}`.trim()); continue }
      buf = await docThan(r, TAI_MAX)
    } catch (e) { bo.push(`${a.filename}: tải lỗi: ${che(e).message}`); continue }
    if (!buf) { bo.push(`${a.filename}: quá 25 MB`); continue }
    if (buf.length > ANH_BYTE_MAX) {
      if (!THU_NHO_DUOC.has(mimeType)) { bo.push(`${a.filename}: quá 3,5 MB`); continue }
      try { buf = await thuNho(buf, mimeType) } catch (e) { bo.push(`${a.filename}: thu nhỏ lỗi: ${che(e).message}`); continue }
      if (buf.length > ANH_BYTE_MAX) { bo.push(`${a.filename}: quá 3,5 MB sau thu nhỏ`); continue }
    }
    ds.push({ data: buf.toString('base64'), mimeType })
  }
  return { anh: ds, bo_qua: bo }
}

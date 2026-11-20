// chay/api/so-chi.mjs — sổ chi API theo agent theo ngày (giờ Việt Nam): logs/chi-<tên>-<YYYY-MM-DD>.json = { tong, luot }.
// total_cost_usd của SDK là ước tính phía client; phiên resume đã gồm chi phí các lượt trước → chỉ cộng chênh lệch.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

export const ngayVN = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
export function ngayMaiVN(d = new Date()) {
  const [y, m, n] = ngayVN(d).split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, n + 1)).toISOString().slice(0, 10)
}

// truoc: tổng lần trước của CÙNG phiên (undefined = phiên mới). Tổng tụt → SDK đã mở phiên mới, lấy cả tổng.
export function chenhLech(truoc, tong) {
  if (typeof tong !== 'number' || !(tong >= 0)) return 0
  return typeof truoc === 'number' && tong >= truoc ? tong - truoc : tong
}

const tepChi = (dir, ten, now) => join(dir, `chi-${ten}-${ngayVN(now)}.json`)
const doc = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return { tong: 0, luot: 0 } } }

export const docChi = ({ dir, ten, now = new Date() }) => doc(tepChi(dir, ten, now)).tong ?? 0

export function congChi({ dir, ten, delta, now = new Date() }) {
  mkdirSync(dir, { recursive: true })
  const f = tepChi(dir, ten, now)
  const s = doc(f)
  s.tong = (s.tong ?? 0) + delta
  s.luot = (s.luot ?? 0) + 1
  writeFileSync(`${f}.${process.pid}.tmp`, JSON.stringify(s)); renameSync(`${f}.${process.pid}.tmp`, f) // 2 tiến trình cùng ghi (Nho + quét kênh): không để ai đọc nửa file
  return s.tong
}

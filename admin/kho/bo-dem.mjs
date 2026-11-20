// Bộ đệm theo "dấu vân tay" — giảm lưu lượng Supabase (gói Free: egress 5 GB/tháng CHUNG cả org).
// Sự cố 20/11/2026: vòng theo-doi kho NX tải lại ~400 KB mỗi 20 giây dù dữ liệu gần như không đổi → ~2 GB/ngày, org bị khoá (402).
//
// Cách làm: trước khi đọc, hỏi DB một câu rất nhỏ "dấu vân tay" (md5 của đúng dữ liệu bot đọc, tính trên server — trả ~40 byte).
// Dấu không đổi → trả bản đã đệm; đổi → tải lại. Dấu chỉ hỏi lại sau `tuoiDau` (mặc định 60 giây), trừ khi vừa GHI.
// Ghi bất kỳ → bỏ hết bản đệm + dấu (lượt đó đọc lại số mới, đúng như trước khi có bộ đệm).
// Chưa áp hàm SQL dấu vân tay (layDau trả null) → đệm theo thời gian `tuoiKhongDau` (10 phút).
// Kể cả dấu không đổi, quá `tuoiToiDa` (6 giờ) vẫn tải lại — phòng bảng phụ thuộc nào đó chưa nằm trong dấu.
// `tep`: lưu bản đệm xuống đĩa (v8, giữ được Date/Set/Map) — vòng theo-doi khởi động lại mỗi giờ vẫn dùng tiếp, không tải lại hết.
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync, unlinkSync } from 'node:fs'
import { dirname } from 'node:path'
import { serialize, deserialize } from 'node:v8'

/** Lỗi hạn mức / bị chặn (Supabase 402 exceed_*_quota, 429, Discord 429) → vòng theo-doi phải NGHỈ, không gọi lại liên tục. */
export const laLoiHanMuc = (e) => /\b402\b|\b429\b|exceed_[a-z_]*quota|quota|restricted|too many (requests|connections)|rate.?limit/i.test(String(e?.message ?? e))

const sao = (x) => (x == null || typeof x !== 'object' ? x : structuredClone(x))   // người gọi có sửa mảng cũng không hỏng bản đệm

/**
 * @param {object} o
 * @param {() => Promise<string|null>} o.layDau  dấu vân tay hiện tại; null = DB chưa có hàm dấu (đệm theo thời gian)
 * @param {(k:string, kb:number)=>void} [o.dem]   ghi nhận lưu lượng (để log KB/giờ)
 */
export function taoBoDem({ layDau, tuoiDau = 60e3, tuoiKhongDau = 10 * 60e3, tuoiToiDa = 6 * 3600e3, bayGio = () => Date.now(), tep = null }) {
  let dau, dauLuc = -Infinity
  let kho = new Map()
  if (tep && existsSync(tep)) { try { kho = deserialize(readFileSync(tep)) } catch { kho = new Map() } }
  const luu = () => {
    if (!tep) return
    try {
      if (!kho.size) { if (existsSync(tep)) unlinkSync(tep); return }
      mkdirSync(dirname(tep), { recursive: true }); writeFileSync(`${tep}.tam`, serialize(kho)); renameSync(`${tep}.tam`, tep)
    } catch {}                                 // lưu đĩa hỏng chỉ mất bản đệm, không hỏng lượt
  }
  const tk = { hoi_dau: 0, tai: 0, trung: 0 }
  // Nhiều lệnh đọc chạy SONG SONG (Promise.all ở dongBoSheet) cùng lúc dấu hết hạn → chỉ hỏi DB MỘT lần, các lệnh kia chờ chung
  // (20/11/2026 log Supabase: 4 lần hỏi dấu trong cùng 1 giây).
  let dangHoi = null, the = 0                // the: tăng mỗi lần boHet — câu hỏi dấu gửi TRƯỚC khi ghi không được ghi đè dấu
  const dauHienTai = () => {
    if (bayGio() - dauLuc < tuoiDau) return Promise.resolve(dau)
    if (dangHoi) return dangHoi
    const g = the
    const p = layDau()                      // lỗi (402, mạng…) ném ra ngoài — không đoán là "không đổi"
      .then((d) => { tk.hoi_dau++; if (g === the) { dau = d; dauLuc = bayGio() } return d })
      .finally(() => { if (dangHoi === p) dangHoi = null })
    return (dangHoi = p)
  }
  return {
    /** Đọc qua bộ đệm: `khoa` = tên + tham số của lệnh đọc. */
    async doc(khoa, tai) {
      const d = await dauHienTai(), t = bayGio(), c = kho.get(khoa)
      const conHan = c && (d == null ? t - c.luc < tuoiKhongDau : c.dau === d && t - c.luc < tuoiToiDa)
      if (conHan) { tk.trung++; return sao(c.gt) }
      const gt = await tai()
      tk.tai++
      kho.set(khoa, { dau: d, luc: t, gt: sao(gt) }); luu()
      return gt
    },
    /** Vừa ghi → mọi bản đệm cũ hết hiệu lực, lần đọc sau hỏi dấu mới. */
    boHet() { kho.clear(); dau = undefined; dauLuc = -Infinity; dangHoi = null; the++; luu() },
    /** Dấu hỏi được gần nhất (undefined = chưa hỏi / vừa bỏ). */
    dau: () => dau,
    thongKe: () => ({ ...tk }),
  }
}

/**
 * Bọc một đối tượng truy cập DB: hàm trong `doc` đọc qua bộ đệm, hàm trong `ghi` gọi thật rồi bỏ hết bản đệm.
 * Hàm không nằm trong hai danh sách giữ nguyên (vd tìm gợi ý tên — chỉ gọi khi có tin mới).
 */
export function bocDb(db, boDem, { doc = [], ghi = [] }) {
  const ra = { ...db }
  for (const ten of doc) if (db[ten]) ra[ten] = (...a) => boDem.doc(`${ten}:${JSON.stringify(a)}`, () => db[ten](...a))
  for (const ten of ghi) if (db[ten]) ra[ten] = async (...a) => { try { return await db[ten](...a) } finally { boDem.boHet() } }
  return ra
}

// ---------------------------------------------------------------- đếm lưu lượng (log mỗi giờ)
const LL = (globalThis.__luuLuongDb ??= { tu: Date.now(), kb: {}, lan: {} })
/** Cộng byte đã nhận từ một nguồn ('masterdata', 'app'…). */
export function demLuuLuong(nguon, byte) {
  LL.kb[nguon] = (LL.kb[nguon] ?? 0) + byte / 1024
  LL.lan[nguon] = (LL.lan[nguon] ?? 0) + 1
}
/** Đủ `moiMs` thì trả tóm tắt rồi đếm lại từ đầu; chưa đủ trả null. */
export function chotLuuLuong(moiMs = 3600e3, bayGio = Date.now()) {
  if (bayGio - LL.tu < moiMs) return null
  const r = { phut: Math.round((bayGio - LL.tu) / 60e3), kb: Object.fromEntries(Object.entries(LL.kb).map(([k, v]) => [k, Math.round(v)])), lan: { ...LL.lan } }
  r.tong_kb = Object.values(r.kb).reduce((a, b) => a + b, 0)
  r.uoc_mb_ngay = Math.round(r.tong_kb / 1024 * (1440 / Math.max(r.phut, 1)) * 10) / 10
  LL.tu = bayGio; LL.kb = {}; LL.lan = {}
  return r
}
/** Ước tính byte của kết quả pg (gần đúng — đủ để thấy độ lớn). */
export const cobyte = (x) => (x == null ? 0 : Buffer.byteLength(typeof x === 'string' ? x : JSON.stringify(x)))

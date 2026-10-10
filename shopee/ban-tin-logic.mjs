// Luật bản tin đơn Shopee 7h/18h (HÀM THUẦN: nhận now + dữ liệu, không gọi mạng). Spec §4.
// Giờ VN = UTC+7 cố định (Việt Nam không đổi giờ mùa hè).
const VN = 7 * 3600e3
const NGAY = 86400e3
const GIO_BAN_TIN = [7, 18]
export const CHO_XU_LY = new Set(['READY_TO_SHIP', 'PROCESSED', 'RETRY_SHIP'])
const KET_SAU = 7 * NGAY
const GIU_DA_BAO = 60 * NGAY // quên mã đã báo sau 60 ngày (cửa sổ kéo đơn chỉ 30 ngày)

const NHAN = { READY_TO_SHIP: 'Chờ chuẩn bị hàng', PROCESSED: 'Đã xử lý', RETRY_SHIP: 'Giao lại', SHIPPED: 'Đang giao',
  TO_CONFIRM_RECEIVE: 'Chờ khách nhận', IN_CANCEL: 'Khách xin huỷ', CANCELLED: 'Đã huỷ', TO_RETURN: 'Trả hàng',
  COMPLETED: 'Hoàn thành', INVOICE_PENDING: 'Chờ hoá đơn', UNPAID: 'Chưa thanh toán' }
export const nhanTrangThai = (s) => NHAN[s] || s

const pad = (n) => String(n).padStart(2, '0')
const vnDate = (ms) => new Date(ms + VN) // đọc bằng getUTC* = giờ VN
export const gioNgay = (ms) => { const d = vnDate(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}` }
const ngayThang = (ms) => { const d = vnDate(ms); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}` }
const msS = (s) => Number(s || 0) * 1000

/** Mốc bản tin kế tiếp (7h hoặc 18h giờ VN) SAU nowMs. */
export function gioBanTinKeTiep(nowMs) {
  const d = vnDate(nowMs)
  const nuaDem = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - VN
  for (const ngay of [0, 1]) for (const h of GIO_BAN_TIN) {
    const m = nuaDem + ngay * NGAY + h * 3600e3
    if (m > nowMs) return m
  }
}

export const tenBanTin = (nowMs) => `${vnDate(nowMs).getUTCHours()}h`
/** Lịch bản tin (Dũng 2026-10-10; launchd gọi mỗi giờ): giờ VN ngoài lịch → null (không chạy); 7h/18h → 'day' (bản đầy đủ);
 *  giờ lẻ trong lịch → 'moi' (chỉ đăng đơn mới — ⏰ lặp mỗi lần nên chỉ ở bản đầy đủ). */
export function cheDo(lich, nowMs) {
  const h = vnDate(nowMs).getUTCHours()
  return !lich.includes(h) ? null : GIO_BAN_TIN.includes(h) ? 'day' : 'moi'
}
export const trangThaiMoi = (banTruoc = 0) => ({ banTruoc, daBao: { moi: {}, giaoLai: {}, ket: {} } })

/** Chọn đơn vào 4 mục. trangThai.banTruoc = 0 (mất file) → coi 12 giờ qua là mới: báo thừa, không báo thiếu. */
export function chonMuc(dons, { nowMs, trangThai }) {
  const tt = trangThai || trangThaiMoi()
  const banTruoc = tt.banTruoc || nowMs - 12 * 3600e3
  const daBao = tt.daBao || trangThaiMoi().daBao
  const keTiep = gioBanTinKeTiep(nowMs)
  const quaHan = dons.filter((d) => CHO_XU_LY.has(d.order_status) && msS(d.ship_by_date) && msS(d.ship_by_date) <= keTiep)
    .sort((a, b) => a.ship_by_date - b.ship_by_date)
  const daO = new Set(quaHan.map((d) => d.order_sn))
  const moi = dons.filter((d) => {
    if (['CANCELLED', 'UNPAID'].includes(d.order_status) || daO.has(d.order_sn) || daBao.moi[d.order_sn]) return false
    const moc = msS(d.pay_time) || msS(d.create_time) // COD không có pay_time
    return moc > banTruoc && moc <= nowMs
  }).sort((a, b) => (a.pay_time || a.create_time) - (b.pay_time || b.create_time))
  const giaoLai = dons.filter((d) => d.order_status === 'RETRY_SHIP' && !daO.has(d.order_sn) && !daBao.giaoLai[d.order_sn])
  const ket = dons.filter((d) => d.order_status === 'SHIPPED' && !daBao.ket[d.order_sn]
    && nowMs - (msS(d.update_time) || msS(d.ship_by_date)) > KET_SAU)
  return { quaHan, moi, giaoLai, ket }
}

/** Ghi nhớ đã báo (🆕/🔁/🐢 báo 1 lần; ⏰ KHÔNG ghi nhớ — lặp tới khi giao). */
export function capNhatDaBao(tt, muc, nowMs) {
  const cu = tt?.daBao || trangThaiMoi().daBao
  const giu = (o) => Object.fromEntries(Object.entries(o).filter(([, t]) => nowMs - t < GIU_DA_BAO))
  const them = (o, ds) => { const r = giu({ ...o }); for (const d of ds) r[d.order_sn] = nowMs; return r }
  return { banTruoc: nowMs, daBao: {
    moi: them(cu.moi, muc.moi),
    giaoLai: them(cu.giaoLai, [...muc.giaoLai, ...muc.quaHan.filter((d) => d.order_status === 'RETRY_SHIP')]),
    ket: them(cu.ket, muc.ket),
  } }
}

function dongDon(d, { nowMs, kieu }) {
  const items = d.item_list || []
  const dau = items[0] ? `${String(items[0].item_name || '').slice(0, 40)} ×${items[0].model_quantity_purchased ?? 1}` : '(không rõ SP)'
  const them = items.length > 1 ? ` (+${items.length - 1} SP khác)` : ''
  const vd = (d.package_list || []).map((p) => p.tracking_number).filter(Boolean)[0] || d._vanDon
  let moc
  if (kieu === 'ket') moc = `giao từ ${gioNgay(msS(d.update_time) || msS(d.ship_by_date))}`
  else if (msS(d.ship_by_date)) moc = msS(d.ship_by_date) < nowMs ? `⚠️ QUÁ HẠN ${gioNgay(msS(d.ship_by_date))}` : `hạn ${gioNgay(msS(d.ship_by_date))}`
  return ['•', `\`${d.order_sn}\``, '·', `${dau}${them}`, '·', nhanTrangThai(d.order_status), moc ? `· ${moc}` : '', vd ? `· VĐ ${vd}` : '']
    .filter(Boolean).join(' ')
}

/** Tin nhắn (mỗi tin ≤ 2000 ký tự). Không có mục nào và không có cảnh báo → [] (không gửi). */
export function dinhDang(muc, { nowMs, canhBao = null }) {
  const MUC = [['quaHan', '⏰ **Sắp / đã quá hạn giao**'], ['moi', '🆕 **Đơn mới**'], ['giaoLai', '🔁 **Giao lại**'], ['ket', '🐢 **Kẹt vận chuyển (> 7 ngày)**']]
  const dong = []
  for (const [k, tieuDe] of MUC) {
    if (!muc[k]?.length) continue
    dong.push('', `${tieuDe} (${muc[k].length})`, ...muc[k].map((d) => dongDon(d, { nowMs, kieu: k })))
  }
  if (!dong.length && !canhBao) return []
  if (canhBao) dong.push('', canhBao)
  const tin = []
  let cur = `📦 **Shopee GWT — bản tin ${tenBanTin(nowMs)} ${ngayThang(nowMs)}**`
  for (const l of dong) {
    if (cur.length + 1 + l.length > 2000) { tin.push(cur); cur = l || '​' } else cur += '\n' + l
  }
  tin.push(cur)
  return tin
}

/** Dòng nhắc gia hạn Partner Key khi còn ≤ 14 ngày (bài học app Sales Tracking hết hạn 22/09 không ai biết). */
export function canhBaoKey(hetHan, nowMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(hetHan || ''))
  if (!m) return null
  const het = Date.UTC(+m[1], +m[2] - 1, +m[3]) - VN
  const con = Math.ceil((het - nowMs) / NGAY)
  const ngay = `${m[3]}/${m[2]}/${m[1]}`
  if (con < 0) return `🔑 Partner Key Shopee của Bắp ĐÃ HẾT HẠN ngày ${ngay} — gia hạn trên Shopee Open Platform rồi chạy lại shopee/cap-quyen.mjs.`
  if (con > 14) return null
  return `🔑 Partner Key Shopee của Bắp hết hạn ngày ${ngay} (còn ${con} ngày) — gia hạn trên Shopee Open Platform rồi chạy lại shopee/cap-quyen.mjs.`
}

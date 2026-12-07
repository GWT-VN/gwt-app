// admin/so-quy/mot-tin.mjs — sổ quỹ TỪNG TIN cho phiên Claude Admin (spec §6): xem / ghi / nhac / chuaXuLy (+ chế độ nháp)
// + baoCao (hỏi báo cáo quỹ theo kỳ, CHỈ ĐỌC — spec 2026-10-19-admin-khong-phat-sinh).
// Mọi phán quyết lấy từ bộ máy (quyetDinh / route / khaiQuy / parseEntry) — file này chỉ nối I/O, KHÔNG chép luật.
// Đầu vào đè (quy / loai / ghiChuThem) đến từ Claude = KHÔNG tin được: route() tự chặn quy; loai chỉ nhận đúng một ca.
import { voiKhoa, KHOA_GHI } from '../chung/khoa.mjs'
import { tinNhap } from '../chung/dm-nhap.mjs'
import * as discordThat from '../chung/discord.mjs'
import * as booksThat from '../bo-may/xet-duyet-chi-phi/books.mjs'
import { mirror as mirrorThat } from '../bo-may/xet-duyet-chi-phi/mirror.mjs'
import { khoangKy, baoCaoKy, readBooks, dm } from '../bo-may/xet-duyet-chi-phi/report.mjs'
import { layAnh, laTepAnh, taiAnhThat, thuNhoSips } from '../chung/anh.mjs'
import { CHANS, BOOKS, PAYERS, laKenh, dungItem, gomCum, dongCum, GOM_CUM_MS, quyetDinh, route, khaiQuy, parseEntry, luuAnhChungTu, nenRep, chanTrung, dongTrung, laChuKhac, laXacNhanKhac,
  repText, soTienTuAnh, THE_TU_ANH, dangGiuNghiTrung, REP_TAIL, BOQUA_EMOJI, LEGACY_BOQUA_EMOJI, NGHI_TRUNG, KHONG_THAY_TIEN, DA_XET_ANH,
  extractAmount, detectHoaDon, laReplyDinhAnh } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'

// Cửa sửa 7 ngày — khớp --days=7 của lượt quét và lời hứa "sửa thẳng tin này trong vòng 7 ngày" (REP_TAIL).
const CUA_SUA_MS = 7 * 86400000
// Ca DUY NHẤT được đè loai (spec §6.3): kênh Trang, bộ máy báo thiếu tiền tố thu/chi.
const THIEU_TIEN_TO = 'kênh Trang: thiếu tiền tố'
const ID = /^\d{15,21}$/ // snowflake Discord — chat_id/msgId từ Claude đi vào đường dẫn REST
const LOI_NHAN_MAX = 1500
// Đè phải KHỚP chữ trong tin (review I1 — Claude/tin nhắn không tin được, luật ở lệnh chứ không ở lời dặn).
// quy: tin chứa NGUYÊN cụm, chỉ rơi dấu thanh. Bỏ dấu thanh nhưng GIỮ dấu mũ/móc: chữ có mũ/móc thì phải đúng
// mũ/móc của từ gốc ("tâm" là từ đúng chính tả khác → "trung tâm ứng dụng" không phải "tạm ứng").
const CUM_QUY = { tamung: /(?<!\p{L})tam\s*[uư]ng(?!\p{L})/u, tienmat: /(?<!\p{L})ti[eê]n\s*m[aă]t(?!\p{L})/u }
const boThanh = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC').toLowerCase()
// loai: tin MỞ ĐẦU bằng thu/chi dính liền "-" hoặc "." (dạng bộ máy không đọc) — chữ đó phải đúng loai đè.
const TIEN_TO_DINH = /^\s*(thu|chi)[-.]/i

// ── Bắp đọc tin KHÔNG theo cú pháp (Dũng 2026-11-27) — đối số `doc` của ghi() ─────────────────────────────────────
// Ca thật kênh chị Trang: chị Hiền nhờ chị Trang thanh toán hộ (3tr hải quan — không ảnh, có STK; 800k token — có ảnh) — tin
// không mở đầu "chi" nên bộ máy 📷/⚠️ rồi ⌛, khoản biến mất. Bắp đọc ngữ cảnh (thu/chi, số tiền, nội dung, có phải ĐỀ NGHỊ THANH
// TOÁN không); bộ máy chỉ RÀO: kênh Trang, tin gốc, bộ máy báo thiếu ảnh/thiếu tiền tố, số tiền có trong chữ, quỹ + hoá đơn + chặn
// trùng vẫn do bộ máy. Đề nghị thanh toán được ghi khi CHƯA có ảnh (chứng từ thanh toán chưa thể có) + nhắc bổ sung MỘT lần (tin vào
// _state nên không bao giờ xét lại). Lượt quét định kỳ (không có Bắp) KHÔNG đi đường này.
export const DE_NGHI_GHI_CHU = 'Đề nghị thanh toán — chưa có chứng từ'
export const nhacChungTu = (authorId) => `${authorId ? `<@${authorId}> ` : ''}✅ **Đã ghi sổ** khoản đề nghị thanh toán này. ` +
  'Sổ chưa có chứng từ thanh toán — thanh toán xong nhớ **bổ sung chứng từ** (bill chuyển khoản / hoá đơn) vào sổ thủ công.'
const boMa = (s) => String(s ?? '').replace(/<@[!&]?\d+>|<#\d+>|<a?:\w+:\d+>|https?:\/\/\S+/g, ' ')
// Ngày ghi bù ở đầu tin: đường Bắp đọc lấy ngày nhắn — có ngày đầu tin thì không ghi (sai ngày im lặng), để người gửi theo cú pháp.
const NGAY_DAU = /^\s*(?:ng[àa]y\s*[:：]?\s*)?\d{1,2}\/\d{1,2}/i
// Số tiền "có trong chữ": số có dấu hiệu tiền (đ/k/tr/chấm nghìn) như bộ máy đọc; không có số nào như vậy mới xét số trơn ≥ 4
// chữ số (bỏ năm) — để STK/SĐT không lọt khi tin đã có số tiền thật.
function soTienTrongChu(chu) {
  const a = extractAmount(chu)
  if (a) return a.vals
  return [...chu.matchAll(/(?<![\p{L}\d]|\d[.,/])\d{4,}(?!\d|[.,/]\d)/gu)].map((x) => Number(x[0])).filter((n) => !(n >= 1900 && n <= 2099))
}
// Kiểm HÌNH của doc trước khi giữ khoá (đầu vào từ Claude = không tin được).
function kiemDoc(doc, msgId, { quy, loai, soTienAnh }) {
  if (quy || loai != null || soTienAnh !== undefined) tuChoi('không ghi được', msgId, 'doc (Bắp đọc tin) không dùng kèm quy/loai/so_tien_anh')
  if (!['thu', 'chi'].includes(doc?.loai)) tuChoi('không ghi được', msgId, 'doc.loai phải là thu hoặc chi')
  if (!(Number.isSafeInteger(doc.soTien) && doc.soTien > 0)) tuChoi('không ghi được', msgId, 'doc: số tiền phải là số nguyên VND > 0')
  const noiDung = String(doc.noiDung ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)
  if (!noiDung) tuChoi('không ghi được', msgId, 'doc: thiếu nội dung khoản')
  return { loai: doc.loai, soTien: doc.soTien, noiDung, deNghiThanhToan: doc.deNghiThanhToan === true }
}

export const phuThuocSoQuyThat = () => ({ discord: discordThat, books: booksThat, drive: { luuAnh: luuAnhChungTu }, mirror: mirrorThat, bao: { docSo: readBooks, dm } })
export const TU_CHOI_BAO_CAO = 'Báo cáo quỹ chỉ gửi cho người phụ trách sổ quỹ.'
export const DA_GUI_DM = '📬 Đã gửi báo cáo quỹ qua tin nhắn riêng.'

// Che chuỗi dài kiểu ID sheet/Drive/token trong lỗi lọt từ thư viện (id tin Discord ≤ 20 chữ số nên vẫn đọc được).
const che = (e) => new Error(String(e?.message ?? e).replace(/[A-Za-z0-9_-]{25,}/g, '…'))
const boc = (f) => async (...a) => { try { return await f(...a) } catch (e) { throw che(e) } }
const tuChoi = (loi, msgId, lyDo) => { throw new Error(`${loi} tin ${msgId}: ${lyDo}`) }
// Bước phụ sau commit (react/xoá rep/mirror): hỏng không được làm ghi() ném — sổ đã ghi, ném là Claude ghi lại.
async function thu(fn, ten, canhBao) { try { await fn() } catch (e) { canhBao.push(`${ten} lỗi: ${che(e).message}`) } }
// Nháp: { nhap: { viec, …trường, tin } } — admin/chung/dm-nhap.mjs dựng chữ DM. tin = tin gốc (kênh theo tên, chữ đã gộp forward; số ảnh dm-nhap đếm từ ảnh đính trực tiếp;
// khoản gộp cụm → số ảnh cả cụm).
const nhapQuy = (viec, m, item, truong = {}) => ({ nhap: { viec, ...truong, tin: { ...tinNhap(m, { kenh: item.channel, chu: item.content }), ...(item.cum && { so_anh: item.images.length }) } } })
const tienQuy = (p) => (p.usd ? `${p.usd.raw} (chưa quy VND)` : `${(Number(p.amount) || 0).toLocaleString('vi-VN')}đ`) // như route()

export function taoSoQuy({ discord, books, drive, mirror, bao, che_do = 'nhap', now = Date.now, taiAnh = taiAnhThat, thuNho = thuNhoSips, env = process.env }) {
  const nhap = che_do === 'nhap'
  // Nháp không ghi gì nên không giữ khoá (khỏi chờ lượt 20:30). Thật: khoá chung với job launchd (R3).
  const chay = (fn) => (nhap ? fn() : voiKhoa(KHOA_GHI, fn))
  // Tin đã được xem ảnh trong phiên này (R8) — mất khi phiên khởi động lại; dấu bền nằm ở _rep (DA_XET_ANH).
  const daXemAnh = new Set()

  // Rào id / kênh / tin dùng chung cho mọi lệnh đọc một tin (xem/ghi/nhac/anh) → { m, c, b }.
  async function layTinDung(chat_id, msgId) {
    if (!ID.test(chat_id) || !ID.test(msgId)) throw new Error('chat_id/message_id phải là id Discord (15–21 chữ số)')
    const c = CHANS[chat_id]
    if (!laKenh(chat_id, c) || c.route !== 'fund' || !BOOKS[c.book]) throw new Error(`kênh ${chat_id} không phải kênh sổ quỹ`)
    const m = await discord.layTin(chat_id, msgId)
    if (!m) throw new Error(`không thấy tin ${msgId} trong kênh này`)
    // Tin phải ĐÚNG là tin đã hỏi, trong ĐÚNG kênh đã hỏi — không thì một tin kênh khác bị chấm theo luật sổ quỹ rồi ghi sổ.
    if (String(m.channel_id) !== chat_id || String(m.id) !== msgId) throw new Error(`tin ${msgId} không thuộc kênh ${chat_id}`)
    return { m, c, b: BOOKS[c.book] }
  }
  // Dòng sổ (mọi tab của sổ) để chặn ghi trùng — đọc MỘT lần mỗi lần tính; lỗi đọc → ném (không ghi khi chưa kiểm được trùng).
  const docSo = (b) => books.docDongSo(b.sheetId, Object.values(b.tabs || {}))

  // Khoản chứa tin m — cụm gửi liền quanh nó (gomCum của bộ máy, Dũng 2026-10-21): id tin nào trong cụm cũng ra CÙNG khoản.
  // → { item, m (tin thô của khoản = tin chữ khi gộp), thanh (tin thô cả cụm, theo thứ tự), non (cụm còn mới < GOM_CUM_MS) }
  // | { ket_qua: 'im' } (tin rỗng). Đọc tin lân cận hỏng: tin còn mới (< GOM_CUM_MS) → cho (lượt quét gộp sau); cũ hơn → xét lẻ như cũ.
  async function khoanCua(m, chat_id, c, seen, repped) {
    const dung = (x) => dungItem(x, chat_id, c, { expired: Date.parse(x.timestamp) < now() - CUA_SUA_MS, rep: repped.get(String(x.id)) || null })
    const item = dung(m)
    if (!item) return { ket_qua: 'im', reason: 'tin rỗng' }
    const le = { item, m, thanh: [m], non: false }
    if (item.expired) return le
    // Reply của người chi kèm ảnh → có thể là reply chuyển khoản gộp vào tin xin chi (gopTraLoiChi): đọc tin quanh TIN GỐC.
    // Reply khác → xét lẻ như cũ. Tin gốc thô lấy từ referenced_message (lanCan không trả chính tin neo).
    const traLoiChi = item.replyToId && laReplyDinhAnh(item, PAYERS)
    if (item.replyToId && !traLoiChi) return le
    const neo = traLoiChi ? item.replyToId : item.id
    let lan
    try { lan = await discord.lanCan(chat_id, neo) } catch { return !traLoiChi && now() - item.ts < GOM_CUM_MS ? { ket_qua: 'cho', reason: 'chờ tin gửi liền' } : le }
    const tho = new Map([...lan, m, ...(traLoiChi && m.referenced_message ? [m.referenced_message] : [])].map((x) => [String(x.id), x]))
    const { items, cho } = gomCum(dongCum([...tho.values()], { seen, dung }), { now: now(), payers: PAYERS })
    const k = items.find((x) => x.id === item.id || x.cumIds?.includes(item.id)) ?? item
    const ids = new Set([k.id, ...(k.cumIds ?? [])])
    // non theo cả tin chính: gọi bằng id reply CK (reply không vào cho) vẫn chờ khi cụm tin gốc còn mới — như gọi bằng id tin gốc.
    return { item: k, m: tho.get(k.id), non: cho.has(item.id) || cho.has(k.id), thanh: [...tho.values()].filter((x) => ids.has(String(x.id))).sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1)) }
  }
  // Rào + NẠP LẠI _state/_rep mỗi lần + khoanCua → { m, c, b, thanh, seen?, repped?, item?, non?, ket_qua?/reason? (bot/ghim/đã xử lý/rỗng) }.
  async function docKhoan(chat_id, msgId) {
    const { m, c, b } = await layTinDung(chat_id, msgId)
    const le = { m, c, b, thanh: [m] }
    if (m.author?.bot) return { ...le, ket_qua: 'im', reason: 'tin của bot' }
    if (m.pinned) return { ...le, ket_qua: 'im', reason: 'tin ghim — nội quy kênh, không phải giao dịch' }
    const [seen, repped] = await Promise.all([books.loadProcessed(b.sheetId), books.loadRepped(b.sheetId)])
    if (seen.has(String(m.id))) return { ...le, ket_qua: 'da_xu_ly' }
    return { ...le, seen, repped, ...(await khoanCua(m, chat_id, c, seen, repped)) }
  }

  // Đọc lại tin (+ cụm) + dòng sổ khi sắp ghi, mỗi lần (không tin bản cũ) → { ket_qua, reason } | { item, b, k, m, khac? }.
  // soTienAnh (đã kiểm nguyên dương ở ghi): chỉ nhận khi bộ máy báo đúng "không thấy số tiền" cho tin có ảnh đính trực tiếp.
  async function tinh(chat_id, msgId, { soTienAnh, deNghiThanhToan } = {}) {
    chat_id = String(chat_id); msgId = String(msgId)
    const { m, c, b, seen, repped, item, non, ket_qua, reason } = await docKhoan(chat_id, msgId)
    if (ket_qua) return { ket_qua, reason }
    let k = quyetDinh(item, { payers: PAYERS })
    // Cụm còn mới mà chưa đủ (chỉ ảnh chưa có chữ / chữ thiếu ảnh) → chờ tin gửi liền, không đụng gì; lượt sau xử lý.
    // Đề nghị thanh toán Bắp đã đọc (ghi doc) không chờ ảnh: chứng từ thanh toán chưa thể có, mà lượt quét sau không có Bắp —
    // chờ là khoản lại rơi về 📷. Ảnh lỡ gửi liền sau đó thành tin rời (bộ máy nhắc như cũ).
    if (non && !item.cum && ((!String(item.content).trim() && item.hasDirectImg) || (k.loai === 'thieu_anh' && !deNghiThanhToan))) return { ket_qua: 'cho', reason: 'chờ tin gửi liền' }
    // Cụm gộp còn mới mà tin CUỐI là tin ảnh (chữ trước, ảnh sau) → còn ảnh nữa có thể tới; ghi bây giờ thì ảnh sau mồ côi.
    // Lượt quét ghi khi cụm đủ GOM_CUM_MS. Ảnh trước, chữ sau (ca Bình) → tin chữ là tin cuối → ghi ngay.
    if (non && item.cum?.some((x) => BigInt(x.id) > BigInt(item.id))) return { ket_qua: 'cho', reason: 'chờ tin gửi liền' }
    let dongSo // đọc MỘT lần cho lần tính này
    const docSoMotLan = async () => (dongSo ??= await docSo(b))
    if (soTienAnh !== undefined) {
      // Đang giữ nghi trùng từ ảnh: số đã ghi nhận trong _rep là chuẩn — không nhận số đọc lại (fix round 4).
      if (dangGiuNghiTrung(item) && soTienTuAnh(item.repReason) !== undefined) throw new Error(`không ghi được tin ${msgId}: tin đang giữ nghi trùng — chờ 'khác' hoặc sửa tin`)
      if (k.loai !== 'nhac' || !k.reason.startsWith(KHONG_THAY_TIEN) || !item.hasDirectImg)
        tuChoi('không ghi được', msgId, `số tiền từ ảnh chỉ cho tin có ảnh đính trực tiếp mà bộ máy báo "${KHONG_THAY_TIEN}" (bộ máy: ${k.reason ?? k.loai})`)
      k = quyetDinh(item, { payers: PAYERS, soTienAnh })
      // Ảnh đọc ra khoản trùng (fix round 3, N2): ghi() GIỮ "nghi trùng" (⚠️ + lời nhắc chuẩn, số ảnh ghi vào _rep) — không tự đóng.
      const d = k.loai === 'ghi' && k.p.amount > 0 ? dongTrung(k, await docSoMotLan(), { giu: !!item.wasRepped }) : null
      if (d) return { ket_qua: 'nhac', item, b, k: chanTrung(k, [d], { giu: !!item.wasRepped }), m, trungAnh: { d, k1: k } }
    }
    if (k.loai === 'ghi' && k.p.amount > 0) k = chanTrung(k, await docSoMotLan(), { giu: !!item.wasRepped })
    if (k.loai === 'im' && item.replyToId && laChuKhac(item.content)) {
      const x = await xetKhac(item, chat_id, c, b, seen, repped)
      if (x) return x
    }
    return { ket_qua: k.loai, item, b, k, m }
  }

  // Trả lời đúng chữ "khác" của TÁC GIẢ — vào tin gốc, hoặc vào lời nhắc của bot (_rep!B) — cho khoản đang NGHI TRÙNG →
  // xac_nhan_khac: ghi tin gốc, bỏ kiểm trùng (k = verdict "ghi" của tin gốc). Không phải ca đó → null (trả lời vẫn "im" như cũ).
  // Đọc tin gốc hỏng → ném: để lượt sau, không ✅ trả lời khi chưa ghi được tin gốc.
  async function xetKhac(r, chat_id, c, b, seen, repped) {
    const gocId = [...repped].find(([, v]) => v.repMsgId && v.repMsgId === r.replyToId)?.[0] ?? r.replyToId
    if (!ID.test(gocId) || seen.has(gocId)) return null
    const g = await discord.layTin(chat_id, gocId)
    if (!g || String(g.channel_id) !== chat_id || String(g.id) !== gocId || g.author?.bot || g.pinned) return null
    const { item: gi, m: gm } = await khoanCua(g, chat_id, c, seen, repped) // tin gốc là khoản gộp → cả cụm
    // Cùng luật với lượt quét (laXacNhanKhac): tác giả, "khác" thuần không ảnh, gửi SAU lời nhắc "nghi trùng" mới nhất.
    if (!gi || !laXacNhanKhac(r, gi)) return null
    const kg = quyetDinh(gi, { payers: PAYERS, soTienAnh: soTienTuAnh(gi.repReason) }) // giữ từ ảnh → ghi bằng số ảnh đã ghi nhận
    // "khác" hợp lệ giải phóng tin giữ kể cả khi dòng trùng đã bị xoá/sửa (fix round 4) — chỉ cần tin gốc ghi được.
    if (kg.loai !== 'ghi' || !(kg.p.amount > 0)) return null
    return { ket_qua: 'xac_nhan_khac', item: gi, b, k: kg, m: gm, khac: r }
  }

  async function xem(chat_id, msgId) {
    const x = await tinh(chat_id, msgId)
    if (!x.k) return { ket_qua: x.ket_qua, reason: x.reason, du_kien: null, khai_quy: false }
    const { k, b, item } = x
    const rt = k.rt && !k.rt.skip ? k.rt : null
    return {
      ket_qua: x.ket_qua, // xac_nhan_khac: k là verdict "ghi" của tin GỐC
      reason: k.reason ?? k.rt?.reason,
      // reply_chung_tu: bản dự kiến là của giao dịch GỐC (rt từ quyetDinh, không tính lại).
      du_kien: rt && { so: b.label, tab: rt.tab, loai: rt.loai, so_tien: k.p.amount, hoa_don: k.p.hoaDon || 'Không', dien_giai: k.p.noiDung, ngay: k.p.ngay, ghi_chu: k.p.ghiChu || '' },
      khai_quy: khaiQuy(item.cfg, item.content), // theo luật kênh: kênh Trang chỉ chữ "tạm ứng" là khai
    }
  }

  async function donRep(item, canhBao) {
    if (!item.wasRepped) return
    await thu(() => discord.unreact(item.channelId, item.id, '⚠️'), 'gỡ ⚠️', canhBao)
    if (item.repMsgId) await thu(() => discord.xoa(item.channelId, item.repMsgId), `xoá rep ${item.repMsgId}`, canhBao)
  }
  const kem = (canhBao) => (canhBao.length ? ` — lưu ý: ${canhBao.join('; ')}` : '')

  // Bắp đọc (doc đã qua kiemDoc) → verdict "ghi" dựng từ phần đọc; mọi rào ở đây, không ở lời dặn Bắp.
  async function bapDoc({ item, b, k }, d, msgId) {
    if (!item.cfg?.loaiTuTienTo) tuChoi('không ghi được', msgId, 'Bắp đọc tin chỉ áp kênh chị Trang')
    if (item.replyToId) tuChoi('không ghi được', msgId, 'tin trả lời không vào sổ — chỉ tin gốc')
    if (k.loai === 'ghi') tuChoi('không ghi được', msgId, 'bộ máy tự ghi được tin này — gọi ghi_tin_quy không kèm doc')
    if (!(k.loai === 'thieu_anh' || (k.loai === 'nhac' && String(k.reason).startsWith('kênh Trang'))))
      tuChoi('không ghi được', msgId, `Bắp đọc chỉ khi bộ máy báo thiếu ảnh hoặc thiếu tiền tố (bộ máy: ${k.reason ?? k.loai})`)
    if (!item.hasDirectImg && !d.deNghiThanhToan) tuChoi('không ghi được', msgId, 'khoản không kèm ảnh chỉ ghi khi là đề nghị thanh toán')
    const chu = boMa(item.content)
    if (!soTienTrongChu(chu).includes(d.soTien)) tuChoi('không ghi được', msgId, `số tiền ${d.soTien.toLocaleString('vi-VN')}đ không có trong chữ của tin`)
    if (NGAY_DAU.test(chu)) tuChoi('không ghi được', msgId, 'tin ghi ngày ở đầu — cần người gửi gõ lại theo cú pháp')
    const ghiChu = [d.deNghiThanhToan && DE_NGHI_GHI_CHU, `Bắp đọc: ${d.loai} ${d.soTien.toLocaleString('vi-VN')}đ`].filter(Boolean).join('; ')
    const p = { amount: d.soTien, loai: d.loai, hoaDon: detectHoaDon(item.content || ''), ngay: booksThat.toDMY(item.date), noiDung: d.noiDung, ncc: '', ghiChu }
    const rt = route(item, p) // quỹ ("quỹ chị Trang") + hoá đơn mơ hồ: bộ máy quyết trên chữ gốc
    if (rt.skip) tuChoi('không ghi được', msgId, rt.reason)
    const k2 = chanTrung({ loai: 'ghi', p, rt }, await docSo(b), { giu: !!item.wasRepped })
    if (k2.loai !== 'ghi') tuChoi('không ghi được', msgId, k2.reason)
    return k2
  }

  async function ghi(chat_id, msgId, { quy, loai, ghiChuThem, soTienAnh, doc } = {}) {
    // Số tiền Bắp đọc từ ảnh: số nguyên VND > 0, không trần (không bịa trần) — đúng ca thì tinh() quyết.
    if (soTienAnh !== undefined && !(Number.isSafeInteger(soTienAnh) && soTienAnh > 0))
      throw new Error(`không ghi được tin ${msgId}: số tiền từ ảnh phải là số nguyên VND > 0`)
    const d = doc !== undefined ? kiemDoc(doc, msgId, { quy, loai, soTienAnh }) : null
    return chay(async () => {
      const x = await tinh(chat_id, msgId, { soTienAnh, deNghiThanhToan: d?.deNghiThanhToan })
      if (x.ket_qua === 'da_xu_ly') return `da_xu_ly: tin ${msgId} đã có trong sổ — không ghi lại`
      if (x.trungAnh) return giuTinTrung(x)
      if (!x.k) tuChoi('không ghi được', msgId, x.reason)
      const { b, m } = x
      const goc = x.item // tin như người gửi viết (bản đè loai chỉ là bản sao cho bộ máy)
      let { item, k } = x
      if (d) k = await bapDoc(x, d, msgId)
      // Đè loai = chạy lại bộ máy trên BẢN SAO có tiền tố chuẩn "<loai>: " (parseEntry cắt nó khỏi diễn giải). Tin Discord không đổi.
      if (loai != null) {
        if (!['thu', 'chi'].includes(loai) || !item.cfg.loaiTuTienTo || k.loai !== 'nhac' || !k.reason.startsWith(THIEU_TIEN_TO))
          tuChoi('không được đè', msgId, `đè thu/chi chỉ cho kênh Trang khi bộ máy báo thiếu tiền tố (bộ máy: ${k.reason ?? k.loai})`)
        const tt = String(item.content ?? '').match(TIEN_TO_DINH)
        if (tt?.[1].toLowerCase() !== loai)
          tuChoi('không được đè', msgId, `tin không mở đầu bằng "${loai}-" / "${loai}." — đè thu/chi chỉ khi tin tự ghi đúng chữ đó`)
        // Thay tiền tố dính bằng tiền tố chuẩn (không nối thêm) — diễn giải khỏi mang "chi."
        const ban = { ...item, content: item.content.replace(TIEN_TO_DINH, `${loai}: `) }
        let k2 = quyetDinh(ban, { payers: PAYERS })
        if (k2.loai === 'ghi' && k2.p.amount > 0) k2 = chanTrung(k2, await docSo(b), { giu: !!item.wasRepped }) // bản sao ghi được → cũng qua chặn ghi trùng
        // Tiền tố đứng TRƯỚC ngày ghi bù đầu tin ("6/8: …") làm parser bỏ ngày đó → sai ngày im lặng. Không đè, để người sửa tin.
        if (k2.loai === 'ghi' && k2.p.ngay !== parseEntry(item).ngay)
          tuChoi('không được đè', msgId, 'tin ghi ngày ở đầu — thêm tiền tố sẽ mất ngày ghi bù, cần người gửi sửa tin')
        item = ban; k = k2
      }
      if (!['ghi', 'reply_chung_tu', 'thieu_anh'].includes(k.loai)) tuChoi('không ghi được', msgId, k.reason ?? `bộ máy báo "${k.loai}"`)
      if (quy && (k.loai !== 'ghi' || x.khac)) tuChoi('không được đè', msgId, `bộ máy báo "${x.khac ? x.ket_qua : k.loai}" — đè quỹ chỉ áp cho khoản ghi được`)
      if (quy && !CUM_QUY[quy]?.test(boThanh(item.content))) tuChoi('không được đè', msgId, `tin không có cụm quỹ khớp "${quy}" — đè quỹ chỉ khi tin tự ghi cụm đó`)
      const canhBao = []

      if (k.loai === 'ghi') {
        const de = quy ? { quy } : {} // route xét de.quy theo truthy — giữ cùng nghĩa
        let p = k.p
        if (quy || loai != null) {
          const them = String(ghiChuThem ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || quy || loai
          p = { ...p, ghiChu: [p.ghiChu, `Bot đọc: ${them}`].filter(Boolean).join('; ') } // cột M luôn NỐI "; "
        }
        let rt = route(item, p, '', de)
        if (rt.skip) tuChoi('không được đè', msgId, rt.reason) // chỉ tới đây khi đè quy (route tự chặn)
        const khac = x.khac // xac_nhan_khac: item/m là tin GỐC, khac là tin trả lời "khác"
        const tomTat = `${rt.summary} · ngày ${p.ngay}${p.ghiChu ? ` · ghi chú: ${p.ghiChu}` : ''} (tin ${item.id})${khac ? ` · nghi trùng nhưng tác giả trả lời "khác" (tin ${khac.id})` : ''}`
        if (nhap) return nhapQuy('ghi_quy', m, goc, { so: b.label, tab: rt.tab, loai: rt.loai, tien: tienQuy(p), hoa_don: p.hoaDon || 'Không',
          dien_giai: p.noiDung, ngay: p.ngay, ghi_chu: p.ghiChu || '', ...(soTienAnh !== undefined && { doc_anh: true }), ...(khac && { khac: true }),
          ...(d && { bap_doc: true, de_nghi_thanh_toan: d.deNghiThanhToan }) })
        // Như lượt quét: Drive lỗi vẫn ghi sổ, link trống.
        let link = ''
        try { link = await drive.luuAnh(item, p, rt) } catch (e) { canhBao.push(`lưu Drive lỗi, link trống: ${che(e).message}`) }
        if (link) rt = route(item, p, link, de)
        // Trả lời "khác" (và tin ảnh của khoản gộp) vào _state CÙNG lần ghi tin gốc (như lượt quét) — chưa ghi được tin gốc thì không được ✅.
        const cum = item.cum ?? []
        await books.commit({ sheetId: b.sheetId, tab: rt.tab, rows: [rt.row], msgIds: [item.id, ...cum.map((x) => x.id), ...(khac ? [khac.id] : [])] })
        // ✅ CHỈ sau commit (bất biến ✅ = đã ghi sổ); tin từng ⚠️ → dọn ⚠️ + rep "CHƯA vào sổ" trước. Khoản gộp: mọi tin gỡ 📷 (tin chữ từng 📷).
        for (const x of [item, ...cum]) {
          await donRep(x, canhBao)
          if (cum.length || d) await thu(() => discord.unreact(x.channelId, x.id, BOQUA_EMOJI), `gỡ ${BOQUA_EMOJI}`, canhBao) // Bắp đọc: tin có thể đã 📷
          await thu(() => discord.react(x.channelId, x.id, rt.emoji), 'react ✅', canhBao)
        }
        // Nhắc bổ sung chứng từ MỘT lần: tin đã vào _state nên không lượt nào xét lại. Hỏng → chỉ cảnh báo (sổ đã ghi).
        if (d?.deNghiThanhToan) await thu(() => discord.reply(item.channelId, item.id, nhacChungTu(item.authorId),
          { mentions: item.authorId ? [String(item.authorId)] : [] }), 'nhắc bổ sung chứng từ', canhBao)
        if (khac) { await donRep(khac, canhBao); await thu(() => discord.react(khac.channelId, khac.id, '✅'), 'react ✅ trả lời "khác"', canhBao) }
        await thu(() => mirror(), 'mirror', canhBao)
        return `đã ghi: ${tomTat}${kem(canhBao)}`
      }

      if (k.loai === 'reply_chung_tu') {
        const { p: gp, rt: grt } = k
        if (grt.skip) tuChoi('không ghi được', msgId, `tin gốc ${item.refItem.id} chưa vào sổ được (${grt.reason}) — sửa tin gốc trước`)
        const tomTat = `đính ${item.images.length} ảnh chứng từ → giao dịch gốc ${item.refItem.id} · ${b.label}/${grt.tab}`
        if (nhap) return nhapQuy('dinh_chung_tu', m, goc, { so: b.label, tab: grt.tab, so_anh: item.images.length, goc: { tac_gia: item.refItem.author, chu: item.refItem.content } })
        if (!(await drive.luuAnh(item, gp, grt, { vaoTin: item.refItem.id })))
          tuChoi('không ghi được', msgId, 'không tải được ảnh hoặc sổ chưa có thư mục Drive')
        // rows rỗng → CHỈ đánh dấu _state cho reply, không thêm dòng sổ (khoản gốc đã trỏ link tới folder này).
        await books.commit({ sheetId: b.sheetId, tab: grt.tab, rows: [], msgIds: [item.id] })
        await donRep(item, canhBao)
        await thu(() => discord.react(item.channelId, item.id, '✅'), 'react ✅', canhBao)
        return `đã ghi: ${tomTat}${kem(canhBao)}`
      }

      // thieu_anh: 📷, không ghi sổ, không _state (người gửi đính ảnh vào tin thì lượt sau ghi được).
      const tomTat = `dán ${BOQUA_EMOJI} tin ${item.id} — có số tiền nhưng không kèm ảnh chứng từ, không ghi sổ`
      if (nhap) return nhapQuy('dan_anh_thieu', m, goc)
      await donRep(item, canhBao)
      await thu(() => discord.unreact(item.channelId, item.id, LEGACY_BOQUA_EMOJI), `gỡ ${LEGACY_BOQUA_EMOJI}`, canhBao)
      await thu(() => discord.react(item.channelId, item.id, BOQUA_EMOJI), `react ${BOQUA_EMOJI}`, canhBao)
      return `đã ${tomTat}${kem(canhBao)}`
    })
  }

  // Ảnh đọc ra khoản trùng (controller fix round 3, N2 — thay "đóng tin" của fix round 1): GIỮ như đường gõ số. ⚠️ + lời nhắc nghi
  // trùng chuẩn của bộ máy (repText — nêu dòng đã có); _rep lý do "nghi trùng: … · từ ảnh: <số>" (thẻ = số Bắp đọc, để "khác" ghi
  // bằng số đó, kể cả ở lượt quét); 0 dòng, không ✅. Lượt quét để yên tin giữ chưa sửa (xetMotTinLuot); ⌛ dùng chữ không mời gửi lại.
  async function giuTinTrung({ item, b, m, k, trungAnh: { k1 } }) {
    const lyDo = k.reason + THE_TU_ANH(k1.p.amount)
    const text = repText(item.authorId, lyDo)
    if (!nenRep({ wasRepped: item.wasRepped, repReason: item.repReason, reason: lyDo })) return `đã giữ rồi: tin ${item.id} (nghi trùng, cùng dòng) — không nhắc lại`
    if (nhap) return nhapQuy('nhac', m, item, { loi_nhac: text })
    const canhBao = []
    await thu(() => discord.react(item.channelId, item.id, '⚠️'), 'react ⚠️', canhBao)
    if (item.wasRepped && item.repMsgId) await thu(() => discord.xoa(item.channelId, item.repMsgId), `xoá rep cũ ${item.repMsgId}`, canhBao)
    const repMsgId = await discord.reply(item.channelId, item.id, text, { mentions: item.authorId ? [String(item.authorId)] : [] })
    // Không id lời nhắc → không ghi _rep (như nhac): lượt quét cần id để biết tin đã giữ từ lúc nào. Gọi lại được.
    if (!repMsgId) throw new Error(`không giữ được tin ${item.id}: Discord không nhận lời nhắc — thử lại sau`)
    await books.markRepped(b.sheetId, [{ msgId: item.id, repMsgId, reason: lyDo }])
    return `đã giữ (nghi trùng): tin ${item.id} — số trên ảnh ${tienQuy(k1.p)} trùng dòng đã có; chờ tác giả trả lời "khác"${kem(canhBao)}`
  }

  async function nhac(chat_id, msgId, loiNhan) {
    return chay(async () => {
      const x = await tinh(chat_id, msgId)
      if (x.k?.loai !== 'nhac') throw new Error(`không nhắc được tin ${msgId}: bộ máy báo "${x.ket_qua}"`)
      const { item, b, k, m } = x
      // Tin đang giữ "nghi trùng" chưa sửa (như lượt quét — xetMotTinLuot): không đổi lý do, không đăng lại.
      if (dangGiuNghiTrung(item) && !k.reason.startsWith(NGHI_TRUNG)) return `đang giữ nghi trùng: tin ${item.id} — chờ tác giả trả lời "khác", không nhắc lại`
      const loi = String(loiNhan ?? '').trim()
      if (!loi) throw new Error(`không nhắc được tin ${msgId}: thiếu lời nhắn`)
      if (loi.length > LOI_NHAN_MAX) throw new Error(`không nhắc được tin ${msgId}: lời nhắn quá ${LOI_NHAN_MAX} ký tự`)
      // R8 "xét lại 1 lần": phiên này đã xem ảnh tin "không thấy số tiền" (xem_anh_quy) mà vẫn phải nhắc → lý do lưu kèm dấu DA_XET_ANH
      // để quét bù ca_thieu_so_tien không đưa lại (nenRep bỏ dấu khi so, nên lượt 20:30 vẫn coi là cùng lý do).
      const xetAnh = daXemAnh.has(item.id) && k.reason.startsWith(KHONG_THAY_TIEN)
      const luu = xetAnh ? k.reason + DA_XET_ANH : k.reason
      // Đã nhắc ĐÚNG lý do này rồi → không xoá-đăng lại (luật nenRep của lượt quét; nhắc lại hằng ngày là việc lượt 20:30).
      if (!nenRep({ wasRepped: item.wasRepped, repReason: item.repReason, reason: k.reason })) {
        if (!xetAnh || String(item.repReason).endsWith(DA_XET_ANH) || nhap) return `đã nhắc rồi: tin ${item.id} (cùng lý do) — không nhắc lại`
        await books.markRepped(b.sheetId, [{ msgId: item.id, repMsgId: item.repMsgId, reason: luu }]) // giữ id lời nhắc đang treo
        return `đã nhắc rồi: tin ${item.id} (cùng lý do) — không nhắc lại; ghi nhận đã xét ảnh`
      }
      // Khuôn như repText của lượt quét: reply KHÔNG có câu "sửa thẳng tin này" (sửa reply vô ích, phải gửi tin mới).
      const who = item.authorId ? `<@${item.authorId}> ` : ''
      // Nghi trùng: sửa tin không cứu được → không câu "sửa thẳng tin này" (như repText của bộ máy).
      const text = item.replyToId ? `${who}⚠️ **Reply này KHÔNG vào sổ.**\n${loi}` : `${who}⚠️ **Khoản này CHƯA vào sổ.**\n${loi}${k.reason.startsWith(NGHI_TRUNG) ? '' : REP_TAIL}`
      if (nhap) return nhapQuy('nhac', m, item, { loi_nhac: text })
      const canhBao = []
      await thu(() => discord.react(item.channelId, item.id, '⚠️'), 'react ⚠️', canhBao)
      // Mỗi khoản chỉ ĐÚNG MỘT tin nhắc: xoá rep cũ (id lấy từ _rep!B, không đoán) trước khi rep mới.
      if (item.wasRepped && item.repMsgId) await thu(() => discord.xoa(item.channelId, item.repMsgId), `xoá rep cũ ${item.repMsgId}`, canhBao)
      // Lời nhắn do Claude viết → chỉ được ping đúng tác giả (lượt quét dùng parse:users vì chữ rep do code tự dựng).
      const repMsgId = await discord.reply(item.channelId, item.id, text, { mentions: item.authorId ? [String(item.authorId)] : [] })
      // Reply hỏng / không trả id (429) → ném, KHÔNG markRepped (như chấm công): _rep không id thì rep "CHƯA vào sổ"
      // không bao giờ tự xoá được sau khi người gửi sửa tin. Gọi lại được.
      if (!repMsgId) throw new Error(`không nhắc được tin ${item.id}: Discord không nhận tin nhắc — thử lại sau`)
      // reason = ĐÚNG lý do bộ máy (không phải lời Claude) — lượt 20:30 so lý do để biết có cần rep lại không (nenRep).
      await books.markRepped(b.sheetId, [{ msgId: item.id, repMsgId, reason: luu }])
      return `đã nhắc tin ${item.id}${kem(canhBao)}`
    })
  }

  // Tin chưa xử lý ở các kênh sổ quỹ (quét bù khi phiên khởi động lại): 100 tin gần nhất mỗi kênh, bỏ bot/ghim,
  // đã ghi (_state) / đã nhắc (_rep — lượt mỗi giờ lo tin sửa) và tin quá cửa sửa 7 ngày.
  // Trả { ds: [{chat_id, message_id}] cũ → mới, loi: [tên kênh đọc hỏng] } — một kênh hỏng không chặn kênh khác.
  // Tin 📷 (thiếu ảnh — không vào _state/_rep) sẽ lặp lại mỗi lần quét bù: chấp nhận, ghi() dán 📷 trùng vô hại.
  // caThieuSoTien (Dũng 2026-10-14, "làm lại hết"): THAY danh sách bằng tin ĐÃ nhắc "không thấy số tiền" (trong _rep), có ảnh đính
  // trực tiếp, chưa ghi, trong 7 ngày — để Bắp xem ảnh (xem_anh_quy) một lần. Còn ⚠️ thì mỗi lần quét bù lại hiện.
  // Cụm gửi liền (gomCum) liệt kê MỘT lần theo tin chính; tin rỗng hẳn không liệt kê.
  async function chuaXuLy({ caThieuSoTien = false } = {}) {
    const san = now() - CUA_SUA_MS, daNap = {}, ds = [], loi = []
    for (const [cid, c] of Object.entries(CHANS)) {
      if (!laKenh(cid, c) || c.route !== 'fund' || !BOOKS[c.book]) continue
      try {
        const sh = BOOKS[c.book].sheetId
        daNap[c.book] ||= await Promise.all([books.loadProcessed(sh), books.loadRepped(sh)])
        const [seen, repped] = daNap[c.book]
        const dung = (m) => (Date.parse(m.timestamp) < san ? null : dungItem(m, cid, c))
        for (const it of gomCum(dongCum(await discord.layGanDay(cid, 100), { seen, dung }), { now: now(), payers: PAYERS }).items) {
          const lyDo = repped.get(it.id)?.reason ?? ''
          if (caThieuSoTien ? !(lyDo.startsWith(KHONG_THAY_TIEN) && !lyDo.endsWith(DA_XET_ANH) && it.hasDirectImg) : repped.has(it.id)) continue
          ds.push({ chat_id: cid, message_id: it.id })
        }
      } catch { loi.push(c.name) }
    }
    return { ds: ds.sort((a, b) => (BigInt(a.message_id) < BigInt(b.message_id) ? -1 : 1)), loi }
  }

  // Ảnh ĐÍNH TRỰC TIẾP của tin (ảnh tin forward không tính) cho Claude đọc số tiền — chỉ đọc; rào tải ở admin/chung/anh.mjs.
  // Khoản gộp cụm: ảnh cả cụm theo thứ tự, chữ của tin chữ.
  async function anh(chat_id, msgId) {
    const { m, thanh } = await docKhoan(String(chat_id), String(msgId))
    const atts = thanh.flatMap((x) => x.attachments || []).filter(laTepAnh).map((a) => ({ filename: a.filename, contentType: a.content_type ?? '', url: a.url, size: a.size }))
    const { anh: ds, bo_qua } = await layAnh(atts, { taiAnh, thuNho, che })
    if (ds.length) daXemAnh.add(String(m.id)) // R8: Bắp đã thật sự xem ảnh của tin này (trong phiên)
    return { chu: m.content ?? '', anh: ds, bo_qua }
  }

  // Báo cáo quỹ theo kỳ (Dũng 2026-10-19) — CHỈ ĐỌC sổ, không giữ khoá ghi. Người hỏi = tác giả tin THẬT (lệnh tự đọc tin, không theo
  // chữ Claude truyền), chỉ REPORT_RECIPIENTS + DUNG_USER_ID. Báo cáo LUÔN đi DM riêng người hỏi (kênh sổ quỹ có nhân viên khác) —
  // kể cả khi bị lừa truyền kênh khác, số liệu chỉ tới người được phép. Hỏi trong kênh → kênh chỉ nhận một dòng.
  async function baoCao(chat_id, msgId, ky, khoang = {}) {
    if (!ID.test(chat_id) || !ID.test(msgId)) throw new Error('chat_id/message_id phải là id Discord (15–21 chữ số)')
    const k = khoangKy(ky, now(), khoang) // sai kỳ/khoảng → ném trước khi đọc gì
    const m = await discord.layTin(chat_id, msgId)
    if (!m || String(m.channel_id) !== chat_id || String(m.id) !== msgId) throw new Error(`không thấy tin ${msgId} trong kênh này`)
    const ai = String(m.author?.id ?? '')
    const duoc = new Set([...String(env.REPORT_RECIPIENTS ?? '').split(','), String(env.DUNG_USER_ID ?? '')].map((x) => x.trim()).filter(Boolean))
    const tin = tinNhap(m, { kenh: CHANS[chat_id]?.name ?? 'tin nhắn riêng' })
    if (m.author?.bot || !duoc.has(ai)) {
      if (nhap) return { nhap: { viec: 'bao_cao_quy', tu_choi: true, tin } }
      await discord.reply(chat_id, msgId, TU_CHOI_BAO_CAO, { mentions: [] })
      return 'đã từ chối: người hỏi không được xem báo cáo quỹ — xong, không viết gì thêm'
    }
    const text = baoCaoKy(await bao.docSo(), k)
    if (nhap) return { nhap: { viec: 'bao_cao_quy', ky: k.nhan, noi_dung: text, tin } }
    const kenhDm = await bao.dm(ai, text)
    const canhBao = []
    if (kenhDm !== chat_id) await thu(() => discord.reply(chat_id, msgId, DA_GUI_DM, { mentions: [] }), 'trả lời trong kênh', canhBao)
    return `đã gửi báo cáo quỹ (${k.nhan}) qua tin nhắn riêng người hỏi — xong, không viết gì thêm${canhBao.length ? ` — lưu ý: ${canhBao.join('; ')}` : ''}`
  }

  return { xem: boc(xem), ghi: boc(ghi), nhac: boc(nhac), chuaXuLy: boc(chuaXuLy), anh: boc(anh), baoCao: boc(baoCao) }
}

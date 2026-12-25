// admin/so-quy/mot-tin.mjs — sổ quỹ TỪNG TIN cho phiên Claude Admin (spec §6): xem / ghi / hoi / chuaXuLy (+ chế độ nháp)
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
import { botIdTuToken, tagBot, laDongY, laBo, noiVeQuy, cauHoi, khoCho, laDongYBo, laGiu, maDong, tienDong, cungDong, cauHoiBo } from './goi-bot.mjs'
import { CHANS, BOOKS, PAYERS, laKenh, dungItem, gomCum, dongCum, GOM_CUM_MS, quyetDinh, route, khaiQuy, parseEntry, luuAnhChungTu, chanTrung, dongTrung, laChuKhac, laXacNhanKhac,
  soTienTuAnh, dangGiuNghiTrung, BOQUA_EMOJI, KHONG_THAY_TIEN,
  extractAmount, detectHoaDon } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'

// Cửa sửa 7 ngày — khớp --days=7 của lượt quét và lời hứa "sửa thẳng tin này trong vòng 7 ngày" (REP_TAIL).
const CUA_SUA_MS = 7 * 86400000
// Ca DUY NHẤT được đè loai (spec §6.3): kênh Trang, bộ máy báo thiếu tiền tố thu/chi.
const THIEU_TIEN_TO = 'kênh Trang: thiếu tiền tố'
const ID = /^\d{15,21}$/ // snowflake Discord — chat_id/msgId từ Claude đi vào đường dẫn REST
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

export function taoSoQuy({ discord, books, drive, mirror, bao, che_do = 'nhap', now = Date.now, taiAnh = taiAnhThat, thuNho = thuNhoSips, env = process.env,
  botId = botIdTuToken(env.DISCORD_BOT_TOKEN), tepCho = `${env.DISCORD_STATE_DIR ?? `${env.HOME}/.claude/channels/discord-admin`}/so-quy-cho.json` }) {
  const nhap = che_do === 'nhap'
  // Nháp không ghi gì nên không giữ khoá (khỏi chờ lượt 20:30). Thật: khoá chung với job launchd (R3).
  const chay = (fn) => (nhap ? fn() : voiKhoa(KHOA_GHI, fn))
  const cho = khoCho(tepCho, now), daBo = khoCho(tepCho.replace(/\.json$/, '') + '-da-bo.json', now, Infinity)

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
    if (item.replyToId || item.expired) return le
    let lan
    try { lan = await discord.lanCan(chat_id, item.id) } catch { return now() - item.ts < GOM_CUM_MS ? { ket_qua: 'cho', reason: 'chờ tin gửi liền' } : le }
    const tho = new Map([...lan, m].map((x) => [String(x.id), x]))
    const { items, cho } = gomCum(dongCum([...tho.values()], { seen, dung }), { now: now() })
    const k = items.find((x) => x.id === item.id || x.cumIds?.includes(item.id)) ?? item
    const ids = new Set([k.id, ...(k.cumIds ?? [])])
    return { item: k, m: tho.get(k.id), non: cho.has(item.id), thanh: [...tho.values()].filter((x) => ids.has(String(x.id))).sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1)) }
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
      const d = k.loai === 'ghi' && k.p.amount > 0 ? dongTrung(k, await docSoMotLan(), { giu: !!item.wasRepped }) : null
      if (d) return { ket_qua: 'nhac', item, b, k: chanTrung(k, [d], { giu: !!item.wasRepped }), m }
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

  // ── Tag bot vào tin → hỏi xác nhận → ghi (Dũng 2026-12-25) ─────────────────────────────────────────────────────────
  // Tin chưa ghi được thì bot im. Khoản là thật → người dùng trả lời tin đó kèm tag bot; Bắp đọc tin, ảnh, reply của người chi rồi
  // gọi hoi(): bot đăng MỘT câu hỏi. Chỉ ghi khi người tag / người chi / chủ kênh trả lời "xác nhận" vào câu hỏi đó. Số liệu ghi là
  // đúng số trên câu hỏi (lưu ở tepCho), không lấy lại từ Bắp.
  // → null (không phải ca này) | { ket_qua: 'im' } | { ket_qua: 'xac_nhan_ghi' | 'huy_ghi' | 'goi_bot', m, c, b, seen, hoi? (id câu hỏi), x? (câu hỏi), item?, thanh?, chung? }
  async function traGoi(chat_id, msgId) {
    chat_id = String(chat_id); msgId = String(msgId)
    const { m, c, b } = await layTinDung(chat_id, msgId)
    if (m.author?.bot || m.pinned) return null
    const ds = Object.entries(cho.doc()).filter(([, x]) => x.chat_id === chat_id), ai = String(m.author?.id)
    const mr = m.message_reference, cha = mr?.message_id && mr.type !== 1 ? String(mr.message_id) : ''
    const tag = tagBot(m, { botId, vaiBot: CHANS._vaiBot })
    if (ds.some(([, x]) => x.goi.includes(msgId))) return { ket_qua: 'im', reason: 'đã hỏi xác nhận cho tin này' }
    let cau = ds.find(([id]) => id === cha)
    // "@Bắp xác nhận" gõ thẳng: nhận khi người đó chỉ có MỘT câu hỏi đang chờ.
    if (!cau && !cha && tag && (laDongY(m.content) || laBo(m.content) || laGiu(m.content))) { const r = ds.filter(([, x]) => x.nguoiGoi === ai); if (r.length !== 1) return null; cau = r[0] }
    if (!cau && !tag) return null
    const [seen, repped] = await Promise.all([books.loadProcessed(b.sheetId), books.loadRepped(b.sheetId)])
    if (seen.has(msgId)) return { ket_qua: 'da_xu_ly' }
    for (const k of Object.keys(daBo.doc())) seen.delete(k) // khoản đã bỏ khỏi sổ: tag lại thì được ghi lại (đường tự ghi vẫn theo _state, không ghi lại)
    const chung = { m, c, b, seen, ...(cau && { hoi: cau[0], x: cau[1] }) }
    if (cau) {
      const giuSo = PAYERS.has(ai) || ai === c.chuKenh || (!!env.DUNG_USER_ID && ai === String(env.DUNG_USER_ID))
      // Bỏ khoản khỏi sổ chặt hơn ghi: chỉ người gửi khoản hoặc người giữ sổ, không phải ai tag cũng được.
      if (cau[1].bo && !giuSo && ai !== cau[1].tacGia) return { ket_qua: 'im', reason: 'chỉ người gửi khoản hoặc người giữ sổ được xác nhận bỏ khoản' }
      if (!cau[1].bo && ai !== cau[1].nguoiGoi && !giuSo) return { ket_qua: 'im', reason: 'chỉ người đã tag bot hoặc người chi được trả lời câu hỏi này' }
      if (cau[1].bo && laGiu(m.content)) return { ket_qua: 'huy_ghi', ...chung }
      if (cau[1].bo && laDongYBo(m.content)) return { ket_qua: 'xac_nhan_ghi', ...chung }
      if (!cau[1].bo && laBo(m.content)) return { ket_qua: 'huy_ghi', ...chung }
      if (laDongY(m.content) && cau[1].p) return { ket_qua: 'xac_nhan_ghi', ...chung }
    }
    // Tin gốc: tin được trả lời; tag vào lời nhắc của bot hoặc vào reply của người chi → lần lên tin mà nó trả lời.
    let g = cau ? await discord.layTin(chat_id, cau[1].goc) : cha ? await discord.layTin(chat_id, cha) : m
    for (let i = 0; i < 4 && g && g !== m && (g.author?.bot || tagBot(g, { botId, vaiBot: CHANS._vaiBot }) || PAYERS.has(String(g.author?.id))) && g.message_reference?.message_id && g.message_reference.type !== 1; i++)
      g = await discord.layTin(chat_id, String(g.message_reference.message_id))
    if (!g || g.author?.bot || String(g.channel_id) !== chat_id) return cau ? { ket_qua: 'im', reason: 'tin gốc không còn' } : null
    // Tin gốc đã vào sổ → vẫn dựng đủ cụm (tập seen làm rơi tin ảnh cùng khoản).
    const { item, thanh } = await khoanCua(g, chat_id, c, seen.has(String(g.id)) ? new Set() : seen, repped)
    if (!item) return null
    // Tag ngay trong tin khoản mà bộ máy tự ghi được → đường thường.
    if (g === m && quyetDinh(item, { payers: PAYERS }).loai === 'ghi') return null
    const ids = new Set(thanh.map((x) => String(x.id)))
    const traLoi = (await discord.lanCan(chat_id, item.id)).filter((x) => x.message_reference?.type !== 1 && ids.has(String(x.message_reference?.message_id)) && !x.author?.bot && String(x.id) !== msgId)
      .sort((a, b2) => (BigInt(a.id) < BigInt(b2.id) ? -1 : 1))
    return { ket_qua: 'goi_bot', ...chung, item, thanh, traLoi, chung: traLoi.filter((x) => PAYERS.has(String(x.author?.id)) && !seen.has(String(x.id))) }
  }
  const dongTin = (c, b, msgIds) => books.commit({ sheetId: b.sheetId, tab: Object.values(b.tabs)[0], rows: [], msgIds }) // chỉ _state: lượt sau không xét lại

  // Đăng câu hỏi dưới tin tag. Mỗi khoản một câu hỏi: câu cũ thay bằng câu mới. them = null → chỉ nói, không chờ trả lời.
  async function dangHoi({ m, item, x }, text, them) {
    if (nhap) return nhapQuy('nhac', m, item, { loi_nhac: text })
    const chat_id = String(m.channel_id), id = await discord.reply(chat_id, String(m.id), text, { mentions: [] })
    if (!id) throw new Error('Discord không nhận tin — thử lại sau')
    const cu = Object.entries(cho.doc()).filter(([, y]) => y.goc === item.id)
    for (const [k] of cu) { cho.xoa(k); await thu(() => discord.xoa(chat_id, k), 'xoá câu hỏi cũ', []) }
    if (them) cho.them(id, { chat_id, goc: item.id, tacGia: String(item.authorId ?? ''), nguoiGoi: x?.nguoiGoi ?? String(m.author.id), goi: [...new Set([...(x?.goi ?? []), ...cu.flatMap(([, y]) => y.goi), String(m.id)])], luc: now(), ...them })
    return 'đã hỏi trong kênh — chờ trả lời, không viết gì thêm'
  }

  // Dòng sổ quanh ngày của tin (31 ngày trước → 7 ngày sau), cùng người đứng trước — để Bắp chỉ ra dòng cần bỏ. Sổ không lưu id tin.
  async function dongGan(b, item) {
    const ms = (d) => { const [x, y, z] = d.ngay.split('/').map(Number); return Date.UTC(z, y - 1, x) }, t0 = Date.parse(item.date)
    return (await docSo(b)).filter((d) => d.ngay && tienDong(d) && ms(d) >= t0 - 31 * 86400000 && ms(d) <= t0 + 8 * 86400000)
      .sort((a, z) => (z.nguoi === item.author) - (a.nguoi === item.author) || Math.abs(ms(a) - t0) - Math.abs(ms(z) - t0) || z.dong - a.dong).slice(0, 20)
  }
  const chanBo = (d) => (/^đã hoàn/i.test(d.hoan ?? '') ? 'khoản này đã đánh dấu hoàn ứng — người giữ sổ sửa tay trên Sheet'
    : d.dong === 2 ? 'đây là dòng đầu sổ, xoá có thể hỏng cột tồn quỹ — người giữ sổ sửa tay trên Sheet' : '')

  async function hoiBo(chat_id, msgId, { ma, soTien, loiNhan } = {}) {
    return chay(async () => {
      const g = await traGoi(chat_id, msgId)
      if (g?.ket_qua !== 'goi_bot') tuChoi('không hỏi được', msgId, g?.reason ?? 'tin này không phải tin tag bot')
      const d = (await docSo(g.b)).find((y) => maDong(y) === ma)
      if (!d || tienDong(d) !== soTien) tuChoi('không hỏi được', msgId, 'dòng sổ không khớp số tiền — gọi lại xem_tin_quy để lấy dong_so mới')
      const chan = chanBo(d)
      if (chan) tuChoi('không hỏi được', msgId, `${chan} — gọi hoi_ghi_quy với loi_nhan để nói cho người ta biết`)
      const loi = String(loiNhan ?? '').trim().slice(0, 600)
      return dangHoi(g, (loi ? `${loi}\n\n` : '') + cauHoiBo(d, g.b.label), { bo: d })
    })
  }

  // Xác nhận bỏ khoản → xoá ĐÚNG dòng đã hiện trên câu hỏi (so lại cả nội dung; dòng có thể đã dời chỗ). Trong khoá ghi.
  async function chotBo({ m, c, b, hoi: hoiId, x }) {
    const chat_id = String(m.channel_id), cb = []
    const khop = (await docSo(b)).filter((d) => cungDong(d, x.bo)), d = khop.find((y) => y.dong === x.bo.dong) ?? khop.at(-1)
    if (!d) tuChoi('không bỏ được', x.goc, 'dòng này không còn trong sổ hoặc đã bị sửa')
    const chan = chanBo(d)
    if (chan) tuChoi('không bỏ được', x.goc, chan)
    const moTa = `${tienDong(d).toLocaleString('vi-VN')}đ · ${d.dienGiai} · ngày ${d.ngay}`
    if (nhap) return nhapQuy('nhac', m, { content: m.content }, { loi_nhac: `Bỏ khỏi sổ: ${moTa}` })
    const g = await discord.layTin(chat_id, x.goc).catch(() => null)
    const { thanh = [] } = g ? await khoanCua(g, chat_id, c, new Set(), new Map()) : {}
    await books.xoaDongSo({ sheetId: b.sheetId, tab: d.tab, rowNum: d.dong, expectAmount: tienDong(d), expectDMY: d.ngay })
    // _state giữ nguyên id tin gốc → lượt quét không tự ghi lại khoản vừa bỏ.
    await thu(() => dongTin(c, b, [...x.goi, String(m.id)]), 'đánh dấu tin', cb)
    const con = khop.length > 1 // ghi trùng: bỏ bớt một dòng, khoản VẪN còn trong sổ → giữ ✅, không cho ghi lại
    await thu(() => { for (const y of new Set([`dong-${m.id}`, ...(con ? [] : [x.goc, ...thanh.map((z) => String(z.id))])])) daBo.them(y, { dong: d, ai: String(m.author?.id), luc: now() }); cho.xoa(hoiId) }, 'lưu nhật ký bỏ', cb)
    if (!con) for (const y of thanh) await thu(() => discord.unreact(chat_id, String(y.id), '✅'), 'gỡ ✅', cb)
    await thu(() => discord.react(chat_id, String(m.id), '✅'), 'react ✅ xác nhận', cb)
    await thu(() => mirror(), 'mirror', cb)
    return `đã bỏ khỏi sổ: ${moTa}${kem(cb)}`
  }

  async function hoi(chat_id, msgId, { soTien, noiDung, loai, coHoaDon, loiNhan } = {}) {
    // Lời Bắp tự viết (hỏi lại / trả lời người tag). Số liệu để ghi KHÔNG lấy từ đây — chỉ từ câu hỏi xác nhận do lệnh dựng.
    const loi = String(loiNhan ?? '').trim().slice(0, 600)
    if (soTien !== undefined && !(Number.isSafeInteger(soTien) && soTien > 0)) throw new Error('số tiền phải là số nguyên VND > 0')
    return chay(async () => {
      const g = await traGoi(chat_id, msgId)
      if (g?.ket_qua !== 'goi_bot') tuChoi('không hỏi được', msgId, g?.reason ?? 'tin này không phải tin tag bot')
      const { m, c, b, seen, item, chung, x } = g // x: câu hỏi đang trả lời
      const dang = (text, them) => dangHoi(g, text, them)
      if (seen.has(item.id)) {
        if (!loi) tuChoi('không hỏi được', msgId, 'khoản này đã có trong sổ — gọi lại với loi_nhan để nói cho người ta biết')
        const r = await dang(loi)
        if (!nhap) await dongTin(c, b, [String(msgId)])
        return r
      }
      const huong = c.loai ?? loai
      const thieu = !soTien ? 'số tiền' : !String(noiDung ?? '').trim() ? 'nội dung khoản' : !huong ? 'khoản này là thu hay chi' : ''
      // Câu hỏi lại KHÔNG mang số cũ: "ok" cho nó không được thành xác nhận số không còn hiện trên màn hình.
      if (thieu) return loi ? dang(loi, {}) : tuChoi('không hỏi được', msgId, `chưa rõ ${thieu} — gọi lại với loi_nhan, tự viết câu hỏi`)
      const chu = noiVeQuy(m.content) ? m.content : x?.chu ?? item.content
      const p = { amount: soTien, loai: huong, hoaDon: coHoaDon === undefined ? detectHoaDon(chu || '') : coHoaDon ? 'Có' : 'Không', ngay: booksThat.toDMY(chung.length ? dungItem(chung.at(-1), String(chat_id), c)?.date ?? item.date : item.date),
        noiDung: String(noiDung).replace(/\s+/g, ' ').trim().slice(0, 120), ncc: '', ghiChu: '' }
      const rt = route({ ...item, content: chu }, p)
      if (rt.skip) return loi ? dang(loi, {}) : tuChoi('không hỏi được', msgId, `${rt.reason} — gọi lại với loi_nhan, tự viết câu hỏi`)
      const trung = dongTrung({ loai: 'ghi', p, rt }, await docSo(b), { giu: true })
      return dang((loi ? `${loi}\n\n` : '') + cauHoi({ p, so: b.label, tab: rt.tab, loai: rt.loai, nguoi: rt.row[3], trung }), { p, chu })
    })
  }

  // Trả lời câu hỏi: "xác nhận" → ghi đúng số trên câu hỏi; "bỏ" → huỷ. Gọi TRONG khoá ghi.
  async function chotGoi({ ket_qua, m, c, b, seen, hoi: hoiId, x }) {
    const chat_id = String(m.channel_id), cb = []
    if (ket_qua === 'huy_ghi') {
      if (nhap) return nhapQuy('nhac', m, { content: m.content }, { loi_nhac: 'Bỏ, không ghi khoản này.' })
      await dongTin(c, b, [...x.goi, String(m.id)]); cho.xoa(hoiId)
      await thu(() => discord.xoa(chat_id, hoiId), 'xoá câu hỏi', cb)
      return `${x.bo ? 'giữ khoản trong sổ' : 'đã bỏ, không ghi'}${kem(cb)}`
    }
    if (x.bo) return chotBo({ m, c, b, hoi: hoiId, x })
    if (seen.has(x.goc)) { if (!nhap) cho.xoa(hoiId); return `da_xu_ly: tin ${x.goc} đã có trong sổ — không ghi lại` }
    const g = await discord.layTin(chat_id, x.goc)
    if (!g) tuChoi('không ghi được', x.goc, 'tin gốc đã bị xoá')
    const { item, thanh } = await khoanCua(g, chat_id, c, seen, await books.loadRepped(b.sheetId))
    if (!item) tuChoi('không ghi được', x.goc, 'tin gốc rỗng')
    const ids = new Set(thanh.map((y) => String(y.id)))
    const cua = (await discord.lanCan(chat_id, item.id)).filter((y) => ids.has(String(y.message_reference?.message_id)) && y.message_reference?.type !== 1 && (x.goi.includes(String(y.id)) || PAYERS.has(String(y.author?.id))) && !seen.has(String(y.id)) && String(y.id) !== String(m.id))
    const chungTu = [...cua, m].map((y) => dungItem(y, chat_id, c)).filter(Boolean)
    const p = { ...x.p, ghiChu: `Xác nhận bởi ${m.author?.global_name || m.author?.username || m.author?.id}` }
    const ban = { ...item, content: x.chu, images: [...item.images, ...chungTu.flatMap((y) => y.images)] }
    let rt = route(ban, p)
    if (rt.skip) tuChoi('không ghi được', x.goc, rt.reason)
    if (nhap) return nhapQuy('ghi_quy', g, item, { so: b.label, tab: rt.tab, loai: rt.loai, tien: tienQuy(p), hoa_don: p.hoaDon || 'Không', dien_giai: p.noiDung, ngay: p.ngay, ghi_chu: p.ghiChu })
    let link = ''
    try { link = await drive.luuAnh(ban, p, rt) } catch (e) { cb.push(`lưu Drive lỗi, link trống: ${che(e).message}`) }
    if (link) rt = route(ban, p, link)
    const cum = [item, ...(item.cum ?? [])]
    await books.commit({ sheetId: b.sheetId, tab: rt.tab, rows: [rt.row], msgIds: [...new Set([...cum.map((y) => y.id), ...chungTu.map((y) => y.id), ...x.goi, String(m.id)])] })
    cho.xoa(hoiId)
    for (const y of [...cum, ...chungTu]) daBo.xoa(String(y.id)) // ghi lại khoản từng bỏ
    for (const y of cum) {
      await donRep(y, cb)
      await thu(() => discord.unreact(chat_id, y.id, BOQUA_EMOJI), `gỡ ${BOQUA_EMOJI}`, cb)
      await thu(() => discord.react(chat_id, y.id, rt.emoji), 'react ✅', cb)
    }
    await thu(() => discord.react(chat_id, String(m.id), '✅'), 'react ✅ xác nhận', cb)
    await thu(() => mirror(), 'mirror', cb)
    return `đã ghi: ${rt.summary} · ngày ${p.ngay} (tin ${item.id})${kem(cb)}`
  }

  async function xem(chat_id, msgId) {
    const g = await traGoi(chat_id, msgId)
    if (g?.ket_qua === 'goi_bot') {
      const ta = (y) => ({ nguoi: y.author?.global_name || y.author?.username || '', chu: y.content ?? '', so_anh: (y.attachments ?? []).length })
      return { ket_qua: 'goi_bot', tin_goi: g.m.content ?? '', tin_goc: g.thanh.map(ta), tra_loi: g.traLoi.map((y) => ({ ...ta(y), nguoi_chi: g.chung.includes(y) })), da_hoi: g.x?.p ?? (g.x?.bo ? { bo_khoi_so: g.x.bo } : null), da_co_trong_so: g.seen.has(g.item.id),
        dong_so: (await dongGan(g.b, g.item)).map((d) => ({ ma: maDong(d), ngay: d.ngay, noi_dung: d.dienGiai, nguoi: d.nguoi, loai: d.thu ? 'thu' : 'chi', so_tien: tienDong(d) })) }
    }
    if (g) return { ket_qua: g.ket_qua, reason: g.reason }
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

  async function ghi(chat_id, msgId, { quy, loai, ghiChuThem, soTienAnh, doc, xacNhan } = {}) {
    // Số tiền Bắp đọc từ ảnh: số nguyên VND > 0, không trần (không bịa trần) — đúng ca thì tinh() quyết.
    if (soTienAnh !== undefined && !(Number.isSafeInteger(soTienAnh) && soTienAnh > 0))
      throw new Error(`không ghi được tin ${msgId}: số tiền từ ảnh phải là số nguyên VND > 0`)
    const d = doc !== undefined ? kiemDoc(doc, msgId, { quy, loai, soTienAnh }) : null
    return chay(async () => {
      const g = await traGoi(chat_id, msgId)
      if (g && ['xac_nhan_ghi', 'huy_ghi'].includes(g.ket_qua)) return chotGoi(g)
      // Câu đồng ý viết tự nhiên ("ừ đúng khoản đó rồi em") — Bắp hiểu là xác nhận. Vẫn chỉ người được phép (traGoi), chỉ số trên câu hỏi;
      // câu có chữ số = đang sửa số → phải hỏi lại.
      if (g?.ket_qua === 'goi_bot' && xacNhan && (g.x?.p || g.x?.bo)) {
        if (/\d/.test(boMa(g.m.content))) tuChoi('không ghi được', msgId, 'câu trả lời có số — gọi hoi_ghi_quy với số liệu đã sửa')
        return chotGoi({ ...g, ket_qua: 'xac_nhan_ghi' })
      }
      if (g?.ket_qua === 'goi_bot') tuChoi('không ghi được', msgId, 'tin tag bot — gọi hoi_ghi_quy để hỏi xác nhận trước')
      if (g) return `${g.ket_qua}: ${g.reason ?? ''}`
      const x = await tinh(chat_id, msgId, { soTienAnh, deNghiThanhToan: d?.deNghiThanhToan })
      if (x.ket_qua === 'da_xu_ly') return `da_xu_ly: tin ${msgId} đã có trong sổ — không ghi lại`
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
      if (!['ghi', 'reply_chung_tu'].includes(k.loai)) tuChoi('không ghi được', msgId, k.reason ?? `bộ máy báo "${k.loai}"`)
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

    })
  }

  // Tin chưa xử lý ở các kênh sổ quỹ (quét bù khi phiên khởi động lại): 100 tin gần nhất mỗi kênh, bỏ bot/ghim,
  // đã ghi (_state) / đã nhắc (_rep — lượt mỗi giờ lo tin sửa) và tin quá cửa sửa 7 ngày.
  // Trả { ds: [{chat_id, message_id}] cũ → mới, loi: [tên kênh đọc hỏng] } — một kênh hỏng không chặn kênh khác.
  // Tin chưa ghi được (không vào _state/_rep) lặp lại mỗi lần quét bù: chấp nhận, xét lại rồi im.
  // Cụm gửi liền (gomCum) liệt kê MỘT lần theo tin chính; tin rỗng hẳn không liệt kê.
  async function chuaXuLy() {
    const san = now() - CUA_SUA_MS, daNap = {}, ds = [], loi = []
    for (const [cid, c] of Object.entries(CHANS)) {
      if (!laKenh(cid, c) || c.route !== 'fund' || !BOOKS[c.book]) continue
      try {
        const sh = BOOKS[c.book].sheetId
        daNap[c.book] ||= await Promise.all([books.loadProcessed(sh), books.loadRepped(sh)])
        const [seen, repped] = daNap[c.book]
        const dung = (m) => (Date.parse(m.timestamp) < san ? null : dungItem(m, cid, c))
        for (const it of gomCum(dongCum(await discord.layGanDay(cid, 100), { seen, dung }), { now: now() }).items) {
          if (repped.has(it.id)) continue
          ds.push({ chat_id: cid, message_id: it.id })
        }
      } catch { loi.push(c.name) }
    }
    return { ds: ds.sort((a, b) => (BigInt(a.message_id) < BigInt(b.message_id) ? -1 : 1)), loi }
  }

  // Ảnh ĐÍNH TRỰC TIẾP của tin (ảnh tin forward không tính) cho Claude đọc số tiền — chỉ đọc; rào tải ở admin/chung/anh.mjs.
  // Khoản gộp cụm: ảnh cả cụm theo thứ tự, chữ của tin chữ.
  async function anh(chat_id, msgId) {
    const g = await traGoi(chat_id, msgId)
    // Tin tag bot: ảnh ở chính tin tag + reply của người chi trước, rồi ảnh tin gốc (tối đa 10 — hoàn ứng hay gửi nhiều hoá đơn).
    const { m, thanh } = g?.ket_qua === 'goi_bot' ? { m: g.m, thanh: [...new Map([g.m, ...g.chung, ...g.thanh].map((x) => [String(x.id), x])).values()] } : await docKhoan(String(chat_id), String(msgId))
    const atts = thanh.flatMap((x) => x.attachments || []).filter(laTepAnh).map((a) => ({ filename: a.filename, contentType: a.content_type ?? '', url: a.url, size: a.size }))
    const { anh: ds, bo_qua } = await layAnh(atts, { taiAnh, thuNho, che, ...(g?.ket_qua === 'goi_bot' && { toiDa: 10 }) })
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

  return { xem: boc(xem), ghi: boc(ghi), hoi: boc(hoi), hoiBo: boc(hoiBo), chuaXuLy: boc(chuaXuLy), anh: boc(anh), baoCao: boc(baoCao) }
}

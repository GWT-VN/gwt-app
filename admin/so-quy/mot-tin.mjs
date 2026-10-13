// admin/so-quy/mot-tin.mjs — sổ quỹ TỪNG TIN cho phiên Claude Admin (spec §6): xem / ghi / nhac / chuaXuLy (+ chế độ nháp).
// Mọi phán quyết lấy từ bộ máy (quyetDinh / route / detectQuy / parseEntry) — file này chỉ nối I/O, KHÔNG chép luật.
// Đầu vào đè (quy / loai / ghiChuThem) đến từ Claude = KHÔNG tin được: route() tự chặn quy; loai chỉ nhận đúng một ca.
import { voiKhoa, KHOA_GHI } from '../chung/khoa.mjs'
import { tinNhap } from '../chung/dm-nhap.mjs'
import * as discordThat from '../chung/discord.mjs'
import * as booksThat from '../bo-may/xet-duyet-chi-phi/books.mjs'
import { mirror as mirrorThat } from '../bo-may/xet-duyet-chi-phi/mirror.mjs'
import { CHANS, BOOKS, PAYERS, laKenh, dungItem, quyetDinh, route, detectQuy, parseEntry, luuAnhChungTu, nenRep,
  REP_TAIL, BOQUA_EMOJI, LEGACY_BOQUA_EMOJI } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'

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

export const phuThuocSoQuyThat = () => ({ discord: discordThat, books: booksThat, drive: { luuAnh: luuAnhChungTu }, mirror: mirrorThat })

// Che chuỗi dài kiểu ID sheet/Drive/token trong lỗi lọt từ thư viện (id tin Discord ≤ 20 chữ số nên vẫn đọc được).
const che = (e) => new Error(String(e?.message ?? e).replace(/[A-Za-z0-9_-]{25,}/g, '…'))
const boc = (f) => async (...a) => { try { return await f(...a) } catch (e) { throw che(e) } }
const tuChoi = (loi, msgId, lyDo) => { throw new Error(`${loi} tin ${msgId}: ${lyDo}`) }
// Bước phụ sau commit (react/xoá rep/mirror): hỏng không được làm ghi() ném — sổ đã ghi, ném là Claude ghi lại.
async function thu(fn, ten, canhBao) { try { await fn() } catch (e) { canhBao.push(`${ten} lỗi: ${che(e).message}`) } }
// Nháp: { nhap: { viec, …trường, tin } } — admin/chung/dm-nhap.mjs dựng chữ DM. tin = tin gốc (kênh theo tên, chữ đã gộp forward; số ảnh dm-nhap đếm từ ảnh đính trực tiếp).
const nhapQuy = (viec, m, item, truong = {}) => ({ nhap: { viec, ...truong, tin: tinNhap(m, { kenh: item.channel, chu: item.content }) } })
const tienQuy = (p) => (p.usd ? `${p.usd.raw} (chưa quy VND)` : `${(Number(p.amount) || 0).toLocaleString('vi-VN')}đ`) // như route()

export function taoSoQuy({ discord, books, drive, mirror, che_do = 'nhap', now = Date.now }) {
  const nhap = che_do === 'nhap'
  // Nháp không ghi gì nên không giữ khoá (khỏi chờ lượt 20:30). Thật: khoá chung với job launchd (R3).
  const chay = (fn) => (nhap ? fn() : voiKhoa(KHOA_GHI, fn))

  // Đọc lại tin + NẠP LẠI _state/_rep mỗi lần (không tin bản cũ) → { ket_qua, reason } | { item, b, k, m }.
  async function tinh(chat_id, msgId) {
    chat_id = String(chat_id); msgId = String(msgId)
    if (!ID.test(chat_id) || !ID.test(msgId)) throw new Error('chat_id/message_id phải là id Discord (15–21 chữ số)')
    const c = CHANS[chat_id]
    if (!laKenh(chat_id, c) || c.route !== 'fund' || !BOOKS[c.book]) throw new Error(`kênh ${chat_id} không phải kênh sổ quỹ`)
    const b = BOOKS[c.book]
    const m = await discord.layTin(chat_id, msgId)
    if (!m) throw new Error(`không thấy tin ${msgId} trong kênh này`)
    // Tin phải ĐÚNG là tin đã hỏi, trong ĐÚNG kênh đã hỏi — không thì một tin kênh khác bị chấm theo luật sổ quỹ rồi ghi sổ.
    if (String(m.channel_id) !== chat_id || String(m.id) !== msgId) throw new Error(`tin ${msgId} không thuộc kênh ${chat_id}`)
    if (m.author?.bot) return { ket_qua: 'im', reason: 'tin của bot' }
    if (m.pinned) return { ket_qua: 'im', reason: 'tin ghim — nội quy kênh, không phải giao dịch' }
    const id = String(m.id)
    const [seen, repped] = await Promise.all([books.loadProcessed(b.sheetId), books.loadRepped(b.sheetId)])
    if (seen.has(id)) return { ket_qua: 'da_xu_ly' }
    const expired = Date.parse(m.timestamp) < now() - CUA_SUA_MS
    const item = dungItem(m, String(chat_id), c, { expired, rep: repped.get(id) || null })
    if (!item) return { ket_qua: 'im', reason: 'tin rỗng' }
    const k = quyetDinh(item, { payers: PAYERS })
    return { ket_qua: k.loai, item, b, k, m }
  }

  async function xem(chat_id, msgId) {
    const x = await tinh(chat_id, msgId)
    if (!x.k) return { ket_qua: x.ket_qua, reason: x.reason, du_kien: null, khai_quy: false }
    const { k, b, item } = x
    const rt = k.rt && !k.rt.skip ? k.rt : null
    return {
      ket_qua: k.loai,
      reason: k.reason ?? k.rt?.reason,
      // reply_chung_tu: bản dự kiến là của giao dịch GỐC (rt từ quyetDinh, không tính lại).
      du_kien: rt && { so: b.label, tab: rt.tab, loai: rt.loai, so_tien: k.p.amount, hoa_don: k.p.hoaDon || 'Không', dien_giai: k.p.noiDung, ngay: k.p.ngay, ghi_chu: k.p.ghiChu || '' },
      khai_quy: detectQuy(item.content).khai,
    }
  }

  async function donRep(item, canhBao) {
    if (!item.wasRepped) return
    await thu(() => discord.unreact(item.channelId, item.id, '⚠️'), 'gỡ ⚠️', canhBao)
    if (item.repMsgId) await thu(() => discord.xoa(item.channelId, item.repMsgId), `xoá rep ${item.repMsgId}`, canhBao)
  }
  const kem = (canhBao) => (canhBao.length ? ` — lưu ý: ${canhBao.join('; ')}` : '')

  async function ghi(chat_id, msgId, { quy, loai, ghiChuThem } = {}) {
    return chay(async () => {
      const x = await tinh(chat_id, msgId)
      if (x.ket_qua === 'da_xu_ly') return `da_xu_ly: tin ${msgId} đã có trong sổ — không ghi lại`
      if (!x.k) tuChoi('không ghi được', msgId, x.reason)
      const { b, m } = x
      const goc = x.item // tin như người gửi viết (bản đè loai chỉ là bản sao cho bộ máy)
      let { item, k } = x
      // Đè loai = chạy lại bộ máy trên BẢN SAO có tiền tố chuẩn "<loai>: " (parseEntry cắt nó khỏi diễn giải). Tin Discord không đổi.
      if (loai != null) {
        if (!['thu', 'chi'].includes(loai) || !item.cfg.loaiTuTienTo || k.loai !== 'nhac' || !k.reason.startsWith(THIEU_TIEN_TO))
          tuChoi('không được đè', msgId, `đè thu/chi chỉ cho kênh Trang khi bộ máy báo thiếu tiền tố (bộ máy: ${k.reason ?? k.loai})`)
        const tt = String(item.content ?? '').match(TIEN_TO_DINH)
        if (tt?.[1].toLowerCase() !== loai)
          tuChoi('không được đè', msgId, `tin không mở đầu bằng "${loai}-" / "${loai}." — đè thu/chi chỉ khi tin tự ghi đúng chữ đó`)
        // Thay tiền tố dính bằng tiền tố chuẩn (không nối thêm) — diễn giải khỏi mang "chi."
        const ban = { ...item, content: item.content.replace(TIEN_TO_DINH, `${loai}: `) }
        const k2 = quyetDinh(ban, { payers: PAYERS })
        // Tiền tố đứng TRƯỚC ngày ghi bù đầu tin ("6/8: …") làm parser bỏ ngày đó → sai ngày im lặng. Không đè, để người sửa tin.
        if (k2.loai === 'ghi' && k2.p.ngay !== parseEntry(item).ngay)
          tuChoi('không được đè', msgId, 'tin ghi ngày ở đầu — thêm tiền tố sẽ mất ngày ghi bù, cần người gửi sửa tin')
        item = ban; k = k2
      }
      if (!['ghi', 'reply_chung_tu', 'thieu_anh'].includes(k.loai)) tuChoi('không ghi được', msgId, k.reason ?? `bộ máy báo "${k.loai}"`)
      if (quy && k.loai !== 'ghi') tuChoi('không được đè', msgId, `bộ máy báo "${k.loai}" — đè quỹ chỉ áp cho khoản ghi được`)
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
        const tomTat = `${rt.summary} · ngày ${p.ngay}${p.ghiChu ? ` · ghi chú: ${p.ghiChu}` : ''} (tin ${item.id})`
        if (nhap) return nhapQuy('ghi_quy', m, goc, { so: b.label, tab: rt.tab, loai: rt.loai, tien: tienQuy(p), hoa_don: p.hoaDon || 'Không',
          dien_giai: p.noiDung, ngay: p.ngay, ghi_chu: p.ghiChu || '' })
        // Như lượt quét: Drive lỗi vẫn ghi sổ, link trống.
        let link = ''
        try { link = await drive.luuAnh(item, p, rt) } catch (e) { canhBao.push(`lưu Drive lỗi, link trống: ${che(e).message}`) }
        if (link) rt = route(item, p, link, de)
        await books.commit({ sheetId: b.sheetId, tab: rt.tab, rows: [rt.row], msgIds: [item.id] })
        // ✅ CHỈ sau commit (bất biến ✅ = đã ghi sổ); tin từng ⚠️ → dọn ⚠️ + rep "CHƯA vào sổ" trước.
        await donRep(item, canhBao)
        await thu(() => discord.react(item.channelId, item.id, rt.emoji), 'react ✅', canhBao)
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

  async function nhac(chat_id, msgId, loiNhan) {
    return chay(async () => {
      const x = await tinh(chat_id, msgId)
      if (x.k?.loai !== 'nhac') throw new Error(`không nhắc được tin ${msgId}: bộ máy báo "${x.ket_qua}"`)
      const { item, b, k, m } = x
      const loi = String(loiNhan ?? '').trim()
      if (!loi) throw new Error(`không nhắc được tin ${msgId}: thiếu lời nhắn`)
      if (loi.length > LOI_NHAN_MAX) throw new Error(`không nhắc được tin ${msgId}: lời nhắn quá ${LOI_NHAN_MAX} ký tự`)
      // Đã nhắc ĐÚNG lý do này rồi → không xoá-đăng lại (luật nenRep của lượt quét; nhắc lại hằng ngày là việc lượt 20:30).
      if (!nenRep({ wasRepped: item.wasRepped, repReason: item.repReason, reason: k.reason })) return `đã nhắc rồi: tin ${item.id} (cùng lý do) — không nhắc lại`
      // Khuôn như repText của lượt quét: reply KHÔNG có câu "sửa thẳng tin này" (sửa reply vô ích, phải gửi tin mới).
      const who = item.authorId ? `<@${item.authorId}> ` : ''
      const text = item.replyToId ? `${who}⚠️ **Reply này KHÔNG vào sổ.**\n${loi}` : `${who}⚠️ **Khoản này CHƯA vào sổ.**\n${loi}${REP_TAIL}`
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
      await books.markRepped(b.sheetId, [{ msgId: item.id, repMsgId, reason: k.reason }])
      return `đã nhắc tin ${item.id}${kem(canhBao)}`
    })
  }

  // Tin chưa xử lý ở các kênh sổ quỹ (quét bù khi phiên khởi động lại): 100 tin gần nhất mỗi kênh, bỏ bot/ghim,
  // đã ghi (_state) / đã nhắc (_rep — lượt mỗi giờ lo tin sửa) và tin quá cửa sửa 7 ngày.
  // Trả { ds: [{chat_id, message_id}] cũ → mới, loi: [tên kênh đọc hỏng] } — một kênh hỏng không chặn kênh khác.
  // Tin 📷 (thiếu ảnh — không vào _state/_rep) sẽ lặp lại mỗi lần quét bù: chấp nhận, ghi() dán 📷 trùng vô hại.
  async function chuaXuLy() {
    const san = now() - CUA_SUA_MS, daNap = {}, ds = [], loi = []
    for (const [cid, c] of Object.entries(CHANS)) {
      if (!laKenh(cid, c) || c.route !== 'fund' || !BOOKS[c.book]) continue
      try {
        const sh = BOOKS[c.book].sheetId
        daNap[c.book] ||= await Promise.all([books.loadProcessed(sh), books.loadRepped(sh)])
        const [seen, repped] = daNap[c.book]
        for (const m of await discord.layGanDay(cid, 100)) {
          const id = String(m.id)
          if (m.author?.bot || m.pinned || seen.has(id) || repped.has(id) || Date.parse(m.timestamp) < san) continue
          ds.push({ chat_id: cid, message_id: id })
        }
      } catch { loi.push(c.name) }
    }
    return { ds: ds.sort((a, b) => (BigInt(a.message_id) < BigInt(b.message_id) ? -1 : 1)), loi }
  }

  return { xem: boc(xem), ghi: boc(ghi), nhac: boc(nhac), chuaXuLy: boc(chuaXuLy) }
}

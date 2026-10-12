// admin/cham-cong/mot-tin.mjs — chấm công TỪNG TIN cho phiên Claude Admin (spec §6.4): xem / ghi / nhac / chuaXuLy (+ nháp).
// Mọi phán quyết lấy từ bộ máy (quyetDinhTin, bộ lọc fetch-new chuanHoaTin, gomAnh) — file này chỉ nối I/O, KHÔNG chép luật.
// KHÔNG dời con trỏ (setCursor): chỉ markProcessed tin vừa ghi; con trỏ để lượt 00:30 dời (dời sớm làm lưới 00:30 bỏ sót tin cũ).
import { voiKhoa, KHOA_GHI } from '../chung/khoa.mjs'
import * as discordThat from '../chung/discord.mjs'
import * as cc from '../bo-may/cham-cong/chamcong.mjs'
import { upsertChamCong } from '../bo-may/cham-cong/sb.mjs'
import { chuanHoaTin } from '../bo-may/lib/discord.mjs'

const ID = /^\d{15,21}$/ // snowflake Discord — chat_id/msgId từ Claude đi vào đường dẫn REST
const LOI_NHAN_MAX = 1500
// Mốc 00:30 giờ VN kế tiếp (tính cả đúng lúc 00:30) — lượt `nhac` định kỳ chạy lúc đó.
const NGAY_MS = 86400000, VN_MS = 7 * 3600000, GIO_0030 = 30 * 60000
export function next00h30VN(t) {
  const vn = t + VN_MS, moc = Math.floor(vn / NGAY_MS) * NGAY_MS + GIO_0030
  return (moc >= vn ? moc : moc + NGAY_MS) - VN_MS
}
// Tin còn được nhắc / quét bù khi lượt nhac 00:30 KẾ TIẾP còn thấy nó (cửa sổ của lượt đó: NHAC_NGAY×24h tính từ lúc chạy).
// Đo từ `now` thì tin sát mép được nhắc mà 00:30 không theo dõi → lời nhắc không bao giờ tự xoá.
// ponytail: giả định lượt 00:30 chạy đúng giờ; chạy trễ vài phút thì tin sát mép (vài phút) lọt khỏi lượt đó.
const conTrongCuaSo = (ts, t) => Date.parse(ts) >= next00h30VN(t) - cc.NHAC_NGAY * NGAY_MS
const TEN_KENH = 'chấm-công-in-out'

// Bản thật: bọc hàm export của chamcong.mjs + sb.mjs. `so.sheets` mở client Google lần đầu dùng (không lúc tạo).
export function phuThuocChamCongThat() {
  const cfg = cc.loadConfig()
  let sheets, drive
  const s = () => (sheets ??= cc.getSheets())
  return {
    discord: discordThat,
    so: {
      get sheets() { return s() },
      getProcessed: cc.getProcessed, loadReps: cc.loadReps, markProcessed: cc.markProcessed, getGid: cc.getGid, upsert: cc.upsert,
      sortSheet: cc.sortSheet, recomputeSummary: cc.recomputeSummary,
      appendRep: (stateId, row) => cc.appendRep(s(), stateId, row),
      ngayDaCo: (member, date) => cc.ngayDaCo(s(), cfg, member, date),
      ganLink: (member, date, url) => cc.ganLinkNgay(s(), cfg, member, date, url),
      // Như sync-supabase: chưa cấu hình Supabase → bỏ qua, không lỗi.
      dongBoNguoi: async (member, months) => {
        if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) return 0
        return upsertChamCong(await cc.readMemberRowsForMonths(s(), cfg, member, months))
      },
    },
    drive: { luuAnh: (member, date, msgId, atts) => cc.uploadEvidence((drive ??= cc.getDrive()), member.imageFolderId, date, msgId, atts) },
    cfg,
  }
}

// Như so-quy/mot-tin.mjs: che chuỗi dài kiểu ID sheet/Drive/token trong lỗi lọt từ thư viện.
const che = (e) => new Error(String(e?.message ?? e).replace(/[A-Za-z0-9_-]{25,}/g, '…'))
const boc = (f) => async (...a) => { try { return await f(...a) } catch (e) { throw che(e) } }
// Bước phụ sau lần ghi đầu: hỏng không được làm ghi()/nhac() ném — ném là Claude ghi/nhắc lại.
async function thu(fn, ten, canhBao) { try { await fn() } catch (e) { canhBao.push(`${ten} lỗi: ${che(e).message}`) } }
const kem = (canhBao) => (canhBao.length ? ` — lưu ý: ${canhBao.join('; ')}` : '')
const tomTatGhi = (d, id) => `${d.member.name} · ${d.recs.map((r) => `${r.type === 'checkin' ? 'vào' : 'ra'} ${r.date} ${r.time}`).join(', ')}` +
  `${d.nhacKem ? ` · lượt 00:30 sẽ nhắc thêm (${d.nhacKem})` : ''} (tin ${id})`

export function taoChamCong({ discord, so, drive, cfg, che_do = 'nhap', kenh, now = Date.now }) {
  const nhap = che_do === 'nhap'
  // Nháp không ghi gì nên không giữ khoá. Thật: khoá chung với job launchd 00:30 (R3).
  const chay = (fn) => (nhap ? fn() : voiKhoa(KHOA_GHI, fn))
  const byId = new Map((cfg.members ?? []).filter((m) => m.userId).map((m) => [m.userId, m])) // như run
  // Kênh chấm công: đọc LÚC GỌI (env có thể nạp sau khi tạo) — thiếu thì ném trước mọi I/O.
  const kenhCC = () => {
    const k = kenh ?? process.env.ATTENDANCE_CHANNEL_ID
    if (!k) throw new Error('thiếu kênh chấm công (ATTENDANCE_CHANNEL_ID)')
    return String(k)
  }

  // Đọc lại tin + NẠP LẠI danh sách đã xử lý mỗi lần → { d, m } (d = quyetDinhTin) | { d: im }.
  async function tinh(chat_id, msgId) {
    const k = kenhCC()
    chat_id = String(chat_id); msgId = String(msgId)
    if (!ID.test(chat_id) || !ID.test(msgId)) throw new Error('chat_id/message_id phải là id Discord (15–21 chữ số)')
    if (chat_id !== k) throw new Error(`kênh ${chat_id} không phải kênh chấm công`)
    const raw = await discord.layTin(chat_id, msgId)
    if (!raw) throw new Error(`không thấy tin ${msgId} trong kênh này`)
    // Tin phải ĐÚNG là tin đã hỏi, trong ĐÚNG kênh đã hỏi.
    if (String(raw.channel_id) !== chat_id || String(raw.id) !== msgId) throw new Error(`tin ${msgId} không thuộc kênh ${chat_id}`)
    // Bộ lọc fetch-new: bỏ bot, gộp nội dung tin forward, chỉ giữ tin có ảnh hoặc có từ in/out.
    const [m] = chuanHoaTin([raw], chat_id)
    if (!m) return { d: { ket_qua: 'im', ly_do: raw.author?.bot ? 'tin của bot' : 'không có ảnh và không có từ check in/out' } }
    const processed = await so.getProcessed(so.sheets, cfg.stateSheetId)
    const d = cc.quyetDinhTin(m, { cfg, byId, processed })
    // Ảnh không cú pháp (chỉ ảnh / kiểu img) mà ngày GỬI đã có dòng trong sổ = ảnh minh chứng gửi sau chữ:
    // lệnh nhac 00:30 không nhắc ca này (luật IMG) → đường từng tin gắn ảnh vào ngày đó thay vì nhắc/bỏ.
    if ((d.kieu === 'chi-anh' || d.kieu === 'img') && d.member) {
      const ngay = cc.vnDateStr(m.timestamp)
      if (await so.ngayDaCo(d.member, ngay)) return { d: { ket_qua: 'gan_anh', member: d.member, ngay }, m, raw }
    }
    return { d, m, raw }
  }

  async function xem(chat_id, msgId) {
    const { d, m } = await tinh(chat_id, msgId)
    const { ket_qua, kieu, ly_do } = d
    if (ket_qua === 'ghi') return { ket_qua, du_kien: { ten: d.member.name, ban_ghi: d.recs.map((r) => ({ loai: r.type === 'checkin' ? 'vào' : 'ra', ngay: r.date, gio: r.time })) },
      ...(d.nhacKem && { nhac_kem: d.nhacKem }) }
    if (ket_qua === 'gan_anh') return { ket_qua, ten: d.member.name, ngay: d.ngay, so_anh: m.attachments.length }
    if (ket_qua === 'nhac') return { ket_qua, kieu, ly_do, ten: d.member.name, ...(d.dauHieu && { dau_hieu: d.dauHieu }), ...(d.ngay && { ngay: d.ngay, ngay_gui: d.ngayTin }) }
    return { ket_qua, ...(ly_do && { ly_do }) }
  }

  async function ghi(chat_id, msgId) {
    return chay(async () => {
      const { d, m, raw } = await tinh(chat_id, msgId)
      if (d.ket_qua === 'da_xu_ly') return `da_xu_ly: tin ${msgId} đã xử lý — không ghi lại`
      if (d.ket_qua === 'gan_anh') return ganAnh(d, m, chat_id)
      if (d.ket_qua !== 'ghi') throw new Error(`không ghi được tin ${msgId}: bộ máy báo "${d.ket_qua}"${d.ly_do ? ` (${d.ly_do})` : ''}`)
      const tomTat = tomTatGhi(d, m.id)
      if (nhap) return `sẽ ghi: ${tomTat}`
      const { member, recs, sheetId, schema } = d
      const canhBao = []
      const gid = await so.getGid(so.sheets, sheetId, member.tab)
      // Mượn ảnh gửi RỜI: như run nhưng lô = ±50 tin quanh tin này (run: lô sau con trỏ). Đọc hỏng → chỉ ảnh của chính tin.
      let ganDo = []
      try { ganDo = await discord.lanCan(chat_id, m.id) } catch (e) { canhBao.push(`đọc tin lân cận lỗi (chỉ dùng ảnh của tin này): ${che(e).message}`) }
      const lo = [...new Map([...ganDo, raw].map((x) => [String(x.id), x])).values()].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1))
      const imgByKey = cc.gomAnh(chuanHoaTin(lo, chat_id))
      const link = {}
      for (const ngay of new Set(recs.map((r) => r.date))) {
        const atts = imgByKey.get(`${m.authorId}|${ngay}`) ?? m.attachments ?? []
        // Như run: Drive lỗi vẫn ghi giờ, link trống.
        try { link[ngay] = await drive.luuAnh(member, ngay, m.id, atts) } catch (e) { link[ngay] = ''; canhBao.push(`lưu ảnh ${ngay} lỗi, link trống: ${che(e).message}`) }
      }
      // Lần ghi đầu hỏng → ném (chưa ghi gì). Hỏng giữa chừng → dừng, KHÔNG đánh dấu đã xử lý: upsert idempotent, ghi lại an toàn.
      let daGhi = 0
      for (const rec of recs) {
        try { await so.upsert(so.sheets, sheetId, member.tab, gid, schema, rec, link[rec.date]); daGhi++ } catch (e) {
          if (!daGhi) throw e
          canhBao.push(`ghi ${rec.date} lỗi (${daGhi}/${recs.length} dòng đã ghi — chưa đánh dấu, ghi lại được): ${che(e).message}`); break
        }
      }
      if (daGhi === recs.length) {
        await thu(() => discord.react(chat_id, m.id, '✅'), 'react ✅', canhBao)
        if (d.nhacKem === 'ngay-sai') await thu(() => discord.react(chat_id, m.id, '⚠️'), 'react ⚠️', canhBao) // như run: cả ✅ lẫn ⚠️
        await thu(() => so.markProcessed(so.sheets, cfg.stateSheetId, [m.id]), 'đánh dấu đã xử lý', canhBao)
      }
      // Dòng tổng cuối khối tháng + thứ tự ngày của RIÊNG tab người này, rồi Supabase riêng người này (tháng của các bản ghi).
      await thu(() => so.sortSheet(so.sheets, sheetId, member.tab, gid, schema), 'sắp tab', canhBao)
      await thu(() => so.recomputeSummary(so.sheets, sheetId, member.tab, gid, schema), 'tính dòng tổng', canhBao)
      const thang = [...new Map(recs.map((r) => [`${r.month}/${r.year}`, { m: r.month, y: r.year }])).values()]
      await thu(() => so.dongBoNguoi(member, thang), 'đồng bộ Supabase', canhBao)
      return `${daGhi === recs.length ? 'đã ghi' : 'đã ghi một phần'}: ${tomTat}${kem(canhBao)}`
    })
  }

  // Ảnh gửi sau khi ngày đã có dòng: lưu vào ĐÚNG folder ngày như upsert (uploadEvidence, tên `<msgId>-<i><ext>`),
  // ô link: trống → điền, có rồi → giữ (ganLinkNgay); rồi ✅ + đã xử lý. Không đổi giờ, không sắp/tổng/Supabase (dòng không đổi).
  async function ganAnh(d, m, chat_id) {
    const { member, ngay } = d
    const atts = cc.gomAnh([m]).get(`${m.authorId}|${ngay}`) ?? []
    const tomTat = `${member.name} · ${atts.length} ảnh → ngày ${ngay} (tin ${m.id})`
    if (nhap) return `sẽ gắn ảnh: ${tomTat}`
    // Lưu ảnh là việc chính: hỏng → ném (chưa ghi gì, gọi lại được).
    const link = await drive.luuAnh(member, ngay, m.id, atts)
    if (!link) throw new Error(`không gắn được ảnh tin ${m.id}: người này chưa có thư mục ảnh trong members.json`)
    const canhBao = []
    await thu(async () => {
      const kq = await so.ganLink(member, ngay, link)
      if (kq === 'giu-link-cu') canhBao.push('ảnh đã lưu vào thư mục, ô link đã có')
      else if (kq === 'khong-co-dong') canhBao.push('ảnh đã lưu vào thư mục, nhưng ngày đó không còn dòng để điền link')
    }, 'điền link', canhBao)
    await thu(() => discord.react(chat_id, m.id, '✅'), 'react ✅', canhBao)
    await thu(() => so.markProcessed(so.sheets, cfg.stateSheetId, [m.id]), 'đánh dấu đã xử lý', canhBao)
    return `đã gắn ảnh: ${tomTat}${kem(canhBao)}`
  }

  async function nhac(chat_id, msgId, loiNhan) {
    kenhCC()
    const loi = String(loiNhan ?? '').trim()
    if (!loi) throw new Error(`không nhắc được tin ${msgId}: thiếu lời nhắn`)
    if (loi.length > LOI_NHAN_MAX) throw new Error(`không nhắc được tin ${msgId}: lời nhắn quá ${LOI_NHAN_MAX} ký tự`)
    return chay(async () => {
      const { d, m } = await tinh(chat_id, msgId)
      if (d.ket_qua !== 'nhac') throw new Error(`không nhắc được tin ${msgId}: bộ máy báo "${d.ket_qua}"`)
      if (!conTrongCuaSo(m.timestamp, now())) throw new Error(`không nhắc được tin ${msgId}: tin ngoài cửa sổ ${cc.NHAC_NGAY} ngày của lượt nhắc 00:30 kế tiếp — lượt đó không theo dõi được lời nhắc này`)
      const key = `msg|${m.id}` // khoá như lệnh nhac 00:30
      if ((await so.loadReps(so.sheets, cfg.stateSheetId)).has(key)) return `đã nhắc rồi: tin ${m.id} — không nhắc lại`
      // Khuôn lời nhắc 00:30: "<Tên> ơi, …" (không ping). Claude đã mở bằng tên thì giữ nguyên.
      const ten = d.member.name
      const text = loi.toLowerCase().startsWith(`${ten.toLowerCase()} ơi`) ? loi : `${ten} ơi, ${loi}`
      if (nhap) return `sẽ nhắc: ${text}`
      const canhBao = []
      await thu(() => discord.react(chat_id, m.id, '⚠️'), 'react ⚠️', canhBao)
      // Lời nhắn do Claude viết → chỉ được ping đúng tác giả. Reply hỏng / không trả id (429) → ném, KHÔNG ghi _rep
      // (dòng _rep không có tin nhắc thật sẽ chặn mọi lần nhắc sau) — gọi lại được.
      const repMsgId = await discord.reply(chat_id, m.id, text, { mentions: [String(m.authorId)] })
      if (!repMsgId) throw new Error(`chưa nhắc được tin ${m.id}: Discord không nhận tin nhắc (bận) — thử lại sau`)
      // _rep đúng khuôn lệnh nhac: key · repMsgId · type · date (ngày GỬI, giờ VN) · name — lượt 00:30 xoá lời nhắc khi đã sửa.
      await thu(() => so.appendRep(cfg.stateSheetId, [key, repMsgId, d.loaiRep, cc.vnDateStr(m.timestamp), ten]), 'ghi _rep', canhBao)
      return `đã nhắc tin ${m.id}${kem(canhBao)}`
    })
  }

  // Tin chưa xử lý (quét bù khi phiên khởi động lại): 100 tin gần nhất của kênh chấm công, bỏ ghim, bỏ thứ bộ lọc
  // fetch-new bỏ (bot, không ảnh và không từ in/out), người ngoài members.json (run không bao giờ xử lý), đã xử lý
  // (Sheet1!D), đã nhắc (_rep msg|<id>), ngoài cửa sổ của lượt nhac 00:30 kế tiếp (conTrongCuaSo).
  // Trả { ds: [{chat_id, message_id}] cũ → mới, loi: [tên kênh đọc hỏng] } — cùng khuôn sổ quỹ.
  async function chuaXuLy() {
    const k = kenhCC(), t = now()
    try {
      const [processed, reps] = await Promise.all([so.getProcessed(so.sheets, cfg.stateSheetId), so.loadReps(so.sheets, cfg.stateSheetId)])
      const ds = chuanHoaTin((await discord.layGanDay(k, 100)).filter((m) => !m.pinned), k)
        .filter((m) => byId.has(m.authorId) && !processed.has(m.id) && !reps.has(`msg|${m.id}`) && conTrongCuaSo(m.timestamp, t))
        .sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1))
        .map((m) => ({ chat_id: k, message_id: String(m.id) }))
      return { ds, loi: [] }
    } catch { return { ds: [], loi: [TEN_KENH] } }
  }

  return { xem: boc(xem), ghi: boc(ghi), nhac: boc(nhac), chuaXuLy: boc(chuaXuLy) }
}

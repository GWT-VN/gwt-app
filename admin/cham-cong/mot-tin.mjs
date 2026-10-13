// admin/cham-cong/mot-tin.mjs — chấm công TỪNG TIN cho phiên Claude Admin (spec §6.4): xem / ghi / nhac / chuaXuLy (+ nháp).
// Mọi phán quyết lấy từ bộ máy (quyetDinhTin, bộ lọc fetch-new chuanHoaTin, gomAnh) — file này chỉ nối I/O, KHÔNG chép luật.
// KHÔNG dời con trỏ (setCursor): chỉ markProcessed tin vừa ghi; con trỏ để lượt 00:30 dời (dời sớm làm lưới 00:30 bỏ sót tin cũ).
import { voiKhoa, KHOA_GHI } from '../chung/khoa.mjs'
import { tinNhap } from '../chung/dm-nhap.mjs'
import * as discordThat from '../chung/discord.mjs'
import * as cc from '../bo-may/cham-cong/chamcong.mjs'
import { upsertChamCong } from '../bo-may/cham-cong/sb.mjs'
import { chuanHoaTin, laChuXacNhanBu } from '../bo-may/lib/discord.mjs'
import { ghiNhatKy } from '../bot/hooks/nhat-ky.mjs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'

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
      gioNgay: async (member, date) => (await cc.readMemberDays(s(), cfg, member, [date])).get(date), // { inT, outT, … } | undefined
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
// Nháp: { nhap: { viec, …trường, tin } } — admin/chung/dm-nhap.mjs dựng chữ DM. raw = tin Discord thô (tác giả, giờ, mention),
// m = tin đã chuẩn hoá (chữ gộp forward). Số ảnh dm-nhap tự đếm từ ảnh đính trực tiếp của raw.
const nhapCong = (viec, raw, m, truong = {}) => ({ nhap: { viec, ...truong, tin: tinNhap(raw, { kenh: TEN_KENH, chu: m.content ?? '' }) } })
const banGhi = (member, rec, daCo) => ({ ten: member.name, loai: rec.type, gio: rec.time, ngay: rec.date, ...(daCo && { da_co: true }) })
const tomTatGhi = (d, id) => `${d.member.name} · ${d.recs.map((r) => `${r.type === 'checkin' ? 'vào' : 'ra'} ${r.date} ${r.time}`).join(', ')}` +
  `${d.nhacKem ? ` · lượt 00:30 sẽ nhắc thêm (${d.nhacKem})` : ''} (tin ${id})`

// ── Bắp đọc tin gõ nhầm (brief 2026-10-12-cham-cong-doc-tin, Dũng chốt 2026-10-12) ─────────────────────────────────
// Claude đọc chữ (ảnh chỉ để đối chiếu) → doc = [{ nguoi?, loai: in|out, ngay: D/M[/YYYY], gio: H:MM }]. Code chỉ nhận khi
// ngày + giờ CÓ trong chữ, người (nếu nêu) nhận ra được trong chữ, rồi dựng đúng dòng bộ máy sẽ đọc được và cho quyetDinhTin
// tính — bản ghi, năm, tương lai, bù xa, postMs đều do bộ máy quyết, không chép luật.
const KIEU_DOC = new Set(['syntax', 'img', 'cham-ho']) // cả doc lẫn tin_thuong (chấm hộ: Dũng cho phép 2026-10-12)
const boDau = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tenGoi = (x) => boDau(x).trim().replace(/^(anh|chi|em)\s+/, '') // "Anh Bình" → "binh"
// Danh xưng đứng ngay trước tên, so trên chữ CÓ dấu ("ảnh" không phải "anh"): anh / chị / chi / em, viết tắt a / c / e (có hay
// không có chấm). Chỉ tính khi tên người ngay sau (nhanRaNguoi chỉ thử ở chỗ tên khớp).
const DANH_XUNG_TRUOC = /(?:^|[^\p{L}\p{N}])(?:anh|chị|chi|em|[ace])\.?\s*$/u
// Nhóm khai trong members.json `nhom` CHỈ khi có số đứng trước như bộ máy ("2kt", "2 kt"); số đó không thuộc ngày ("12/10 kt").
const coNhom = (bo, bd) => new RegExp(`(?<![a-z0-9/.:-])\\d{1,2}\\s*${esc(boDau(bd))}(?![a-z0-9])`).test(bo)
// Nhận ra một người KHÁC tác giả trong chữ: danh xưng + tên ("anh bình", "a. bình", "chị hiền"; tên so không dấu, danh xưng
// so có dấu), hoặc nhóm. Tên trơn không đủ ("bình thường", "như mọi ngày").
export function nhanRaNguoi(chu, mem, nhom = {}) {
  const goc = String(chu ?? '').normalize('NFC').toLowerCase()
  const bo = goc.split('').map((c) => boDau(c)[0] ?? ' ').join('') // cùng độ dài với goc: vị trí khớp dùng chung
  const theoTen = [mem.name, mem.tab].some((t) => t && [...bo.matchAll(new RegExp(`(?<![a-z0-9])${tenGoi(t).split(/\s+/).map(esc).join('\\s+')}(?![a-z0-9])`, 'g'))]
    .some((x) => DANH_XUNG_TRUOC.test(goc.slice(0, x.index))))
  return theoTen || Object.entries(nhom ?? {}).some(([bd, tabs]) => Array.isArray(tabs) && tabs.includes(mem.tab) && coNhom(bo, bd))
}
// Chữ có cả ngày lẫn giờ theo ngữ pháp parseLine (dù thiếu/sai in-out) = một dòng chấm công gõ nhầm.
const coNgayGio = (m) => { const p = cc.parseLine(m.content, m.timestamp); return Boolean(p.ok || p.loi === 'tuong-lai' || (p.hasDate && p.hasTime)) }
const phut = (t) => { const x = String(t).match(/(\d{1,2}):(\d{2})/); return x ? Number(x[1]) * 60 + Number(x[2]) : NaN }
const DOC_MAU = { loai: /^(in|out)$/, ngay: /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/, gio: /^(\d{1,2}):(\d{2})$/ }
// Ngày D/M trong chữ: "/", "." hoặc "-" (cùng một dấu), số 0 đầu được; trả năm gõ kèm (nếu có) của token khớp đầu tiên.
const NGAY_TRONG_CHU = /(?<!\d)(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{4}|\d{2}))?(?!\d)/g
function ngayTrongChu(chu, d, mo) {
  for (const t of chu.matchAll(NGAY_TRONG_CHU))
    if (Number(t[1]) === d && Number(t[3]) === mo) return { nam: t[4] ? (t[4].length === 2 ? 2000 + Number(t[4]) : Number(t[4])) : null }
  return null
}
// Giờ trong chữ theo ĐÚNG ngữ pháp giờ của parseLine (":"/"h"/"g"/";", phút không bắt buộc: 9h = 9:00). Trước đó cắt MỌI token
// ngày D/M, D.M, D-M[-YY] (parseLine chỉ cắt token "/"/"." đầu tiên) để chữ số của ngày không thành giờ: "10:" của "12/10:" không
// phải 10:00 (ca thật "6/10: check out bình 18h", 2026-10-07). Token dính SAU một giờ (số, ":", ";", hoặc số+h/g) thì KHÔNG cắt: đó
// là khoảng giờ "8:30-17:30" / "8h30-17h30" — cắt "30-17" sẽ đẻ ra 8:00 giả (review fix round 1). h/g chỉ tính khi có số đứng trước,
// để "bình12/10:" vẫn được cắt. "9-10h" (đứng riêng) vẫn bị coi là ngày 9/10 → không chứng cho giờ nào, rào từ chối (không ghi).
const NGAY_CAT = new RegExp(String.raw`(?<!\d[:;hg])` + NGAY_TRONG_CHU.source, 'g') // ":"/";" nhãn ("ngày:12/10:") vẫn cắt — chỉ chặn khi trước là số+:;hg
const gioTrongChu = (chu, h, ph) => [...chu.toLowerCase().replace(NGAY_CAT, ' ').matchAll(/(?<!\d)(\d{1,2})\s*[:hg;]\s*(\d{2})?/g)].some((t) => Number(t[1]) === h && Number(t[2] ?? 0) === ph)
const ngayNgan = (date) => date.split('/').slice(0, 2).map(Number).join('/')
// "check-in 9:00 ngày 12/10" (+ " cho A, B" khi có người được nêu); các lần chấm khác nhau nối "; ".
function moTaDoc(ds) {
  const nhom = new Map()
  for (const { rec, member } of ds) {
    const k = `${rec.type === 'checkin' ? 'check-in' : 'check-out'} ${rec.time} ngày ${ngayNgan(rec.date)}`
    nhom.set(k, [...(nhom.get(k) ?? []), member.name])
  }
  const neuTen = ds.some((x) => x.nguoi)
  return [...nhom].map(([k, ten]) => (neuTen ? `${k} cho ${ten.join(', ')}` : k)).join('; ')
}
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
// Thu nhỏ cạnh dài về 1600px bằng `sips` (execFile, không shell) qua file tạm dưới ROOT/tmp của bộ máy; luôn dọn file tạm.
const chayFile = promisify(execFile)
async function thuNhoSips(buf, mimeType) {
  const ext = mimeType === 'image/png' ? '.png' : '.jpg', id = randomUUID()
  const vao = cc.duongAnhTam(`xem-${id}${ext}`), ra = cc.duongAnhTam(`xem-${id}-nho${ext}`)
  try {
    await mkdir(dirname(vao), { recursive: true })
    await writeFile(vao, buf)
    await chayFile('sips', ['-Z', '1600', vao, '--out', ra], { timeout: 30000 })
    return await readFile(ra)
  } finally { await Promise.all([vao, ra].map((f) => rm(f, { force: true }))) }
}
const MIME_ANH = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' } // loại Claude xem được
const CDN_DISCORD = /^(cdn\.discordapp\.com|media\.discordapp\.net)$/

export function taoChamCong({ discord, so, drive, cfg, che_do = 'nhap', kenh, now = Date.now, nhatKy = ghiNhatKy,
  taiAnh = (url) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) }), thuNho = thuNhoSips }) {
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

  // Rào id / kênh / tin dùng chung cho mọi lệnh đọc một tin → tin thô.
  async function layTinDung(chat_id, msgId) {
    const k = kenhCC()
    chat_id = String(chat_id); msgId = String(msgId)
    if (!ID.test(chat_id) || !ID.test(msgId)) throw new Error('chat_id/message_id phải là id Discord (15–21 chữ số)')
    if (chat_id !== k) throw new Error(`kênh ${chat_id} không phải kênh chấm công`)
    const raw = await discord.layTin(chat_id, msgId)
    if (!raw) throw new Error(`không thấy tin ${msgId} trong kênh này`)
    // Tin phải ĐÚNG là tin đã hỏi, trong ĐÚNG kênh đã hỏi.
    if (String(raw.channel_id) !== chat_id || String(raw.id) !== msgId) throw new Error(`tin ${msgId} không thuộc kênh ${chat_id}`)
    return raw
  }

  // Tin gốc của tin trả lời "bù": tin được trả lời; là lời nhắc của bot (referenced_message thiếu) → đi tiếp MỘT bước theo
  // message_reference của lời nhắc; lời nhắc đã xoá (404) → tìm gốc qua _rep (dòng có repMsgId = id đó). Không thấy → null.
  async function layGoc(chat_id, id) {
    const doc = async (x) => { const r = ID.test(String(x ?? '')) ? await discord.layTin(chat_id, String(x)) : null; return r && String(r.id) === String(x) && String(r.channel_id) === chat_id ? r : null }
    let raw = await doc(id)
    if (raw?.author?.bot) raw = await doc(raw.message_reference?.message_id)
    else if (!raw) {
      const gocId = cc.noiQuaRep(await so.loadReps(so.sheets, cfg.stateSheetId)).get(String(id))
      if (gocId) raw = await doc(gocId)
    }
    const [m] = raw ? chuanHoaTin([raw], chat_id) : []
    return m ? { m, raw } : null
  }

  // Đọc lại tin + NẠP LẠI danh sách đã xử lý mỗi lần → { d, m } (d = quyetDinhTin) | { d: im }.
  async function tinh(chat_id, msgId) {
    chat_id = String(chat_id); msgId = String(msgId)
    const raw = await layTinDung(chat_id, msgId)
    // Bộ lọc fetch-new: bỏ bot, gộp nội dung tin forward, chỉ giữ tin có ảnh hoặc có từ in/out.
    let [m] = chuanHoaTin([raw], chat_id)
    if (!m) return { d: { ket_qua: 'im', ly_do: raw.author?.bot ? 'tin của bot' : 'không có ảnh và không có từ check in/out' } }
    const processed = await so.getProcessed(so.sheets, cfg.stateSheetId)
    // Tin trả lời "bù": đọc tin gốc (một bước qua lời nhắc của bot) để bộ máy xét xác nhận bù xa.
    const goc = m.replyTo && laChuXacNhanBu(m.content) ? await layGoc(chat_id, m.replyTo) : null
    if (goc) m = { ...m, replyTo: goc.m.id } // đã đi qua lời nhắc → trỏ thẳng tin gốc
    const xacNhan = goc ? cc.xacNhanBu([goc.m, m], { cfg, byId }) : undefined
    const d = cc.quyetDinhTin(m, { cfg, byId, processed, xacNhan })
    if (d.ket_qua === 'xac_nhan_bu') return { d: { ...d, gocTin: goc.m, gocRaw: goc.raw, xacNhan }, m, raw }
    // Ảnh không cú pháp (chỉ ảnh / kiểu img) mà ngày GỬI đã có dòng trong sổ = ảnh minh chứng gửi sau chữ:
    // lệnh nhac 00:30 không nhắc ca này (luật IMG) → đường từng tin gắn ảnh vào ngày đó thay vì nhắc/bỏ.
    if ((d.kieu === 'chi-anh' || d.kieu === 'img') && d.member) {
      const ngay = cc.vnDateStr(m.timestamp)
      // goc: quyết định gốc của bộ máy — đường Bắp đọc dùng khi chữ trông như dòng chấm công gõ nhầm (review I1).
      if (await so.ngayDaCo(d.member, ngay)) return { d: { ket_qua: 'gan_anh', member: d.member, ngay, goc: d }, m, raw }
    }
    return { d, m, raw }
  }

  async function xem(chat_id, msgId) {
    const { d, m } = await tinh(chat_id, msgId)
    const { ket_qua, kieu, ly_do } = d
    if (ket_qua === 'ghi') return { ket_qua, du_kien: { ten: d.member.name, ban_ghi: d.recs.map((r) => ({ loai: r.type === 'checkin' ? 'vào' : 'ra', ngay: r.date, gio: r.time })) },
      ...(d.nhacKem && { nhac_kem: d.nhacKem }) }
    if (ket_qua === 'xac_nhan_bu') return { ket_qua, goc: d.goc, ten: d.member.name }
    if (ket_qua === 'gan_anh') return { ket_qua, ten: d.member.name, ngay: d.ngay, so_anh: m.attachments.length, ...(d.goc && coNgayGio(m) && { chu: m.content }) }
    // chu: Claude đọc lại tin trước khi nhắc (quét bù chỉ có id, không có chữ tin).
    if (ket_qua === 'nhac') return { ket_qua, kieu, ly_do, ten: d.member.name, chu: m.content ?? '', ...(d.dauHieu && { dau_hieu: d.dauHieu }), ...(d.ngay && { ngay: d.ngay, ngay_gui: d.ngayTin }), ...(d.buLui && { cach_ngay: d.buLui }) }
    return { ket_qua, ...(ly_do && { ly_do }) }
  }

  async function ghi(chat_id, msgId, { doc, tin_thuong } = {}) {
    if (doc !== undefined && tin_thuong) throw new Error('chỉ được một trong doc / tin_thuong')
    const docDs = doc === undefined ? null : kiemDoc(doc)
    return chay(async () => {
      const { d, m, raw } = await tinh(chat_id, msgId)
      if (docDs || tin_thuong) {
        // gan_anh mà chữ có ngày + giờ = dòng chấm công gõ nhầm trên ngày đã có dòng: đọc được (review I1), không bỏ qua.
        const goNham = d.ket_qua === 'gan_anh' && d.goc && coNgayGio(m)
        if (!((d.ket_qua === 'nhac' && KIEU_DOC.has(d.kieu)) || (docDs && goNham)))
          throw new Error(`không được đọc tin ${msgId}: bộ máy báo "${d.ket_qua}"${d.kieu ? ` kiểu ${d.kieu}` : ''}${d.ly_do ? ` (${d.ly_do})` : ''}`)
        if (tin_thuong && coNgayGio(m)) throw new Error(`không được bỏ qua tin ${msgId} là tin thường: chữ có ngày và giờ — đọc (doc) hoặc nhắc`)
        return docDs ? ghiDoc(d.goc ?? d, m, raw, String(chat_id), docDs, d.ket_qua === 'gan_anh' ? d.ngay : null) : tinThuong(d, m, raw, String(chat_id))
      }
      if (d.ket_qua === 'da_xu_ly') return `da_xu_ly: tin ${msgId} đã xử lý — không ghi lại`
      // Trả lời "bù" không khớp tin bù xa nào còn chờ (gốc chấm hộ / đã có "bù" / đã sửa…): không ghi gì, không đánh dấu (M2).
      if (d.ket_qua === 'im' && d.kieu === 'tra-loi-bu') return `im: tin ${msgId} là trả lời "bù" không khớp tin bù xa nào còn chờ — không ghi gì`
      if (d.ket_qua === 'gan_anh') return ganAnh(d, m, raw, chat_id)
      if (d.ket_qua === 'xac_nhan_bu') return ghiXacNhanBu(d, m, raw, String(chat_id))
      if (d.ket_qua !== 'ghi') throw new Error(`không ghi được tin ${msgId}: bộ máy báo "${d.ket_qua}"${d.ly_do ? ` (${d.ly_do})` : ''}`)
      const tomTat = tomTatGhi(d, m.id)
      if (nhap) return nhapCong('ghi_cong', raw, m, { ban_ghi: d.recs.map((r) => banGhi(d.member, r)), ...(d.nhacKem && { nhac_kem: d.nhacKem }) })
      const { daXong, canhBao } = await ghiSo([d], m, raw, chat_id, d.nhacKem)
      return `${daXong ? 'đã ghi' : 'đã ghi một phần'}: ${tomTat}${kem(canhBao)}`
    })
  }

  // Chuỗi ghi của bộ máy cho một tin, nhiều người được (chấm hộ đọc tay): nhom = [{ member, recs, sheetId, schema }].
  // `sau(canhBao)` = bước phụ thêm sau khi ghi đủ (đường Bắp đọc). `khongAnh`: ảnh do bước gan_anh lo — upsert không lưu ảnh,
  // không đụng ô link.
  async function ghiSo(nhom, m, raw, chat_id, nhacKem, sau, khongAnh = false) {
    const canhBao = []
    const tong = nhom.reduce((n, g) => n + g.recs.length, 0)
    // Mượn ảnh gửi RỜI: như run nhưng lô = ±50 tin quanh tin này (run: lô sau con trỏ). Đọc hỏng → chỉ ảnh của chính tin.
    let lo = null
    const anhNgay = async (ngay) => {
      if (!lo) {
        let ganDo = []
        try { ganDo = await discord.lanCan(chat_id, m.id) } catch (e) { canhBao.push(`đọc tin lân cận lỗi (chỉ dùng ảnh của tin này): ${che(e).message}`) }
        lo = cc.gomAnh(chuanHoaTin([...new Map([...ganDo, raw].map((x) => [String(x.id), x])).values()].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1)), chat_id))
      }
      // Ảnh theo TÁC GIẢ tin + ngày (như run); chấm hộ: ảnh của tin đi vào thư mục ngày của từng người được ghi.
      return lo.get(`${m.authorId}|${ngay}`) ?? m.attachments ?? []
    }
    // Lần ghi đầu hỏng → ném (chưa ghi gì). Hỏng giữa chừng → dừng, KHÔNG đánh dấu đã xử lý: upsert idempotent, ghi lại an toàn.
    let daGhi = 0
    try {
      for (const g of nhom) {
        g.gid = await so.getGid(so.sheets, g.sheetId, g.member.tab)
        const link = {}
        for (const ngay of new Set(g.recs.map((r) => r.date))) {
          if (khongAnh) { link[ngay] = ''; continue }
          const atts = await anhNgay(ngay)
          // Như run: Drive lỗi vẫn ghi giờ, link trống.
          try { link[ngay] = await drive.luuAnh(g.member, ngay, m.id, atts) } catch (e) { link[ngay] = ''; canhBao.push(`lưu ảnh ${ngay} lỗi, link trống: ${che(e).message}`) }
        }
        for (const rec of g.recs) { await so.upsert(so.sheets, g.sheetId, g.member.tab, g.gid, g.schema, rec, link[rec.date]); daGhi++ }
      }
    } catch (e) {
      if (!daGhi) throw e
      canhBao.push(`ghi lỗi (${daGhi}/${tong} dòng đã ghi — chưa đánh dấu, ghi lại được): ${che(e).message}`)
    }
    const daXong = daGhi === tong
    if (daXong) {
      await thu(() => discord.react(chat_id, m.id, '✅'), 'react ✅', canhBao)
      if (nhacKem) await thu(() => discord.react(chat_id, m.id, '⚠️'), 'react ⚠️', canhBao) // như run: còn dòng không ghi → cả ✅ lẫn ⚠️
      await thu(() => so.markProcessed(so.sheets, cfg.stateSheetId, [m.id]), 'đánh dấu đã xử lý', canhBao)
      if (sau) await sau(canhBao)
    }
    // Dòng tổng cuối khối tháng + thứ tự ngày của RIÊNG tab từng người, rồi Supabase riêng người đó (tháng của các bản ghi).
    for (const g of nhom.filter((x) => x.gid !== undefined)) {
      await thu(() => so.sortSheet(so.sheets, g.sheetId, g.member.tab, g.gid, g.schema), 'sắp tab', canhBao)
      await thu(() => so.recomputeSummary(so.sheets, g.sheetId, g.member.tab, g.gid, g.schema), 'tính dòng tổng', canhBao)
      const thang = [...new Map(g.recs.map((r) => [`${r.month}/${r.year}`, { m: r.month, y: r.year }])).values()]
      await thu(() => so.dongBoNguoi(g.member, thang), 'đồng bộ Supabase', canhBao)
    }
    return { daXong, canhBao }
  }

  // doc từ Claude: dạng đúng TRƯỚC mọi I/O (zod ở lenh.mjs cũng chặn; đây là rào của chính module).
  function kiemDoc(doc) {
    const ds = Array.isArray(doc) ? doc : [doc]
    if (!ds.length || ds.length > 10) throw new Error('doc phải có 1–10 lần chấm')
    return ds.map((x) => {
      if (!x || typeof x !== 'object') throw new Error('doc sai dạng')
      for (const k of ['loai', 'ngay', 'gio']) if (!DOC_MAU[k].test(String(x[k] ?? ''))) throw new Error(`doc.${k} sai dạng: ${String(x[k] ?? '').slice(0, 20)}`)
      if (x.nguoi !== undefined && (typeof x.nguoi !== 'string' || !x.nguoi.trim() || x.nguoi.length > 60)) throw new Error('doc.nguoi sai dạng')
      return { nguoi: x.nguoi?.trim(), loai: x.loai, ngay: x.ngay, gio: x.gio }
    })
  }

  // Người được nêu: đúng MỘT nhân sự (intern/official) trùng tab hoặc tên, không phân biệt dấu.
  function timNguoi(nguoi) {
    const ds = (cfg.members ?? []).filter((x) => (x.type === 'intern' || x.type === 'official') && [x.tab, x.name].some((t) => t && boDau(t).trim() === boDau(nguoi)))
    if (ds.length !== 1) throw new Error(ds.length ? `${nguoi} trùng nhiều người trong danh sách chấm công` : `${nguoi} không có trong danh sách chấm công`)
    return ds[0]
  }
  // Mỗi lần chấm → bản ghi do CHÍNH bộ máy dựng (quyetDinhTin trên dòng gõ đúng). Kiểm hết rồi mới ghi (từ chối = 0 lần ghi).
  // ngayAnh: tin bộ máy báo gan_anh (ngày gửi đã có dòng) → ảnh đi ĐÚNG đường gan_anh vào ngày đó, dù có ghi giờ nào hay không
  // (review N1/N2): lưu ảnh trước (hỏng → ném, chưa ghi gì), ô link theo ganLinkNgay (trống → điền, khác → giữ). Người chưa có
  // thư mục ảnh (link rỗng) → vẫn ghi giờ + lưu ý, như bộ máy ghi bản ghi với link rỗng (review round 4).
  async function ghiDoc(d, m, raw, chat_id, docDs, ngayAnh = null) {
    const chu = m.content ?? ''
    if (d.kieu === 'cham-ho' && !docDs.some((x) => x.nguoi && timNguoi(x.nguoi) !== d.member)) throw new Error('tin chấm hộ phải nêu tên người được chấm (doc.nguoi)')
    const ds = [], trung = new Set()
    for (const x of docDs) {
      const member = x.nguoi ? timNguoi(x.nguoi) : d.member
      if (x.nguoi && member !== d.member && !nhanRaNguoi(chu, member, cfg.nhom)) throw new Error(`không thấy ${member.name} trong chữ của tin — không đoán người`)
      const [, dd, mo, namDoc] = x.ngay.match(DOC_MAU.ngay), [, h, ph] = x.gio.match(DOC_MAU.gio)
      if (Number(h) > 23 || Number(ph) > 59) throw new Error(`giờ ${x.gio} không hợp lệ`)
      const tok = ngayTrongChu(chu, Number(dd), Number(mo))
      if (!tok) throw new Error(`ngày ${x.ngay.split('/').slice(0, 2).join('/')} không có trong chữ của tin`)
      if (!gioTrongChu(chu, Number(h), Number(ph))) throw new Error(`giờ ${x.gio} không có trong chữ của tin`)
      const dong = `${Number(dd)}/${Number(mo)}${tok.nam ? `/${tok.nam}` : ''} check ${x.loai} ${Number(h)}:${ph}`
      const q = cc.quyetDinhTin({ ...m, authorId: '_', content: dong }, { cfg, byId: new Map([['_', member]]), processed: new Set() })
      if (q.ket_qua === 'nhac' && q.kieu === 'ngay-sai') throw new Error(`ngày ${q.ngay} ở tương lai so với ngày gửi ${q.ngayTin}`)
      // Bù xa: bộ máy hỏi lại người gửi — Claude không đọc tay, cũng không "sửa" ngày về ngày gửi.
      if (q.ket_qua === 'nhac' && q.kieu === 'bu-xa') throw new Error(`ngày ${q.ngay} là bù xa (quá ngưỡng bù-xa của bộ máy) — không đọc tay, để luật bù xa`)
      if (q.ket_qua !== 'ghi') throw new Error(`bộ máy không ghi được ${dong} cho ${member.name}: "${q.ket_qua}"${q.ly_do ? ` (${q.ly_do})` : ''}`)
      const rec = q.recs[0]
      if (namDoc && Number(namDoc) !== rec.year) throw new Error(`năm ${namDoc} khác năm bộ máy hiểu từ chữ (${rec.year})`)
      const k = `${member.tab}|${rec.date}|${rec.type}`
      if (trung.has(k)) throw new Error(`doc trùng: ${member.name} ${x.loai} ${rec.date}`)
      trung.add(k)
      ds.push({ nguoi: x.nguoi, member, rec, q })
    }
    // Mỗi người mỗi ngày mỗi chiều chỉ một lần đọc: sổ đã có giờ KHÁC ở chiều đó → không ghi đè. Đã có ĐÚNG giờ đó → coi là
    // xong (ghi lại cũng không đổi gì: upsert giữ sớm/muộn nhất, chi tiết bỏ trùng) — nhờ vậy ghi dở (chấm hộ hỏng ở người 2)
    // gọi lại được (review I2). Sổ không biết giờ do tin nào ghi, nên luật là "bằng giờ", không phải "cùng tin".
    for (const x of ds) {
      const chieu = x.rec.type === 'checkin' ? 'inT' : 'outT', cu = (await so.gioNgay(x.member, x.rec.date))?.[chieu]
      if (!cu) continue
      if (phut(cu) === phut(x.rec.time)) { x.daCo = true; continue }
      throw new Error(`${x.member.name} đã có giờ ${chieu === 'inT' ? 'vào' : 'ra'} ngày ${x.rec.date} (${cu}) — không ghi đè`)
    }
    const coSan = ds.filter((x) => x.daCo)
    const attsAnh = ngayAnh ? anhGanAnh(m, ngayAnh) : null
    const moTa = `${moTaDoc(ds)}${coSan.length ? ` (đã có sẵn: ${moTaDoc(coSan)})` : ''}${ngayAnh ? ` · gắn ${attsAnh.length} ảnh → ngày ${ngayAnh}` : ''}`
    if (nhap) return nhapCong('ghi_cong', raw, m, { bap_doc: true, ban_ghi: ds.map((x) => banGhi(x.member, x.rec, x.daCo)), ...(ngayAnh && { gan_anh: { so_anh: attsAnh.length, ngay: ngayAnh } }) })
    const linkAnh = ngayAnh ? await drive.luuAnh(d.member, ngayAnh, m.id, attsAnh) : null
    const nhom = [...new Map(ds.filter((x) => !x.daCo).map((x) => [x.member.tab, { member: x.member, sheetId: x.q.sheetId, schema: x.q.schema, recs: [] }])).values()]
    for (const x of ds) if (!x.daCo) nhom.find((g) => g.member === x.member).recs.push(x.rec)
    const { daXong, canhBao } = await ghiSo(nhom, m, raw, chat_id, null, async (cb) => {
      if (ngayAnh && !linkAnh) cb.push('người này chưa có thư mục ảnh trong members.json — ảnh chưa lưu')
      else if (ngayAnh) await dienLinkGanAnh(d.member, ngayAnh, linkAnh, cb)
      await thu(() => chanNhac00h30(d, m), 'ghi _rep', cb)
      await thu(() => nhatKy({ tool: 'ghi_tin_cham_cong', pha: 'bap-doc', chat_id, message_id: String(m.id),
        doc: ds.map((x) => ({ nguoi: x.member.tab, loai: x.rec.type === 'checkin' ? 'in' : 'out', ngay: x.rec.date, gio: x.rec.time, da_co: Boolean(x.daCo) })) }), 'nhật ký', cb)
    }, Boolean(ngayAnh))
    return `${daXong ? 'đã ghi' : 'đã ghi một phần'} (Bắp đọc): ${moTa}${kem(canhBao)}`
  }

  // Trả lời "bù" xác nhận tin gốc bù xa: ghi tin gốc y như có chữ "bù" (mọi dòng; dòng đã ghi trước ghi lại không đổi gì —
  // upsert idempotent), ✅ + đã xử lý cả hai, gỡ ⚠️ gốc khi không còn dòng nào bị giữ. Lời nhắc _rep: lượt 00:30 tự xoá.
  async function ghiXacNhanBu(d, m, raw, chat_id) {
    const g = d.gocTin, dg = cc.quyetDinhTin(g, { cfg, byId, processed: new Set(), xacNhan: d.xacNhan })
    if (dg.ket_qua !== 'ghi') throw new Error(`không ghi được tin gốc ${d.goc}: bộ máy báo "${dg.ket_qua}"${dg.ly_do ? ` (${dg.ly_do})` : ''}`)
    if (nhap) return nhapCong('ghi_cong', raw, m, { xac_nhan_bu: true, goc: { chu: g.content ?? '' }, ban_ghi: dg.recs.map((r) => banGhi(dg.member, r)), ...(dg.nhacKem && { nhac_kem: dg.nhacKem }) })
    const { daXong, canhBao } = await ghiSo([dg], g, d.gocRaw, chat_id, dg.nhacKem, async (cb) => {
      if (!dg.nhacKem) await thu(() => discord.unreact(chat_id, g.id, '⚠️'), 'gỡ ⚠️', cb)
      await thu(() => discord.react(chat_id, m.id, '✅'), 'react ✅ tin trả lời', cb)
      await thu(() => so.markProcessed(so.sheets, cfg.stateSheetId, [m.id]), 'đánh dấu tin trả lời', cb)
    })
    return `${daXong ? 'đã ghi' : 'đã ghi một phần'} (xác nhận bù): ${tomTatGhi(dg, g.id)}${kem(canhBao)}`
  }

  // Lượt nhac 00:30 tính lại lỗi từ CHỮ tin (không xem đã xử lý) → tin đã đọc tay vẫn là "lỗi". Khoá _rep msg|<id> có sẵn
  // = "đã nhắc, còn lỗi → im" (ô repMsgId rỗng: không có tin nhắc nào để xoá). Đã có khoá (đã nhắc thật) → giữ dòng cũ.
  async function chanNhac00h30(d, m) {
    const key = `msg|${m.id}`
    if ((await so.loadReps(so.sheets, cfg.stateSheetId)).has(key)) return
    await so.appendRep(cfg.stateSheetId, [key, '', d.loaiRep, cc.vnDateStr(m.timestamp), d.member.name])
  }

  // Tin thường (không phải chấm công; kể cả tin bộ máy coi là chấm hộ, vd "Linh và Bình nghỉ"): chỉ ghi dấu để lượt run 00:30 bỏ qua (đã xử lý) và lượt nhac 00:30 không nhắc (_rep).
  // Không react, không trả lời. Hai bước chính → hỏng thì ném; gọi lại an toàn (_rep có rồi thì bỏ qua).
  async function tinThuong(d, m, raw, chat_id) {
    if (nhap) return nhapCong('bo_qua', raw, m)
    await chanNhac00h30(d, m)
    await so.markProcessed(so.sheets, cfg.stateSheetId, [m.id])
    const canhBao = []
    await thu(() => nhatKy({ tool: 'ghi_tin_cham_cong', pha: 'tin-thuong', chat_id, message_id: String(m.id) }), 'nhật ký', canhBao)
    return `đã bỏ qua (tin thường): tin ${m.id}${kem(canhBao)}`
  }

  // Ảnh của tin cho Claude đối chiếu (chỉ đọc). Chỉ CDN Discord, loại Claude xem được, ≤ 3,5 MB (thu nhỏ nếu cần), tối đa 4 ảnh.
  async function anh(chat_id, msgId) {
    const raw = await layTinDung(chat_id, msgId)
    const [m] = chuanHoaTin([raw], String(chat_id))
    const ds = [], bo = []
    for (const a of m?.attachments ?? []) {
      const ext = (String(a.filename ?? '').match(/\.[a-z0-9]+$/i)?.[0] ?? '').toLowerCase()
      const mimeType = String(a.contentType ?? '').toLowerCase().split(';')[0] || MIME_ANH[ext] || ''
      let host = ''
      try { const u = new URL(a.url); if (u.protocol === 'https:') host = u.hostname } catch {}
      const lyDo = !Object.values(MIME_ANH).includes(mimeType) ? 'không phải ảnh xem được' : !CDN_DISCORD.test(host) ? 'không phải link Discord'
        : Number(a.size) > TAI_MAX ? 'quá 25 MB' : ds.length >= ANH_MAX ? `quá ${ANH_MAX} ảnh` : null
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
    return { chu: m?.content ?? raw.content ?? '', anh: ds, bo_qua: bo }
  }

  // Ảnh gửi sau khi ngày đã có dòng: lưu vào ĐÚNG folder ngày như upsert (uploadEvidence, tên `<msgId>-<i><ext>`),
  // ô link: trống → điền, có rồi → giữ (ganLinkNgay); rồi ✅ + đã xử lý. Không đổi giờ, không sắp/tổng/Supabase (dòng không đổi).
  const anhGanAnh = (m, ngay) => cc.gomAnh([m]).get(`${m.authorId}|${ngay}`) ?? []
  // Lưu ảnh là việc chính: hỏng → ném (chưa ghi gì, gọi lại được).
  async function luuAnhGanAnh(member, ngay, m, atts) {
    const link = await drive.luuAnh(member, ngay, m.id, atts)
    if (!link) throw new Error(`không gắn được ảnh tin ${m.id}: người này chưa có thư mục ảnh trong members.json`)
    return link
  }
  const dienLinkGanAnh = (member, ngay, link, canhBao) => thu(async () => {
    const kq = await so.ganLink(member, ngay, link)
    if (kq === 'giu-link-cu') canhBao.push('ảnh đã lưu vào thư mục, ô link đã có')
    else if (kq === 'khong-co-dong') canhBao.push('ảnh đã lưu vào thư mục, nhưng ngày đó không còn dòng để điền link')
  }, 'điền link', canhBao)
  async function ganAnh(d, m, raw, chat_id) {
    const { member, ngay } = d
    const atts = anhGanAnh(m, ngay)
    const tomTat = `${member.name} · ${atts.length} ảnh → ngày ${ngay} (tin ${m.id})`
    if (nhap) return nhapCong('gan_anh', raw, m, { ten: member.name, so_anh: atts.length, ngay })
    const link = await luuAnhGanAnh(member, ngay, m, atts)
    const canhBao = []
    await dienLinkGanAnh(member, ngay, link, canhBao)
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
      const { d, m, raw } = await tinh(chat_id, msgId)
      if (d.ket_qua !== 'nhac') throw new Error(`không nhắc được tin ${msgId}: bộ máy báo "${d.ket_qua}"`)
      if (!conTrongCuaSo(m.timestamp, now())) throw new Error(`không nhắc được tin ${msgId}: tin ngoài cửa sổ ${cc.NHAC_NGAY} ngày của lượt nhắc 00:30 kế tiếp — lượt đó không theo dõi được lời nhắc này`)
      const key = `msg|${m.id}` // khoá như lệnh nhac 00:30
      if ((await so.loadReps(so.sheets, cfg.stateSheetId)).has(key)) return `đã nhắc rồi: tin ${m.id} — không nhắc lại`
      // Khuôn lời nhắc 00:30: "<Tên> ơi, …" (không ping). Claude đã mở bằng tên thì giữ nguyên.
      const ten = d.member.name
      const text = loi.toLowerCase().startsWith(`${ten.toLowerCase()} ơi`) ? loi : `${ten} ơi, ${loi}`
      if (nhap) return nhapCong('nhac', raw, m, { loi_nhac: text })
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

  return { xem: boc(xem), ghi: boc(ghi), nhac: boc(nhac), chuaXuLy: boc(chuaXuLy), anh: boc(anh) }
}

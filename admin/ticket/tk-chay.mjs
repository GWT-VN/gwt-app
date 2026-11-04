// Bot ticket — GIAI ĐOẠN THỬ (giao 04/11/2026: "làm ổn, duyệt thì mới đi vào thực tế"). Chạy trong vòng thường trực của bot kho
// (admin/kho/nx-chay.mjs theo-doi) mỗi ~30 giây khi kenh/ticket.json bat = true.
//  • Kênh THỬ (Kho test): tin có dấu hiệu ticket → bot TRẢ LỜI bản xem trước ngay dưới tin (sửa tin → sửa lại câu trả lời). Chưa tạo gì.
//  • Kênh THẬT (#chăm-sóc-khách-hàng): CHỈ ĐỌC — không trả lời, không thả biểu tượng; kết quả hiểu tin ghi vào Sheet "Ticket bot — chạy thử".
// Tra DB app bằng hàm chỉ đọc bot_tra_ticket (db/ticket/bot-tra-ticket.sql) + danh sách serial chuẩn (sửa lỗi gõ).
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { laTinTicket, tachTicket, xemTruocTicket, tinXemTruoc } from './tk-doc.mjs'
import { khopSerial } from '../../shopee/kho-nx-serial.mjs'

const FILE_CH = fileURLToPath(new URL('../../kenh/ticket.json', import.meta.url))
const FILE_TT = join(homedir(), 'Bots', '.state', 'ticket.json')
const GUILD = '1484009253831315456', CUA_SO_MS = 3 * 864e5
export const cauHinhTicket = () => (existsSync(FILE_CH) ? JSON.parse(readFileSync(FILE_CH, 'utf8')) : { bat: false })
const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})
const link = (kenh, id) => `https://discord.com/channels/${GUILD}/${kenh}/${id}`

async function dc(token, p, init = {}) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(`https://discord.com/api/v10${p}`, { ...init, headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } })
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 2000)); continue }
    if (!r.ok) throw new Error(`Discord ${r.status} ${p}: ${(await r.text()).slice(0, 120)}`)
    return r.status === 204 ? null : r.json()
  }
  throw new Error('Discord 429 kéo dài')
}
async function docKenh(token, kenh) {
  const ra = []; let tu = ((BigInt(Date.now() - CUA_SO_MS) - 1420070400000n) << 22n).toString()
  for (let v = 0; v < 10; v++) {
    const t = await dc(token, `/channels/${kenh}/messages?limit=100&after=${tu}`)
    if (!t.length) break
    t.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1)); ra.push(...t); tu = t.at(-1).id
    if (t.length < 100) break
  }
  return ra
}

/** Một lượt. `tra(sdt, serials, ma)` = gọi bot_tra_ticket; `chiMuc` = danh sách serial chuẩn. Trả tóm tắt. */
export async function chayTicket({ token, tra, chiMuc, sheet = null, ch = cauHinhTicket() }) {
  const tt = existsSync(FILE_TT) ? JSON.parse(readFileSync(FILE_TT, 'utf8')) : { thu: {} }
  tt.thu ??= {}
  const kq = { thu_tra_loi: 0, that_doc: 0, loi: [] }
  const toi = (await dc(token, '/users/@me')).id
  const xuLy = async (m) => {
    const tach = tachTicket(m.content, { thoiDiemGui: m.timestamp })
    const sua = [tach.serial_go].filter(Boolean).map((s) => khopSerial(s, chiMuc)?.serial ?? s.toUpperCase())   // sửa lỗi gõ trước khi tra máy
    const r = await tra(tach.sdt ?? '', sua, tach.ma)
    return { tach, xem: xemTruocTicket(tach, r, { chiMuc, thoiDiemGui: m.timestamp }) }
  }
  // 1) Kênh thử: trả lời bản xem trước (tin của người; tin bot tự gửi chỉ khi bật test_tin_bot).
  if (ch.kenh_thu) {
    for (const m of await docKenh(token, ch.kenh_thu)) {
      if (m.author.id === toi && !ch.test_tin_bot) continue
      if (m.author.bot && m.author.id !== toi) continue
      if (m.content.startsWith('🧪')) continue                                  // câu trả lời của chính bot
      if (!laTinTicket(m.content)) continue
      const cu = tt.thu[m.id]
      if (cu && cu.sua === (m.edited_timestamp ?? null)) continue
      try {
        const { xem } = await xuLy(m)
        const noiDung = tinXemTruoc(xem)
        if (cu?.tra_loi) await dc(token, `/channels/${ch.kenh_thu}/messages/${cu.tra_loi}`, { method: 'PATCH', body: JSON.stringify({ content: noiDung, allowed_mentions: { parse: [] } }) })
        else {
          const r = await dc(token, `/channels/${ch.kenh_thu}/messages`, { method: 'POST', body: JSON.stringify({ content: noiDung, message_reference: { message_id: m.id }, allowed_mentions: { parse: [] } }) })
          tt.thu[m.id] = { tra_loi: r.id }
        }
        tt.thu[m.id] = { ...tt.thu[m.id], sua: m.edited_timestamp ?? null, du: xem.du }
        kq.thu_tra_loi++
      } catch (e) { kq.loi.push(`thử ${m.id}: ${String(e.message).slice(0, 140)}`) }
    }
  }
  // 2) Kênh thật: CHỈ ĐỌC → Sheet "Ticket bot — chạy thử".
  if (ch.kenh_that && ch.che_do === 'thu' && sheet) {
    const dong = []
    for (const m of await docKenh(token, ch.kenh_that)) {
      if (m.author.bot || !laTinTicket(m.content)) continue
      try {
        const { tach, xem } = await xuLy(m)
        const t = xem.ticket
        dong.push([new Date(m.timestamp).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }), m.author.global_name ?? m.author.username, link(ch.kenh_that, m.id),
          xem.du ? '✅ đủ' : '⏳ thiếu', t.khach ? `${t.khach.ten}${t.khach.ma ? ` (${t.khach.ma})` : ''}` : `— (tin ghi: ${tach.ten_khach ?? '?'})`, t.serial ?? '—', t.ma ?? '—', t.loai,
          t.ngay_tao ? t.ngay_tao.split('-').reverse().join('/') : '—', t.mo_ta ?? '', t.ghi_chu.join('\n'), xem.thieu.join('; '), xem.canh_bao.join('; ')])
        kq.that_doc++
      } catch (e) { kq.loi.push(`thật ${m.id}: ${String(e.message).slice(0, 140)}`) }
    }
    const dau = JSON.stringify(dong)
    if (dau !== tt.dau_sheet) { await sheet(dong); tt.dau_sheet = dau }
  }
  const tam = `${FILE_TT}.tam`; writeFileSync(tam, JSON.stringify(tt)); renameSync(tam, FILE_TT)
  return kq
}

export const COT_SHEET = ['Lúc gửi', 'Người nhắn', 'Link tin', 'Kết quả', 'Khách (trên app)', 'Serial', 'Mã máy', 'Loại ticket (gợi ý)', 'Ngày tạo',
  'Mô tả', 'Ghi chú (các mục sau)', 'Còn thiếu', 'Cảnh báo']

/** Kết nối thật: DB app (role kho_bot_serial) + Sheet chạy thử. */
export async function ketNoiTicket(ch = cauHinhTicket()) {
  const url = env(join(homedir(), 'Bots', '.secrets', 'kho-bot-serial.env')).KHO_BOT_SERIAL_DB_URL
  const { default: pg } = await import('../../shopee/node_modules/pg/lib/index.js')
  const { cauHinhSsl } = await import('../../shopee/tri-thuc.mjs')
  const q = async (sql, a) => { const c = new pg.Client({ connectionString: url, ssl: cauHinhSsl().ssl }); await c.connect(); try { return (await c.query(sql, a)).rows } finally { await c.end() } }
  const tra = async (sdt, serials, ma) => (await q('select bot_tra_ticket($1, $2, $3) r', [sdt, serials, ma]))[0].r
  const chiMuc = new Map((await q('select serial, internal_code from kho_bot_ds_serial(false)', [])).map((r) => [r.serial, r]))
  let sheet = null
  if (ch.sheet_thu) {
    const admin = fileURLToPath(new URL('..', import.meta.url))
    for (const [k, f] of [['GOOGLE_OAUTH_CREDENTIALS_JSON', 'credentials.json'], ['GOOGLE_OAUTH_TOKEN_JSON', 'token.json']]) process.env[k] ??= readFileSync(join(admin, 'bo-may', f), 'utf8')
    const { google } = await import('googleapis'); const { getAuthClient } = await import('../bo-may/lib/google-auth.mjs')
    const api = google.sheets({ version: 'v4', auth: getAuthClient() })
    sheet = async (dong) => {
      await api.spreadsheets.values.clear({ spreadsheetId: ch.sheet_thu, range: "'Xem trước'!A1:M" })
      await api.spreadsheets.values.update({ spreadsheetId: ch.sheet_thu, range: "'Xem trước'!A1", valueInputOption: 'RAW', requestBody: { values: [COT_SHEET, ...dong] } })
    }
  }
  return { tra, chiMuc, sheet }
}

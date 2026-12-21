// BÁO TICKET MỚI LÊN DISCORD — chị Trang yêu cầu 25/11/2026: "bot báo ticket được lên thành công trên hệ thống vào discord cho chị nắm
// (mỗi lần như thế tag chị và anh Như)". Từ 16/11 CSKH tạo ticket thẳng trên app nên bot ticket (tk-chay.mjs, chỉ xử lý tin Discord) không báo.
//
//  • Ticket tạo TRÊN APP (không có discord_msg_id) → một tin ở kênh bao_moi.kenh (kênh báo riêng từ 27/11/2026; trước là #chăm-sóc-khách-hàng), tag bao_moi.tag.
//  • Ticket tạo TỪ TIN DISCORD → bot ticket đã trả lời ✅ ngay dưới tin; câu trả lời đó tự kèm tag (tk-chay.mjs) → ở đây bỏ qua, không báo hai lần.
//  • Lần đầu bật (chưa có bộ nhớ): ghi nhớ ticket đang có, KHÔNG báo. Báo bù ticket cũ: chạy tay `bu` (dưới).
// Mỗi ~60 giây hỏi DB hàm bot_ticket_moi(dấu) (db/ticket/bot-ticket-moi.sql): không đổi → ~40 byte; đổi → ticket 30 ngày gần nhất (~4 KB).
// Nhận ticket mới bằng MÃ chưa biết (không dựa created_at: app cho chọn ngày tạo lùi).
// Chạy tay:  node admin/ticket/tk-bao-moi.mjs bu --tu 2026-11-16 [--thu]   (báo bù MỘT tin gộp các ticket tạo trên app từ ngày đó chưa báo; --thu: chỉ in)
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { APP_URL } from '../app-url.mjs'

export const FILE_TT = join(homedir(), 'Bots', '.state', 'ticket-bao-moi.json')
const URL_APP = (ma) => `${APP_URL}/ticket/${encodeURIComponent(ma)}`
const TRANG_THAI = { Open: 'Đang mở', Done: 'Đã xong', Cancel: 'Đã huỷ', Pending: 'Đang chờ' }
const gon = (s, n) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t }
/** "Máy lọc nước GE CTS20" → "CTS20" (bỏ phần chung cho gọn). */
export const tenMay = (s) => gon(String(s ?? '').replace(/^Máy lọc nước\s+(GE\s+)?/i, ''), 40)
export const dongTag = (tag = []) => tag.map((id) => `<@${id}>`).join(' ')

/** Tin cho MỘT ticket mới tạo trên app. */
export function tinTicketMoi(t, tag = []) {
  const ben = [t.cs && `CS: ${t.cs}`, t.kt && `Kỹ thuật: ${t.kt}`, t.theo_doi && `Theo dõi: ${t.theo_doi}`].filter(Boolean).join(' · ')
  return [
    `🆕 Ticket **${t.ticket_code}** đã lên hệ thống${t.khan ? ' · ⚡ **KHẨN**' : ''} · [mở trên app](<${URL_APP(t.ticket_code)}>)`,
    `• Khách: ${t.khach || '—'} · Máy: ${t.may ? tenMay(t.may) : (t.serial || '—')}${t.tinh ? ` · ${t.tinh}` : ''} · Loại: ${t.loai || '—'}`,
    ...(t.mo_ta ? [`• ${gon(t.mo_ta, 160)}`] : []),
    ...(ben ? [`• ${ben}`] : []),
    ...(tag.length ? [dongTag(tag)] : []),
  ].join('\n')
}

/** Một tin gộp báo bù nhiều ticket (chạy tay `bu`). */
export function tinBaoBu(ds, tuNgay, tag = []) {
  const d = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
  return [
    `📋 Báo bù **${ds.length} ticket** tạo trên app từ ${d(tuNgay)} chưa được bot báo (từ nay mỗi ticket mới bot sẽ báo ngay):`,
    ...ds.map((t) => `• [**${t.ticket_code}**](<${URL_APP(t.ticket_code)}>) · ${t.may ? tenMay(t.may) : '—'}${t.tinh ? ` · ${t.tinh}` : ''} · ${t.loai || '—'} · ${TRANG_THAI[t.state] ?? t.state ?? ''} — ${gon(t.mo_ta, 70)}`),
    ...(tag.length ? [dongTag(tag)] : []),
  ].join('\n')
}

/**
 * Một lượt (hàm thuần trừ q/gui). tt = { dau, biet: {mã: 'iso lúc thấy'} } | null (lần đầu).
 * Trả { tt, kq: { khoi_tao?, bao: [mã], bo_qua_discord: [mã] } }.
 */
export async function chayBaoMoi({ q, gui, ch, tt, bayGio = () => new Date() }) {
  const kq = { bao: [], bo_qua_discord: [] }
  const r = (await q('select public.bot_ticket_moi($1, $2) as r', [tt?.dau ?? null, ch.ngay ?? 30]))[0].r
  if (tt && r.dau === tt.dau) return { tt, kq }
  const ds = r.ds ?? []
  const luc = bayGio().toISOString()
  if (!tt) {                                       // lần đầu: ghi nhớ, không báo
    kq.khoi_tao = ds.length
    return { tt: { dau: r.dau, biet: Object.fromEntries(ds.map((t) => [t.ticket_code, luc])) }, kq }
  }
  const biet = { ...tt.biet }
  let hong = null
  for (const t of ds) {
    if (biet[t.ticket_code]) continue
    if (t.discord_msg_id) { kq.bo_qua_discord.push(t.ticket_code); biet[t.ticket_code] = luc; continue }
    try { await gui(tinTicketMoi(t, ch.tag ?? []), ch.tag ?? []) } catch (e) { hong = e; break }   // gửi hỏng → dừng, lượt sau gửi tiếp
    biet[t.ticket_code] = luc; kq.bao.push(t.ticket_code)
  }
  if (hong) kq.loi = String(hong?.message ?? hong).slice(0, 160)
  // Bỏ mã đã biết quá lâu (ngoài cửa sổ + 30 ngày) cho bộ nhớ khỏi phình.
  const han = bayGio().getTime() - ((ch.ngay ?? 30) + 30) * 864e5
  for (const [m, l] of Object.entries(biet)) if (Date.parse(l) < han) delete biet[m]
  return { tt: { dau: hong ? tt.dau : r.dau, biet }, kq }          // gửi hỏng: giữ dấu cũ → lượt sau tải lại, gửi nốt
}

// ---------------------------------------------------------------- IO
export const docTT = (f = FILE_TT) => { try { return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null } catch { return null } }
export function luuTT(tt, f = FILE_TT) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(`${f}.tam`, JSON.stringify(tt, null, 1)); renameSync(`${f}.tam`, f) }

/** Gửi tin vào kênh, CHO PHÉP ping đúng những người trong tag. */
export function guiKenhCoTag(token, kenh) {
  return async (noiDung, tag = []) => {
    const r = await fetch(`https://discord.com/api/v10/channels/${kenh}/messages`, {
      method: 'POST', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: noiDung.slice(0, 1990), allowed_mentions: { parse: [], users: tag } }) })
    if (!r.ok) throw new Error(`gửi Discord ${r.status}: ${(await r.text()).slice(0, 120)}`)
  }
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const { cauHinhTicket } = await import('./tk-chay.mjs')
  const { qApp } = await import('../kho/db-app.mjs')
  const ch = cauHinhTicket().bao_moi ?? {}
  const a = process.argv.slice(2), thu = a.includes('--thu'), tu = a[a.indexOf('--tu') + 1]
  if (a[0] !== 'bu' || !/^\d{4}-\d{2}-\d{2}$/.test(tu ?? '')) { console.error('Dùng: node admin/ticket/tk-bao-moi.mjs bu --tu YYYY-MM-DD [--thu]'); process.exit(2) }
  const tt = docTT()
  // Phải để vòng bot khởi tạo trước (ghi nhớ ticket đang có) — không thì lượt sau của vòng sẽ báo lại từng ticket.
  if (!tt?.dau) { console.error('Chưa có bộ nhớ ~/Bots/.state/ticket-bao-moi.json: bật bao_moi, chờ vòng bot chạy lượt đầu (~1 phút) rồi chạy lại.'); process.exit(1) }
  const r =(await qApp('select public.bot_ticket_moi(null, $1) as r', [Math.ceil((Date.now() - Date.parse(tu)) / 864e5) + 1]))[0].r
  const ds = (r.ds ?? []).filter((t) => !t.discord_msg_id && t.created_at.slice(0, 10) >= tu && !(tt?.biet ?? {})[t.ticket_code + '#bu'])
  if (!ds.length) { console.log('Không có ticket nào cần báo bù.'); process.exit(0) }
  const noiDung = tinBaoBu(ds, tu, ch.tag ?? [])
  if (thu) { console.log(noiDung); process.exit(0) }
  const { existsSync: co, readFileSync: doc } = await import('node:fs')
  const fEnv = join(homedir(), '.claude', 'channels', 'discord', '.env')
  const token = co(fEnv) ? (doc(fEnv, 'utf8').match(/^DISCORD_BOT_TOKEN=(.*)$/m)?.[1] ?? '').trim().replace(/^"|"$/g, '') : ''
  await guiKenhCoTag(token, ch.kenh)(noiDung, ch.tag ?? [])
  const luc = new Date().toISOString(), moi = docTT() ?? tt          // đọc lại: vòng bot có thể vừa ghi trong lúc gửi
  for (const t of ds) { moi.biet[t.ticket_code] ??= luc; moi.biet[`${t.ticket_code}#bu`] = luc }
  luuTT(moi)
  console.log(JSON.stringify({ bao_bu: ds.map((t) => t.ticket_code) }))
  process.exit(0)
}

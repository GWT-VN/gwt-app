#!/usr/bin/env node
// Bản tin đơn Shopee 7h/18h vào #e-com (launchd com.gwt.bap.shopee gọi). Spec §4.
//   node shopee/ban-tin.mjs         chạy thật: đăng vào #e-com bằng token Discord của Bắp
//   node shopee/ban-tin.mjs --dry   in ra màn hình, không đăng, không lưu trạng thái
// Lỗi → đăng ĐÚNG 1 dòng "⚠️ … chưa chạy được" (không im lặng: không có bản tin phải biết là do lỗi hay do hết đơn)
// rồi thoát mã 1.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { z } from 'zod'
import { taoKhach, MAC_DINH } from './api.mjs'
import { docBiMat } from './token.mjs'
import { chonMuc, dinhDang, capNhatDaBao, canhBaoKey, tenBanTin, trangThaiMoi, cheDo as cheDoLuc } from './ban-tin-logic.mjs'

export const KENH_ECOM = '1484059123959205948'
const DIR = dirname(fileURLToPath(import.meta.url))
const TRANG_THAI = join(DIR, '.trang-thai.json')
// Lịch giờ đăng — người trong NGUOI_SUA đổi qua de_xuat_sua_shop {loai:'lich_ban_tin'} (thaoTacLich dưới, luồng duyet.mjs). Thiếu/hỏng → 7h, 18h.
const LICH = join(DIR, '.lich-ban-tin.json')
export function docLich() { try { const g = JSON.parse(readFileSync(LICH, 'utf8')); if (Array.isArray(g) && g.length) return g } catch {} return [7, 18] }
export function ghiLich(g) { const tam = `${LICH}.tam`; writeFileSync(tam, JSON.stringify(g) + '\n'); renameSync(tam, LICH) }

// Thao tác ghi cho luồng duyệt (Dũng 2026-10-10): đổi giờ đăng bản tin đơn #e-com qua Discord — ghi file lịch, không đụng Shopee.
export function thaoTacLich(lich = { doc: docLich, ghi: ghiLich }) {
  const ten = (ds) => (ds.length === 24 ? 'mỗi tiếng' : ds.map((h) => `${h}h`).join(', '))
  return {
    async lich_ban_tin(t) {
      if (!Array.isArray(t.gio) || !t.gio.length || t.gio.some((h) => !Number.isInteger(h) || h < 0 || h > 23)) return { loi: 'gio phải là danh sách giờ 0–23 (vd [7,18]; mỗi tiếng = 0…23).' }
      const g = [...new Set(t.gio)].sort((a, b) => a - b)
      return { moc: ten(lich.doc()), mo_ta: `Lịch bản tin đơn Shopee #e-com: ${ten(lich.doc())} → ${ten(g)} (7h và 18h đăng bản đầy đủ; giờ khác chỉ đăng khi có đơn mới)`,
        canh_bao: [], chot: { loai: 'lich_ban_tin', gio: g }, docMoc: async () => ten(lich.doc()), chay: async () => { lich.ghi(g) },
        traLoi: () => `Đã đổi ✅ ${ten(g)} — áp dụng từ giờ tới.` }
    },
  }
}
// Router mcp.mjs gọi: không có lệnh đọc riêng, chỉ góp thao tác ghi.
export const dangKy = () => ({ thaoTac: thaoTacLich(), moTa: 'lich_ban_tin{gio:[0–23]} (giờ đăng bản tin đơn #e-com; mỗi tiếng = 0…23)',
  truong: { gio: z.array(z.number().int()).max(24).optional() } })

// Không bao giờ để token/chữ ký lọt vào tin đăng (thông báo lỗi fetch có thể chứa URL đầy đủ).
const che = (s) => String(s).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const laLoiToken = (s) => /error_auth|invalid.*token|refresh_token|access_token|cap-quyen|error_param.*token/i.test(s)

export async function chayBanTin({ khach, dangTin, trangThai, nowMs, canhBao = null, cheDo = 'day' }) {
  try {
    const dons = await khach.donGanDay(30)
    const muc = chonMuc(dons, { nowMs, trangThai })
    if (cheDo === 'moi') { muc.quaHan = []; canhBao = null } // giờ lẻ: chỉ đơn mới/giao lại/kẹt (báo 1 lần), không lặp ⏰ + nhắc key
    // Mã vận đơn cho đơn 🐢/🔁 (package_list thường không có — phải hỏi logistics). Lỗi thì bỏ qua, không chặn bản tin.
    for (const d of [...muc.ket, ...muc.giaoLai]) {
      if ((d.package_list || []).some((p) => p.tracking_number) || !khach.trackingNumber) continue
      try { d._vanDon = await khach.trackingNumber(d.order_sn, (d.package_list || [])[0]?.package_number) } catch {}
    }
    for (const t of dinhDang(muc, { nowMs, canhBao })) await dangTin(t)
    return { ok: true, trangThai: capNhatDaBao(trangThai, muc, nowMs) }
  } catch (e) {
    const lyDo = che(e?.message ?? e)
    const goiY = laLoiToken(lyDo) ? '\nToken Shopee có vấn đề → chạy `node shopee/cap-quyen.mjs` trên Mac mini để cấp quyền lại.' : ''
    await dangTin(`⚠️ Bản tin Shopee ${tenBanTin(nowMs)} chưa chạy được: ${lyDo}${goiY}`)
    return { ok: false, trangThai, loi: lyDo }
  }
}

function tokenDiscord() {
  const f = readFileSync(join(homedir(), '.claude', 'channels', 'discord', '.env'), 'utf8')
  const m = /^DISCORD_BOT_TOKEN=(.+)$/m.exec(f)
  if (!m) throw new Error('thiếu DISCORD_BOT_TOKEN trong ~/.claude/channels/discord/.env')
  return m[1].trim()
}

async function dangDiscord(text) {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`https://discord.com/api/v10/channels/${KENH_ECOM}/messages`, {
      method: 'POST', signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bot ${tokenDiscord()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text, allowed_mentions: { parse: [] } }),
    })
    if (r.status === 429) { const d = await r.json().catch(() => ({})); await new Promise((ok) => setTimeout(ok, (d.retry_after ?? 1) * 1000 + 100)); continue }
    if (!r.ok) throw new Error(`Discord ${r.status} khi đăng vào #e-com — Bắp đã có quyền View/Send ở #e-com chưa?`)
    return
  }
  throw new Error('Discord 429 quá 5 lần')
}

const docTrangThai = () => { try { return JSON.parse(readFileSync(TRANG_THAI, 'utf8')) } catch { return trangThaiMoi(0) } }
function ghiTrangThai(tt) { const tam = `${TRANG_THAI}.tam`; writeFileSync(tam, JSON.stringify(tt) + '\n'); renameSync(tam, TRANG_THAI) }

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dry = process.argv.includes('--dry')
  const nowMs = Date.now()
  const cd = cheDoLuc(docLich(), nowMs) ?? (dry ? 'day' : null)
  if (!cd) { console.log(`${new Date(nowMs).toISOString()} ngoài lịch bản tin — bỏ qua`); process.exit(0) }
  let canhBao = null
  try { if (existsSync(MAC_DINH.biMatPath)) canhBao = canhBaoKey(docBiMat(MAC_DINH.biMatPath).partner_key_het_han, nowMs) } catch {}
  const dangTin = dry ? async (t) => console.log(t + '\n────') : dangDiscord
  const r = await chayBanTin({ khach: taoKhach(), dangTin, trangThai: docTrangThai(), nowMs, canhBao, cheDo: cd })
  if (!dry && r.ok) ghiTrangThai(r.trangThai)
  console.log(`${new Date(nowMs).toISOString()} bản tin ${r.ok ? 'OK' : 'LỖI: ' + r.loi}${dry ? ' (dry)' : ''}`)
  process.exitCode = r.ok ? 0 : 1
}

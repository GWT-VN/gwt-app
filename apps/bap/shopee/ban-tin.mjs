#!/usr/bin/env node
// Bản tin đơn Shopee 7h/18h vào #e-com (launchd com.gwt.bap.shopee gọi). Spec §4.
// Từ 2026-12-15 (sổ yêu cầu #1) thêm: ⚠️ rủi ro lấy trễ · ❌ huỷ/xin huỷ · ↩️ trả hàng (báo 1 lần) · 🚚 dự kiến giao (bản 7h).
//   node shopee/ban-tin.mjs         chạy thật: đăng vào #e-com bằng token Discord của Bắp
//   node shopee/ban-tin.mjs --dry   in ra màn hình, không đăng, không lưu trạng thái
// Lỗi → đăng ĐÚNG 1 dòng "⚠️ … chưa chạy được" (không im lặng: không có bản tin phải biết là do lỗi hay do hết đơn)
// rồi thoát mã 1.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { z } from 'zod'
import { caiDat, thaoTacCaiDat } from './cai-dat.mjs'
import { taoDuyet, nhatKyFile } from './duyet.mjs'
import { taoSua } from './sua.mjs'
import { discordThat } from './thread.mjs'
import { taoXuLyDonMoi } from './tu-chuan-bi.mjs'
import { taoKhach, MAC_DINH } from './api.mjs'
import { docBiMat } from './token.mjs'
import { chonMuc, dinhDang, capNhatDaBao, canhBaoKey, tenBanTin, trangThaiMoi, ganTien, xemTin, cheDo as cheDoLuc, THEO_DOI_HT } from './ban-tin-logic.mjs'

export const KENH_ECOM = '1484059123959205948'
// Tin ĐƠN MỚI (🆕 + thẻ số tiền) → #bot-sales (Dũng 26/11/2026). ⏰/🔁/🐢/🔑, lỗi, đề xuất chuẩn bị đơn vẫn ở #e-com.
export const KENH_DON_MOI = '1517122864766124122'
// Người được tag (Dũng 28/12/2026): chị Hiền · Trà My · Tùng Hiệp — ID lấy từ admin/bo-may/cham-cong/members.json.
export const NGUOI_THEO_DOI = ['1481522492966305882', '1396490716288516207', '598530482224889856']
/** Gắn tag vào MỘT tin: chỉ những người này được ping. */
const themTag = (tin, tag) => {
  const t = typeof tin === 'string' ? { content: tin } : tin
  return { ...t, content: `${t.content}\n${tag.map((id) => `<@${id}>`).join(' ')}`, allowed_mentions: { parse: [], users: tag } }
}
const DIR = dirname(fileURLToPath(import.meta.url))
export const docGiaPlan = () => JSON.parse(readFileSync(join(DIR, 'gia-plan.json'), 'utf8'))
const TRANG_THAI = join(DIR, '.trang-thai.json')
// Lịch giờ đăng — người có quyền đổi qua de_xuat_sua_shop {loai:'lich_ban_tin'} (cài đặt Discord, cai-dat.mjs). Thiếu/hỏng → 7h, 18h.
export const lichFile = caiDat(join(DIR, '.lich-ban-tin.json'), [7, 18], (g) => Array.isArray(g) && g.length > 0)
export const docLich = () => lichFile.doc()
export const ghiLich = (g) => lichFile.ghi(g)
export const thaoTacLich = (cd = lichFile) => thaoTacCaiDat({ loai: 'lich_ban_tin', cd, tieuDe: 'Lịch bản tin đơn Shopee #e-com',
  ten: (ds) => (ds.length === 24 ? 'mỗi tiếng' : ds.map((h) => `${h}h`).join(', ')),
  ghiChu: '7h và 18h đăng bản đầy đủ; giờ khác chỉ đăng khi có đơn mới hoặc đơn sắp quá hạn',
  doi: (t) => (!Array.isArray(t.gio) || !t.gio.length || t.gio.some((h) => !Number.isInteger(h) || h < 0 || h > 23)
    ? { loi: 'gio phải là danh sách giờ 0–23 (vd [7,18]; mỗi tiếng = 0…23).' } : { gia_tri: [...new Set(t.gio)].sort((x, y) => x - y) }) })
// Router mcp.mjs gọi: không có lệnh đọc riêng, chỉ góp thao tác ghi.
export const dangKy = () => ({ thaoTac: thaoTacLich(), moTa: 'lich_ban_tin{gio:[0–23]} (giờ đăng bản tin đơn #e-com; mỗi tiếng = 0…23)',
  truong: { gio: z.array(z.number().int()).max(24).optional() } })

// Không bao giờ để token/chữ ký lọt vào tin đăng (thông báo lỗi fetch có thể chứa URL đầy đủ).
const che = (s) => String(s).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const TOI_DA_DE_XUAT = 15
const laLoiToken = (s) => /error_auth|invalid.*token|refresh_token|access_token|cap-quyen|error_param.*token/i.test(s)

export async function chayBanTin({ khach, dangTin, dangTinMoi = dangTin, tagMoi = [], tagRuiRo = [], baoLoi = true, trangThai, nowMs, canhBao = null, cheDo = 'day', deXuat = null, docPlan = docGiaPlan, cho = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  try {
    const dons = await khach.donGanDay(30)
    // Hành trình ĐVVC cho đơn đã chuẩn bị / đang giao → 📭 lấy hụt, ↩️ giao thất bại/sẽ hoàn (2026-12-15). Lỗi 1 đơn bỏ qua.
    // ponytail: tuần tự, tối đa 40 đơn/lượt (thường ~10–20); đợt sale dồn nhiều thì chạy song song có giới hạn
    if (khach.hanhTrinh) for (const d of dons.filter((x) => THEO_DOI_HT.has(x.order_status)).slice(0, 40)) {
      try { d._hanhTrinh = await khach.hanhTrinh(d.order_sn, (d.package_list || [])[0]?.package_number) } catch {}
    }
    const muc = chonMuc(dons, { nowMs, trangThai })
    // Giờ lẻ: chỉ đơn mới/giao lại/kẹt (báo 1 lần), không lặp ⏰ + nhắc key. Đơn mới mà gấp (chonMuc xếp vào ⏰) đưa về 🆕,
    // không thì bị xoá cùng ⏰ và không bao giờ được báo (2026-11-17).
    if (cheDo === 'moi') { muc.moi = muc.canTien; muc.quaHan = []; canhBao = null }
    // 🚚 lịch dự kiến giao: chỉ bản 7h (Dũng 2026-12-15) — mỗi giờ thì quá dài, lặp.
    if (!(cheDo === 'day' && tenBanTin(nowMs) === '7h')) muc.dangGiao = []
    // Lý do trả hàng (↩️). Lỗi thì bỏ qua — vẫn báo đơn trả hàng, chỉ thiếu lý do.
    if (muc.hoan?.length && khach.dsTraHang) {
      try { const ly = new Map((await khach.dsTraHang()).map((r) => [String(r.order_sn), r.text_reason || r.reason])); for (const d of muc.hoan) d._lyDoTra = ly.get(d.order_sn) }
      catch (e) { console.log(`không đọc được yêu cầu trả hàng: ${che(e?.message ?? e)}`) }
    }
    // Mã vận đơn cho đơn 🐢/🔁 (package_list thường không có — phải hỏi logistics). Lỗi thì bỏ qua, không chặn bản tin.
    for (const d of [...muc.ket, ...muc.giaoLai]) {
      if ((d.package_list || []).some((p) => p.tracking_number) || !khach.trackingNumber) continue
      try { d._vanDon = await khach.trackingNumber(d.order_sn, (d.package_list || [])[0]?.package_number) } catch {}
    }
    // Số tiền đơn mới (Dũng chốt 2026-11-11, CÔNG KHAI ở #e-com): escrow Shopee + plan. Lỗi thì ghi "chờ Shopee"/"chưa có plan".
    if (muc.canTien?.length) {
      const escrows = {}
      try { if (khach.escrowLo) for (const e of await khach.escrowLo(muc.canTien.map((d) => d.order_sn))) escrows[String(e.order_sn)] = e }
      catch (e) { console.log(`không đọc được escrow: ${che(e?.message ?? e)}`) }
      let plan = null
      try { plan = docPlan() } catch (e) { console.log(`không đọc được plan: ${che(e?.message ?? e)}`) }
      ganTien(muc.canTien, escrows, plan)
    }
    // Đơn mới (kể cả đơn mới mà gấp, có thẻ tiền trong ⏰) → dangTinMoi; ⏰ vẫn giữ dòng chữ ở #e-com, bỏ thẻ.
    const gapMoi = muc.quaHan.filter((d) => d._tien)
    for (const [i, t] of dinhDang({ quaHan: [], moi: [...gapMoi, ...muc.moi] }, { nowMs }).entries()) await dangTinMoi(!i && tagMoi.length ? themTag(t, tagMoi) : t)
    // Có đơn ⏰/⚠️ (kể cả đơn đang hiện ở 📭) → tag người xử lý ở tin đầu (Dũng 28/12/2026).
    const ruiRo = tagRuiRo.length && (muc.quaHan.length || muc.layTre.length)
    for (const [i, t] of dinhDang({ ...muc, moi: [], quaHan: muc.quaHan.map(({ _tien, ...d }) => d) }, { nowMs, canhBao }).entries()) await dangTin(!i && ruiRo ? themTag(t, tagRuiRo) : t)
    // Bật cách giao mặc định (tu-chuan-bi.mjs) → mỗi đơn MỚI chờ lấy hàng một đề xuất chuẩn bị. Lỗi một đơn không chặn bản tin.
    const canDeXuat = deXuat ? muc.moi.filter((x) => x.order_status === 'READY_TO_SHIP') : []
    // ponytail: tối đa 15 đề xuất mỗi lần (đợt sale dồn đơn); phần còn lại báo 1 dòng để người nhờ Bắp chuẩn bị tay
    if (canDeXuat.length > TOI_DA_DE_XUAT) await dangTin(`Còn ${canDeXuat.length - TOI_DA_DE_XUAT} đơn mới chờ lấy hàng Bắp chưa xử lý (tối đa ${TOI_DA_DE_XUAT}/lần) — nhờ Bắp "chuẩn bị đơn <mã>" nếu cần.`)
    for (const d of canDeXuat.slice(0, TOI_DA_DE_XUAT)) {
      try { const r = await deXuat(d.order_sn); if (r?.isError) console.log(`không đề xuất ${d.order_sn}: ${r.content[0].text}`) }
      catch (e) { console.log(`không đề xuất ${d.order_sn}: ${che(e?.message ?? e)}`) }
      await cho(1200) // ponytail: giãn tay cho khỏi 429 Discord (5 tin/5 giây/kênh); đơn dồn nhiều thì thêm hàng đợi
    }
    return { ok: true, trangThai: capNhatDaBao(trangThai, muc, nowMs) }
  } catch (e) {
    const lyDo = che(e?.message ?? e)
    const goiY = laLoiToken(lyDo) ? '\nToken Shopee có vấn đề → chạy `node shopee/cap-quyen.mjs` trên Mac mini để cấp quyền lại.' : ''
    if (baoLoi) await dangTin(`⚠️ Bản tin Shopee ${tenBanTin(nowMs)} chưa chạy được: ${lyDo}${goiY}`)
    return { ok: false, trangThai, loi: lyDo }
  }
}

function tokenDiscord() {
  const f = readFileSync(join(homedir(), '.claude', 'channels', 'discord', '.env'), 'utf8')
  const m = /^DISCORD_BOT_TOKEN=(.+)$/m.exec(f)
  if (!m) throw new Error('thiếu DISCORD_BOT_TOKEN trong ~/.claude/channels/discord/.env')
  return m[1].trim()
}

// tin = chuỗi, hoặc { content?, embeds } (thẻ số tiền đơn mới, dinhDang).
async function dangDiscord(tin, kenh = KENH_ECOM) {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`https://discord.com/api/v10/channels/${kenh}/messages`, {
      method: 'POST', signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bot ${tokenDiscord()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ allowed_mentions: { parse: [] }, ...(typeof tin === 'string' ? { content: tin } : tin) }), // mặc định không ping ai
    })
    if (r.status === 429) { const d = await r.json().catch(() => ({})); await new Promise((ok) => setTimeout(ok, (d.retry_after ?? 1) * 1000 + 100)); continue }
    if (!r.ok) throw new Error(`Discord ${r.status} khi đăng vào kênh ${kenh} — Bắp đã có quyền View/Send ở kênh đó chưa?`)
    return
  }
  throw new Error('Discord 429 quá 5 lần')
}

const docTrangThai = () => { try { return JSON.parse(readFileSync(TRANG_THAI, 'utf8')) } catch { return trangThaiMoi(0) } }
function ghiTrangThai(tt) { const tam = `${TRANG_THAI}.tam`; writeFileSync(tam, JSON.stringify(tt) + '\n'); renameSync(tam, TRANG_THAI) }

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dry = process.argv.includes('--dry')
  const nowMs = Date.now()
  const cd = cheDoLuc(docLich(), nowMs, docTrangThai()) ?? (dry ? 'day' : null)
  if (!cd) { console.log(`${new Date(nowMs).toISOString()} ngoài lịch bản tin — bỏ qua`); process.exit(0) }
  let canhBao = null
  try { if (existsSync(MAC_DINH.biMatPath)) canhBao = canhBaoKey(docBiMat(MAC_DINH.biMatPath).partner_key_het_han, nowMs) } catch {}
  const dangTin = dry ? async (t) => console.log(xemTin(t) + '\n────') : dangDiscord
  const dangTinMoi = dry ? async (t) => console.log('[#bot-sales]\n' + xemTin(t) + '\n────') : (t) => dangDiscord(t, KENH_DON_MOI)
  const khach = taoKhach()
  let deXuat = null
  if (!dry) { // đề xuất chuẩn bị đơn: chỉ khi đã đặt cách giao mặc định qua Discord
    const discord = discordThat(), kenhCha = async () => null
    const chuanBi = taoSua({ khach, discord, kenhCha }).thaoTac.chuan_bi_don
    deXuat = taoXuLyDonMoi({ kenh: KENH_ECOM, chuanBi, dangTin: dangDiscord, nhatKy: nhatKyFile(), duyet: taoDuyet({ discord, kenhCha, thaoTac: { chuan_bi_don: chuanBi } }) })
  }
  const r = await chayBanTin({ khach, dangTin, dangTinMoi, tagMoi: NGUOI_THEO_DOI, tagRuiRo: NGUOI_THEO_DOI,
    baoLoi: new Date(nowMs).getUTCMinutes() < 15, // chạy mỗi 15 phút: Shopee lỗi kéo dài thì vẫn chỉ báo mỗi giờ một lần
    trangThai: docTrangThai(), nowMs, canhBao, cheDo: cd, deXuat })
  if (!dry && r.ok) ghiTrangThai(r.trangThai)
  console.log(`${new Date(nowMs).toISOString()} bản tin ${r.ok ? 'OK' : 'LỖI: ' + r.loi}${dry ? ' (dry)' : ''}`)
  process.exitCode = r.ok ? 0 : 1
}

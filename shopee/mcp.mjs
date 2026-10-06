#!/usr/bin/env node
// MCP "bap" — lệnh riêng của Bắp (khai qua --mcp-config shopee/mcp.json trong mac/start-bot.sh; file nằm ở shopee/ vì
// dùng chung node_modules). Shopee CHỈ ĐỌC (spec Shopee §5) + làm mới bảng khuyến mại khi người dùng yêu cầu.
//   tra_don(order_sn, chat_id)   trạng thái, SP, hạn giao, vận đơn của 1 đơn
//   don_can_xu_ly(chat_id)       đơn chờ giao/giao lại, xếp theo hạn (tối đa 30)
//   cap_nhat_khuyen_mai()        chạy lại scripts/xuat-khuyen-mai.py ngay (người dùng vừa sửa sheet); 2 phút/lần
//   mo_thread(chat_id, message_id, ten)  mở thread riêng trên tin được tag để chat tiếp không cần tag (thread.mjs)
//   tim_tri_thuc / doc_tai_lieu / so_lieu_may  đọc tri thức Masterdata dạng chữ, role chỉ đọc bap_doc (tri-thuc.mjs)
// chat_id ngoài #e-com/#ai/#bắp-mkt → từ chối, KHÔNG gọi Shopee. Đây KHÔNG phải rào cứng (Claude tự khai chat_id) — giới hạn đã
// chấp nhận ở spec: người cố "dụ" Bắp vẫn có thể moi trạng thái đơn, nhưng không bao giờ có thông tin khách.
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile } from 'node:child_process'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { taoKhach } from './api.mjs'
import { CHO_XU_LY, nhanTrangThai, gioNgay } from './ban-tin-logic.mjs'
import { moThread } from './thread.mjs'
import { taoTriThuc, truyVanThat } from './tri-thuc.mjs'

// #bắp-mkt thêm 2026-10-06 (chủ dự án: kênh riêng hỏi Bắp, cần test tra đơn) — ai được thêm vào kênh là tra được đơn.
export const KENH_DUOC_TRA = new Set(['1484059123959205948', '1484058295806459914', '1556863437219430491']) // #e-com, #ai, #bắp-mkt
const TU_CHOI = 'Chỉ tra đơn Shopee ở kênh #e-com. Bảo người hỏi sang #e-com hỏi nhé.'
const che = (s) => String(s).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const ms = (s) => Number(s || 0) * 1000
// Đã bàn giao vận chuyển → có thể có mã vận đơn (package_list thường KHÔNG chứa mã; phải hỏi logistics).
const DA_BAN_GIAO = new Set(['PROCESSED', 'SHIPPED', 'TO_CONFIRM_RECEIVE', 'RETRY_SHIP', 'COMPLETED', 'TO_RETURN'])

// Thread của Discord có chat_id RIÊNG; plugin xét quyền theo kênh CHA nhưng truyền id thread (review 2026-10-05).
// Không phải #e-com/#ai thì hỏi Discord kênh cha (có cache); không hỏi được thì từ chối (an toàn).
const _cha = new Map()
async function kenhChaMacDinh(id) {
  if (_cha.has(id)) return _cha.get(id)
  const tk = /^DISCORD_BOT_TOKEN=(.+)$/m.exec(readFileSync(join(homedir(), '.claude', 'channels', 'discord', '.env'), 'utf8'))?.[1]?.trim()
  const r = await fetch(`https://discord.com/api/v10/channels/${id}`, { headers: { Authorization: `Bot ${tk}` }, signal: AbortSignal.timeout(10_000) })
  if (!r.ok) throw new Error(`Discord ${r.status}`)
  const cha = (await r.json()).parent_id || null
  _cha.set(id, cha)
  return cha
}
async function duocTra(chatId, kenhCha) {
  const id = String(chatId || '')
  if (KENH_DUOC_TRA.has(id)) return true
  if (!/^\d{5,25}$/.test(id)) return false
  try { return KENH_DUOC_TRA.has(String(await kenhCha(id))) } catch { return false }
}

async function vanDon(khach, d) {
  const co = (d.package_list || []).map((p) => p.tracking_number).filter(Boolean)
  if (co.length) return co.join(', ')
  if (!DA_BAN_GIAO.has(d.order_status)) return 'chưa có'
  try { return (await khach.trackingNumber(d.order_sn, (d.package_list || [])[0]?.package_number)) || 'chưa có' } catch { return 'chưa lấy được' }
}

// Chỉ các trường KHÔNG phải thông tin khách. Không bao giờ đọc recipient_address / buyer_*.
function moTa(d, nowMs, vd) {
  const sp = (d.item_list || []).map((i) => `${i.item_name} ×${i.model_quantity_purchased ?? 1}`).join('; ') || '(không rõ)'
  const han = ms(d.ship_by_date) ? `${gioNgay(ms(d.ship_by_date))}${CHO_XU_LY.has(d.order_status) && ms(d.ship_by_date) < nowMs ? ' (QUÁ HẠN)' : ''}` : '—'
  return [`Mã đơn: ${d.order_sn}`, `Trạng thái: ${nhanTrangThai(d.order_status)}`, `Sản phẩm: ${sp}`,
    `Hạn giao cho vận chuyển: ${han}`, `Mã vận đơn: ${vd}`,
    `Cập nhật cuối: ${ms(d.update_time) ? gioNgay(ms(d.update_time)) : '—'}`].join('\n')
}

export async function xuLyTraDon(khach, { order_sn, chat_id }, nowMs = Date.now(), { kenhCha = kenhChaMacDinh } = {}) {
  if (!(await duocTra(chat_id, kenhCha))) return chu(TU_CHOI)
  const sn = String(order_sn || '').trim().toUpperCase()
  if (!/^[0-9A-Z]{1,32}$/.test(sn)) return chu(`Mã đơn "${String(order_sn).slice(0, 40)}" không đúng dạng mã đơn Shopee.`)
  try {
    const ds = await khach.orderDetails([sn])
    return ds.length ? chu(moTa(ds[0], nowMs, await vanDon(khach, ds[0]))) : chu(`Không thấy đơn ${sn} trên shop GWT.`)
  } catch (e) { return chu(`Lỗi khi tra Shopee: ${che(e?.message ?? e)}. Đừng đoán trạng thái — báo người hỏi thử lại sau.`, true) }
}

export async function xuLyCanXuLy(khach, { chat_id }, nowMs = Date.now(), { kenhCha = kenhChaMacDinh } = {}) {
  if (!(await duocTra(chat_id, kenhCha))) return chu(TU_CHOI)
  try {
    const ds = (await khach.donGanDay(30)).filter((d) => CHO_XU_LY.has(d.order_status))
      .sort((a, b) => (a.ship_by_date || Infinity) - (b.ship_by_date || Infinity))
    if (!ds.length) return chu('Không có đơn nào đang chờ giao hay giao lại.')
    const dong = ds.slice(0, 30).map((d) => {
      const i = (d.item_list || [])[0]
      const qua = ms(d.ship_by_date) && ms(d.ship_by_date) < nowMs ? ' QUÁ HẠN' : ''
      return `• \`${d.order_sn}\` · ${i ? `${i.item_name} ×${i.model_quantity_purchased ?? 1}` : '?'} · ${nhanTrangThai(d.order_status)} · hạn ${ms(d.ship_by_date) ? gioNgay(ms(d.ship_by_date)) : '—'}${qua}`
    })
    return chu(`${ds.length} đơn cần xử lý${ds.length > 30 ? ' (hiện 30 đơn gấp nhất)' : ''}:\n${dong.join('\n')}`)
  } catch (e) { return chu(`Lỗi khi tra Shopee: ${che(e?.message ?? e)}. Đừng đoán — báo người hỏi thử lại sau.`, true) }
}

// ── Làm mới bảng khuyến mại theo yêu cầu ─────────────────────────────────────
// Lịch launchd vẫn xuất mỗi 2 giờ (đủ: sheet ít đổi). Lệnh này cho trường hợp người dùng NÓI vừa sửa sheet.
// Chạy chính script xuất (venv .venv) — Bắp không cầm token Google. Chặn gọi dồn: thành công trong 2 phút thì dùng lại.
const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
const CACH_NHAU_MS = 120_000
const _lanCuoi = { ms: 0 }
const chayXuatKhuyenMai = () => new Promise((ok, loi) =>
  execFile(join(GOC, '.venv', 'bin', 'python'), [join(GOC, 'scripts', 'xuat-khuyen-mai.py')], { cwd: GOC, timeout: 90_000 },
    (e, out, err) => (e ? loi(new Error(String(err || e.message).split('\n').filter((l) => /LỖI|Error/.test(l)).pop() || e.message)) : ok(out))))

export async function capNhatKhuyenMai({ chay = chayXuatKhuyenMai, now = () => Date.now(), lanCuoi = _lanCuoi } = {}) {
  const t = now()
  if (t - lanCuoi.ms < CACH_NHAU_MS)
    return chu(`Bảng khuyến mại vừa cập nhật lúc ${gioNgay(lanCuoi.ms)} — dùng bản đó (đọc lại du-lieu/khuyen-mai.md).`)
  try {
    await chay()
    lanCuoi.ms = t
    return chu(`Đã cập nhật bảng khuyến mại lúc ${gioNgay(t)}. Đọc lại du-lieu/khuyen-mai.md để trả lời.`)
  } catch (e) {
    return chu(`Không cập nhật được bảng khuyến mại (${che(e?.message ?? e)}). File hiện có là BẢN CŨ — trả lời theo bản cũ và nói rõ giờ cập nhật ghi ở đầu file.`, true)
  }
}

export function taoServer(khach = taoKhach(), tuyChon = {}) {
  const s = new McpServer({ name: 'bap', version: '1.3.0' })
  const chatId = z.string().describe('chat_id của kênh Discord đang hỏi (lấy từ tin nhắn đến)')
  s.registerTool('tra_don', { description: 'Tra 1 đơn Shopee GWT theo mã đơn: trạng thái, sản phẩm, hạn giao, mã vận đơn. CHỈ ĐỌC.',
    inputSchema: { order_sn: z.string().describe('Mã đơn Shopee, vd 241005ABCD1234'), chat_id: chatId } },
  (a) => xuLyTraDon(khach, a, Date.now(), tuyChon))
  s.registerTool('don_can_xu_ly', { description: 'Liệt kê đơn Shopee GWT đang chờ chuẩn bị/giao lại, xếp theo hạn giao. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId } },
  (a) => xuLyCanXuLy(khach, a, Date.now(), tuyChon))
  s.registerTool('cap_nhat_khuyen_mai', { description: 'Đọc lại Google Sheet khuyến mại NGAY (khi người hỏi nói vừa sửa sheet / yêu cầu cập nhật). Không gọi cho câu hỏi thường.',
    inputSchema: {} },
  () => capNhatKhuyenMai())
  s.registerTool('mo_thread', { description: 'Mở thread riêng trên tin vừa tag Bắp ở kênh chính để trò chuyện tiếp trong đó (không cần tag lại). Trả về id thread để reply vào. Đang ở trong thread thì lệnh bảo trả lời tại chỗ.',
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin vừa tag Bắp'), ten: z.string().max(200).describe('chủ đề ngắn của câu hỏi, vd "giá CTD50NG tháng 10"') } },
  (a) => moThread(a, tuyChon.thread))
  const tt = tuyChon.triThuc ?? taoTriThuc({ truyVan: truyVanThat() })
  s.registerTool('tim_tri_thuc', { description: 'Tìm tài liệu tri thức GWT (wiki, bài kỹ thuật, tài liệu sản phẩm) trong Masterdata theo từ khoá, có/không dấu đều được. Trả nguồn (slug), hạng wiki, đoạn khớp. CHỈ ĐỌC.',
    inputSchema: { tu_khoa: z.string().min(1).max(100) } }, (a) => tt.timTriThuc(a))
  s.registerTool('doc_tai_lieu', { description: 'Đọc nguyên văn một tài liệu: slug (vd wiki/kien-thuc-nen/clo-du) hoặc mã/tên máy (vd CTS10). CHỈ ĐỌC.',
    inputSchema: { ma: z.string().min(1).max(100) } }, (a) => tt.docTaiLieu(a))
  s.registerTool('so_lieu_may', { description: 'Giá, bảo hành, lõi lọc của một máy, đọc live từ Masterdata (cùng nguồn chatbot API). Tên cột và giá trị nguyên văn. CHỈ ĐỌC.',
    inputSchema: { ten: z.string().min(1).max(60) } }, (a) => tt.soLieuMay(a))
  return s
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await taoServer().connect(new StdioServerTransport())
}

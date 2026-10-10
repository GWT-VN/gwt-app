// Khách chờ trả lời trên Shopee (Dũng chọn 2026-10-10) — CHỈ ĐỌC, chỉ đếm + thời gian chờ: KHÔNG đưa tên hay nội dung tin
// khách vào Discord (trả lời khách vẫn làm trên Seller Center). Bản tin mỗi giờ báo khi có khách chờ quá ngưỡng (cài đặt
// bao_chat qua Discord, mặc định 30 phút; 0 = tắt), mỗi tin khách báo 1 lần.
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { duocTra } from './kenh.mjs'
import { chu, che } from './duyet.mjs'
import { caiDat, thaoTacCaiDat } from './cai-dat.mjs'

export const baoChatFile = caiDat(join(dirname(fileURLToPath(import.meta.url)), '.bao-chat.json'), { phut: 30 },
  (v) => !!v && Number.isInteger(v.phut) && v.phut >= 0 && v.phut <= 1440)

// Cuộc chat có tin chưa đọc mà tin cuối là của KHÁCH → khách đang chờ. last_message_timestamp tính bằng nano giây.
export async function docChatCho(khach, nowMs = Date.now()) {
  const r = (await khach.goi('/api/v2/sellerchat/get_conversation_list', { query: { direction: 'latest', type: 'unread', page_size: 50 } })).response || {}
  return (r.conversations || []).filter((c) => c.unread_count > 0 && c.latest_message_from_id !== c.shop_id)
    .map((c) => ({ id: String(c.conversation_id), tin: String(c.latest_message_id), phut: Math.max(0, Math.floor((nowMs - Number(c.last_message_timestamp) / 1e6) / 60e3)) }))
    .sort((a, b) => b.phut - a.phut)
}
const gio = (p) => (p >= 120 ? `${Math.floor(p / 60)} giờ` : `${p} phút`)
export const vietChatCho = (ds) => (ds.length ? `${ds.length} khách đang chờ trả lời trên Shopee · lâu nhất ${gio(ds[0].phut)}. Trả lời trên Seller Center › Chat.` : 'Không có khách nào đang chờ trả lời trên Shopee.')

// daBao: { conversation_id: latest_message_id đã báo } — tin mới của cùng khách thì báo lại.
export function canhBaoChat(ds, daBao = {}, nguong = 30) {
  if (!nguong) return { tin: null, daBao }
  const qua = ds.filter((c) => c.phut >= nguong && daBao[c.id] !== c.tin)
  const moi = Object.fromEntries(ds.map((c) => [c.id, daBao[c.id] === c.tin || c.phut >= nguong ? c.tin : daBao[c.id]]).filter(([, v]) => v))
  return { tin: qua.length ? `💬 ${qua.length} khách chờ trả lời trên Shopee quá ${gio(nguong)} (lâu nhất ${gio(qua[0].phut)}) — Seller Center › Chat.` : null, daBao: moi }
}

export const thaoTacBaoChat = (cd = baoChatFile) => thaoTacCaiDat({ loai: 'bao_chat', cd, tieuDe: 'Báo khách chờ trả lời chat Shopee (#e-com)',
  ten: (v) => (v.phut ? `khi chờ quá ${gio(v.phut)}` : 'tắt'),
  doi: (t) => (Number.isInteger(t.phut) && t.phut >= 0 && t.phut <= 1440 ? { gia_tri: { phut: t.phut } } : { loi: 'phut phải là số phút 0–1440 (0 = tắt).' }) })

// Router mcp.mjs gọi.
export function dangKy(s, { khach, kenhCha, chatId }) {
  s.registerTool('tin_khach_cho', { description: 'Đếm khách đang chờ shop trả lời chat trên Shopee và thời gian chờ lâu nhất. Không có tên/nội dung khách. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId } }, async ({ chat_id }) => {
    if (!(await duocTra(chat_id, kenhCha))) return chu('Chỉ xem chat Shopee ở #e-com, #ai hoặc #bắp-mkt.', true)
    try { return chu(vietChatCho(await docChatCho(khach))) } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  })
  return { thaoTac: thaoTacBaoChat(), moTa: 'bao_chat{phut} (báo #e-com khi khách chờ trả lời chat Shopee quá N phút; 0 = tắt)', truong: { phut: z.number().int().optional() } }
}

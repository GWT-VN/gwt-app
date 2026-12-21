// Chuyển yêu cầu cho anh Dũng (Dũng 2026-10-10): việc KHÔNG làm được bằng lệnh / cài đặt có sẵn — cần sửa code, thêm tính
// năng, đổi luật — Bắp gom yêu cầu (sau khi đã hỏi lại cho rõ), đăng vào kênh có tag anh Dũng, và ghi sổ
// logs/yeu-cau-tinh-nang.jsonl để phiên sửa code đọc lại (RUNBOOK). Người yêu cầu: lệnh tự đọc tác giả tin từ Discord.
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { chu, che, TUOI_YEU_CAU_MS } from './duyet.mjs'
import { CHU } from './quyen.mjs'
import { duocTra } from './kenh.mjs'

const SO = join(dirname(dirname(fileURLToPath(import.meta.url))), 'logs', 'yeu-cau-tinh-nang.jsonl')
const TOI_DA_MOI_GIO = 3, TONG_MOI_GIO = 10 // chặn spam tag anh Dũng: theo người + tổng (Claude chọn được tin của người khác — review #3)
export const soFile = (p = SO) => ({
  doc: () => { try { return readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) } catch { return [] } },
  ghi: (e) => { mkdirSync(dirname(p), { recursive: true }); appendFileSync(p, JSON.stringify(e) + '\n') },
})
const thoiGianSnowflake = (id) => { try { return Number((BigInt(id) >> 22n) + 1420070400000n) } catch { return 0 } }

export function taoChuyenGiao({ discord, kenhCha, so = soFile(), now = () => Date.now() }) {
  return async function chuyen({ chat_id, message_id, tom_tat, chi_tiet = '', ly_do }) {
    try {
      if (!(await duocTra(chat_id, kenhCha))) return chu('Chỉ chuyển yêu cầu ở #e-com, #ai-team hoặc #bắp-team — nhờ người hỏi nhắn ở đó.', true)
      if (now() - thoiGianSnowflake(message_id) > TUOI_YEU_CAU_MS) return chu('Tin yêu cầu đã quá 10 phút — nhờ người hỏi nhắn lại yêu cầu.', true)
      let m = await discord.layTin(String(chat_id), String(message_id))
      if (!m) { const cha = await kenhCha(String(chat_id)).catch(() => null); if (cha) m = await discord.layTin(String(cha), String(message_id)) }
      if (!m || m.author?.bot) return chu(`Không thấy tin của người hỏi ${message_id} — truyền đúng message_id tin người hỏi vừa nhắn.`, true)
      const nguoi = String(m.author.id), ten = m.author.global_name || m.author.username || nguoi
      const ds = so.doc(), gioQua = ds.filter((x) => Date.parse(x.luc) > now() - 3600e3)
      const da = ds.find((x) => x.message_id === String(message_id))
      if (da) return chu(`Tin này đã chuyển rồi (yêu cầu #${da.so}) — không chuyển lại.`, true)
      if (gioQua.length >= TONG_MOI_GIO) return chu('Đã có nhiều yêu cầu chuyển anh Dũng trong 1 giờ qua — để anh Dũng xem đã, nhắn lại sau.', true)
      if (gioQua.filter((x) => x.nguoi === nguoi).length >= TOI_DA_MOI_GIO)
        return chu(`${ten} đã chuyển ${TOI_DA_MOI_GIO} yêu cầu trong 1 giờ — gộp vào yêu cầu trước, để anh Dũng xem đã.`, true)
      const stt = ds.length + 1
      const noiDung = `📨 <@${CHU}> — yêu cầu #${stt} từ ${ten}\n**${tom_tat}**${chi_tiet ? `\n${chi_tiet}` : ''}\nVì sao cần sửa code: ${ly_do}`
      const tin = await discord.guiTin(String(chat_id), noiDung.slice(0, 1990), String(message_id), [CHU])
      so.ghi({ so: stt, luc: new Date(now()).toISOString(), nguoi, ten, chat_id: String(chat_id), message_id: String(message_id), tin: String(tin), tom_tat, chi_tiet, ly_do })
      return chu(`Đã chuyển anh Dũng (yêu cầu #${stt}) — tin đã đăng, KHÔNG đăng lại. Báo người hỏi: anh Dũng sẽ xem khi sửa code, chưa có hẹn ngày.`)
    } catch (e) { return chu(`Không chuyển được (${che(e)}) — báo người hỏi nhắn thẳng anh Dũng.`, true) }
  }
}

// Router mcp.mjs gọi.
export function dangKy(s, { discord, kenhCha, chatId, tuyChon }) {
  const chuyen = tuyChon.chuyenGiao ?? taoChuyenGiao({ discord, kenhCha })
  s.registerTool('chuyen_cho_dung', { description: 'Chuyển cho anh Dũng một yêu cầu Bắp KHÔNG làm được bằng lệnh/cài đặt có sẵn (cần sửa code, thêm tính năng, đổi luật). ' +
    'Chỉ gọi sau khi đã hỏi lại cho rõ VÀ người hỏi đồng ý chuyển. Lệnh tự đăng tin tag anh Dũng + ghi sổ yêu cầu.',
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin người hỏi VỪA nhắn (lệnh tự đọc tác giả)'),
      tom_tat: z.string().min(5).max(150).describe('một câu: muốn Bắp làm được gì'),
      chi_tiet: z.string().max(1500).optional().describe('chi tiết đã hỏi rõ: ví dụ, ai dùng, khi nào, kết quả mong muốn'),
      ly_do: z.string().min(5).max(300).describe('vì sao lệnh/cài đặt hiện có không làm được') } }, (a) => chuyen(a))
}

// admin/so-quy/goi-bot.mjs — phần thuần của luồng "tag bot vào tin → bot hỏi xác nhận → ghi" (Dũng 2026-12-25). Nối I/O ở mot-tin.mjs.
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs'
import { dirname } from 'node:path'

const HAN = 7 * 86400000 // câu hỏi xác nhận chờ tối đa 7 ngày
// Id bot nằm sẵn ở đoạn đầu token Discord (base64) — khỏi gọi mạng.
export const botIdTuToken = (tk) => { const x = Buffer.from(String(tk ?? '').split('.')[0], 'base64').toString(); return /^\d{15,21}$/.test(x) ? x : '' }
// Tag người (bot) hoặc tag vai trò của bot (Discord gợi ý cả hai khi gõ @).
export const tagBot = (m, { botId, vaiBot }) => !!(botId && ((m.mentions ?? []).some((x) => String(x.id) === botId) || new RegExp(`<@!?${botId}>`).test(m.content ?? '')))
  || !!(vaiBot && (m.mention_roles ?? []).map(String).includes(String(vaiBot)))

// Đường nhanh: câu trả lời NGUYÊN là lời đồng ý / bỏ (câu tự nhiên khác do Bắp đọc hiểu, ghi_tin_quy xac_nhan). Giữ dấu: "đừng ghi" bỏ dấu thành "dung ghi", gần "đúng ghi" — nhận nhầm là ghi sai sổ.
const gon = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(/<[@#:!&a-z_]*\d+>/gi, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const DUOI = '( (rồi|roi|ghi|đi|di|nhé|nhe|ạ|em|bắp|bap|vào|sổ))*$'
const DONG_Y = new RegExp(`^(xác nhận|xac nhan|ok|oke|okey|okay|đúng|duyệt|duyet|chuẩn|đồng ý|dong y|ghi)${DUOI}`)
const BO = new RegExp(`^(bỏ|bo|huỷ|hủy|huy|thôi|thoi|đừng ghi|không ghi|khong ghi|ko ghi)( (qua|đi|di|nhé|nhe|ạ|em|bắp|bap))*$`)
export const laDongY = (s) => DONG_Y.test(gon(s))
export const laBo = (s) => BO.test(gon(s))
// Câu hỏi "bỏ khoản khỏi sổ?": "bỏ" ở đây là ĐỒNG Ý bỏ; "huỷ" hiểu được hai cách nên để Bắp hỏi lại.
export const laDongYBo = (s) => (laDongY(s) && !/^ghi/.test(gon(s))) || /^(bỏ|bo)( (đi|di|nhé|nhe|ạ|em|bắp|bap|luôn))*$/.test(gon(s))
export const laGiu = (s) => /^(thôi|thoi|giữ|giu|giữ lại|giu lai|không bỏ|khong bo|ko bỏ|đừng bỏ)( (đi|di|nhé|nhe|ạ|em|bắp|bap|lại))*$/.test(gon(s))
// Tin tag / tin sửa có nói về quỹ hoặc hoá đơn → theo tin đó; không thì theo tin gốc.
export const noiVeQuy = (s) => /ho[áa] ?[đd][ơo]n|h[óo]a ?[đd][ơo]n|t[ạa]m [ứu]ng|ti[ềe]n m[ặa]t|qu[ỹy] ch[ịi]/i.test(String(s ?? '').normalize('NFC'))

export function cauHoi({ p, so, tab, loai, nguoi, trung }) {
  const so_tien = `${p.amount.toLocaleString('vi-VN')}đ`
  return [`**Ghi khoản ${loai} này vào sổ nhé?**`, `Số tiền: **${so_tien}**`, `Nội dung: ${p.noiDung}`, `Người: ${nguoi} · Ngày ${p.ngay}`,
    `Sổ: ${so} / ${tab}${p.hoaDon === 'Có' ? ' · có hóa đơn' : ''}`,
    ...(trung ? [`Lưu ý: sổ đã có dòng giống vậy: ${trung.ngay} · ${trung.dienGiai} · ${so_tien}`] : []),
    'Trả lời tin này: **xác nhận** để ghi, **bỏ** để thôi, hoặc nhắn chỗ cần sửa.'].join('\n')
}

export const maDong = (d) => `${d.tab}#${d.dong}`
export const tienDong = (d) => d.thu || d.chi
export const cungDong = (a, b) => ['tab', 'ngay', 'dienGiai', 'nguoi', 'thu', 'chi'].every((k) => a[k] === b[k])
export function cauHoiBo(d, so) {
  return [`**Bỏ khoản ${d.thu ? 'thu' : 'chi'} này ra khỏi sổ nhé?**`, `Số tiền: **${tienDong(d).toLocaleString('vi-VN')}đ**`, `Nội dung: ${d.dienGiai}`,
    `Người: ${d.nguoi} · Ngày ${d.ngay}`, `Sổ: ${so} / ${d.tab}, dòng ${d.dong}`,
    'Người gửi khoản hoặc người giữ sổ trả lời tin này: **xác nhận** để bỏ, **giữ** để thôi.'].join('\n')
}

// Câu hỏi đang chờ, lưu tệp để phiên khởi động lại không mất: { <id tin bot hỏi>: { chat_id, goc, nguoiGoi, goi: [id tin tag/sửa], p?, chu?, bo?, luc } }.
// Cùng khuôn (han = Infinity) cho khoản đã bỏ khỏi sổ: { <id tin>: { dong, ai, luc } } — tin đó được phép ghi lại khi có người tag.
export function khoCho(tep, now, han = HAN) {
  const doc = () => { try { return Object.fromEntries(Object.entries(JSON.parse(readFileSync(tep, 'utf8'))).filter(([, x]) => now() - x.luc < han)) } catch { return {} } }
  const sua = (fn) => { const d = doc(); fn(d); mkdirSync(dirname(tep), { recursive: true }); writeFileSync(`${tep}.tmp`, JSON.stringify(d), { mode: 0o600 }); renameSync(`${tep}.tmp`, tep) }
  return { doc, them: (id, x) => sua((d) => { d[id] = x }), xoa: (id) => sua((d) => { delete d[id] }) }
}

// Luồng DUYỆT dùng chung cho mọi thao tác GHI của Bắp (tách khỏi sua.mjs 2026-10-10 — tính năng mới chỉ khai bảng
// thao tác, không viết lại rào). Spec docs/superpowers/specs/2026-10-06-bap-shopee-sua-design.md, Dũng chốt 2026-10-06.
// Mọi rào nằm Ở ĐÂY, không trong lời dặn Claude (Claude có thể đọc nhầm hoặc bị dụ):
//   1. người: tác giả tin yêu cầu (lệnh tự đọc từ Discord) ∈ NGUOI_SUA;  2. kênh: như tra đơn (kenh.mjs);
//   3. hai bước: deXuat TỰ ĐĂNG bản xem trước (mã, 30 phút) — Claude không viết được nội dung tin đó → thucHien chỉ khi
//      CHÍNH người đó Reply đúng "xác nhận" vào ĐÚNG tin xem trước; mã và tin xác nhận đều dùng 1 lần, chiếm mã nguyên tử;
//   4. đọc lại hiện trạng trước khi ghi, khác lúc xem trước → dừng;  5. nhật ký mọi lần ghi.
// Review độc lập 2026-10-06 (C1, I1–I6) — mỗi lỗi có test tái hiện trong sua.test.mjs.
//
// Bảng thao tác (mỗi tính năng tự khai): loai → async (t) => { loi } | { moc, mo_ta, canh_bao[], chot?, docMoc(), chay(ctx), traLoi?(kq, cho) }
//   moc/docMoc: giá trị hiện tại để so lại trước khi ghi · chot: tham số đã chốt lúc xem trước (lúc thực hiện không chọn lại)
//   chay({chat_id}): GHI, trả chuỗi chi tiết hoặc rỗng · traLoi: câu trả lời riêng khi thành công (mặc định "Đã thực hiện ✅ …")
import { randomInt } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, appendFileSync, renameSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { duocTra } from './kenh.mjs'

// Dũng xác nhận từng người 2026-10-06. Tài khoản "Bella Nguyen" (1088691654694817842) cố ý KHÔNG có.
export const NGUOI_SUA = new Map([
  ['1199368921485164674', 'Dũng'],
  ['1479777814046834750', 'Tuyết Trang'],
  ['1481522492966305882', 'Thanh Hiền'],
])
export const HAN_CHO_MS = 30 * 60e3
export const TUOI_YEU_CAU_MS = 10 * 60e3 // tin yêu cầu phải mới: không lấy tin cũ của người có quyền làm bình phong (I2)
const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
const KHO = join(GOC, 'shopee', '.cho-sua.json'), NHAT_KY = join(GOC, 'logs', 'shopee-sua.jsonl')

export const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
export const che = (e) => String(e?.message ?? e).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
export const boDau = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const thoiGianSnowflake = (id) => { try { return Number((BigInt(id) >> 22n) + 1420070400000n) } catch { return 0 } }
// Đúng "xác nhận" (± mã), không chữ nào khác — "đừng xác nhận", "xác nhận là … ?" không tính (I4).
const laXacNhan = (noi, ma) => new RegExp(`^xac nhan( ${ma.toLowerCase()})?$`).test(boDau(noi).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim())
const CHU_MA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const taoMa = () => Array.from({ length: 6 }, () => CHU_MA[randomInt(CHU_MA.length)]).join('')

export function khoFile(p = KHO) {
  return {
    doc: () => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return {} } },
    ghi: (o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(`${p}.tmp`, JSON.stringify(o)); renameSync(`${p}.tmp`, p) },
  }
}
export const nhatKyFile = (p = NHAT_KY) => (e) => { mkdirSync(dirname(p), { recursive: true }); appendFileSync(p, JSON.stringify(e) + '\n') }

export function taoDuyet({ discord, kenhCha, thaoTac, kho = khoFile(), nhatKy: nhatKyGoc = nhatKyFile(), now = () => Date.now() }) {
  const nhatKy = (e) => { try { nhatKyGoc(e) } catch {} } // ghi nhật ký lỗi không được biến lần ghi thành công thành "thất bại" (M7)
  // ── Rào người + kênh: đọc lại tin yêu cầu từ Discord, KHÔNG tin lời Claude khai ─────────────────────────────────
  async function nguoiYeuCau(chat_id, message_id) {
    if (!(await duocTra(chat_id, kenhCha))) return { loi: 'Chỉ sửa shop ở #e-com, #ai hoặc #bắp-mkt.' }
    if (now() - thoiGianSnowflake(message_id) > TUOI_YEU_CAU_MS) return { loi: 'Tin yêu cầu đã quá 10 phút — nhờ người hỏi nhắn lại yêu cầu.' }
    // Tin tag Bắp ở kênh chính, Bắp trả lời trong thread → tin yêu cầu nằm ở kênh CHA của chat_id (M10).
    let m = await discord.layTin(String(chat_id), String(message_id))
    if (!m) { const cha = await kenhCha(String(chat_id)).catch(() => null); if (cha) m = await discord.layTin(String(cha), String(message_id)) }
    if (!m) return { loi: `Không thấy tin yêu cầu ${message_id} trong kênh — truyền đúng message_id của tin người hỏi.` }
    const id = String(m.author?.id || '')
    if (m.author?.bot || !NGUOI_SUA.has(id)) return { loi: 'Người này không có quyền sửa shop Shopee (chỉ anh Dũng, chị Tuyết Trang, Thanh Hiền). Trả lời người hỏi như vậy, không làm.' }
    return { id, ten: NGUOI_SUA.get(id) }
  }

  // ── Bước 1: đề xuất — MCP TỰ ĐĂNG bản xem trước (C1: Claude không quyết được chữ trong tin mà người ta xác nhận) ─────
  async function deXuat({ chat_id, message_id, thao_tac }) {
    try {
      const ng = await nguoiYeuCau(chat_id, message_id); if (ng.loi) return chu(ng.loi, true)
      const f = Object.hasOwn(thaoTac, thao_tac?.loai ?? '') && thaoTac[thao_tac.loai]
      if (!f) return chu(`thao_tac.loai phải là: ${Object.keys(thaoTac).join(', ')}.`, true)
      const k = await f(thao_tac); if (k.loi) return chu(k.loi, true)
      const ma = taoMa()
      const cb = k.canh_bao.length ? `\n${k.canh_bao.map((x) => `⚠️ ${x}`).join('\n')}` : ''
      const noiDung = `**Xem trước — chưa đổi gì trên Shopee**\n${k.mo_ta}${cb}\nMÃ ${ma} · ${ng.ten} bấm **Trả lời** vào tin này và gõ đúng "xác nhận" trong 30 phút để thực hiện.`
      const xemTruoc = await discord.guiTin(String(chat_id), noiDung.slice(0, 1990), String(message_id))
      const bang = kho.doc()
      for (const [m, v] of Object.entries(bang)) if (m !== '_xn' && v.het_han < now()) delete bang[m]
      bang[ma] = { chat_id: String(chat_id), tin_yeu_cau: String(message_id), xem_truoc: String(xemTruoc), nguoi: ng.id,
        thao_tac: k.chot ?? thao_tac, moc: k.moc ?? null, mo_ta: k.mo_ta, het_han: now() + HAN_CHO_MS }
      kho.ghi(bang)
      return chu(`Đã đăng bản xem trước (mã ${ma}, tin ${xemTruoc}) vào kênh — KHÔNG đăng lại. Chờ ${ng.ten} bấm Trả lời vào tin đó và gõ "xác nhận", rồi gọi thuc_hien_sua_shop.\nNội dung đã đăng: MÃ ${ma}\n${k.mo_ta}${cb}`)
    } catch (e) { return chu(`Không đọc được Shopee / Discord (${che(e)}). Chưa đổi gì — báo người hỏi thử lại sau.`, true) }
  }

  // ── Bước 2: thực hiện ───────────────────────────────────────────────────────────────────────────────────────────
  async function thucHien({ chat_id, ma, xac_nhan_message_id }) {
    const M = String(ma || '').trim().toUpperCase(), xnId = String(xac_nhan_message_id || '')
    const cho = kho.doc()[M]
    if (!cho) return chu(`Không có bản chờ mã ${M} (sai mã, đã dùng, hoặc chưa đề xuất) — đề xuất lại.`, true)
    if (cho.het_han < now()) { const b = kho.doc(); delete b[M]; kho.ghi(b); return chu(`Mã ${M} đã hết hạn (quá 30 phút) — đề xuất lại.`, true) }
    if (!NGUOI_SUA.has(cho.nguoi)) return chu('Người yêu cầu không còn trong danh sách được sửa shop.', true)
    if (String(chat_id) !== cho.chat_id) return chu('Xác nhận phải ở đúng kênh/thread của bản xem trước.', true)
    const xn = await discord.layTin(String(chat_id), xnId)
    if (!xn) return chu('Không thấy tin xác nhận trong kênh.', true)
    if (String(xn.author?.id) !== cho.nguoi) return chu(`Chỉ ${NGUOI_SUA.get(cho.nguoi)} (người yêu cầu) mới xác nhận được mã này.`, true)
    if (!laXacNhan(xn.content, M)) return chu('Tin trả lời không phải đúng chữ "xác nhận" — không làm.', true)
    const ref = xn.message_reference
    if (!ref || ref.type === 1 || String(ref.message_id) !== cho.xem_truoc || (ref.channel_id && String(ref.channel_id) !== cho.chat_id))
      return chu(`Xác nhận phải là **Trả lời** vào đúng tin xem trước mã ${M} của Bắp.`, true)
    // Chiếm mã + tin xác nhận NGUYÊN TỬ: đọc lại kho ngay đây, không await giữa kiểm và ghi (I1). Mã và tin xác nhận đều dùng 1 lần.
    const b = kho.doc()
    if (!b[M]) return chu(`Mã ${M} vừa được dùng ở lời gọi khác — không ghi lần nữa.`, true)
    if ((b._xn || []).includes(xnId)) return chu('Tin xác nhận này đã dùng cho một mã khác — mỗi mã cần một tin xác nhận riêng.', true)
    delete b[M]; b._xn = [...(b._xn || []).slice(-500), xnId]; kho.ghi(b)
    const ghiNhat = (ket_qua, them = {}) => nhatKy({ luc: new Date(now()).toISOString(), nguoi: cho.nguoi, ten: NGUOI_SUA.get(cho.nguoi), ma: M, chat_id: cho.chat_id,
      tin_yeu_cau: cho.tin_yeu_cau, xem_truoc: cho.xem_truoc, xac_nhan: xnId, thao_tac: cho.thao_tac, mo_ta: cho.mo_ta, ket_qua, ...them })
    const f = Object.hasOwn(thaoTac, cho.thao_tac?.loai ?? '') && thaoTac[cho.thao_tac.loai]
    if (!f) { ghiNhat('dừng: thao tác không còn'); return chu(`Thao tác "${cho.thao_tac?.loai}" không còn — đề xuất lại.`, true) }
    let k
    try {
      k = await f(cho.thao_tac)
      if (k.loi) { ghiNhat(`dừng: ${k.loi}`); return chu(`Không làm: ${k.loi}`, true) }
      if (cho.moc != null && (await k.docMoc()) !== cho.moc) {
        ghiNhat('dừng: Shopee đã thay đổi sau lúc xem trước')
        return chu('Giá trị trên Shopee đã thay đổi sau lúc xem trước (có người sửa ở nơi khác) — KHÔNG ghi đè. Đề xuất lại để xem số mới.', true)
      }
    } catch (e) { ghiNhat(`dừng: không đọc được Shopee (${che(e)})`); return chu(`Không đọc lại được Shopee (${che(e)}) — chưa ghi gì. Đề xuất lại sau.`, true) }
    try {
      const kq = await k.chay({ chat_id: cho.chat_id })
      ghiNhat('ok', kq ? { chi_tiet: String(kq) } : {})
      return chu(k.traLoi ? k.traLoi(kq, cho) : `Đã thực hiện trên Shopee ✅ ${cho.mo_ta}${kq ? ` (${kq})` : ''}`)
    } catch (e) {
      ghiNhat(`lỗi: ${che(e)}`)
      return chu(`Shopee báo lỗi khi ghi: ${che(e)}. Không khẳng định là chưa đổi — nếu lỗi là hết giờ chờ / mạng thì kiểm lại trên Seller Center (hoặc tim_san_pham) trước khi đề xuất lại.`, true)
    }
  }

  return { deXuat, thucHien }
}

// Hai lệnh MCP của luồng duyệt. `phan` = phần mỗi tính năng khai: { thaoTac, moTa (chuỗi cho mô tả lệnh), truong (zod) }.
export function dangKyDuyet(s, duyet, phan, chatId) {
  const loai = phan.flatMap((p) => Object.keys(p.thaoTac))
  s.registerTool('de_xuat_sua_shop', { description: 'BƯỚC 1 sửa shop Shopee: kiểm quyền người hỏi, đọc giá trị hiện tại, LỆNH TỰ ĐĂNG bản xem trước có MÃ vào kênh (bạn KHÔNG đăng lại). CHƯA đổi gì. ' +
    `thao_tac.loai: ${phan.map((p) => p.moTa).join(' · ')}.`,
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin YÊU CẦU của người hỏi (lệnh tự đọc tác giả để kiểm quyền)'),
      thao_tac: z.object({ loai: z.enum(loai), ...Object.assign({}, ...phan.map((p) => p.truong)) }) } },
  (a) => duyet.deXuat(a))
  s.registerTool('thuc_hien_sua_shop', { description: 'BƯỚC 2: thực hiện bản xem trước có MÃ — CHỈ gọi khi người yêu cầu đã bấm Trả lời vào tin xem trước của bạn và gõ "xác nhận". Lệnh tự kiểm người, Reply, hạn 30 phút, và đọc lại Shopee trước khi ghi.',
    inputSchema: { chat_id: chatId, ma: z.string().max(10), xac_nhan_message_id: z.string().describe('id tin "xác nhận" (Reply) của người yêu cầu') } },
  (a) => duyet.thucHien(a))
}

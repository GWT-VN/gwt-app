// Luồng DUYỆT dùng chung cho mọi thao tác GHI của Bắp (tách khỏi sua.mjs 2026-10-10 — tính năng mới chỉ khai bảng
// thao tác, không viết lại rào). Spec docs/superpowers/specs/2026-10-06-bap-shopee-sua-design.md, Dũng chốt 2026-10-06.
// Mọi rào nằm Ở ĐÂY, không trong lời dặn Claude (Claude có thể đọc nhầm hoặc bị dụ):
//   1. người: tác giả tin yêu cầu (lệnh tự đọc từ Discord) ∈ danh sách người sửa (quyen.mjs);  2. kênh: như tra đơn (kenh.mjs);
//   3. hai bước: deXuat TỰ ĐĂNG bản xem trước (mã, 30 phút) — Claude không viết được nội dung tin đó → thucHien chỉ khi
//      CHÍNH người đó Reply đúng "xác nhận" vào ĐÚNG tin xem trước; mã và tin xác nhận đều dùng 1 lần, chiếm mã nguyên tử;
//   4. đọc lại hiện trạng trước khi ghi, khác lúc xem trước → dừng;  5. nhật ký mọi lần ghi.
// Review độc lập 2026-10-06 (C1, I1–I6) — mỗi lỗi có test tái hiện trong sua.test.mjs.
//
// Bảng thao tác (mỗi tính năng tự khai): loai → async (t) => { loi } | { moc, mo_ta, canh_bao[], chot?, docMoc(), chay(ctx), traLoi?(kq, cho) }
//   moc/docMoc: giá trị hiện tại để so lại trước khi ghi · chot: tham số đã chốt lúc xem trước (lúc thực hiện không chọn lại)
//   chay({chat_id}): GHI, trả chuỗi chi tiết hoặc rỗng · traLoi: câu trả lời riêng khi thành công (mặc định "Đã thực hiện ✅ …")
import { randomInt } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, appendFileSync, renameSync, openSync, closeSync, statSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { duocTra } from './kenh.mjs'
import { nguoiSua } from './quyen.mjs'

export const HAN_CHO_MS = 30 * 60e3
export const TUOI_YEU_CAU_MS = 10 * 60e3 // tin yêu cầu phải mới: không lấy tin cũ của người có quyền làm bình phong (I2)
const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
const KHO = join(GOC, 'shopee', '.cho-sua.json'), NHAT_KY = join(GOC, 'logs', 'shopee-sua.jsonl')

export const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
export const che = (e) => String(e?.message ?? e).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
export const boDau = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const thoiGianSnowflake = (id) => { try { return Number((BigInt(id) >> 22n) + 1420070400000n) } catch { return 0 } }
// Đúng "xác nhận" (± mã), không chữ nào khác — "đừng xác nhận", "xác nhận là … ?" không tính (I4).
// Bỏ tag (<@id>) trước: ở kênh chính phải tag Bắp thì Bắp mới nhận tin ("@Bắp xác nhận").
const laXacNhan = (noi, ma) => new RegExp(`^xac nhan( ${ma.toLowerCase()})?$`).test(boDau(String(noi || '').replace(/<[@#][!&]?\d+>/g, ' ')).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim())
// Nới (Dũng 2026-10-10 "hơi vướng"): gõ "xác nhận" KHÔNG cần Trả lời nếu người đó có ĐÚNG 1 bản chờ trong kênh, đăng trong
// 10 phút, và tin xác nhận gửi SAU bản xem trước. Trả lời vào tin KHÁC của Bắp vẫn chặn (C1: Claude bị dụ tự đăng tóm tắt sai).
const NOI_MS = 10 * 60e3
const sauTin = (a, b) => { try { return BigInt(a) > BigInt(b) } catch { return false } }
const CHU_MA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const AI_CUNG = '*' // đề xuất tự động: ai trong danh sách người sửa cũng xác nhận được
const taoMa = () => Array.from({ length: 6 }, () => CHU_MA[randomInt(CHU_MA.length)]).join('')

const ngu = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
export function khoFile(p = KHO, { choKhoaMs = 3000, khoaCuMs = 15000 } = {}) {
  const doc = () => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return {} } }
  const ghi = (o) => { mkdirSync(dirname(p), { recursive: true }); const tam = `${p}.${process.pid}.tmp`; writeFileSync(tam, JSON.stringify(o)); renameSync(tam, p) }
  // MCP và bản tin (2 tiến trình) cùng ghi file này → mọi đọc→sửa→ghi đi qua sua() có khoá file (review 2026-10-10 #1:
  // không khoá thì một tiến trình ghi đè bản cũ làm mã đã dùng "sống lại"). Khoá bỏ quên > 15 giây coi như chết.
  function sua(fn) {
    const khoa = `${p}.khoa`
    mkdirSync(dirname(p), { recursive: true })
    for (const het = Date.now() + choKhoaMs; ;) {
      try { closeSync(openSync(khoa, 'wx')); break } catch (e) {
        if (e.code !== 'EEXIST') throw e
        try { if (Date.now() - statSync(khoa).mtimeMs > khoaCuMs) { unlinkSync(khoa); continue } } catch {}
        if (Date.now() > het) throw new Error('kho bản chờ đang bận — thử lại sau ít giây')
        ngu(20)
      }
    }
    try { const b = doc(); const r = fn(b); ghi(b); return r } finally { try { unlinkSync(khoa) } catch {} }
  }
  return { doc, ghi, sua }
}
export const nhatKyFile = (p = NHAT_KY) => (e) => { mkdirSync(dirname(p), { recursive: true }); appendFileSync(p, JSON.stringify(e) + '\n') }

export function taoDuyet({ discord, kenhCha, thaoTac, kho = khoFile(), nhatKy: nhatKyGoc = nhatKyFile(), now = () => Date.now(), nguoi = nguoiSua }) {
  const sua = kho.sua ?? ((fn) => { const b = kho.doc(); const r = fn(b); kho.ghi(b); return r }) // kho giả trong test
  const lay = (loai) => Object.hasOwn(thaoTac, loai ?? '') && thaoTac[loai]
  const dsTen = () => [...nguoi().values()].join(', ')
  const nhatKy = (e) => { try { nhatKyGoc(e) } catch {} } // ghi nhật ký lỗi không được biến lần ghi thành công thành "thất bại" (M7)
  // ── Rào người + kênh: đọc lại tin yêu cầu từ Discord, KHÔNG tin lời Claude khai ─────────────────────────────────
  async function nguoiYeuCau(chat_id, message_id) {
    if (!(await duocTra(chat_id, kenhCha))) return { loi: 'Chỉ sửa shop ở #e-com, #ai-team hoặc #bắp-team.' }
    if (now() - thoiGianSnowflake(message_id) > TUOI_YEU_CAU_MS) return { loi: 'Tin yêu cầu đã quá 10 phút — nhờ người hỏi nhắn lại yêu cầu.' }
    // Tin tag Bắp ở kênh chính, Bắp trả lời trong thread → tin yêu cầu nằm ở kênh CHA của chat_id (M10).
    let m = await discord.layTin(String(chat_id), String(message_id))
    if (!m) { const cha = await kenhCha(String(chat_id)).catch(() => null); if (cha) m = await discord.layTin(String(cha), String(message_id)) }
    if (!m) return { loi: `Không thấy tin yêu cầu ${message_id} trong kênh — truyền đúng message_id của tin người hỏi.` }
    const id = String(m.author?.id || ''), N = nguoi()
    if (m.author?.bot || !N.has(id)) return { loi: `Người này không có quyền sửa shop Shopee (chỉ ${dsTen()}). Trả lời người hỏi như vậy, không làm.` }
    return { id, ten: N.get(id), tin: m }
  }

  // Đăng bản xem trước + lưu bản chờ. Nội dung do code dựng (C1: Claude không quyết được chữ trong tin mà người ta xác nhận).
  async function dang({ chat_id, traLoi, nguoi: ai, loiMoi, tieuDe, thao_tac, k, han }) {
    const ma = taoMa()
    const cb = k.canh_bao.length ? `\n${k.canh_bao.map((x) => `⚠️ ${x}`).join('\n')}` : ''
    const gio = han >= 3600e3 ? `${han / 3600e3} giờ` : `${han / 60e3} phút`
    const noiDung = `${tieuDe}\n${k.mo_ta}${cb}\nMÃ ${ma} · ${loiMoi} bấm **Trả lời** vào tin này và gõ đúng "xác nhận" trong ${gio} để thực hiện.`
    // Người xác nhận phải THẤY HẾT cái sẽ làm: quá 1 tin Discord thì từ chối, không cắt bớt (2026-10-10, thao tác hàng loạt).
    if (noiDung.length > 1990) throw Object.assign(new Error('qua_dai'), { quaDai: true })
    const xemTruoc = await discord.guiTin(String(chat_id), noiDung, traLoi)
    sua((bang) => {
      for (const [m, v] of Object.entries(bang)) if (m !== '_xn' && v.het_han < now()) delete bang[m]
      bang[ma] = { chat_id: String(chat_id), tin_yeu_cau: traLoi, xem_truoc: String(xemTruoc), nguoi: ai, chi: k.chi ? [...k.chi] : null, luc: now(),
        thao_tac: k.chot ?? thao_tac, moc: k.moc ?? null, mo_ta: k.mo_ta, het_han: now() + han }
    })
    return { ma, xemTruoc, cb }
  }

  // ── Bước 1: đề xuất theo yêu cầu của người có quyền ──────────────────────────────────────────────────────────────
  async function deXuat({ chat_id, message_id, thao_tac }) {
    try {
      const ng = await nguoiYeuCau(chat_id, message_id); if (ng.loi) return chu(ng.loi, true)
      const f = lay(thao_tac?.loai)
      if (!f) return chu(`thao_tac.loai phải là: ${Object.keys(thaoTac).join(', ')}.`, true)
      const chiAi = (c) => chu(`Thao tác này chỉ ${[...c].map((id) => nguoi().get(id) || id).join(', ')} làm được. Trả lời người hỏi như vậy, không làm.`, true)
      if (f.chi && !f.chi.has(ng.id)) return chiAi(f.chi)
      const k = await f(thao_tac, { tinYeuCau: ng.tin }); if (k.loi) return chu(k.loi, true)
      if (k.chi && !k.chi.has(ng.id)) return chiAi(k.chi)
      const { ma, xemTruoc, cb } = await dang({ chat_id, traLoi: String(message_id), nguoi: ng.id, loiMoi: ng.ten, tieuDe: k.cai_dat ? '**Xem trước — chưa đổi gì**' : '**Xem trước — chưa đổi gì trên Shopee**', thao_tac, k, han: HAN_CHO_MS })
      return chu(`Đã đăng bản xem trước (mã ${ma}, tin ${xemTruoc}) vào kênh — KHÔNG đăng lại. Chờ ${ng.ten} bấm Trả lời vào tin đó và gõ "xác nhận", rồi gọi thuc_hien_sua_shop.\nNội dung đã đăng: MÃ ${ma}\n${k.mo_ta}${cb}`)
    } catch (e) {
      if (e?.quaDai) return chu('Bản xem trước quá dài cho 1 tin Discord — chia yêu cầu thành nhiều phần nhỏ hơn (vd ≤ 20 dòng / lần) rồi đề xuất từng phần. Chưa đổi gì.', true)
      return chu(`Không đọc được Shopee / Discord (${che(e)}). Chưa đổi gì — báo người hỏi thử lại sau.`, true)
    }
  }

  // ── Bước 1': Bắp TỰ đề xuất (không có tin yêu cầu — vd chuẩn bị đơn mới từ bản tin) ─────────────────────────────────
  // Ai trong danh sách người sửa cũng xác nhận được. Không nhận thao tác có `chi` (thao tác riêng của một người).
  async function deXuatTuDong({ chat_id, thao_tac, han = HAN_CHO_MS }) {
    try {
      const f = lay(thao_tac?.loai); if (!f || f.chi) return chu(`Thao tác ${thao_tac?.loai} không tự đề xuất được.`, true)
      const k = await f(thao_tac); if (k.loi) return chu(k.loi, true)
      if (k.chi) return chu('Thao tác này không tự đề xuất được.', true)
      const { ma } = await dang({ chat_id, traLoi: null, nguoi: AI_CUNG, loiMoi: dsTen(), tieuDe: '**Bắp đề xuất — chưa đổi gì trên Shopee**', thao_tac, k, han })
      return chu(`Đã đăng đề xuất mã ${ma}.`)
    } catch (e) { return chu(`Không đọc được Shopee / Discord (${che(e)}).`, true) }
  }

  // ── Bước 2: thực hiện ───────────────────────────────────────────────────────────────────────────────────────────
  async function thucHien({ chat_id, ma, xac_nhan_message_id }) {
    let M = String(ma || '').trim().toUpperCase()
    const xnId = String(xac_nhan_message_id || '')
    const xn0 = await discord.layTin(String(chat_id), xnId), ai0 = String(xn0?.author?.id || ''), ref0 = String(xn0?.message_reference?.message_id || '')
    const bang0 = kho.doc(), choRef = Object.entries(bang0).find(([m, v]) => m !== '_xn' && ref0 && v.xem_truoc === ref0)?.[0]
    // Bản chờ của CHÍNH người này trong kênh này, đăng trong 10 phút, trước tin xác nhận → ứng viên cho "xác nhận" không Trả lời.
    const gan = Object.entries(bang0).filter(([m, v]) => m !== '_xn' && v.chat_id === String(chat_id) && v.het_han >= now() && now() - (v.luc ?? 0) <= NOI_MS
      && sauTin(xnId, v.xem_truoc) && (v.nguoi === ai0 || (v.nguoi === AI_CUNG && !xn0?.author?.bot && nguoi().has(ai0)))).map(([m]) => m)
    const traLoiBap = !!ref0 && !choRef && !!(await discord.layTin(String(chat_id), ref0))?.author?.bot
    if (!M) M = choRef || (!traLoiBap && gan.length === 1 ? gan[0] : '')
    if (!M) {
      if (traLoiBap) return chu('Tin "xác nhận" đang Trả lời vào một tin KHÁC của Bắp (không phải bản xem trước) — không làm. Gõ "xác nhận" (không cần Trả lời), hoặc Trả lời đúng tin xem trước.', true)
      if (gan.length > 1) return chu(`Đang có ${gan.length} bản xem trước chờ (mã ${gan.join(', ')}) — bấm Trả lời đúng tin cần xác nhận.`, true)
      return chu('Không thấy bản xem trước nào đang chờ của người này (hoặc đã quá 10 phút — khi đó bấm Trả lời đúng tin xem trước). Đề xuất lại nếu cần.', true)
    }
    const noi = M !== choRef && !traLoiBap && gan.length === 1 && gan[0] === M
    const cho = kho.doc()[M]
    if (!cho) return chu(`Không có bản chờ mã ${M} (sai mã, đã dùng, hoặc chưa đề xuất) — đề xuất lại.`, true)
    if (cho.het_han < now()) { sua((b) => { delete b[M] }); return chu(`Mã ${M} đã hết hạn — đề xuất lại.`, true) }
    const N = nguoi()
    if (cho.nguoi !== AI_CUNG && !N.has(cho.nguoi)) return chu('Người yêu cầu không còn trong danh sách được sửa shop.', true)
    if (String(chat_id) !== cho.chat_id) return chu('Xác nhận phải ở đúng kênh/thread của bản xem trước.', true)
    const xn = await discord.layTin(String(chat_id), xnId)
    if (!xn) return chu('Không thấy tin xác nhận trong kênh.', true)
    const ai = String(xn.author?.id || '')
    if (cho.nguoi === AI_CUNG ? (xn.author?.bot || !N.has(ai)) : ai !== cho.nguoi)
      return chu(cho.nguoi === AI_CUNG ? `Chỉ ${dsTen()} mới xác nhận được.` : `Chỉ ${N.get(cho.nguoi)} (người yêu cầu) mới xác nhận được mã này.`, true)
    if (cho.chi && !cho.chi.includes(ai)) return chu('Người xác nhận không được làm thao tác này.', true)
    if (!laXacNhan(xn.content, M)) return chu('Tin trả lời không phải đúng chữ "xác nhận" — không làm.', true)
    const ref = xn.message_reference
    if (!noi && (!ref || ref.type === 1 || String(ref.message_id) !== cho.xem_truoc || (ref.channel_id && String(ref.channel_id) !== cho.chat_id)))
      return chu(`Xác nhận phải là **Trả lời** vào đúng tin xem trước mã ${M} của Bắp (hoặc gõ "xác nhận" ngay trong 10 phút khi chỉ có 1 bản chờ).`, true)
    // Chiếm mã + tin xác nhận NGUYÊN TỬ: đọc lại kho ngay đây, không await giữa kiểm và ghi (I1). Mã và tin xác nhận đều dùng 1 lần.
    const daDung = sua((b) => {
      if (!b[M]) return `Mã ${M} vừa được dùng ở lời gọi khác — không ghi lần nữa.`
      if ((b._xn || []).includes(xnId)) return 'Tin xác nhận này đã dùng cho một mã khác — mỗi mã cần một tin xác nhận riêng.'
      delete b[M]; b._xn = [...(b._xn || []).slice(-500), xnId]
    })
    if (daDung) return chu(daDung, true)
    const ghiNhat = (ket_qua, them = {}) => nhatKy({ luc: new Date(now()).toISOString(), nguoi: ai, ten: N.get(ai), ...(cho.nguoi === AI_CUNG ? { tu_dong: true } : {}), ma: M, chat_id: cho.chat_id,
      tin_yeu_cau: cho.tin_yeu_cau, xem_truoc: cho.xem_truoc, xac_nhan: xnId, thao_tac: cho.thao_tac, mo_ta: cho.mo_ta, ket_qua, ...them })
    const f = lay(cho.thao_tac?.loai)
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

  return { deXuat, deXuatTuDong, thucHien }
}

// Hai lệnh MCP của luồng duyệt. `phan` = phần mỗi tính năng khai: { thaoTac, moTa (chuỗi cho mô tả lệnh), truong (zod) }.
export function dangKyDuyet(s, duyet, phan, chatId) {
  const loai = phan.flatMap((p) => Object.keys(p.thaoTac))
  s.registerTool('de_xuat_sua_shop', { description: 'BƯỚC 1 sửa shop Shopee: kiểm quyền người hỏi, đọc giá trị hiện tại, LỆNH TỰ ĐĂNG bản xem trước có MÃ vào kênh (bạn KHÔNG đăng lại). CHƯA đổi gì. ' +
    `thao_tac.loai: ${phan.map((p) => p.moTa).join(' · ')}.`,
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin YÊU CẦU của người hỏi (lệnh tự đọc tác giả để kiểm quyền)'),
      thao_tac: z.object({ loai: z.enum(loai), ...Object.assign({}, ...phan.map((p) => p.truong)) }) } },
  (a) => duyet.deXuat(a))
  s.registerTool('thuc_hien_sua_shop', { description: 'BƯỚC 2: thực hiện bản xem trước có MÃ — CHỈ gọi khi người yêu cầu đã bấm Trả lời vào tin xem trước của bạn và gõ "xác nhận". Lệnh tự kiểm người, Reply, hạn (30 phút; đề xuất tự động 12 giờ), và đọc lại Shopee trước khi ghi.',
    inputSchema: { chat_id: chatId, ma: z.string().max(10).optional().describe('MÃ trong bản xem trước; bỏ trống thì lệnh tự tìm theo tin được Trả lời'), xac_nhan_message_id: z.string().describe('id tin "xác nhận" (Reply) của người yêu cầu') } },
  (a) => duyet.thucHien(a))
}

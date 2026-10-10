#!/usr/bin/env node
// MCP "bap" — lệnh riêng của Bắp (khai qua --mcp-config shopee/mcp.json trong mac/start-bot.sh; file nằm ở shopee/ vì
// dùng chung node_modules). Shopee CHỈ ĐỌC (spec Shopee §5) + làm mới bảng khuyến mại khi người dùng yêu cầu.
//   tra_don(order_sn, chat_id)   trạng thái, SP, hạn giao, vận đơn của 1 đơn
//   don_can_xu_ly(chat_id)       đơn chờ giao/giao lại, xếp theo hạn (tối đa 30)
//   cap_nhat_khuyen_mai()        chạy lại scripts/xuat-khuyen-mai.py ngay (người dùng vừa sửa sheet); 2 phút/lần
//   mo_thread(chat_id, message_id, ten)  mở thread riêng trên tin được tag để chat tiếp không cần tag (thread.mjs)
//   tim_tri_thuc / doc_tai_lieu / so_lieu_may  đọc tri thức Masterdata dạng chữ, role chỉ đọc bap_doc (tri-thuc.mjs)
//   tim_san_pham / xem_giam_gia / xem_cach_giao   đọc sản phẩm, giảm giá, cách giao đơn (sua.mjs)
//   bao_cao_ban_hang / xuat_don_hang   số liệu + file Excel đơn theo tháng; cột tiền chỉ cho 3 người có quyền (bao-cao.mjs)
//   de_xuat_sua_shop → thuc_hien_sua_shop   SỬA shop có rào người + Reply xác nhận (sua.mjs, spec 2026-10-06); kể cả
//      in phiếu vận đơn (thao_tac in_phieu) → PDF vào shopee/van-don/ (hook chỉ cho gửi đúng file đó, đúng kênh, 30 phút)
// chat_id ngoài #e-com/#ai/#bắp-mkt → từ chối, KHÔNG gọi Shopee. Với lệnh ĐỌC đây KHÔNG phải rào cứng (Claude tự khai
// chat_id) — đã chấp nhận: người cố "dụ" Bắp moi được trạng thái đơn, không có thông tin khách. Thông tin người nhận chỉ
// có trong PHIẾU VẬN ĐƠN, đi qua rào cứng của sua.mjs (người có quyền + Reply xác nhận) — spec 2026-10-06.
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
import { taoSua } from './sua.mjs'
import { taoBaoCao } from './bao-cao.mjs'
import { apiThat } from './thread.mjs'

import { KENH_DUOC_TRA, duocTra as duocTraKenh } from './kenh.mjs'
export { KENH_DUOC_TRA }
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
const duocTra = duocTraKenh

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
  return [`Mã đơn: ${d.order_sn}`, `Khách đặt lúc: ${ms(d.create_time) ? gioNgay(ms(d.create_time)) : '—'}`, `Trạng thái: ${nhanTrangThai(d.order_status)}`, `Sản phẩm: ${sp}`,
    `Hạn giao cho vận chuyển: ${han}`, `Mã vận đơn: ${vd}`,
    `Cập nhật cuối: ${ms(d.update_time) ? gioNgay(ms(d.update_time)) : '—'}`].join('\n')
}

export async function xuLyTraDon(khach, { order_sn, chat_id }, nowMs = Date.now(), { kenhCha = kenhChaMacDinh, duoc = null } = {}) {
  if (!(await (duoc ? duoc(chat_id) : duocTra(chat_id, kenhCha)))) return chu(TU_CHOI)
  const sn = String(order_sn || '').trim().toUpperCase()
  if (!/^[0-9A-Z]{1,32}$/.test(sn)) return chu(`Mã đơn "${String(order_sn).slice(0, 40)}" không đúng dạng mã đơn Shopee.`)
  try {
    const ds = await khach.orderDetails([sn])
    return ds.length ? chu(moTa(ds[0], nowMs, await vanDon(khach, ds[0]))) : chu(`Không thấy đơn ${sn} trên shop GWT.`)
  } catch (e) { return chu(`Lỗi khi tra Shopee: ${che(e?.message ?? e)}. Đừng đoán trạng thái — báo người hỏi thử lại sau.`, true) }
}

export async function xuLyCanXuLy(khach, { chat_id }, nowMs = Date.now(), { kenhCha = kenhChaMacDinh, duoc = null } = {}) {
  if (!(await (duoc ? duoc(chat_id) : duocTra(chat_id, kenhCha)))) return chu(TU_CHOI)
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
  const s = new McpServer({ name: 'bap', version: '1.4.0' })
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
  // ── Sửa shop (spec 2026-10-06-bap-shopee-sua-design.md): rào nằm trong sua.mjs ─────────────────────────────────
  const discord = tuyChon.discord ?? (() => {
    let toi = null
    return { layTin: async (ch, id) => { const r = await apiThat('GET', `/channels/${ch}/messages/${id}`); return r.status === 200 ? r.json : null },
      botId: async () => (toi ??= (await apiThat('GET', '/users/@me')).json.id),
      // Bản xem trước do MCP TỰ đăng (review C1): nội dung do code dựng, không mention ai, reply vào tin yêu cầu nếu cùng kênh.
      guiTin: async (ch, noiDung, traLoi) => {
        const r = await apiThat('POST', `/channels/${ch}/messages`, { content: noiDung, allowed_mentions: { parse: [] },
          ...(traLoi ? { message_reference: { message_id: traLoi, fail_if_not_exists: false } } : {}) })
        if (r.status !== 200 && r.status !== 201) throw new Error(`Discord ${r.status} khi đăng bản xem trước`)
        return r.json.id
      } }
  })()
  const sua = tuyChon.sua ?? taoSua({ khach, discord, kenhCha: tuyChon.kenhCha ?? kenhChaMacDinh })
  const so = z.number().int()
  s.registerTool('tim_san_pham', { description: 'Tìm sản phẩm trên shop Shopee GWT theo tên/SKU: item_id, phân loại (model_id), giá gốc, giá đang bán, tồn. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, tu_khoa: z.string().min(1).max(100) } }, (a) => sua.timSanPham(a))
  s.registerTool('xem_giam_gia', { description: 'Liệt kê chương trình giảm giá Shopee đang/sắp chạy, hoặc chi tiết 1 chương trình (discount_id). CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, discount_id: so.optional() } }, (a) => sua.xemGiamGia(a))
  s.registerTool('xem_cach_giao', { description: 'Xem cách giao Shopee cho phép với 1 đơn chờ lấy hàng (lấy tại shop: địa chỉ + khung giờ; mang ra bưu cục). CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, order_sn: z.string().max(40) } }, (a) => sua.xemCachGiao(a))
  s.registerTool('de_xuat_sua_shop', { description: 'BƯỚC 1 sửa shop Shopee: kiểm quyền người hỏi, đọc giá trị hiện tại, LỆNH TỰ ĐĂNG bản xem trước có MÃ vào kênh (bạn KHÔNG đăng lại). CHƯA đổi gì. ' +
    'thao_tac.loai: gia{item_id,model_id?,gia} · ton{item_id,model_id?,ton} · ten{item_id,ten} · mo_ta{item_id,mo_ta} · an_hien{item_id,an} · ' +
    'giam_gia_tao{ten,tu,den ("dd/mm/yyyy hh:mm"),san_pham[{item_id,model_id?,gia_giam}]} · giam_gia_sua{discount_id,san_pham[…]} · giam_gia_bo_sp{discount_id,item_id,model_id?} · ' +
    'giam_gia_ket_thuc{discount_id} · chuan_bi_don{order_sn,cach:"lay_tai_shop"|"mang_ra_buu_cuc",address_id?,pickup_time_id?,branch_id?} · in_phieu{order_sn} (phiếu vận đơn PDF) · lich_ban_tin{gio:[0–23]} (giờ đăng bản tin đơn #e-com; mỗi tiếng = 0…23).',
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin YÊU CẦU của người hỏi (lệnh tự đọc tác giả để kiểm quyền)'),
      thao_tac: z.object({ loai: z.enum(['gia', 'ton', 'ten', 'mo_ta', 'an_hien', 'giam_gia_tao', 'giam_gia_sua', 'giam_gia_bo_sp', 'giam_gia_ket_thuc', 'chuan_bi_don', 'in_phieu', 'lich_ban_tin']),
        item_id: so.optional(), model_id: so.optional(), gia: so.optional(), ton: so.optional(), ten: z.string().max(200).optional(), mo_ta: z.string().max(6000).optional(),
        an: z.boolean().optional(), discount_id: so.optional(), tu: z.string().max(20).optional(), den: z.string().max(20).optional(),
        san_pham: z.array(z.object({ item_id: so, model_id: so.optional(), gia_giam: so })).max(50).optional(),
        order_sn: z.string().max(40).optional(), cach: z.enum(['lay_tai_shop', 'mang_ra_buu_cuc']).optional(),
        address_id: so.optional(), pickup_time_id: z.string().max(60).optional(), branch_id: so.optional(),
        gio: z.array(z.number().int()).max(24).optional() }) } },
  (a) => sua.deXuat(a))
  s.registerTool('thuc_hien_sua_shop', { description: 'BƯỚC 2: thực hiện bản xem trước có MÃ — CHỈ gọi khi người yêu cầu đã bấm Trả lời vào tin xem trước của bạn và gõ "xác nhận". Lệnh tự kiểm người, Reply, hạn 30 phút, và đọc lại Shopee trước khi ghi.',
    inputSchema: { chat_id: chatId, ma: z.string().max(10), xac_nhan_message_id: z.string().describe('id tin "xác nhận" (Reply) của người yêu cầu') } },
  (a) => sua.thucHien(a))
  const bc = tuyChon.baoCao ?? taoBaoCao({ khach, discord, kenhCha: tuyChon.kenhCha ?? kenhChaMacDinh })
  s.registerTool('bao_cao_ban_hang', { description: 'Số liệu bán hàng Shopee GWT theo tháng (tối đa 24 tháng): số đơn, huỷ + lý do, giá trị đơn, sản phẩm bán; THỰC NHẬN + phí sàn chỉ khi người hỏi là anh Dũng/chị Tuyết Trang/Thanh Hiền (lệnh tự kiểm). Lần đầu một khoảng dài có thể chậm ~1 phút. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin người hỏi VỪA nhắn (để kiểm quyền xem tài chính)'),
      tu_thang: z.string().max(7).describe('"mm/yyyy"'), den_thang: z.string().max(7).describe('"mm/yyyy"') } },
  (a) => bc.baoCao(a))
  s.registerTool('xuat_don_hang', { description: 'Xuất file Excel (.xlsx) đơn Shopee GWT theo tháng (tối đa 24 tháng): mỗi dòng 1 mặt hàng — mã đơn, ngày, trạng thái, lý do huỷ, sản phẩm, SL, giá, giá trị đơn; cột thực nhận/phí/Shopee bù chỉ khi người hỏi có quyền. Không có thông tin khách. Trả đường dẫn để gửi bằng reply files:[…] trong 30 phút.',
    inputSchema: { chat_id: chatId, message_id: z.string().describe('id tin người hỏi VỪA nhắn'), tu_thang: z.string().max(7).describe('"mm/yyyy"'), den_thang: z.string().max(7).describe('"mm/yyyy"') } },
  (a) => bc.xuatDon(a))
  return s
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await taoServer().connect(new StdioServerTransport())
}

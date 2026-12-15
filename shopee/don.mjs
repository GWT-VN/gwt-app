// Tra đơn Shopee (CHỈ ĐỌC): tra_don, don_can_xu_ly, don_dang_giao (2026-12-15, sổ yêu cầu #1). Trợ lý ERP (tro-ly/mcp.mjs) dùng lại xuLyTraDon/xuLyCanXuLy với `duoc` tiêm vào.
// chat_id ngoài #e-com/#ai-team/#bắp-team → từ chối, KHÔNG gọi Shopee. Với lệnh ĐỌC đây KHÔNG phải rào cứng (Claude tự khai
// chat_id) — đã chấp nhận: người cố "dụ" Bắp moi được trạng thái đơn, không có thông tin khách. Thông tin người nhận chỉ
// có trong PHIẾU VẬN ĐƠN, đi qua rào cứng của duyet.mjs (người có quyền + Reply xác nhận) — spec 2026-10-06.
import { z } from 'zod'
import { CHO_XU_LY, nhanTrangThai, gioNgay, bangGiao, duKienGiao, quaNgay } from './ban-tin-logic.mjs'
import { duocTra, kenhChaMacDinh } from './kenh.mjs'

const TU_CHOI = 'Chỉ tra đơn Shopee ở kênh #e-com. Bảo người hỏi sang #e-com hỏi nhé.'
const che = (s) => String(s).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const ms = (s) => Number(s || 0) * 1000
// Đã bàn giao vận chuyển → có thể có mã vận đơn (package_list thường KHÔNG chứa mã; phải hỏi logistics).
const DA_BAN_GIAO = new Set(['PROCESSED', 'SHIPPED', 'TO_CONFIRM_RECEIVE', 'RETRY_SHIP', 'COMPLETED', 'TO_RETURN'])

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

// ── Đơn đang trên đường giao + hành trình (2026-12-15) ─────────────────────────────────────────────────────────────────
const DANG_DI = new Set(['SHIPPED', 'RETRY_SHIP'])
// Mô tả hành trình của ĐVVC đôi khi ghi SĐT shipper/người nhận → che số trước khi đưa lên Discord.
const sach = (t) => String(t || '').replace(/(\+?84|0)[\d .]{8,12}\d/g, '***').slice(0, 140)
// Mới nhất trước, bỏ mốc trùng (ĐVVC hay đẩy 2 lần cùng giờ cùng chữ — đo 15/12).
const moiNhat = (ev) => [...new Map(ev.map((e) => [`${e.update_time}|${e.description}`, e])).values()].sort((a, b) => b.update_time - a.update_time)
const chuDuKien = (dk, nowMs) => (!dk ? 'chưa rõ ngày dự kiến'
  : `dự kiến ${dk.nguon === 'ước' ? '~' : ''}${gioNgay(dk.ms).slice(6)}${quaNgay(dk.ms, nowMs) ? ' (đã quá)' : ''}`)
const goiCua = (d) => (d.package_list || [])[0]?.package_number
const spCua = (d) => { const i = (d.item_list || [])[0]; return i ? `${String(i.item_name).slice(0, 40)} ×${i.model_quantity_purchased ?? 1}` : '?' }
const GHI_CHU_DU_KIEN = 'Ngày dự kiến có dấu ~ là Bắp ước theo thời gian giao thực tế của ĐVVC 30 ngày qua (Shopee không trả ngày dự kiến).'

export async function xuLyDangGiao(khach, { chat_id, order_sn }, nowMs = Date.now(), { kenhCha = kenhChaMacDinh, duoc = null } = {}) {
  if (!(await (duoc ? duoc(chat_id) : duocTra(chat_id, kenhCha)))) return chu(TU_CHOI)
  const sn = order_sn ? String(order_sn).trim().toUpperCase() : ''
  if (sn && !/^[0-9A-Z]{1,32}$/.test(sn)) return chu(`Mã đơn "${String(order_sn).slice(0, 40)}" không đúng dạng mã đơn Shopee.`)
  try {
    const ds = await khach.donGanDay(30)
    const bang = bangGiao(ds)
    if (sn) {
      const d = ds.find((x) => x.order_sn === sn) || (await khach.orderDetails([sn]))[0]
      if (!d) return chu(`Không thấy đơn ${sn} trên shop GWT.`)
      const ev = moiNhat(await khach.hanhTrinh(sn, goiCua(d)))
      const dau = [`Đơn ${sn} · ${nhanTrangThai(d.order_status)}`, d.shipping_carrier, ms(d.pickup_done_time) && `ĐVVC lấy ${gioNgay(ms(d.pickup_done_time))}`,
        DANG_DI.has(d.order_status) && chuDuKien(duKienGiao(d, bang), nowMs)].filter(Boolean).join(' · ')
      if (!ev.length) return chu(`${dau}\nChưa có hành trình (ĐVVC chưa lấy hàng hoặc chưa cập nhật).`)
      return chu([dau, `Hành trình (mới nhất trước${ev.length > 25 ? ', 25 mốc gần nhất' : ''}):`,
        ...ev.slice(0, 25).map((e) => `• ${gioNgay(ms(e.update_time))} — ${sach(e.description)}`)].join('\n'))
    }
    const giao = ds.filter((d) => DANG_DI.has(d.order_status)).map((d) => ({ d, dk: duKienGiao(d, bang) }))
      .sort((a, b) => (a.dk?.ms ?? Infinity) - (b.dk?.ms ?? Infinity))
    const choNhan = ds.filter((d) => d.order_status === 'TO_CONFIRM_RECEIVE').length
    const duoi = choNhan ? `\n+ ${choNhan} đơn đã giao tới, chờ khách bấm "Đã nhận hàng".` : ''
    if (!giao.length) return chu(`Không có đơn nào đang trên đường giao.${duoi}`)
    const dong = []
    // ponytail: hỏi hành trình tuần tự, tối đa 20 đơn; đơn dồn nhiều thì chạy song song có giới hạn
    for (const { d, dk } of giao.slice(0, 20)) {
      let moi = ''
      try { const e = moiNhat(await khach.hanhTrinh(d.order_sn, goiCua(d)))[0]; if (e) moi = ` · mới nhất: ${sach(e.description)} (${gioNgay(ms(e.update_time))})` } catch {}
      dong.push(['•', `\`${d.order_sn}\``, '·', spCua(d), d.shipping_carrier && `· ${d.shipping_carrier}`,
        ms(d.pickup_done_time) && `· lấy ${gioNgay(ms(d.pickup_done_time))}`, `· ${chuDuKien(dk, nowMs)}`].filter(Boolean).join(' ') + moi)
    }
    return chu(`${giao.length} đơn đang trên đường giao${giao.length > 20 ? ' (hiện 20 đơn tới sớm nhất)' : ''}:\n${dong.join('\n')}${duoi}\n${GHI_CHU_DU_KIEN}`)
  } catch (e) { return chu(`Lỗi khi tra Shopee: ${che(e?.message ?? e)}. Đừng đoán — báo người hỏi thử lại sau.`, true) }
}

// Router mcp.mjs gọi.
export function dangKy(s, { khach, chatId, tuyChon }) {
  s.registerTool('tra_don', { description: 'Tra 1 đơn Shopee GWT theo mã đơn: trạng thái, sản phẩm, hạn giao, mã vận đơn. CHỈ ĐỌC.',
    inputSchema: { order_sn: z.string().describe('Mã đơn Shopee, vd 241005ABCD1234'), chat_id: chatId } },
  (a) => xuLyTraDon(khach, a, Date.now(), tuyChon))
  s.registerTool('don_can_xu_ly', { description: 'Liệt kê đơn Shopee GWT đang chờ chuẩn bị/giao lại, xếp theo hạn giao. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId } },
  (a) => xuLyCanXuLy(khach, a, Date.now(), tuyChon))
  s.registerTool('don_dang_giao', { description: 'Đơn Shopee GWT đang trên đường giao: ĐVVC, lúc lấy, ngày dự kiến tới khách, cập nhật vận chuyển mới nhất. '
    + 'Truyền order_sn → hành trình chi tiết của đơn đó. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, order_sn: z.string().optional().describe('Mã đơn nếu hỏi hành trình 1 đơn; bỏ trống = liệt kê đơn đang giao') } },
  (a) => xuLyDangGiao(khach, a, Date.now(), tuyChon))
}

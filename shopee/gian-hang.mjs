// Gian hàng Shopee (Dũng chọn 2026-10-10): nghỉ lễ, Top picks (bộ sản phẩm nổi bật), mô tả shop — xem + GHI qua luồng duyệt.
// Tên shop / logo KHÔNG làm: Shopee chỉ cho đổi tên 30 ngày một lần, logo phải là ảnh đã tải lên Shopee — làm trên Seller Center.
import { z } from 'zod'
import { duocTra } from './kenh.mjs'
import { chu, che } from './duyet.mjs'
import { thoiDiem } from './sua.mjs'

const gioVN = (s) => { const d = new Date(s * 1000 + 7 * 3600e3), p = (x) => String(x).padStart(2, '0'); return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` }
const KIEU = { nghi_han: 0, van_nhan_don: 1 }
const tenNghi = (h) => (!h?.holiday_mode_on ? 'tắt' : `${h.holiday_mode_type === 1 ? 'nghỉ một phần (vẫn nhận đơn, Shopee lùi hạn giao)' : 'NGHỈ HẲN (khách không đặt được)'}${h.holiday_mode_start_time ? ` · ${gioVN(h.holiday_mode_start_time)} → ${gioVN(h.holiday_mode_end_time + 1)}` : ''}`)

export function thaoTacGianHang({ khach, now = () => Date.now() }) {
  const g = async (p, q = {}) => (await khach.goi(p, { query: q })).response || {}
  const dsTp = async () => (await g('/api/v2/top_picks/get_top_picks_list')).collection_list || []
  const mocTp = (ds) => JSON.stringify(ds.map((c) => [c.top_picks_id, c.name, c.is_activated, (c.item_list || []).map((i) => i.item_id)]))
  async function tenSp(ids) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 50) return { loi: 'item_ids: 1–50 sản phẩm (tra bằng tim_san_pham).' }
    const ten = []; for (const id of ids) { const p = await khach.sanPham(id); if (!p) return { loi: `Không thấy sản phẩm ${id} trên shop — tra lại bằng tim_san_pham.` }; ten.push(p.ten) }
    return { ten }
  }
  return {
    async nghi_le(t) {
      const h = await g('/api/v2/shop/get_shop_holiday_mode')
      const moc = JSON.stringify([!!h.holiday_mode_on, h.holiday_mode_type, h.holiday_mode_start_time, h.holiday_mode_end_time])
      const docMoc = async () => { const x = await g('/api/v2/shop/get_shop_holiday_mode'); return JSON.stringify([!!x.holiday_mode_on, x.holiday_mode_type, x.holiday_mode_start_time, x.holiday_mode_end_time]) }
      if (t.bat === false) return { moc, mo_ta: `TẮT chế độ nghỉ lễ (hiện: ${tenNghi(h)})`, canh_bao: [], docMoc,
        chay: () => khach.goi('/api/v2/shop/set_shop_holiday_mode', { body: { holiday_mode_on: false } }).then(() => '') }
      if (t.bat !== true) return { loi: 'bat phải là true (bật) hoặc false (tắt).' }
      if (!Object.hasOwn(KIEU, t.kieu_nghi ?? '')) return { loi: 'Bật nghỉ lễ cần kieu_nghi: "nghi_han" (khách KHÔNG đặt được) hoặc "van_nhan_don" (vẫn nhận đơn, Shopee lùi hạn giao) — hỏi lại người yêu cầu.' }
      let lich = {}
      if (t.tu || t.den) {
        const tu = thoiDiem(t.tu), den = thoiDiem(t.den)
        if (!tu || !den) return { loi: 'tu / den phải dạng "dd/mm/yyyy hh:00" (giờ VN), hoặc bỏ trống cả hai để bật ngay.' }
        if (tu % 3600 || den % 3600) return { loi: 'Shopee chỉ nhận giờ chẵn (vd 18:00), không lẻ phút.' }
        if (den <= tu || den * 1000 <= now()) return { loi: 'Giờ kết thúc phải sau giờ bắt đầu và sau bây giờ.' }
        lich = { holiday_mode_start_time: tu, holiday_mode_end_time: den - 1 } // Shopee: end + 1 giây phải tròn giờ
      }
      const mo = String(t.ghi_chu || '').trim().slice(0, 100)
      const body = { holiday_mode_on: true, holiday_mode_type: KIEU[t.kieu_nghi], ...lich, ...(mo ? { holiday_mode_description: mo } : {}) }
      return { moc, mo_ta: `BẬT nghỉ lễ: ${tenNghi(body)}${mo ? ` · "${mo}"` : ''} (hiện: ${tenNghi(h)})`, docMoc,
        canh_bao: t.kieu_nghi === 'nghi_han' ? ['Nghỉ hẳn: khách KHÔNG đặt được đơn mới trong thời gian nghỉ'] : ['Khách vẫn đặt được; hạn giao các đơn tự lùi theo lịch nghỉ'],
        chay: () => khach.goi('/api/v2/shop/set_shop_holiday_mode', { body }).then(() => '') }
    },
    async top_picks(t) {
      const ds = await dsTp(), sp = t.item_ids != null ? await tenSp(t.item_ids) : null
      if (sp?.loi) return sp
      const docMoc = async () => mocTp(await dsTp())
      if (t.top_picks_id != null) {
        const c = ds.find((x) => Number(x.top_picks_id) === Number(t.top_picks_id)); if (!c) return { loi: `Không thấy bộ Top picks ${t.top_picks_id}.` }
        const body = { top_picks_id: c.top_picks_id, ...(t.ten ? { name: String(t.ten).trim() } : {}), ...(t.item_ids ? { item_id_list: t.item_ids.map(Number) } : {}), ...(t.bat != null ? { is_activated: !!t.bat } : {}) }
        if (Object.keys(body).length === 1) return { loi: 'Không có gì thay đổi (ten / item_ids / bat).' }
        return { moc: mocTp(ds), mo_ta: `Sửa bộ Top picks "${c.name}"${body.name ? ` → tên "${body.name}"` : ''}${sp ? `\nSản phẩm: ${sp.ten.join('; ')}` : ''}${t.bat != null ? `\n${t.bat ? 'BẬT (hiện trên trang shop)' : 'TẮT'}` : ''}`,
          canh_bao: [], docMoc, chay: () => khach.goi('/api/v2/top_picks/update_top_picks', { body }).then(() => '') }
      }
      const ten = String(t.ten || '').trim()
      if (!ten || ten.length > 50 || !sp) return { loi: 'Tạo bộ Top picks cần ten (≤ 50 ký tự) và item_ids.' }
      if (ds.some((c) => c.name === ten)) return { loi: `Đã có bộ Top picks tên "${ten}" — đặt tên khác hoặc sửa bộ đó (top_picks_id).` }
      const body = { name: ten, item_id_list: t.item_ids.map(Number), is_activated: !!t.bat }
      return { moc: mocTp(ds), mo_ta: `Tạo bộ Top picks "${ten}" (${t.bat ? 'BẬT' : 'tắt'}): ${sp.ten.join('; ')}`, canh_bao: [], docMoc,
        chay: () => khach.goi('/api/v2/top_picks/add_top_picks', { body }).then(() => '') }
    },
    async top_picks_xoa(t) {
      const ds = await dsTp(), c = ds.find((x) => Number(x.top_picks_id) === Number(t.top_picks_id))
      if (!c) return { loi: `Không thấy bộ Top picks ${t.top_picks_id}.` }
      if (c.is_activated) return { loi: `Bộ "${c.name}" đang bật — tắt trước (top_picks {top_picks_id, bat: false}) rồi mới xoá được.` }
      return { moc: mocTp(ds), mo_ta: `XOÁ bộ Top picks "${c.name}" (${(c.item_list || []).length} sản phẩm)`, canh_bao: [], docMoc: async () => mocTp(await dsTp()),
        chay: () => khach.goi('/api/v2/top_picks/delete_top_picks', { body: { top_picks_id: c.top_picks_id } }).then(() => '') }
    },
    async mo_ta_shop(t) {
      const moi = String(t.mo_ta || '').trim()
      if (moi.length < 10 || moi.length > 3000) return { loi: 'Mô tả shop mới phải dài 10–3000 ký tự.' }
      const cu = (await g('/api/v2/shop/get_profile')).description || ''
      return { moc: cu, mo_ta: `Mô tả shop:\n  cũ: ${cu.slice(0, 300)}${cu.length > 300 ? '…' : ''}\n  mới: ${moi.slice(0, 300)}${moi.length > 300 ? '…' : ''}`, canh_bao: [],
        docMoc: async () => (await g('/api/v2/shop/get_profile')).description || '',
        chay: () => khach.goi('/api/v2/shop/update_profile', { body: { description: moi } }).then(() => '') }
    },
  }
}

// Router mcp.mjs gọi.
export function dangKy(s, { khach, kenhCha, chatId }) {
  s.registerTool('xem_gian_hang', { description: 'Gian hàng Shopee GWT: chế độ nghỉ lễ, tên + mô tả shop, các bộ Top picks (sản phẩm nổi bật). CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId } }, async ({ chat_id }) => {
    if (!(await duocTra(chat_id, kenhCha))) return chu('Chỉ xem gian hàng Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
    try {
      const g = async (p) => (await khach.goi(p, { query: {} })).response || {}
      const [h, p, tp] = [await g('/api/v2/shop/get_shop_holiday_mode'), await g('/api/v2/shop/get_profile'), (await g('/api/v2/top_picks/get_top_picks_list')).collection_list || []]
      return chu([`Nghỉ lễ: ${tenNghi(h)}`, `Tên shop: ${p.shop_name || '—'}`, `Mô tả shop: ${(p.description || '—').slice(0, 600)}`,
        tp.length ? `Top picks:\n${tp.map((c) => `• ${c.name} — id ${c.top_picks_id} · ${c.is_activated ? 'ĐANG BẬT' : 'tắt'} · ${(c.item_list || []).map((i) => i.item_name).join('; ')}`).join('\n')}` : 'Top picks: chưa có bộ nào'].join('\n'))
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  })
  const so = z.number().int()
  return { thaoTac: thaoTacGianHang({ khach }),
    moTa: 'nghi_le{bat,kieu_nghi:"nghi_han"|"van_nhan_don",tu?,den? (giờ chẵn),ghi_chu?} · top_picks{top_picks_id? (sửa) | ten+item_ids (tạo),bat?} · top_picks_xoa{top_picks_id} · mo_ta_shop{mo_ta}',
    truong: { bat: z.boolean().optional(), kieu_nghi: z.enum(['nghi_han', 'van_nhan_don']).optional(), ghi_chu: z.string().max(100).optional(),
      top_picks_id: so.optional(), item_ids: z.array(so).max(100).optional() } }
}

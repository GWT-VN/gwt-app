// Voucher shop (Dũng chọn 2026-10-10): xem / tạo / sửa / kết thúc — thao tác GHI đi qua luồng duyệt (duyet.mjs, 2 bước).
// Luật Shopee (tài liệu v2.voucher, đọc 2026-10-10): mã ≤ 5 chữ/số (Shopee thêm tiền tố shop), hiệu lực ≤ 3 tháng, kết thúc
// sau bắt đầu ≥ 1 giờ; voucher ĐANG CHẠY chỉ sửa được tên, số lượt (chỉ tăng), giờ kết thúc (chỉ rút ngắn), ẩn/hiện;
// voucher do Shopee / chương trình tạo (is_admin) không sửa được.
import { z } from 'zod'
import { duocTra } from './kenh.mjs'
import { chu, che } from './duyet.mjs'
import { thoiDiem } from './sua.mjs'

const tien = (n) => `${Math.round(Number(n || 0)).toLocaleString('vi-VN')}đ`
const gioVN = (s) => { const d = new Date(s * 1000 + 7 * 3600e3), p = (x) => String(x).padStart(2, '0'); return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())} ${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}` }
const nguyen = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const BAT_DAU_SOM_NHAT_MS = 5 * 60e3, DAI_NHAT_S = 90 * 86400
const trang = (g, nowMs) => (nowMs < g.start_time * 1000 ? 'sap' : nowMs < g.end_time * 1000 ? 'dang' : 'het')
const TEN_TRANG = { sap: 'chưa chạy', dang: 'đang chạy', het: 'đã hết' }
const giamChu = (g) => (g.reward_type === 1 ? `giảm ${tien(g.discount_amount)}` : `giảm ${g.percentage}% (tối đa ${g.max_price ? tien(g.max_price) : 'không giới hạn'})`)

export function thaoTacVoucher({ khach, now = () => Date.now() }) {
  const doc = async (id) => (await khach.goi('/api/v2/voucher/get_voucher', { query: { voucher_id: Number(id) } })).response
  async function layVoucher(id) {
    if (!Number.isSafeInteger(id) || id < 1) return { loi: 'Cần voucher_id (xem bằng xem_voucher).' }
    const g = await doc(id).catch(() => null)
    if (!g?.voucher_id) return { loi: `Không thấy voucher ${id}.` }
    if (g.is_admin) return { loi: `Voucher "${g.voucher_name}" do Shopee / chương trình tạo — không sửa được qua API, làm trên Seller Center.` }
    const tt = trang(g, now()); if (tt === 'het') return { loi: `Voucher "${g.voucher_name}" đã hết hạn.` }
    return { g, tt }
  }
  return {
    async voucher_tao(t) {
      const ten = String(t.ten || '').trim(), ma = String(t.ma || '').trim().toUpperCase()
      if (!ten || ten.length > 100) return { loi: 'Cần tên voucher (≤ 100 ký tự).' }
      if (!/^[0-9A-Z]{1,5}$/.test(ma)) return { loi: 'Mã voucher: 1–5 chữ cái không dấu hoặc số (Shopee tự thêm tiền tố của shop).' }
      const tu = thoiDiem(t.tu), den = thoiDiem(t.den)
      if (!tu || !den) return { loi: 'tu / den phải dạng "dd/mm/yyyy hh:mm" (giờ VN).' }
      if (tu * 1000 < now() + BAT_DAU_SOM_NHAT_MS) return { loi: 'Giờ bắt đầu phải sau bây giờ ít nhất 5 phút — đề xuất lại với giờ bắt đầu mới.' }
      if (den - tu < 3600) return { loi: 'Giờ kết thúc phải sau giờ bắt đầu ít nhất 1 tiếng.' }
      if (den - tu > DAI_NHAT_S) return { loi: 'Voucher dài tối đa 3 tháng (90 ngày).' }
      if (!nguyen(t.so_luong, 1, 200000)) return { loi: 'so_luong (số lượt dùng) phải là số nguyên 1–200.000.' }
      const don = t.don_toi_thieu ?? 0
      if (!nguyen(don, 0, 1e9)) return { loi: 'don_toi_thieu phải là số nguyên VND ≥ 0.' }
      const coTien = t.giam_tien != null, coPt = t.giam_phan_tram != null
      if (coTien === coPt) return { loi: 'Chọn MỘT kiểu giảm: giam_tien (VND) hoặc giam_phan_tram (%, kèm giam_toi_da).' }
      if (coTien && (!nguyen(t.giam_tien, 1000, 1e9) || (don > 0 && t.giam_tien >= don))) return { loi: 'giam_tien phải ≥ 1.000đ và nhỏ hơn đơn tối thiểu.' }
      if (coPt && !nguyen(t.giam_phan_tram, 1, 100)) return { loi: 'giam_phan_tram phải là số nguyên 1–100.' }
      if (coPt && !nguyen(t.giam_toi_da, 0, 1e9)) return { loi: 'Giảm % cần giam_toi_da (VND; 0 = không giới hạn).' }
      const sp = t.loai_voucher === 'san_pham'
      if (!sp && t.loai_voucher !== 'shop') return { loi: 'loai_voucher phải là "shop" hoặc "san_pham".' }
      const ten_sp = []
      if (sp) {
        if (!Array.isArray(t.item_ids) || !t.item_ids.length || t.item_ids.length > 100) return { loi: 'Voucher sản phẩm cần item_ids (1–100 sản phẩm, tra bằng tim_san_pham).' }
        for (const id of t.item_ids) { const p = await khach.sanPham(id); if (!p) return { loi: `Không thấy sản phẩm ${id} trên shop — tra lại bằng tim_san_pham.` }; ten_sp.push(p.ten) }
      }
      const g = { reward_type: coTien ? 1 : 2, discount_amount: t.giam_tien, percentage: t.giam_phan_tram, max_price: t.giam_toi_da }
      const canh_bao = [
        ...(coPt && !t.giam_toi_da ? ['Giảm % không giới hạn số tiền giảm — đơn càng lớn giảm càng nhiều'] : []),
        ...(coPt && t.giam_phan_tram > 50 ? [`Giảm ${t.giam_phan_tram}% — trên 50%`] : []),
        ...(coTien && don > 0 && t.giam_tien >= don / 2 ? [`Giảm ${tien(t.giam_tien)} trên đơn từ ${tien(don)} — từ 50% giá trị đơn tối thiểu`] : []),
        ...(don === 0 ? ['Không có đơn tối thiểu — đơn nhỏ cỡ nào cũng dùng được'] : [])]
      const body = { voucher_name: ten, voucher_code: ma, start_time: tu, end_time: den, voucher_type: sp ? 2 : 1, reward_type: g.reward_type,
        ...(coTien ? { discount_amount: t.giam_tien } : { percentage: t.giam_phan_tram, max_price: t.giam_toi_da }),
        min_basket_price: don, usage_quantity: t.so_luong, display_channel_list: t.an ? [] : [1], ...(t.an ? {} : { display_start_time: tu }),
        ...(sp ? { item_id_list: t.item_ids.map(Number) } : {}) }
      return { moc: null, chot: { ...t, ma },
        mo_ta: `Tạo voucher ${sp ? 'sản phẩm' : 'shop'} "${ten}" · mã đuôi ${ma} · ${giamChu(g)} · đơn từ ${tien(don)} · ${t.so_luong} lượt · ${gioVN(tu)} → ${gioVN(den)}${t.an ? ' · ẨN (chỉ khách có mã)' : ''}${sp ? `\nSản phẩm: ${ten_sp.join('; ')}` : ''}`,
        canh_bao, docMoc: async () => null,
        chay: async () => `voucher_id ${(await khach.goi('/api/v2/voucher/add_voucher', { body })).response?.voucher_id}` }
    },
    async voucher_sua(t) {
      const v = await layVoucher(t.voucher_id); if (v.loi) return v
      const { g, tt } = v, body = {}, dong = []
      const doi = (k, ten, cu, moi, hien = (x) => x) => { if (moi != null && moi !== cu) { body[k] = moi; dong.push(`${ten}: ${hien(cu)} → ${hien(moi)}`) } }
      if (tt === 'dang' && ['giam_tien', 'giam_phan_tram', 'giam_toi_da', 'don_toi_thieu'].some((k) => t[k] != null))
        return { loi: 'Voucher đang chạy chỉ sửa được tên, số lượt (chỉ tăng), giờ kết thúc (chỉ rút ngắn), ẩn/hiện. Muốn đổi mức giảm: kết thúc rồi tạo voucher mới.' }
      if (t.ten != null) { const ten = String(t.ten).trim(); if (!ten || ten.length > 100) return { loi: 'Tên voucher ≤ 100 ký tự.' }; doi('voucher_name', 'Tên', g.voucher_name, ten) }
      if (t.so_luong != null) { if (!nguyen(t.so_luong, g.usage_quantity, 200000)) return { loi: `Số lượt chỉ tăng được (hiện ${g.usage_quantity}, đã dùng ${g.current_usage ?? 0}).` }; doi('usage_quantity', 'Số lượt', g.usage_quantity, t.so_luong) }
      if (t.den != null) {
        const den = thoiDiem(t.den); if (!den) return { loi: 'den phải dạng "dd/mm/yyyy hh:mm".' }
        if (den > g.end_time) return { loi: `Giờ kết thúc chỉ rút ngắn được (hiện ${gioVN(g.end_time)}).` }
        if (den * 1000 <= now() || den - g.start_time < 3600) return { loi: 'Giờ kết thúc mới phải sau bây giờ và sau giờ bắt đầu ít nhất 1 tiếng.' }
        doi('end_time', 'Kết thúc', g.end_time, den, gioVN)
      }
      if (t.an != null) doi('display_channel_list', 'Hiển thị', (g.display_channel_list || []).length ? 'hiện' : 'ẩn', t.an ? 'ẩn' : 'hiện')
      if (body.display_channel_list) body.display_channel_list = t.an ? [] : [1]
      if (g.reward_type === 1) doi('discount_amount', 'Giảm', g.discount_amount, t.giam_tien, tien)
      else { doi('percentage', 'Giảm %', g.percentage, t.giam_phan_tram); doi('max_price', 'Giảm tối đa', g.max_price, t.giam_toi_da, tien) }
      doi('min_basket_price', 'Đơn tối thiểu', g.min_basket_price, t.don_toi_thieu, tien)
      if (!dong.length) return { loi: 'Không có gì thay đổi.' }
      const moc = (x) => JSON.stringify([x.voucher_name, x.usage_quantity, x.end_time, x.discount_amount, x.percentage, x.max_price, x.min_basket_price, x.display_channel_list])
      return { moc: moc(g), mo_ta: `Sửa voucher "${g.voucher_name}" (mã ${g.voucher_code}, ${TEN_TRANG[tt]})\n${dong.join('\n')}`, canh_bao: [],
        docMoc: async () => moc(await doc(g.voucher_id)), chay: () => khach.goi('/api/v2/voucher/update_voucher', { body: { voucher_id: g.voucher_id, ...body } }).then(() => '') }
    },
    async voucher_ket_thuc(t) {
      const v = await layVoucher(t.voucher_id); if (v.loi) return v
      const { g, tt } = v
      return { moc: tt, mo_ta: `${tt === 'dang' ? 'KẾT THÚC sớm' : 'XOÁ (chưa chạy)'} voucher "${g.voucher_name}" (mã ${g.voucher_code}, đã dùng ${g.current_usage ?? 0}/${g.usage_quantity})`,
        canh_bao: tt === 'dang' ? ['Khách đã lưu mã sẽ không dùng được nữa'] : [], docMoc: async () => trang(await doc(g.voucher_id), now()),
        chay: () => khach.goi(`/api/v2/voucher/${tt === 'dang' ? 'end_voucher' : 'delete_voucher'}`, { body: { voucher_id: g.voucher_id } }).then(() => '') }
    },
  }
}

const dongVoucher = (g, nowMs) => `• **${g.voucher_name}** — id ${g.voucher_id} · mã ${g.voucher_code} · ${g.voucher_type === 2 ? 'sản phẩm' : 'shop'} · ${giamChu(g)} · đơn từ ${tien(g.min_basket_price)} · dùng ${g.current_usage ?? 0}/${g.usage_quantity} · ${TEN_TRANG[trang(g, nowMs)]} ${gioVN(g.start_time)} → ${gioVN(g.end_time)}${(g.display_channel_list || []).length ? '' : ' · ẩn'}${g.is_admin ? ' · do Shopee tạo' : ''}`

// Router mcp.mjs gọi.
export function dangKy(s, { khach, kenhCha, chatId }) {
  s.registerTool('xem_voucher', { description: 'Voucher shop Shopee GWT đang chạy / sắp chạy (id, mã, mức giảm, lượt dùng, thời gian), hoặc 1 voucher theo voucher_id. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, voucher_id: z.number().int().optional() } }, async ({ chat_id, voucher_id }) => {
    if (!(await duocTra(chat_id, kenhCha))) return chu('Chỉ xem voucher Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
    try {
      const n = Date.now()
      if (voucher_id) { const g = (await khach.goi('/api/v2/voucher/get_voucher', { query: { voucher_id } })).response; return chu(g?.voucher_id ? dongVoucher(g, n) : `Không thấy voucher ${voucher_id}.`) }
      const ds = []
      for (const status of ['ongoing', 'upcoming']) ds.push(...((await khach.goi('/api/v2/voucher/get_voucher_list', { query: { status, page_no: 1, page_size: 100 } })).response?.voucher_list || []))
      return chu(ds.length ? ds.map((g) => dongVoucher(g, n)).join('\n') : 'Không có voucher nào đang chạy hay sắp chạy.')
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  })
  const so = z.number().int()
  return { thaoTac: thaoTacVoucher({ khach }),
    moTa: 'voucher_tao{ten,ma (≤5 chữ/số),loai_voucher:"shop"|"san_pham",giam_tien | giam_phan_tram+giam_toi_da,don_toi_thieu,so_luong,tu,den,item_ids? (voucher sản phẩm),an?} · ' +
      'voucher_sua{voucher_id,ten?,so_luong?,den?,an?,giam_tien?,giam_phan_tram?,giam_toi_da?,don_toi_thieu?} · voucher_ket_thuc{voucher_id}',
    truong: { ma: z.string().max(10).optional(), loai_voucher: z.enum(['shop', 'san_pham']).optional(), giam_tien: so.optional(), giam_phan_tram: so.optional(),
      giam_toi_da: so.optional(), don_toi_thieu: so.optional(), so_luong: so.optional(), item_ids: z.array(so).max(100).optional(), voucher_id: so.optional() } }
}

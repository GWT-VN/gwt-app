// Báo cáo bán hàng Shopee nhiều tháng cho Bắp (Dũng chốt 2026-10-06: làm cả mức 2, hỏi Bắp trên Discord, Bắp tự tổng hợp).
//   Mức 1 (ai trong kênh Shopee cũng xem): số đơn, huỷ + lý do, giá trị đơn (không tính đơn huỷ), sản phẩm bán.
//   Mức 2 (CHỈ 3 người NGUOI_SUA — lệnh tự đọc tác giả tin từ Discord): thực nhận + phí sàn/thanh toán/voucher shop của đơn
//   đã hoàn thành (escrow). Trước đây tài chính cố ý không cho Bắp đọc — nay mở có rào người.
// Bộ đệm `shopee/.bao-cao.json` (KHÔNG có thông tin khách): đơn đã hoàn thành/huỷ + tài chính đã chốt thì không kéo lại.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { duocTra } from './kenh.mjs'
import { NGUOI_SUA, TUOI_YEU_CAU_MS } from './sua.mjs'

const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
const KHO_PATH = join(GOC, 'shopee', '.bao-cao.json')
const XONG = new Set(['COMPLETED', 'CANCELLED'])
const PHIEN = 2 // đổi cách tính tài chính → tăng số này để bộ đệm cũ tự bỏ
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const tien = (n) => `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`
const che = (e) => String(e?.message ?? e).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 200)
const thangCua = (sec) => { const d = new Date(sec * 1000 + 7 * 3600e3); return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` }

// "mm/yyyy" → [đầu tháng tu, đầu tháng sau den) theo giờ VN, giây Unix. Tối đa 24 tháng.
export function khoangThang(tuThang, denThang) {
  const doc = (x) => { const m = /^\s*(\d{1,2})\/(\d{4})\s*$/.exec(String(x || '')); return m && +m[1] >= 1 && +m[1] <= 12 ? [+m[2], +m[1]] : null }
  const a = doc(tuThang), b = doc(denThang)
  if (!a || !b) return { loi: 'tu_thang / den_thang phải dạng "mm/yyyy", vd "07/2026".' }
  const soThang = (b[0] - a[0]) * 12 + (b[1] - a[1]) + 1
  if (soThang < 1) return { loi: 'Tháng bắt đầu phải trước hoặc bằng tháng kết thúc.' }
  if (soThang > 24) return { loi: 'Tối đa 24 tháng mỗi lần.' }
  return { tu: Date.UTC(a[0], a[1] - 1, 1, -7) / 1000, den: Date.UTC(b[0], b[1], 1, -7) / 1000, soThang }
}

// Chỉ trường bán hàng — KHÔNG lưu tên/SĐT/địa chỉ/username người mua.
export function donGon(d) {
  return { sn: String(d.order_sn), tao: Number(d.create_time) || 0, tt: d.order_status, tong: Number(d.total_amount) || 0,
    huy_boi: d.cancel_by || '', ly_do_huy: d.cancel_reason || '',
    sp: (d.item_list || []).map((i) => ({ item_id: i.item_id, model_id: i.model_id || 0, ten: i.item_name || '', pl: i.model_name || '',
      sl: Number(i.model_quantity_purchased) || 1, gia: Number(i.model_discounted_price ?? i.model_original_price) || 0 })) }
}
export function taiGon(e) {
  const i = e?.order_income || e?.escrow_detail?.order_income || {}
  const n = (k) => Number(i[k]) || 0
  // Đo thật 2026-10-06 (6 đơn): escrow_amount = order_discounted_price − phí cố định − dịch vụ − thanh toán − bảo vệ ship −
  // hoa hồng affiliate (order_ams_commission_fee)… Cộng từng khoản là dễ sót (bản đầu sót affiliate) → phí = giá bán − thực nhận.
  // Hỗ trợ ship Shopee bằng phí ship thực tế (triệt tiêu) nên KHÔNG tính vào "Shopee bù" (bản đầu cộng vào → thổi phồng).
  const giaBan = n('order_discounted_price'), thucNhan = n('escrow_amount')
  return { gia_ban: giaBan, thuc_nhan: thucNhan, phi: giaBan ? giaBan - thucNhan : 0, hoa_hong_affiliate: n('order_ams_commission_fee'),
    // Voucher Shopee + xu: người mua trả ít hơn giá bán, phần đó Shopee trả shop → thực nhận có thể cao hơn "giá trị đơn".
    shopee_bu: n('voucher_from_shopee') + n('coins') }
}

export function tongHop(dsDon, tai, { coTaiChinh }) {
  const thang = new Map(), lyDo = new Map(), sp = new Map()
  for (const d of [...dsDon].sort((a, b) => a.tao - b.tao)) {
    const k = thangCua(d.tao)
    const o = thang.get(k) || { thang: k, don: 0, huy: 0, gia_tri: 0, ...(coTaiChinh ? { thuc_nhan: 0, phi: 0, shopee_bu: 0, cho_doi_soat: 0 } : {}) }
    o.don++
    if (d.tt === 'CANCELLED') { o.huy++; const l = d.ly_do_huy || '(không rõ)'; lyDo.set(l, (lyDo.get(l) || 0) + 1) } else {
      o.gia_tri += d.tong
      for (const x of d.sp) { const key = `${x.item_id}/${x.model_id}`; const s = sp.get(key) || { ten: x.pl ? `${x.ten} · ${x.pl}` : x.ten, sl: 0, doanh_so: 0 }
        s.sl += x.sl; s.doanh_so += x.gia * x.sl; sp.set(key, s) }
      if (coTaiChinh) { const t = tai[d.sn]; if (d.tt === 'COMPLETED' && t) { o.thuc_nhan += t.thuc_nhan; o.phi += t.phi; o.shopee_bu += t.shopee_bu || 0 } else o.cho_doi_soat++ }
    }
    thang.set(k, o)
  }
  return { thang: [...thang.values()], ly_do_huy: [...lyDo].map(([ly_do, so]) => ({ ly_do, so })).sort((a, b) => b.so - a.so),
    san_pham: [...sp.values()].sort((a, b) => b.sl - a.sl || b.doanh_so - a.doanh_so) }
}

export function khoBaoCao(p = KHO_PATH) {
  return { doc: () => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return {} } },
    ghi: (o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(`${p}.tmp`, JSON.stringify(o)); renameSync(`${p}.tmp`, p) } }
}

export function taoBaoCao({ khach, discord, kenhCha, kho = khoBaoCao(), now = () => Date.now() }) {
  // Mức 2 chỉ cho người có quyền: đọc tác giả tin yêu cầu (mới ≤ 10 phút) từ Discord — Claude không khai người được.
  async function coQuyenTaiChinh(chat_id, message_id) {
    if (!message_id) return false
    try { if (now() - Number((BigInt(message_id) >> 22n) + 1420070400000n) > TUOI_YEU_CAU_MS) return false } catch { return false }
    let m = await discord.layTin(String(chat_id), String(message_id))
    if (!m) { const cha = await kenhCha(String(chat_id)).catch(() => null); if (cha) m = await discord.layTin(String(cha), String(message_id)) }
    return !!m && !m.author?.bot && NGUOI_SUA.has(String(m.author?.id))
  }

  async function baoCao({ chat_id, message_id, tu_thang, den_thang }) {
    if (!(await duocTra(chat_id, kenhCha))) return chu('Chỉ xem báo cáo Shopee ở #e-com, #ai hoặc #bắp-mkt.', true)
    const k = khoangThang(tu_thang, den_thang); if (k.loi) return chu(k.loi, true)
    try {
      const coTaiChinh = await coQuyenTaiChinh(chat_id, message_id)
      const b = kho.doc(); b.don ??= {}; b.tai ??= {}
      // Phiên 2 (2026-10-06): phí = giá bán − thực nhận, Shopee bù không gồm hỗ trợ ship. Bộ đệm công thức cũ → bỏ tài chính.
      if (b.phien !== PHIEN) { b.tai = {}; b.phien = PHIEN }
      const sns = (await khach.listOrderSns(k.tu, Math.min(k.den, Math.floor(now() / 1000))))
      const can = sns.filter((sn) => !b.don[sn] || !XONG.has(b.don[sn].tt))
      if (can.length) for (const d of await khach.chiTietDon(can)) b.don[String(d.order_sn)] = donGon(d)
      if (coTaiChinh) {
        const canTai = sns.filter((sn) => b.don[sn]?.tt === 'COMPLETED' && !b.tai[sn])
        if (canTai.length) for (const e of await khach.escrowLo(canTai)) { const sn = String(e.order_sn || e.escrow_detail?.order_sn || ''); if (sn) b.tai[sn] = taiGon(e) }
      }
      kho.ghi(b)
      const r = tongHop(sns.map((sn) => b.don[sn]).filter((d) => d && d.tao >= k.tu && d.tao < k.den), b.tai, { coTaiChinh })
      return chu(viet(r, { tu_thang, den_thang, coTaiChinh }))
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}. Không đoán số — báo người hỏi thử lại sau.`, true) }
  }

  function viet(r, { tu_thang, den_thang, coTaiChinh }) {
    const tong = r.thang.reduce((a, x) => ({ don: a.don + x.don, huy: a.huy + x.huy, gia_tri: a.gia_tri + x.gia_tri,
      thuc_nhan: a.thuc_nhan + (x.thuc_nhan || 0), phi: a.phi + (x.phi || 0), bu: a.bu + (x.shopee_bu || 0), cho: a.cho + (x.cho_doi_soat || 0) }), { don: 0, huy: 0, gia_tri: 0, thuc_nhan: 0, phi: 0, bu: 0, cho: 0 })
    const dong = r.thang.map((x) => `• ${x.thang}: ${x.don} đơn · huỷ ${x.huy} (${x.don ? Math.round(x.huy / x.don * 100) : 0}%) · giá trị đơn ${tien(x.gia_tri)}` +
      (coTaiChinh ? ` · Thực nhận ${tien(x.thuc_nhan)} · phí ${tien(x.phi)} · Shopee bù ${tien(x.shopee_bu)}${x.cho_doi_soat ? ` · ${x.cho_doi_soat} đơn chờ đối soát` : ''}` : ''))
    return [`SỐ LIỆU SHOPEE GWT ${tu_thang} → ${den_thang} (đọc lúc ${new Date(now()).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}). Tổng hợp cho người hỏi từ đúng các số dưới đây, không thêm số khác.`,
      `Theo tháng (giá trị đơn = tổng tiền đơn KHÔNG tính đơn huỷ):`, ...(dong.length ? dong : ['• không có đơn nào']),
      `Tổng: ${tong.don} đơn · huỷ ${tong.huy} · giá trị đơn ${tien(tong.gia_tri)}` + (coTaiChinh ? ` · Thực nhận ${tien(tong.thuc_nhan)} · phí ${tien(tong.phi)} · Shopee bù ${tien(tong.bu)}${tong.cho ? ` · ${tong.cho} đơn chờ đối soát (chưa có số thực nhận)` : ''}` : ''),
      r.ly_do_huy.length ? `Lý do huỷ: ${r.ly_do_huy.slice(0, 6).map((x) => `${x.ly_do} (${x.so})`).join('; ')}` : '',
      r.san_pham.length ? `Sản phẩm bán (không tính đơn huỷ):\n${r.san_pham.slice(0, 10).map((x) => `  • ${x.ten}: ${x.sl} cái · ${tien(x.doanh_so)}`).join('\n')}` : '',
      coTaiChinh ? 'Thực nhận/phí: chỉ đơn đã HOÀN THÀNH (Shopee đã chốt tiền). Phí = giá bán của shop − thực nhận (gồm phí cố định, dịch vụ, thanh toán, bảo vệ ship, hoa hồng affiliate…). Giá trị đơn = tiền NGƯỜI MUA trả; "Shopee bù" = voucher Shopee + xu (người mua trả ít hơn, Shopee trả shop) — vì vậy thực nhận có thể cao hơn giá trị đơn.'
        : 'Số tài chính (thực nhận, phí sàn) chỉ dành cho anh Dũng, chị Tuyết Trang, Thanh Hiền — người khác hỏi thì nói vậy.',
    ].filter(Boolean).join('\n')
  }

  return { baoCao }
}

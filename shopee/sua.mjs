// Bắp SỬA shop Shopee có rào (spec docs/superpowers/specs/2026-10-06-bap-shopee-sua-design.md, Dũng chốt 2026-10-06).
// Mọi rào nằm Ở ĐÂY, không trong lời dặn Claude (Claude có thể đọc nhầm hoặc bị dụ):
//   1. người: tác giả tin yêu cầu (lệnh tự đọc từ Discord) ∈ NGUOI_SUA;  2. kênh: như tra đơn (kenh.mjs);
//   3. hai bước: deXuat TỰ ĐĂNG bản xem trước (mã, 30 phút) — Claude không viết được nội dung tin đó → thucHien chỉ khi
//      CHÍNH người đó Reply đúng "xác nhận" vào ĐÚNG tin xem trước; mã và tin xác nhận đều dùng 1 lần, chiếm mã nguyên tử;
//   4. đọc lại Shopee trước khi ghi, khác lúc xem trước → dừng;  5. nhật ký mọi lần ghi.
// Review độc lập 2026-10-06 (C1, I1–I6) — mỗi lỗi có test tái hiện trong sua.test.mjs.
import { randomInt } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync, appendFileSync, renameSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { duocTra } from './kenh.mjs'
import { docLich, ghiLich } from './ban-tin.mjs'

// Dũng xác nhận từng người 2026-10-06. Tài khoản "Bella Nguyen" (1088691654694817842) cố ý KHÔNG có.
export const NGUOI_SUA = new Map([
  ['1199368921485164674', 'Dũng'],
  ['1479777814046834750', 'Tuyết Trang'],
  ['1481522492966305882', 'Thanh Hiền'],
])
export const HAN_CHO_MS = 30 * 60e3
export const TUOI_YEU_CAU_MS = 10 * 60e3 // tin yêu cầu phải mới: không lấy tin cũ của người có quyền làm bình phong (I2)
const PHIEU_SONG_MS = 30 * 60e3            // phiếu vận đơn gửi được trong 30 phút, đúng kênh đã yêu cầu (I3)
const GOC = dirname(dirname(fileURLToPath(import.meta.url)))
export const MAC_DINH_SUA = { thuMucVanDon: join(GOC, 'shopee', 'van-don'), khoPath: join(GOC, 'shopee', '.cho-sua.json'), nhatKyPath: join(GOC, 'logs', 'shopee-sua.jsonl') }

const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const che = (e) => String(e?.message ?? e).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const thoiGianSnowflake = (id) => { try { return Number((BigInt(id) >> 22n) + 1420070400000n) } catch { return 0 } }
// Đúng "xác nhận" (± mã), không chữ nào khác — "đừng xác nhận", "xác nhận là … ?" không tính (I4).
const laXacNhan = (noi, ma) => new RegExp(`^xac nhan( ${ma.toLowerCase()})?$`).test(boDau(noi).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim())
const tien = (n) => (n == null ? '—' : `${Number(n).toLocaleString('vi-VN')}đ`)
const CHU_MA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const taoMa = () => Array.from({ length: 6 }, () => CHU_MA[randomInt(CHU_MA.length)]).join('')
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const so = (v, { min = 0, max = 1e10 } = {}) => Number.isInteger(v) && v >= min && v <= max
const MA_DON = /^[0-9A-Z]{6,32}$/

// "dd/mm/yyyy hh:mm" (giờ VN) → giây Unix. Không có giờ → 00:00.
export function thoiDiem(s) {
  const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?\s*$/.exec(String(s || ''))
  if (!m || +m[1] < 1 || +m[1] > 31 || +m[2] < 1 || +m[2] > 12 || +(m[4] || 0) > 23 || +(m[5] || 0) > 59) return null
  const t = Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0) - 7, +(m[5] || 0))
  if (new Date(t + 7 * 3600e3).getUTCDate() !== +m[1]) return null // 31/02 → không lăn sang tháng sau
  return Math.floor(t / 1000)
}
const gioVN = (sec) => new Date(sec * 1000).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

export function khoFile(p = MAC_DINH_SUA.khoPath) {
  return {
    doc: () => { try { return JSON.parse(readFileSync(p, 'utf8')) } catch { return {} } },
    ghi: (o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(`${p}.tmp`, JSON.stringify(o)); renameSync(`${p}.tmp`, p) },
  }
}
export const nhatKyFile = (p = MAC_DINH_SUA.nhatKyPath) => (e) => { mkdirSync(dirname(p), { recursive: true }); appendFileSync(p, JSON.stringify(e) + '\n') }

export function taoSua({ khach, discord, kho = khoFile(), nhatKy: nhatKyGoc = nhatKyFile(), now = () => Date.now(), kenhCha, thuMucVanDon = MAC_DINH_SUA.thuMucVanDon, duocKenh = null, lich = { doc: docLich, ghi: ghiLich } }) {
  const nhatKy = (e) => { try { nhatKyGoc(e) } catch {} } // ghi nhật ký lỗi không được biến lần ghi thành công thành "thất bại" (M7)
  const docOk = (ch) => (duocKenh ? duocKenh(ch) : duocTra(ch, kenhCha)) // chỉ lệnh ĐỌC; đường ghi giữ rào Discord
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

  const tenPl = (p, pl) => (pl.model_id ? `${p.ten} · ${pl.ten}` : p.ten)
  async function phanLoai(item_id, model_id) {
    const p = await khach.sanPham(item_id)
    if (!p) return { loi: `Không thấy sản phẩm ${item_id} trên shop GWT — dùng tim_san_pham để lấy đúng item_id.` }
    const coPl = p.phan_loai.some((x) => x.model_id)
    if (coPl && !model_id) return { loi: `"${p.ten}" có phân loại — chỉ rõ model_id:\n${p.phan_loai.map((x) => `• ${x.ten} (model_id ${x.model_id}) · giá ${tien(x.gia)} · tồn ${x.ton}`).join('\n')}` }
    const pl = p.phan_loai.find((x) => Number(x.model_id) === Number(model_id || 0))
    if (!pl) return { loi: `"${p.ten}" không có phân loại model_id ${model_id}.` }
    return { p, pl }
  }

  // ── Mỗi thao tác: kiểm + đọc hiện trạng (moc) + mô tả trước→sau; chay() ghi; moc() đọc lại để so trước khi ghi ──────
  const THAO_TAC = {
    async lich_ban_tin(t) { // Dũng 2026-10-10: đổi giờ đăng bản tin đơn #e-com qua Discord (ghi file lịch, không đụng Shopee)
      if (!Array.isArray(t.gio) || !t.gio.length || t.gio.some((h) => !Number.isInteger(h) || h < 0 || h > 23)) return { loi: 'gio phải là danh sách giờ 0–23 (vd [7,18]; mỗi tiếng = 0…23).' }
      const g = [...new Set(t.gio)].sort((a, b) => a - b)
      const ten = (ds) => (ds.length === 24 ? 'mỗi tiếng' : ds.map((h) => `${h}h`).join(', '))
      return { moc: ten(lich.doc()), mo_ta: `Lịch bản tin đơn Shopee #e-com: ${ten(lich.doc())} → ${ten(g)} (7h và 18h đăng bản đầy đủ; giờ khác chỉ đăng khi có đơn mới)`,
        canh_bao: [], chot: { loai: 'lich_ban_tin', gio: g }, docMoc: async () => ten(lich.doc()), chay: async () => { lich.ghi(g) } }
    },
    async gia(t) {
      if (!so(t.gia, { min: 1000, max: 1e9 })) return { loi: 'gia phải là số nguyên VND (≥ 1.000).' }
      const r = await phanLoai(t.item_id, t.model_id); if (r.loi) return r
      const lech = r.pl.gia ? Math.abs(t.gia - r.pl.gia) / r.pl.gia : 0
      return { moc: r.pl.gia, mo_ta: `Giá gốc "${tenPl(r.p, r.pl)}": ${tien(r.pl.gia)} → ${tien(t.gia)} (${r.pl.gia ? `${t.gia >= r.pl.gia ? '+' : '−'}${(lech * 100).toFixed(1)}%` : 'mới'})`,
        canh_bao: lech > 0.3 ? [`Giá lệch ${(lech * 100).toFixed(0)}% so với hiện tại — kiểm lại số 0`] : [],
        docMoc: async () => (await phanLoai(t.item_id, t.model_id)).pl?.gia,
        chay: () => khach.ghiGia(Number(t.item_id), [{ model_id: Number(t.model_id || 0), gia: t.gia }]) }
    },
    async ton(t) {
      if (!so(t.ton, { min: 0, max: 1e6 })) return { loi: 'ton phải là số nguyên ≥ 0.' }
      const r = await phanLoai(t.item_id, t.model_id); if (r.loi) return r
      return { moc: r.pl.ton, mo_ta: `Tồn kho "${tenPl(r.p, r.pl)}": ${r.pl.ton} → ${t.ton}`,
        canh_bao: t.ton === 0 ? ['Tồn về 0 — sản phẩm/phân loại sẽ hết hàng trên Shopee'] : [],
        docMoc: async () => (await phanLoai(t.item_id, t.model_id)).pl?.ton,
        chay: () => khach.ghiTon(Number(t.item_id), [{ model_id: Number(t.model_id || 0), ton: t.ton, ...(r.pl.kho ? { location_id: r.pl.kho } : {}) }]) }
    },
    async ten(t) {
      const moi = String(t.ten || '').trim()
      if (moi.length < 5 || moi.length > 180) return { loi: 'Tên mới phải dài 5–180 ký tự.' }
      const p = await khach.sanPham(t.item_id); if (!p) return { loi: `Không thấy sản phẩm ${t.item_id}.` }
      return { moc: p.ten, mo_ta: `Tên sản phẩm:\n  cũ: ${p.ten}\n  mới: ${moi}`, canh_bao: [],
        docMoc: async () => (await khach.sanPham(t.item_id))?.ten, chay: () => khach.ghiItem(Number(t.item_id), { item_name: moi }) }
    },
    async mo_ta(t) {
      const moi = String(t.mo_ta || '').trim()
      const p = await khach.sanPham(t.item_id); if (!p) return { loi: `Không thấy sản phẩm ${t.item_id}.` }
      if (!p.mo_ta.chiChu) return { loi: 'Mô tả sản phẩm này có ẢNH xen giữa chữ — Bắp không sửa (sửa là mất ảnh). Sửa trên Seller Center.' }
      if (moi.length < 20 || moi.length > 5000) return { loi: 'Mô tả mới phải dài 20–5000 ký tự.' }
      const truong = p.mo_ta.loai === 'extended'
        ? { description_type: 'extended', description_info: { extended_description: { field_list: [{ field_type: 'text', text: moi }] } } }
        : { description: moi }
      return { moc: p.mo_ta.chu, mo_ta: `Mô tả "${p.ten}" (${p.mo_ta.chu.length} → ${moi.length} ký tự). Đoạn đầu mới: "${moi.slice(0, 200)}${moi.length > 200 ? '…' : ''}"`,
        canh_bao: [], docMoc: async () => (await khach.sanPham(t.item_id))?.mo_ta?.chu, chay: () => khach.ghiItem(Number(t.item_id), truong) }
    },
    async an_hien(t) {
      const p = await khach.sanPham(t.item_id); if (!p) return { loi: `Không thấy sản phẩm ${t.item_id}.` }
      const an = !!t.an
      return { moc: p.trang_thai, mo_ta: `${an ? 'ẨN' : 'HIỆN'} sản phẩm "${p.ten}" (đang ${p.trang_thai === 'UNLIST' ? 'ẩn' : 'hiện'})`,
        canh_bao: an ? ['Ẩn = khách không thấy, không mua được sản phẩm này'] : [],
        docMoc: async () => (await khach.sanPham(t.item_id))?.trang_thai, chay: () => khach.ghiAnHien(Number(t.item_id), an) }
    },
    async giam_gia_tao(t) {
      const tu = thoiDiem(t.tu), den = thoiDiem(t.den), ten = String(t.ten || '').trim()
      if (!ten || ten.length > 150) return { loi: 'Cần tên chương trình (≤ 150 ký tự).' }
      if (!tu || !den) return { loi: 'tu / den phải dạng "dd/mm/yyyy hh:mm" (giờ VN).' }
      if (tu * 1000 <= now() + 60 * 60e3) return { loi: 'Giờ bắt đầu phải sau bây giờ ít nhất 1 tiếng (Shopee yêu cầu).' }
      if (den - tu < 3600) return { loi: 'Giờ kết thúc phải sau giờ bắt đầu ít nhất 1 tiếng.' }
      if (den - tu > 180 * 86400) return { loi: 'Chương trình giảm giá dài tối đa 180 ngày.' }
      const ds = await giaGiam(t.san_pham); if (ds.loi) return ds
      return { moc: null, mo_ta: `Tạo giảm giá "${ten}" · ${gioVN(tu)} → ${gioVN(den)}\n${ds.dong.join('\n')}`, canh_bao: ds.canh_bao,
        docMoc: async () => null,
        chay: async () => {
          const id = await khach.ghiTaoGiamGia({ ten, tu, den })
          try { await khach.ghiThemSpGiamGia(id, ds.ghi) } catch (e) {
            // Chương trình vừa tạo còn rỗng → xoá để không để lại rác; báo id dù xoá được hay không.
            let don = 'đã xoá chương trình rỗng'
            try { await khach.ghiXoaGiamGia(id) } catch { don = 'KHÔNG xoá được chương trình rỗng — xoá tay trên Seller Center' }
            throw new Error(`đã tạo chương trình discount_id ${id} nhưng thêm sản phẩm lỗi (${che(e)}); ${don}`)
          }
          return `discount_id ${id}` } }
    },
    async giam_gia_sua(t) {
      const g = await khach.giamGia(t.discount_id); if (!g) return { loi: `Không thấy chương trình giảm giá ${t.discount_id}.` }
      const ds = await giaGiam(t.san_pham); if (ds.loi) return ds
      const moc = (gg) => mocGiamGia(gg, t.san_pham)
      return { moc: moc(g), mo_ta: `Sửa giá giảm trong "${g.discount_name}":\n${ds.dong.join('\n')}`, canh_bao: ds.canh_bao,
        docMoc: async () => moc(await khach.giamGia(t.discount_id)), chay: () => khach.ghiSuaSpGiamGia(t.discount_id, ds.ghi) }
    },
    async giam_gia_bo_sp(t) {
      const g = await khach.giamGia(t.discount_id); if (!g) return { loi: `Không thấy chương trình giảm giá ${t.discount_id}.` }
      const p = await khach.sanPham(t.item_id)
      const moc = (gg) => mocGiamGia(gg, [t])
      return { moc: moc(g), mo_ta: `Bỏ "${p?.ten || t.item_id}"${t.model_id ? ` (model ${t.model_id})` : ''} khỏi giảm giá "${g.discount_name}"`, canh_bao: [],
        docMoc: async () => moc(await khach.giamGia(t.discount_id)), chay: () => khach.ghiBoSpGiamGia(t.discount_id, t.item_id, t.model_id) }
    },
    async giam_gia_ket_thuc(t) {
      const g = await khach.giamGia(t.discount_id); if (!g) return { loi: `Không thấy chương trình giảm giá ${t.discount_id}.` }
      const dangChay = g.status === 'ongoing'
      if (!dangChay && g.status !== 'upcoming') return { loi: `Chương trình "${g.discount_name}" đang ở trạng thái ${g.status} — không kết thúc được.` }
      return { moc: g.status, mo_ta: `${dangChay ? 'KẾT THÚC sớm' : 'XOÁ (chưa chạy)'} giảm giá "${g.discount_name}" (${(g.item_list || []).length} sản phẩm)`,
        canh_bao: dangChay ? ['Giá về giá gốc ngay khi kết thúc'] : [], docMoc: async () => (await khach.giamGia(t.discount_id))?.status,
        chay: () => (dangChay ? khach.ghiKetThucGiamGia(t.discount_id) : khach.ghiXoaGiamGia(t.discount_id)) }
    },
    async chuan_bi_don(t) {
      const sn = String(t.order_sn || '').trim().toUpperCase()
      if (!MA_DON.test(sn)) return { loi: 'Mã đơn không đúng dạng.' }
      const d = (await khach.orderDetails([sn]))[0]
      if (!d) return { loi: `Không thấy đơn ${sn}.` }
      if (d.order_status !== 'READY_TO_SHIP') return { loi: `Đơn ${sn} đang ở trạng thái ${d.order_status} — chỉ chuẩn bị được đơn "Chờ lấy hàng" (READY_TO_SHIP).` }
      const c = await cachGiao(sn, t); if (c.loi) return c
      return { moc: d.order_status, mo_ta: `Chuẩn bị đơn ${sn} · ${c.mo_ta}`, canh_bao: ['Chuẩn bị đơn KHÔNG lùi lại được — đơn vị vận chuyển sẽ tới lấy / chờ hàng ở bưu cục'],
        chot: { ...t, ...c.chot }, // lưu ĐÚNG địa chỉ/khung giờ/bưu cục đã hiện — lúc thực hiện không chọn lại (I6)
        docMoc: async () => (await khach.orderDetails([sn]))[0]?.order_status, chay: () => khach.ghiChuanBiDon(sn, c.ghi) }
    },
    async in_phieu(t) {
      const sn = String(t.order_sn || '').trim().toUpperCase()
      if (!MA_DON.test(sn)) return { loi: 'Mã đơn không đúng dạng.' }
      const d = (await khach.orderDetails([sn]))[0]
      if (!d) return { loi: `Không thấy đơn ${sn}.` }
      const vd = await khach.trackingNumber(sn, (d.package_list || [])[0]?.package_number)
      if (!vd) return { loi: `Đơn ${sn} chưa có mã vận đơn — chuẩn bị đơn trước rồi mới in phiếu.` }
      return { moc: vd, mo_ta: `In phiếu vận đơn đơn ${sn} (mã vận đơn ${vd}) và gửi PDF vào kênh này`,
        canh_bao: ['Phiếu có tên, SĐT, địa chỉ người nhận'],
        docMoc: async () => khach.trackingNumber(sn, (d.package_list || [])[0]?.package_number),
        chay: async (ctx) => {
          const pdf = await khach.phieuVanDon(sn, vd)
          mkdirSync(thuMucVanDon, { recursive: true })
          for (const f of readdirSync(thuMucVanDon)) { try { if (statSync(join(thuMucVanDon, f)).mtimeMs < now() - 86400e3) unlinkSync(join(thuMucVanDon, f)) } catch {} }
          const f = join(thuMucVanDon, `${sn}.pdf`)
          writeFileSync(f, pdf)
          writeFileSync(join(thuMucVanDon, `${sn}.json`), JSON.stringify({ chat_id: ctx.chat_id, het_han: now() + PHIEU_SONG_MS }))
          return `file ${f}`
        } }
    },
  }

  // Mốc so lại của giảm giá: CHỈ giá giảm hiện tại của các sản phẩm/phân loại đang sửa (không cả chương trình — tồn đổi liên tục).
  function mocGiamGia(g, dsSp) {
    const gia = (x) => { const it = (g?.item_list || []).find((i) => Number(i.item_id) === Number(x.item_id)); if (!it) return 'không có'
      if (x.model_id) return String((it.model_list || []).find((m) => Number(m.model_id) === Number(x.model_id))?.model_promotion_price ?? 'không có')
      return String(it.item_promotion_price ?? (it.model_list || []).map((m) => m.model_promotion_price).join(',')) }
    return (dsSp || []).map((x) => `${x.item_id}/${x.model_id || 0}=${gia(x)}`).join(';')
  }

  async function giaGiam(dsSp) {
    if (!Array.isArray(dsSp) || !dsSp.length || dsSp.length > 50) return { loi: 'san_pham phải có 1–50 dòng {item_id, model_id?, gia_giam}.' }
    const dong = [], ghi = [], canh_bao = []
    for (const x of dsSp) {
      if (!so(x.gia_giam, { min: 1000, max: 1e9 })) return { loi: 'gia_giam phải là số nguyên VND.' }
      const r = await phanLoai(x.item_id, x.model_id); if (r.loi) return r
      if (r.pl.gia && x.gia_giam >= r.pl.gia) return { loi: `Giá giảm ${tien(x.gia_giam)} của "${tenPl(r.p, r.pl)}" không thấp hơn giá gốc ${tien(r.pl.gia)}.` }
      const pt = r.pl.gia ? (1 - x.gia_giam / r.pl.gia) * 100 : 0
      if (pt > 50) canh_bao.push(`"${tenPl(r.p, r.pl)}" giảm ${pt.toFixed(0)}% — trên 50%`)
      dong.push(`• ${tenPl(r.p, r.pl)}: ${tien(r.pl.gia)} → ${tien(x.gia_giam)} (−${pt.toFixed(1)}%)`)
      ghi.push({ item_id: Number(x.item_id), model_id: Number(x.model_id || 0), gia_giam: x.gia_giam })
    }
    return { dong, ghi, canh_bao }
  }

  // Cách giao: theo đúng info_needed Shopee trả. Cần trường Bắp không tự điền được (tên người gửi…) → làm trên Seller Center.
  async function cachGiao(sn, t) {
    const chinhXac = !!t.da_chot // lúc thực hiện: chỉ nhận đúng tham số đã chốt ở bản xem trước, thiếu thì dừng (I6)
    const p = await khach.thongSoGiao(sn)
    const can = p.info_needed || {}
    if (t.cach === 'lay_tai_shop') {
      if (!p.pickup && !can.pickup) return { loi: 'Đơn này không cho chọn "lấy tại shop" — thử mang ra bưu cục.' }
      const ds = p.pickup?.address_list || []
      const dc = ds.find((a) => String(a.address_id) === String(t.address_id ?? '')) || (chinhXac ? null : ds.find((a) => (a.address_flag || []).includes('pickup_address')) || ds[0])
      if (!dc) return { loi: chinhXac ? 'Địa chỉ lấy hàng đã chọn không còn — đề xuất lại.' : 'Shopee không trả địa chỉ lấy hàng — làm trên Seller Center.' }
      const gio = (dc.time_slot_list || []).find((x) => String(x.pickup_time_id) === String(t.pickup_time_id ?? '')) || (chinhXac ? null : (dc.time_slot_list || [])[0])
      if (chinhXac && t.pickup_time_id && !gio) return { loi: 'Khung giờ lấy hàng đã chọn không còn — đề xuất lại để chọn khung mới.' }
      if ((can.pickup || []).includes('pickup_time_id') && !gio) return { loi: 'Không còn khung giờ lấy hàng — làm trên Seller Center.' }
      const thua = (can.pickup || []).filter((k) => !['address_id', 'pickup_time_id'].includes(k))
      if (thua.length) return { loi: `Shopee cần thêm ${thua.join(', ')} — làm trên Seller Center.` }
      return { mo_ta: `lấy tại shop (địa chỉ ${dc.address_id}${gio ? `, khung giờ ${gio.date ? gioVN(gio.date) : gio.pickup_time_id}` : ''})`,
        chot: { address_id: dc.address_id, ...(gio ? { pickup_time_id: gio.pickup_time_id } : {}), da_chot: true },
        ghi: { pickup: { address_id: dc.address_id, ...(gio ? { pickup_time_id: gio.pickup_time_id } : {}) } } }
    }
    if (t.cach === 'mang_ra_buu_cuc') {
      if (!p.dropoff && !can.dropoff) return { loi: 'Đơn này không cho chọn "mang ra bưu cục" — thử lấy tại shop.' }
      const thua = (can.dropoff || []).filter((k) => k !== 'branch_id')
      if (thua.length) return { loi: `Shopee cần thêm ${thua.join(', ')} — làm trên Seller Center.` }
      const cn = (can.dropoff || []).includes('branch_id') ? (p.dropoff?.branch_list || []).find((b) => String(b.branch_id) === String(t.branch_id ?? '')) || (chinhXac ? null : (p.dropoff?.branch_list || [])[0]) : null
      if ((can.dropoff || []).includes('branch_id') && !cn) return { loi: chinhXac ? 'Bưu cục đã chọn không còn — đề xuất lại.' : 'Shopee không trả bưu cục — làm trên Seller Center.' }
      return { mo_ta: `mang ra bưu cục${cn ? ` (${cn.address || cn.branch_id})` : ''}`, chot: { ...(cn ? { branch_id: cn.branch_id } : {}), da_chot: true },
        ghi: { dropoff: cn ? { branch_id: cn.branch_id } : {} } }
    }
    return { loi: 'cach phải là "lay_tai_shop" hoặc "mang_ra_buu_cuc".' }
  }

  // ── Bước 1: đề xuất — MCP TỰ ĐĂNG bản xem trước (C1: Claude không quyết được chữ trong tin mà người ta xác nhận) ─────
  async function deXuat({ chat_id, message_id, thao_tac }) {
    try {
      const ng = await nguoiYeuCau(chat_id, message_id); if (ng.loi) return chu(ng.loi, true)
      const f = THAO_TAC[thao_tac?.loai]
      if (!f) return chu(`thao_tac.loai phải là: ${Object.keys(THAO_TAC).join(', ')}.`, true)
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
    let k
    try {
      k = await THAO_TAC[cho.thao_tac.loai](cho.thao_tac)
      if (k.loi) { ghiNhat(`dừng: ${k.loi}`); return chu(`Không làm: ${k.loi}`, true) }
      if (cho.moc != null && (await k.docMoc()) !== cho.moc) {
        ghiNhat('dừng: Shopee đã thay đổi sau lúc xem trước')
        return chu('Giá trị trên Shopee đã thay đổi sau lúc xem trước (có người sửa ở nơi khác) — KHÔNG ghi đè. Đề xuất lại để xem số mới.', true)
      }
    } catch (e) { ghiNhat(`dừng: không đọc được Shopee (${che(e)})`); return chu(`Không đọc lại được Shopee (${che(e)}) — chưa ghi gì. Đề xuất lại sau.`, true) }
    try {
      const kq = await k.chay({ chat_id: cho.chat_id })
      ghiNhat('ok', kq ? { chi_tiet: String(kq) } : {})
      if (cho.thao_tac.loai === 'in_phieu') return chu(`Phiếu đã tạo. Gửi NGAY bằng reply với chat_id ${cho.chat_id} và files: ["${String(kq).replace(/^file /, '')}"] (gửi được trong 30 phút, chỉ ở kênh này).`)
      return chu(`Đã thực hiện trên Shopee ✅ ${cho.mo_ta}${kq ? ` (${kq})` : ''}`)
    } catch (e) {
      ghiNhat(`lỗi: ${che(e)}`)
      return chu(`Shopee báo lỗi khi ghi: ${che(e)}. Không khẳng định là chưa đổi — nếu lỗi là hết giờ chờ / mạng thì kiểm lại trên Seller Center (hoặc tim_san_pham) trước khi đề xuất lại.`, true)
    }
  }

  // ── Đọc (không cần quyền sửa, chỉ cần đúng kênh) ────────────────────────────────────────────────────────────────
  let _ds = null
  async function timSanPham({ chat_id, tu_khoa }) {
    if (!(await docOk(chat_id))) return chu('Chỉ xem sản phẩm Shopee ở #e-com, #ai hoặc #bắp-mkt.', true)
    try {
      if (!_ds || _ds.luc < now() - 5 * 60e3) _ds = { luc: now(), ds: await khach.danhSachSanPham() }
      const tk = boDau(tu_khoa).split(/\s+/).filter(Boolean)
      const hop = _ds.ds.filter((p) => { const h = boDau(`${p.ten} ${p.sku} ${p.phan_loai.map((x) => `${x.ten} ${x.sku}`).join(' ')}`); return tk.every((w) => h.includes(w)) })
      if (!hop.length) return chu(`Không thấy sản phẩm khớp "${tu_khoa}" (shop có ${_ds.ds.length} sản phẩm).`)
      return chu(hop.slice(0, 10).map((p) => `**${p.ten}** — item_id ${p.item_id}${p.trang_thai === 'UNLIST' ? ' (đang ẩn)' : ''}\n` +
        p.phan_loai.map((x) => `  • ${x.model_id ? `${x.ten} (model_id ${x.model_id})` : 'không phân loại'} · giá gốc ${tien(x.gia)}${x.gia_hien != null && x.gia_hien !== x.gia ? ` · đang bán ${tien(x.gia_hien)}` : ''} · tồn ${x.ton}`).join('\n')).join('\n'))
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  }
  async function xemGiamGia({ chat_id, discount_id }) {
    if (!(await docOk(chat_id))) return chu('Chỉ xem giảm giá Shopee ở #e-com, #ai hoặc #bắp-mkt.', true)
    try {
      if (discount_id) {
        const g = await khach.giamGia(discount_id); if (!g) return chu(`Không thấy chương trình ${discount_id}.`)
        return chu(`**${g.discount_name}** (id ${g.discount_id}, ${g.status}) ${g.start_time ? `${gioVN(g.start_time)} → ${gioVN(g.end_time)}` : ''}\n` +
          (g.item_list || []).map((i) => `• ${i.item_name || i.item_id}: ${(i.model_list || []).length ? i.model_list.map((m) => `${m.model_name || m.model_id} ${tien(m.model_promotion_price)}`).join(', ') : tien(i.item_promotion_price)}`).join('\n'))
      }
      const ds = [...await khach.dsGiamGia('ongoing'), ...await khach.dsGiamGia('upcoming')]
      if (!ds.length) return chu('Không có chương trình giảm giá đang chạy hay sắp chạy.')
      return chu(ds.map((g) => `• ${g.discount_name} — id ${g.discount_id} · ${g.status} · ${gioVN(g.start_time)} → ${gioVN(g.end_time)}`).join('\n'))
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  }
  async function xemCachGiao({ chat_id, order_sn }) {
    if (!(await docOk(chat_id))) return chu('Chỉ xem đơn Shopee ở #e-com, #ai hoặc #bắp-mkt.', true)
    const sn = String(order_sn || '').trim().toUpperCase()
    if (!MA_DON.test(sn)) return chu('Mã đơn không đúng dạng.', true)
    try {
      const p = await khach.thongSoGiao(sn)
      const dong = []
      if (p.pickup) dong.push(`Lấy tại shop (cach "lay_tai_shop"): ${(p.pickup.address_list || []).map((a) => `địa chỉ ${a.address_id} [${(a.address_flag || []).join(',')}] · khung giờ ${(a.time_slot_list || []).slice(0, 5).map((x) => `${x.pickup_time_id}=${x.date ? gioVN(x.date) : '?'}`).join(', ')}`).join(' | ')}`)
      if (p.dropoff) dong.push(`Mang ra bưu cục (cach "mang_ra_buu_cuc")${(p.dropoff.branch_list || []).length ? `: ${p.dropoff.branch_list.slice(0, 5).map((b) => `${b.branch_id} ${b.address || ''}`).join(' | ')}` : ''}`)
      return chu(dong.length ? `Đơn ${sn}:\n${dong.join('\n')}` : `Đơn ${sn}: Shopee không trả cách giao (đơn có thể chưa sẵn sàng hoặc đã chuẩn bị).`)
    } catch (e) { return chu(`Lỗi khi đọc Shopee: ${che(e)}`, true) }
  }

  return { deXuat, thucHien, timSanPham, xemGiamGia, xemCachGiao }
}

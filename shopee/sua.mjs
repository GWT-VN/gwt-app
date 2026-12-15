// Bắp SỬA shop Shopee: bảng thao tác ghi (đi qua luồng duyệt chung duyet.mjs — rào người/kênh/2 bước/nhật ký nằm ở đó)
// + lệnh ĐỌC sản phẩm / giảm giá / cách giao. Spec docs/superpowers/specs/2026-10-06-bap-shopee-sua-design.md.
import { mkdirSync, writeFileSync, readdirSync, statSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { duocTra } from './kenh.mjs'
import { taoDuyet, chu, che, boDau } from './duyet.mjs'
import { gioNgay } from './ban-tin-logic.mjs'
export { HAN_CHO_MS, TUOI_YEU_CAU_MS } from './duyet.mjs'

const PHIEU_SONG_MS = 30 * 60e3            // phiếu vận đơn gửi được trong 30 phút, đúng kênh đã yêu cầu (I3)
const THU_MUC_VAN_DON = join(dirname(fileURLToPath(import.meta.url)), 'van-don')
const tien = (n) => (n == null ? '—' : `${Number(n).toLocaleString('vi-VN')}đ`)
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
// Nhắc lúc bấm chuẩn bị (Dũng 2026-12-15): 30 ngày có 12 lần ĐVVC tới lấy không thành công vì shop hẹn lại — đơn bấm
// chuẩn bị khi hàng chưa đóng gói sẵn / lúc tối. Bấm xong là ĐVVC tới theo khung giờ; hụt lần lấy là dễ thành giao trễ.
export function nhacChuanBi({ cach, khung, hanS, nowMs }) {
  const han = hanS ? `Hạn giao Shopee ${gioNgay(hanS * 1000)} (còn ${Math.max(0, Math.round((hanS * 1000 - nowMs) / 3600e3))} giờ)` : ''
  return cach === 'mang_ra_buu_cuc'
    ? `Bấm xong phải mang hàng ra bưu cục trước hạn giao.${han ? ` ${han}.` : ''}`
    : `Chỉ xác nhận khi hàng ĐÃ đóng gói sẵn: ĐVVC tới lấy ${khung ? `khung ${khung}` : 'ở khung sớm nhất'}, hàng chưa sẵn thì shop phải hẹn lại → lấy không thành công, dễ thành giao trễ.${han ? ` ${han} — chưa sẵn hàng thì chưa cần bấm.` : ''}`
}
const gioVN = (sec) => new Date(sec * 1000).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

// them: thao tác của tính năng khác gộp vào luồng duyệt (test); router mcp.mjs tự gộp mọi tính năng.
export function taoSua({ khach, discord, kho, nhatKy, now = () => Date.now(), kenhCha, thuMucVanDon = THU_MUC_VAN_DON, duocKenh = null, them = {}, nguoi }) {
  const docOk = (ch) => (duocKenh ? duocKenh(ch) : duocTra(ch, kenhCha)) // chỉ lệnh ĐỌC; đường ghi giữ rào Discord
  const tenPl = (p, pl) => (pl.model_id ? `${p.ten} · ${pl.ten}` : p.ten)
  // Hàng loạt: SKU (= mã nội bộ GWT) thay tên Shopee dài ~150 ký tự, để 1 bản xem trước chứa được nhiều dòng (đo 2026-10-10).
  const tenNgan = (p, pl) => { const goc = pl.sku || p.sku || (p.ten.length > 45 ? `${p.ten.slice(0, 44)}…` : p.ten); return pl.model_id && !pl.sku ? `${goc} · ${pl.ten}` : goc }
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
      return { moc: d.order_status, mo_ta: `Chuẩn bị đơn ${sn} · ${c.mo_ta}`, canh_bao: ['Chuẩn bị đơn KHÔNG lùi lại được — đơn vị vận chuyển sẽ tới lấy / chờ hàng ở bưu cục',
        nhacChuanBi({ cach: t.cach, khung: c.khung, hanS: d.ship_by_date, nowMs: now() })],
        chot: { ...t, ...c.chot }, // lưu ĐÚNG địa chỉ/khung giờ/bưu cục đã hiện — lúc thực hiện không chọn lại (I6)
        docMoc: async () => (await khach.orderDetails([sn]))[0]?.order_status, chay: () => khach.ghiChuanBiDon(sn, c.ghi) }
    },
    async gia_loat(t) { return loat(t, 'gia') },
    async ton_loat(t) { return loat(t, 'ton') },
    async chuan_bi_loat(t) {
      const { cach } = t
      if (!['lay_tai_shop', 'mang_ra_buu_cuc'].includes(cach)) return { loi: 'cach phải là "lay_tai_shop" hoặc "mang_ra_buu_cuc".' }
      // Lúc thực hiện: chỉ đúng các đơn + tham số đã hiện ở xem trước (t.don do lần đề xuất chốt) — I6.
      let don = t.don
      if (!don) {
        if (!!t.tat_ca === Array.isArray(t.order_sns)) return { loi: 'Cần order_sns [mã đơn] HOẶC tat_ca: true (mọi đơn đang chờ lấy hàng).' }
        const sns = t.tat_ca ? (await khach.donGanDay(15)).filter((d) => d.order_status === 'READY_TO_SHIP').map((d) => d.order_sn) : t.order_sns.map((x) => String(x).trim().toUpperCase())
        if (!sns.length) return { loi: 'Không có đơn nào đang chờ lấy hàng.' }
        if (sns.length > 30 || new Set(sns).size !== sns.length || sns.some((sn) => !MA_DON.test(sn))) return { loi: 'Tối đa 30 đơn / lần, không trùng, đúng dạng mã đơn.' }
        don = sns.map((order_sn) => ({ order_sn }))
      }
      const dsDon = new Map((await khach.orderDetails(don.map((d) => d.order_sn))).map((d) => [d.order_sn, d]))
      const ok = [], bo = []
      for (const x of don) {
        const d = dsDon.get(x.order_sn)
        if (!d || d.order_status !== 'READY_TO_SHIP') { bo.push(`${x.order_sn} (${d ? d.order_status : 'không thấy'})`); continue }
        const c = await cachGiao(x.order_sn, { cach, ...x }); if (c.loi) { bo.push(`${x.order_sn} (${c.loi})`); continue }
        ok.push({ order_sn: x.order_sn, c })
      }
      if (!ok.length) return { loi: `Không đơn nào chuẩn bị được: ${bo.join('; ')}` }
      const moc = (m) => JSON.stringify(ok.map((x) => m.get(x.order_sn)?.order_status ?? null))
      return { moc: moc(dsDon), chot: { loai: 'chuan_bi_loat', cach, don: ok.map((x) => ({ order_sn: x.order_sn, ...x.c.chot })) },
        mo_ta: `Chuẩn bị ${ok.length} đơn · ${cach === 'lay_tai_shop' ? 'lấy tại shop' : 'mang ra bưu cục'}:\n${ok.map((x) => `• ${x.order_sn} · ${x.c.mo_ta}`).join('\n')}${bo.length ? `\nBỏ qua: ${bo.join('; ')}` : ''}`,
        canh_bao: ['Chuẩn bị đơn KHÔNG lùi được — đơn vị vận chuyển sẽ tới lấy / chờ hàng ở bưu cục',
          nhacChuanBi({ cach, khung: ok[0].c.khung, hanS: Math.min(...ok.map((x) => dsDon.get(x.order_sn)?.ship_by_date || Infinity)) || 0, nowMs: now() })
            .replace('Hạn giao Shopee', 'Hạn giao sớm nhất')],
        docMoc: async () => moc(new Map((await khach.orderDetails(ok.map((x) => x.order_sn))).map((d) => [d.order_sn, d]))),
        chay: () => tungCai(ok, (x) => khach.ghiChuanBiDon(x.order_sn, x.c.ghi), (x) => x.order_sn, 'đơn'), traLoi: (kq) => kq }
    },
    async in_phieu_loat(t) {
      let sns = t.order_sns
      if (t.tat_ca) sns = (await khach.donGanDay(3)).filter((d) => d.order_status === 'PROCESSED').map((d) => d.order_sn)
      if (!Array.isArray(sns) || !sns.length) return { loi: t.tat_ca ? 'Không có đơn nào đã chuẩn bị chờ lấy trong 3 ngày qua.' : 'Cần order_sns (1–10 mã đơn) hoặc tat_ca: true.' }
      sns = [...new Set(sns.map((x) => String(x).trim().toUpperCase()))]
      if (sns.length > 10 || sns.some((sn) => !MA_DON.test(sn))) return { loi: `Tối đa 10 đơn / lần (Discord gửi tối đa 10 file / tin)${t.tat_ca ? ` — đang có ${sns.length} đơn, nêu rõ order_sns từng đợt` : ''}.` }
      const dsDon = new Map((await khach.orderDetails(sns)).map((d) => [d.order_sn, d]))
      const ok = [], bo = []
      for (const sn of sns) {
        const d = dsDon.get(sn), vd = d ? await khach.trackingNumber(sn, (d.package_list || [])[0]?.package_number) : null
        if (vd) ok.push({ sn, vd, pk: (d.package_list || [])[0]?.package_number }); else bo.push(`${sn} (${d ? 'chưa có mã vận đơn — chuẩn bị đơn trước' : 'không thấy'})`)
      }
      if (!ok.length) return { loi: `Không đơn nào in được: ${bo.join('; ')}` }
      const moc = JSON.stringify(ok.map((x) => x.vd))
      return { moc, chot: { loai: 'in_phieu_loat', order_sns: ok.map((x) => x.sn) },
        mo_ta: `In phiếu vận đơn ${ok.length} đơn và gửi PDF vào kênh này: ${ok.map((x) => `${x.sn} (${x.vd})`).join(', ')}${bo.length ? `\nBỏ qua: ${bo.join('; ')}` : ''}`,
        canh_bao: ['Phiếu có tên, SĐT, địa chỉ người nhận'],
        docMoc: async () => JSON.stringify(await Promise.all(ok.map((x) => khach.trackingNumber(x.sn, x.pk)))),
        chay: async (ctx) => { const f = []; for (const x of ok) f.push(await ghiPhieu(x.sn, x.vd, ctx.chat_id)); return f.join('\n') },
        traLoi: (kq, cho) => `Phiếu đã tạo (${ok.length} file). Gửi NGAY bằng reply với chat_id ${cho.chat_id} và files: ${JSON.stringify(String(kq).split('\n'))} (gửi được trong 30 phút, chỉ ở kênh này).` }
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
        chay: async (ctx) => `file ${await ghiPhieu(sn, vd, ctx.chat_id)}`,
        traLoi: (kq, cho) => `Phiếu đã tạo. Gửi NGAY bằng reply với chat_id ${cho.chat_id} và files: ["${String(kq).replace(/^file /, '')}"] (gửi được trong 30 phút, chỉ ở kênh này).` }
    },
  }

  // PDF phiếu vận đơn + thẻ kênh/hạn để hook (hooks/chan-discord.mjs) chỉ cho gửi đúng kênh trong 30 phút (I3).
  async function ghiPhieu(sn, vd, chat_id) {
    const pdf = await khach.phieuVanDon(sn, vd)
    mkdirSync(thuMucVanDon, { recursive: true })
    for (const f of readdirSync(thuMucVanDon)) { try { if (statSync(join(thuMucVanDon, f)).mtimeMs < now() - 86400e3) unlinkSync(join(thuMucVanDon, f)) } catch {} }
    const f = join(thuMucVanDon, `${sn}.pdf`)
    writeFileSync(f, pdf)
    writeFileSync(join(thuMucVanDon, `${sn}.json`), JSON.stringify({ chat_id, het_han: now() + PHIEU_SONG_MS }))
    return f
  }

  // Làm lần lượt; lỗi 1 cái không chặn cái khác, báo rõ cái nào lỗi. Lỗi HẾT → ném (luồng duyệt báo lỗi Shopee).
  async function tungCai(ds, lam, ten, donVi) {
    const loi = []
    for (const x of ds) { try { await lam(x) } catch (e) { loi.push(`${ten(x)} (${che(e)})`) } }
    if (loi.length === ds.length) throw new Error(`cả ${ds.length} đều lỗi: ${loi.join('; ')}`)
    return `Xong ${ds.length - loi.length}/${ds.length} ${donVi}${loi.length ? `. LỖI (không chắc đã đổi — kiểm Seller Center): ${loi.join('; ')}` : ' ✅'}`
  }

  // Giá / tồn hàng loạt: dong [{item_id, model_id?, gia|ton}] (≤ 50) HOẶC (giá) item_ids + phan_tram (mọi phân loại, làm tròn nghìn).
  async function loat(t, truong) {
    const theoPt = truong === 'gia' && t.phan_tram != null
    if (theoPt === Array.isArray(t.dong)) return { loi: truong === 'gia' ? 'Cần dong [{item_id, model_id?, gia}] HOẶC item_ids + phan_tram — một trong hai.' : 'Cần dong [{item_id, model_id?, ton}].' }
    const ds = []
    if (theoPt) {
      if (!Number.isInteger(t.phan_tram) || !t.phan_tram || t.phan_tram < -50 || t.phan_tram > 100) return { loi: 'phan_tram: số nguyên từ -50 đến 100, khác 0.' }
      if (!Array.isArray(t.item_ids) || !t.item_ids.length || t.item_ids.length > 20) return { loi: 'item_ids: 1–20 sản phẩm.' }
      for (const id of t.item_ids) {
        const p = await khach.sanPham(id); if (!p) return { loi: `Không thấy sản phẩm ${id}.` }
        for (const pl of p.phan_loai) ds.push({ item_id: Number(id), model_id: Number(pl.model_id || 0), ten: tenNgan(p, pl), cu: pl.gia, moi: Math.round((pl.gia * (1 + t.phan_tram / 100)) / 1000) * 1000, kho: pl.kho })
      }
    } else {
      if (!t.dong.length || t.dong.length > 50) return { loi: 'dong: 1–50 dòng.' }
      for (const x of t.dong) {
        if (!so(x[truong], truong === 'gia' ? { min: 1000, max: 1e9 } : { min: 0, max: 1e6 })) return { loi: `${truong} phải là số nguyên ${truong === 'gia' ? 'VND (≥ 1.000)' : '≥ 0'}.` }
        const r = await phanLoai(x.item_id, x.model_id); if (r.loi) return r
        ds.push({ item_id: Number(x.item_id), model_id: Number(x.model_id || 0), ten: tenNgan(r.p, r.pl), cu: r.pl[truong], moi: x[truong], kho: r.pl.kho })
      }
    }
    if (new Set(ds.map((x) => `${x.item_id}/${x.model_id}`)).size !== ds.length) return { loi: 'Có dòng trùng sản phẩm/phân loại — gộp lại.' }
    const hien = truong === 'gia' ? tien : (n) => String(n)
    const lech = (x) => (truong === 'gia' && x.cu ? (x.moi - x.cu) / x.cu : 0)
    const mocCua = async () => { const m = []; for (const x of ds) m.push((await phanLoai(x.item_id, x.model_id || undefined)).pl?.[truong]); return JSON.stringify(m) }
    const nhom = [...new Set(ds.map((x) => x.item_id))].map((id) => ({ id, dong: ds.filter((x) => x.item_id === id) }))
    return { moc: JSON.stringify(ds.map((x) => x.cu)), chot: { loai: `${truong}_loat`, dong: ds.map((x) => ({ item_id: x.item_id, model_id: x.model_id, [truong]: x.moi })) },
      mo_ta: `${truong === 'gia' ? 'Giá gốc' : 'Tồn kho'} ${ds.length} dòng:\n${ds.map((x) => `• ${x.ten}: ${hien(x.cu)} → ${hien(x.moi)}${truong === 'gia' && x.cu ? ` (${x.moi >= x.cu ? '+' : '−'}${Math.abs(lech(x) * 100).toFixed(1)}%)` : ''}`).join('\n')}`,
      canh_bao: [...ds.filter((x) => Math.abs(lech(x)) > 0.3).map((x) => `${x.ten}: lệch ${(lech(x) * 100).toFixed(0)}% — kiểm lại số 0`), ...(truong === 'ton' && ds.some((x) => x.moi === 0) ? ['Có dòng tồn về 0 — sẽ hết hàng trên Shopee'] : [])],
      docMoc: mocCua,
      chay: () => tungCai(nhom, (g) => (truong === 'gia' ? khach.ghiGia(g.id, g.dong.map((x) => ({ model_id: x.model_id, gia: x.moi })))
        : khach.ghiTon(g.id, g.dong.map((x) => ({ model_id: x.model_id, ton: x.moi, ...(x.kho ? { location_id: x.kho } : {}) })))), (g) => `sản phẩm ${g.id}`, 'sản phẩm'),
      traLoi: (kq) => kq }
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
        khung: gio?.date ? gioVN(gio.date) : '',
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

  const { deXuat, thucHien } = taoDuyet({ discord, kenhCha, thaoTac: { ...THAO_TAC, ...them }, kho, nhatKy, now, nguoi })

  // ── Đọc (không cần quyền sửa, chỉ cần đúng kênh) ────────────────────────────────────────────────────────────────
  let _ds = null
  async function timSanPham({ chat_id, tu_khoa }) {
    if (!(await docOk(chat_id))) return chu('Chỉ xem sản phẩm Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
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
    if (!(await docOk(chat_id))) return chu('Chỉ xem giảm giá Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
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
    if (!(await docOk(chat_id))) return chu('Chỉ xem đơn Shopee ở #e-com, #ai-team hoặc #bắp-team.', true)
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

  return { deXuat, thucHien, timSanPham, xemGiamGia, xemCachGiao, thaoTac: THAO_TAC }
}

// Router mcp.mjs gọi: đăng ký lệnh ĐỌC, trả phần thao tác GHI để gộp vào de_xuat_sua_shop.
export function dangKy(s, { khach, discord, kenhCha, chatId, tuyChon }) {
  const sua = tuyChon.sua ?? taoSua({ khach, discord, kenhCha })
  const so = z.number().int()
  s.registerTool('tim_san_pham', { description: 'Tìm sản phẩm trên shop Shopee GWT theo tên/SKU: item_id, phân loại (model_id), giá gốc, giá đang bán, tồn. CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, tu_khoa: z.string().min(1).max(100) } }, (a) => sua.timSanPham(a))
  s.registerTool('xem_giam_gia', { description: 'Liệt kê chương trình giảm giá Shopee đang/sắp chạy, hoặc chi tiết 1 chương trình (discount_id). CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, discount_id: so.optional() } }, (a) => sua.xemGiamGia(a))
  s.registerTool('xem_cach_giao', { description: 'Xem cách giao Shopee cho phép với 1 đơn chờ lấy hàng (lấy tại shop: địa chỉ + khung giờ; mang ra bưu cục). CHỈ ĐỌC.',
    inputSchema: { chat_id: chatId, order_sn: z.string().max(40) } }, (a) => sua.xemCachGiao(a))
  return { thaoTac: sua.thaoTac ?? {},
    moTa: 'gia{item_id,model_id?,gia} · ton{item_id,model_id?,ton} · ten{item_id,ten} · mo_ta{item_id,mo_ta} · an_hien{item_id,an} · ' +
      'giam_gia_tao{ten,tu,den ("dd/mm/yyyy hh:mm"),san_pham[{item_id,model_id?,gia_giam}]} · giam_gia_sua{discount_id,san_pham[…]} · giam_gia_bo_sp{discount_id,item_id,model_id?} · ' +
      'giam_gia_ket_thuc{discount_id} · chuan_bi_don{order_sn,cach:"lay_tai_shop"|"mang_ra_buu_cuc",address_id?,pickup_time_id?,branch_id?} · in_phieu{order_sn} (phiếu vận đơn PDF) · ' +
      'HÀNG LOẠT: gia_loat{dong[{item_id,model_id?,gia}] | item_ids+phan_tram} · ton_loat{dong[{item_id,model_id?,ton}]} · chuan_bi_loat{order_sns[] | tat_ca:true, cach} · in_phieu_loat{order_sns[] (≤10) | tat_ca:true}',
    truong: { item_id: so.optional(), model_id: so.optional(), gia: so.optional(), ton: so.optional(), ten: z.string().max(200).optional(), mo_ta: z.string().max(6000).optional(),
      an: z.boolean().optional(), discount_id: so.optional(), tu: z.string().max(20).optional(), den: z.string().max(20).optional(),
      san_pham: z.array(z.object({ item_id: so, model_id: so.optional(), gia_giam: so })).max(50).optional(),
      order_sn: z.string().max(40).optional(), cach: z.enum(['lay_tai_shop', 'mang_ra_buu_cuc']).optional(),
      address_id: so.optional(), pickup_time_id: z.string().max(60).optional(), branch_id: so.optional(),
      dong: z.array(z.object({ item_id: so, model_id: so.optional(), gia: so.optional(), ton: so.optional() })).max(50).optional(),
      phan_tram: so.optional(), order_sns: z.array(z.string().max(40)).max(30).optional(), tat_ca: z.boolean().optional() } }
}

#!/usr/bin/env node
// Việc định kỳ Shopee của Bắp (Dũng chốt 2026-10-06; giai đoạn thử đăng vào #bắp-team):
//   node shopee/dinh-ky.mjs ton  [--dry]   cảnh báo tồn kho + sức khoẻ shop (chỉ cái mới) — launchd com.gwt.bap.ton, 8:00 mỗi ngày
//   node shopee/dinh-ky.mjs tuan [--dry]   báo cáo tuần trước + sức khoẻ shop + quảng cáo — launchd com.gwt.bap.tuan, 8:00 thứ Hai
//   node shopee/dinh-ky.mjs gia  [--dry]   giá Shopee 4 máy vào ngày sale (ngày thường không đăng; --dry bỏ qua kiểm ngày) — launchd com.gwt.bap.gia
// Lỗi → đăng ĐÚNG 1 dòng ⚠️ (không im lặng: không thấy tin phải biết là do lỗi hay do không có gì để báo).
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { lyDoVN, gon } from './bao-cao.mjs'
import { boDau } from './duyet.mjs'
import { docSucKhoe, vietSucKhoe, canhBaoMoi, chuThe } from './suc-khoe.mjs'
import { docQuangCao, vietQuangCao } from './quang-cao.mjs'

// Giai đoạn thử: #bắp-team. Chạy ổn rồi chuyển sang #e-com thì ĐỔI KENH_DICH và đặt TAI_CHINH_TUAN = false
// (#e-com nhiều người; số thực nhận/phí chỉ dành cho 3 người — xem danh sách người sửa trong quyen.mjs).
// 06/11/2026 Hiệp chốt: mọi bot chạy thật, đúng kênh → #e-com, ẩn số thực nhận/phí trong báo cáo tuần.
export const KENH_DICH = '1484059123959205948'
export const TAI_CHINH_TUAN = false
const NGAY_DU_BAN = 14   // tồn không đủ bán 14 ngày (theo tốc độ 30 ngày qua) → sắp hết
const TON_TOI_THIEU = 3  // hoặc tồn ≤ 3 → sắp hết (món bán chậm vẫn được nhắc trước khi về 0)
const DIR = dirname(fileURLToPath(import.meta.url))
const TRANG_THAI = join(DIR, '.dinh-ky.json')
const che = (s) => String(s?.message ?? s).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const tr = (n) => (Number(n || 0) / 1e6).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const gioVN = (ms) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })


// ── Tồn kho ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// ban30: { "item_id/model_id": số cái bán 30 ngày qua (không tính đơn huỷ) }. Sản phẩm đang ẨN thì bỏ qua.
export function chonTon(dsSp, ban30) {
  const out = []
  for (const p of dsSp) {
    if (p.trang_thai !== 'NORMAL') continue
    for (const x of p.phan_loai) {
      const key = `${p.item_id}/${x.model_id || 0}`, ban = ban30[key] || 0, ton = Number(x.ton) || 0
      const ngay = ban > 0 ? Math.floor(ton / (ban / 30)) : null
      const muc = ton === 0 ? 'het' : (ton <= TON_TOI_THIEU || (ngay != null && ngay < NGAY_DU_BAN)) ? 'sap' : null
      // Mã SKU (= mã nội bộ GWT) thay tên Shopee dài (Dũng 2026-10-06); thiếu SKU → tên gọn.
      if (muc) out.push({ key, ten: x.sku || p.sku || gon(x.ten ? `${p.ten} · ${x.ten}` : p.ten), muc, ton, ban30: ban, ngay })
    }
  }
  return out
}
// Chỉ đăng khi có món MỚI vào danh sách (so với lần báo trước) — tránh lặp lại mỗi sáng những món đã biết.
export function vietTon(ds, daBao, nowMs = Date.now()) {
  const moi = ds.filter((x) => !daBao.has(x.key)), cu = ds.filter((x) => daBao.has(x.key))
  // Bảng đều cột trong ``` (Dũng: dòng chữ dài "rất khó hiểu"): Mã SP · Tồn · Bán 30 ngày (· Đủ ~ngày cho món sắp hết).
  const w = Math.max(6, ...ds.map((x) => x.ten.length))
  const bang = (xs, coNgay) => ['```', `${'Mã SP'.padEnd(w)} ${'Tồn'.padStart(4)} ${'Bán 30n'.padStart(7)}${coNgay ? ` ${'Đủ ~ngày'.padStart(8)}` : ''}`,
    ...xs.map((x) => `${x.ten.padEnd(w)} ${String(x.ton).padStart(4)} ${String(x.ban30).padStart(7)}${coNgay ? ` ${x.ngay != null ? String(x.ngay).padStart(8) : '—'.padStart(8)}` : ''}`), '```']
  const het = moi.filter((x) => x.muc === 'het'), sap = moi.filter((x) => x.muc === 'sap')
  const text = [`📦 **Tồn kho Shopee GWT** · ${gioVN(nowMs)}`,
    het.length ? `⛔ **Hết hàng** — ${het.length} mã mới (sản phẩm đang hiện trên shop):` : '', ...(het.length ? bang(het, false) : []),
    sap.length ? `⚠️ **Sắp hết** — ${sap.length} mã mới (không đủ bán ${NGAY_DU_BAN} ngày hoặc còn ≤ ${TON_TOI_THIEU}):` : '', ...(sap.length ? bang(sap, true) : []),
    cu.length ? `… và ${cu.length} món đã báo trước vẫn hết/sắp hết: ${cu.map((x) => x.ten).join(', ').slice(0, 500)}` : '',
  ].filter(Boolean).join('\n')
  return { dang: moi.length > 0, text: text.slice(0, 1990), daBao: ds.map((x) => x.key) }
}

export async function chayTon({ khach, banTheoModel, dangTin, trangThai, nowMs, sucKhoe = null }) {
  try {
    const ds = chonTon(await khach.danhSachSanPham(), await banTheoModel())
    const v = vietTon(ds, new Set(trangThai.tonDaBao || []), nowMs)
    if (v.dang) await dangTin(v.text)
    let sk = trangThai.sucKhoe, dangSk = false
    if (sucKhoe) { // cùng lượt 8h: cảnh báo sức khoẻ shop khi có cái MỚI (suc-khoe.mjs). Lỗi riêng, không chặn tồn kho.
      try { const c = canhBaoMoi(await sucKhoe(), sk); if (c.tin) { await dangTin(c.tin); dangSk = true } sk = c.trangThai }
      catch (e) { await dangTin(`⚠️ Sức khoẻ shop Shopee ${gioVN(nowMs)} chưa đọc được: ${che(e)}`) }
    }
    return { ok: true, dang: v.dang || dangSk, trangThai: { ...trangThai, tonDaBao: v.daBao, ...(sk ? { sucKhoe: sk } : {}) } }
  } catch (e) {
    await dangTin(`⚠️ Cảnh báo tồn kho Shopee ${gioVN(nowMs)} chưa chạy được: ${che(e)}`)
    return { ok: false, trangThai }
  }
}

// ── Báo cáo tuần ────────────────────────────────────────────────────────────────────────────────────────────────────
// Tuần = thứ Hai 00:00 → thứ Hai sau 00:00 giờ VN. Chạy lúc nào trong tuần cũng lấy TUẦN TRƯỚC trọn vẹn.
export function tuanTruoc(nowMs) {
  const vn = new Date(nowMs + 7 * 3600e3)
  const thu = (vn.getUTCDay() + 6) % 7 // 0 = thứ Hai
  const dauTuanNay = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate() - thu) / 1000 - 7 * 3600
  const nhan = (tu) => { const a = new Date((tu + 7 * 3600) * 1000), b = new Date((tu + 7 * 3600 + 6 * 86400) * 1000)
    const f = (x) => `${String(x.getUTCDate()).padStart(2, '0')}/${String(x.getUTCMonth() + 1).padStart(2, '0')}`; return `${f(a)}–${f(b)}` }
  const nay = { tu: dauTuanNay - 7 * 86400, den: dauTuanNay }, truoc = { tu: dauTuanNay - 14 * 86400, den: dauTuanNay - 7 * 86400 }
  return { nay: { ...nay, nhan: nhan(nay.tu) }, truoc: { ...truoc, nhan: nhan(truoc.tu) } }
}
export function soKy(dsDon, tai, coTaiChinh) {
  const o = { don: 0, huy: 0, gia_tri: 0, thuc_nhan: 0, phi: 0, sp: new Map(), ly_do: new Map() }
  for (const d of dsDon) {
    o.don++
    if (d.tt === 'CANCELLED') { const l = lyDoVN(d.ly_do_huy); o.huy++; o.ly_do.set(l, (o.ly_do.get(l) || 0) + 1); continue }
    o.gia_tri += d.tong
    for (const x of d.sp) { const k = x.sku || gon(x.pl ? `${x.ten} · ${x.pl}` : x.ten); o.sp.set(k, (o.sp.get(k) || 0) + x.sl) }
    if (coTaiChinh && d.tt === 'COMPLETED' && tai[d.sn]) { o.thuc_nhan += tai[d.sn].thuc_nhan; o.phi += tai[d.sn].phi }
  }
  return o
}
export function vietTuan({ nay, truoc, nhan, coTaiChinh }) {
  const pt = (a, b) => (b ? `${a >= b ? '+' : '−'}${Math.round(Math.abs(a - b) / b * 100)}%` : '—')
  const hang = [['Chỉ số', 'Tuần này', 'Tuần trước', '±'], ['Đơn', nay.don, truoc.don, pt(nay.don, truoc.don)],
    ['Huỷ', `${nay.huy} (${nay.don ? Math.round(nay.huy / nay.don * 100) : 0}%)`, `${truoc.huy} (${truoc.don ? Math.round(truoc.huy / truoc.don * 100) : 0}%)`, ''],
    ['Giá trị (tr)', tr(nay.gia_tri), tr(truoc.gia_tri), pt(nay.gia_tri, truoc.gia_tri)],
    ...(coTaiChinh ? [['Thực nhận (tr)', tr(nay.thuc_nhan), tr(truoc.thuc_nhan), pt(nay.thuc_nhan, truoc.thuc_nhan)], ['Phí (tr)', tr(nay.phi), tr(truoc.phi), pt(nay.phi, truoc.phi)]] : [])]
  const rong = [14, 10, 11, 6]
  const bang = hang.map((h) => h.map((v, i) => (i === 0 ? String(v).padEnd(rong[i]) : String(v).padStart(rong[i]))).join(' '))
  const top = [...nay.sp].sort((a, b) => b[1] - a[1]).slice(0, 5), lyDo = [...nay.ly_do].sort((a, b) => b[1] - a[1]).slice(0, 3)
  const tomTat = `${nay.don} đơn, huỷ ${nay.huy}${nay.don ? ` (${Math.round(nay.huy / nay.don * 100)}%)` : ''}, giá trị ${tr(nay.gia_tri)}tr` +
    (truoc.don ? ` — tuần trước ${truoc.don} đơn, ${tr(truoc.gia_tri)}tr` : '')
  return [`📊 **Shopee GWT · Tuần ${nhan}**`, `**Tóm tắt:** ${tomTat}`, '```', ...bang, '```',
    top.length ? `🏆 Bán chạy (mã SP · số cái): ${top.map(([t, n]) => `${t} (${n})`).join(' · ')}` : '🏆 Tuần này chưa có đơn thành công',
    lyDo.length ? `❌ Lý do huỷ: ${lyDo.map(([t, n]) => `${t} (${n})`).join(' · ')}` : '',
    coTaiChinh ? '_Thực nhận/phí: chỉ đơn đã hoàn thành trong tuần — đơn đang giao chưa có số._' : '',
  ].filter(Boolean).join('\n').slice(0, 1990)
}
// them: các mục thêm sau báo cáo bán hàng (sức khoẻ shop, quảng cáo) — mỗi mục 1 tin, lỗi mục nào báo mục đó.
export async function chayTuan({ layKy, dangTin, nowMs, coTaiChinh, them = [] }) {
  const k = tuanTruoc(nowMs)
  try {
    const [a, b] = [await layKy(k.nay), await layKy(k.truoc)]
    await dangTin(vietTuan({ nay: soKy(a.dsDon, a.tai, coTaiChinh), truoc: soKy(b.dsDon, b.tai, coTaiChinh), nhan: k.nay.nhan, coTaiChinh }))
    for (const [ten, f] of them) { try { await dangTin((await f()).slice(0, 1990)) } catch (e) { await dangTin(`⚠️ ${ten} chưa đọc được: ${che(e)}`) } }
    return { ok: true }
  } catch (e) {
    await dangTin(`⚠️ Báo cáo tuần Shopee (${k.nay.nhan}) chưa chạy được: ${che(e)}`)
    return { ok: false }
  }
}

// ── Giá ngày sale (sổ yêu cầu tính năng 26/10) ─────────────────────────────────────────────────────────────────────
// CHỈ số đọc trực tiếp từ Shopee (bảng CTKM đã cũ). Chỉ shop GWT: giá Hannah Olala (live/affiliate) không đọc được qua API.
export const MAY_SALE = ['CTD50', 'CTS20', 'CTS10', 'GN610']
const tien = (n) => (n == null ? '—' : `${Number(n).toLocaleString('vi-VN')}đ`)
// Lịch sale shop GWT theo giờ VN: ngày đôi (10/10, 11/11…) + "ngày 15–25" = chỉ ngày 15 và ngày 25, không phải cả dải
// 15→25 (đã chốt 2026-10-27).
export function laNgaySale(nowMs) {
  const vn = new Date(nowMs + 7 * 3600e3), d = vn.getUTCDate()
  return d === vn.getUTCMonth() + 1 || d === 15 || d === 25
}
// Mỗi phân loại đang bán của một máy. Khớp SKU (mã nội bộ, vd CTS10NW) trước: tên lõi lọc cũng chứa "CTD50".
// Không SKU nào khớp mới xét tên. Bỏ sản phẩm ẩn và "[Quà tặng không bán]".
export function chonMay(dsSp, ma) {
  const ban = dsSp.filter((p) => p.trang_thai === 'NORMAL' && !/quà tặng/i.test(p.ten))
  const theoSku = ban.flatMap((p) => p.phan_loai.filter((x) => (x.sku || p.sku || '').toUpperCase().replace(/[^A-Z0-9]/g, '').startsWith(ma)).map((x) => [p, x]))
  const hop = theoSku.length ? theoSku : ban.filter((p) => boDau(p.ten).includes(boDau(ma))).flatMap((p) => p.phan_loai.map((x) => [p, x]))
  // Shopee không trả giá đang bán → coi như bán đúng giá gốc.
  return hop.map(([p, x]) => ({ nhan: x.sku || p.sku || gon(x.ten ? `${p.ten} · ${x.ten}` : p.ten), gia: x.gia, gia_hien: x.gia_hien ?? x.gia, ton: Number(x.ton) || 0 }))
}
// Mẫu "giá Shopee đọc trực tiếp" của CLAUDE.md; chương trình giảm giá ghi MỘT lần ở cuối.
export function vietGia(dsSp, giamGia, nowMs) {
  const khoi = MAY_SALE.map((ma) => {
    const ds = chonMay(dsSp, ma)
    if (!ds.length) return `**${ma} · Shopee**: không thấy sản phẩm đang bán khớp mã này`
    return [`**${ma} · Shopee** _(đọc trực tiếp từ Shopee)_`, ...ds.map((x) => `• ${ds.length > 1 ? `${x.nhan} · ` : ''}Giá gốc: ${tien(x.gia)} · ` +
      `Đang bán: **${tien(x.gia_hien)}**${x.gia_hien === x.gia ? ' (= giá gốc)' : ''} · Tồn: ${x.ton}`)].join('\n')
  })
  const ct = [...giamGia].sort((a, b) => a.start_time - b.start_time)
    .map((g) => `• ${g.discount_name} · ${g.status === 'ongoing' ? 'đang chạy' : 'sắp chạy'} · ${gioVN(g.start_time * 1000)} → ${gioVN(g.end_time * 1000)}`)
  return [`🏷️ **Giá Shopee shop GWT · ngày sale** · ${gioVN(nowMs)}`, ...khoi,
    ct.length ? ['**Chương trình giảm giá Shopee**', ...ct].join('\n') : '_Không có chương trình giảm giá đang chạy hay sắp chạy._'].join('\n\n').slice(0, 1990)
}
export async function chayGia({ khach, dangTin, nowMs, boQuaNgay = false }) {
  if (!boQuaNgay && !laNgaySale(nowMs)) return { ok: true, dang: false }
  try {
    const ds = await khach.danhSachSanPham()
    const giamGia = [...await khach.dsGiamGia('ongoing'), ...await khach.dsGiamGia('upcoming')]
    await dangTin(vietGia(ds, giamGia, nowMs))
    return { ok: true, dang: true }
  } catch (e) {
    await dangTin(`⚠️ Giá Shopee ngày sale ${gioVN(nowMs)} chưa đọc được: ${che(e)}`)
    return { ok: false }
  }
}

// ── Chạy thật ───────────────────────────────────────────────────────────────────────────────────────────────────────
function tokenDiscord() {
  const m = /^DISCORD_BOT_TOKEN=(.+)$/m.exec(readFileSync(join(homedir(), '.claude', 'channels', 'discord', '.env'), 'utf8'))
  if (!m) throw new Error('thiếu DISCORD_BOT_TOKEN')
  return m[1].trim()
}
// tin = chuỗi, hoặc { content?, embeds } (thẻ sức khoẻ shop).
async function dangDiscord(tin) {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`https://discord.com/api/v10/channels/${KENH_DICH}/messages`, { method: 'POST', signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bot ${tokenDiscord()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...(typeof tin === 'string' ? { content: tin } : tin), allowed_mentions: { parse: [] } }) })
    if (r.status === 429) { const d = await r.json().catch(() => ({})); await new Promise((ok) => setTimeout(ok, (d.retry_after ?? 1) * 1000 + 100)); continue }
    if (!r.ok) throw new Error(`Discord ${r.status} khi đăng`)
    return
  }
  throw new Error('Discord 429 quá 5 lần')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [viec] = process.argv.slice(2), thu = process.argv.includes('--dry')
  const { taoKhach } = await import('./api.mjs')
  const { taoBaoCao } = await import('./bao-cao.mjs')
  const khach = taoKhach()
  const bc = taoBaoCao({ khach, discord: { layTin: async () => null }, kenhCha: async () => null })
  const dangTin = thu ? async (t) => console.log(chuThe(t) + '\n---') : dangDiscord
  const nowMs = Date.now()
  if (viec === 'ton') {
    let trangThai = {}; try { trangThai = JSON.parse(readFileSync(TRANG_THAI, 'utf8')) } catch {}
    const banTheoModel = async () => {
      const { dsDon } = await bc.dongBoKhoang({ tu: Math.floor(nowMs / 1000) - 30 * 86400, den: Math.floor(nowMs / 1000) }, false)
      const ban = {}
      for (const d of dsDon) if (d.tt !== 'CANCELLED') for (const x of d.sp) { const k = `${x.item_id}/${x.model_id || 0}`; ban[k] = (ban[k] || 0) + x.sl }
      return ban
    }
    const r = await chayTon({ khach, banTheoModel, dangTin, trangThai, nowMs, sucKhoe: () => docSucKhoe(khach) })
    if (!thu && r.ok) { writeFileSync(`${TRANG_THAI}.tmp`, JSON.stringify(r.trangThai)); renameSync(`${TRANG_THAI}.tmp`, TRANG_THAI) }
    if (!r.dang && r.ok) console.log('không có món mới hết/sắp hết — không đăng')
    process.exit(r.ok ? 0 : 1)
  } else if (viec === 'tuan') {
    const r = await chayTuan({ layKy: (k) => bc.dongBoKhoang(k, TAI_CHINH_TUAN), dangTin, nowMs, coTaiChinh: TAI_CHINH_TUAN, them: [
      ['Sức khoẻ shop', async () => vietSucKhoe(await docSucKhoe(khach))],
      ['Quảng cáo tuần', async () => vietQuangCao(await docQuangCao(khach, { soNgay: 7, nowMs }))]] })
    process.exit(r.ok ? 0 : 1)
  } else if (viec === 'gia') {
    const r = await chayGia({ khach, dangTin, nowMs, boQuaNgay: thu })
    if (!r.dang && r.ok) console.log('không phải ngày sale — không đăng')
    process.exit(r.ok ? 0 : 1)
  } else { console.error('dùng: node shopee/dinh-ky.mjs ton|tuan|gia [--dry]'); process.exit(2) }
}

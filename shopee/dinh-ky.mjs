#!/usr/bin/env node
// Việc định kỳ Shopee của Bắp (Dũng chốt 2026-10-06; giai đoạn thử đăng vào #bắp-mkt):
//   node shopee/dinh-ky.mjs ton  [--dry]   cảnh báo tồn kho — launchd com.gwt.bap.ton, 8:00 mỗi ngày
//   node shopee/dinh-ky.mjs tuan [--dry]   báo cáo tuần trước — launchd com.gwt.bap.tuan, 8:00 thứ Hai
// Lỗi → đăng ĐÚNG 1 dòng ⚠️ (không im lặng: không thấy tin phải biết là do lỗi hay do không có gì để báo).
import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Giai đoạn thử: #bắp-mkt. Chạy ổn rồi chuyển sang #e-com thì ĐỔI KENH_DICH và đặt TAI_CHINH_TUAN = false
// (#e-com nhiều người; số thực nhận/phí chỉ dành cho 3 người — xem NGUOI_SUA trong sua.mjs).
export const KENH_DICH = '1556863437219430491'
export const TAI_CHINH_TUAN = true
const NGAY_DU_BAN = 14   // tồn không đủ bán 14 ngày (theo tốc độ 30 ngày qua) → sắp hết
const TON_TOI_THIEU = 3  // hoặc tồn ≤ 3 → sắp hết (món bán chậm vẫn được nhắc trước khi về 0)
const DIR = dirname(fileURLToPath(import.meta.url))
const TRANG_THAI = join(DIR, '.dinh-ky.json')
const che = (s) => String(s?.message ?? s).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
const tr = (n) => (Number(n || 0) / 1e6).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const gioVN = (ms) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

// Tên Shopee nhồi từ khoá (> 100 ký tự) → cắt gọn để tin đọc được; phân loại giữ nguyên.
const gon = (t) => { const s = String(t || '').trim(); return s.length > 60 ? `${s.slice(0, 60).trimEnd()}…` : s }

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
      if (muc) out.push({ key, ten: x.ten ? `${gon(p.ten)} · ${x.ten}` : gon(p.ten), muc, ton, ban30: ban, ngay })
    }
  }
  return out
}
// Chỉ đăng khi có món MỚI vào danh sách (so với lần báo trước) — tránh lặp lại mỗi sáng những món đã biết.
export function vietTon(ds, daBao, nowMs = Date.now()) {
  const moi = ds.filter((x) => !daBao.has(x.key)), cu = ds.filter((x) => daBao.has(x.key))
  const dong = (x) => `• ${x.ten} — còn **${x.ton}**${x.ban30 ? ` · bán 30 ngày: ${x.ban30}${x.ngay != null && x.ton ? ` · đủ ~${x.ngay} ngày` : ''}` : ' · 30 ngày chưa bán'}`
  const het = moi.filter((x) => x.muc === 'het'), sap = moi.filter((x) => x.muc === 'sap')
  const text = [`📦 **Tồn kho Shopee GWT** (${gioVN(nowMs)})`,
    het.length ? `⛔ **Hết hàng** (mới):\n${het.map(dong).join('\n')}` : '',
    sap.length ? `⚠️ **Sắp hết** (mới, không đủ bán ${NGAY_DU_BAN} ngày hoặc còn ≤ ${TON_TOI_THIEU}):\n${sap.map(dong).join('\n')}` : '',
    cu.length ? `… và ${cu.length} món đã báo trước vẫn hết/sắp hết: ${cu.map((x) => x.ten).join('; ').slice(0, 600)}` : '',
  ].filter(Boolean).join('\n')
  return { dang: moi.length > 0, text: text.slice(0, 1990), daBao: ds.map((x) => x.key) }
}

export async function chayTon({ khach, banTheoModel, dangTin, trangThai, nowMs }) {
  try {
    const ds = chonTon(await khach.danhSachSanPham(), await banTheoModel())
    const v = vietTon(ds, new Set(trangThai.tonDaBao || []), nowMs)
    if (v.dang) await dangTin(v.text)
    return { ok: true, dang: v.dang, trangThai: { ...trangThai, tonDaBao: v.daBao } }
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
    if (d.tt === 'CANCELLED') { o.huy++; o.ly_do.set(d.ly_do_huy || '(không rõ)', (o.ly_do.get(d.ly_do_huy || '(không rõ)') || 0) + 1); continue }
    o.gia_tri += d.tong
    for (const x of d.sp) { const k = x.pl ? `${x.ten} · ${x.pl}` : x.ten; o.sp.set(k, (o.sp.get(k) || 0) + x.sl) }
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
  return [`📊 **Shopee GWT · Tuần ${nhan}** (so với tuần trước)`, '```', ...bang, '```',
    top.length ? `🏆 Bán chạy: ${top.map(([t, n]) => `${t.slice(0, 60)} (${n})`).join(' · ')}` : '🏆 Tuần này chưa có đơn thành công',
    lyDo.length ? `❌ Lý do huỷ: ${lyDo.map(([t, n]) => `${t} (${n})`).join(' · ')}` : '',
    coTaiChinh ? '_Thực nhận/phí: chỉ đơn đã hoàn thành trong tuần — đơn đang giao chưa có số._' : '',
  ].filter(Boolean).join('\n').slice(0, 1990)
}
export async function chayTuan({ layKy, dangTin, nowMs, coTaiChinh }) {
  const k = tuanTruoc(nowMs)
  try {
    const [a, b] = [await layKy(k.nay), await layKy(k.truoc)]
    await dangTin(vietTuan({ nay: soKy(a.dsDon, a.tai, coTaiChinh), truoc: soKy(b.dsDon, b.tai, coTaiChinh), nhan: k.nay.nhan, coTaiChinh }))
    return { ok: true }
  } catch (e) {
    await dangTin(`⚠️ Báo cáo tuần Shopee (${k.nay.nhan}) chưa chạy được: ${che(e)}`)
    return { ok: false }
  }
}

// ── Chạy thật ───────────────────────────────────────────────────────────────────────────────────────────────────────
function tokenDiscord() {
  const m = /^DISCORD_BOT_TOKEN=(.+)$/m.exec(readFileSync(join(homedir(), '.claude', 'channels', 'discord', '.env'), 'utf8'))
  if (!m) throw new Error('thiếu DISCORD_BOT_TOKEN')
  return m[1].trim()
}
async function dangDiscord(text) {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`https://discord.com/api/v10/channels/${KENH_DICH}/messages`, { method: 'POST', signal: AbortSignal.timeout(15_000),
      headers: { Authorization: `Bot ${tokenDiscord()}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text, allowed_mentions: { parse: [] } }) })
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
  const dangTin = thu ? async (t) => console.log(t + '\n---') : dangDiscord
  const nowMs = Date.now()
  if (viec === 'ton') {
    let trangThai = {}; try { trangThai = JSON.parse(readFileSync(TRANG_THAI, 'utf8')) } catch {}
    const banTheoModel = async () => {
      const { dsDon } = await bc.dongBoKhoang({ tu: Math.floor(nowMs / 1000) - 30 * 86400, den: Math.floor(nowMs / 1000) }, false)
      const ban = {}
      for (const d of dsDon) if (d.tt !== 'CANCELLED') for (const x of d.sp) { const k = `${x.item_id}/${x.model_id || 0}`; ban[k] = (ban[k] || 0) + x.sl }
      return ban
    }
    const r = await chayTon({ khach, banTheoModel, dangTin, trangThai, nowMs })
    if (!thu && r.ok) { writeFileSync(`${TRANG_THAI}.tmp`, JSON.stringify(r.trangThai)); renameSync(`${TRANG_THAI}.tmp`, TRANG_THAI) }
    if (!r.dang && r.ok) console.log('không có món mới hết/sắp hết — không đăng')
    process.exit(r.ok ? 0 : 1)
  } else if (viec === 'tuan') {
    const r = await chayTuan({ layKy: (k) => bc.dongBoKhoang(k, TAI_CHINH_TUAN), dangTin, nowMs, coTaiChinh: TAI_CHINH_TUAN })
    process.exit(r.ok ? 0 : 1)
  } else { console.error('dùng: node shopee/dinh-ky.mjs ton|tuan [--dry]'); process.exit(2) }
}

// Bot đọc kênh kho Nguyễn Xiển → sổ kho v2 (wh_master, DB GWT-Masterdata) + bảng theo dõi. Anh Dũng chốt 03/11/2026:
// không gọi Bắp; 2 anh kỹ thuật nhắn "<ngày> kho xuất/nhập" + "tên : SL lý do". Spec: docs/kho-nx-doc-tin.md.
//   node admin/kho/nx-chay.mjs xem-truoc [--tu YYYY-MM-DD]   CHỈ ĐỌC: ghi tab "Xem trước bot" trên Sheet, không ghi sổ, không thả biểu tượng
//   node admin/kho/nx-chay.mjs dong-bo-sheet                  ghi các tab sổ từ DB; áp ô "Mã duyệt" / "SL đếm" người dùng đã gõ
// (chế độ ghi thật `chay` bật sau khi anh Dũng duyệt bản xem trước.)
// Khoá: Discord = token Bắp (~/.claude/channels/discord/.env); Supabase = ~/Bots/.secrets/admin.env; Google = OAuth admin/bo-may.
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tachTin, chuanTen } from '../../shopee/kho-nx-doc.mjs'
import { dungDongSo } from './nx-so.mjs'
import { dongBoSheet } from './nx-sheet.mjs'

export const KENH_NX = '1484056527173062737'
export const GUILD = '1484009253831315456'
export const KY_THUAT = new Set(['592039352138203139', '1484044185479811234'])   // Ngọc Bình, DPLinh — chỉ đọc tin của 2 anh
export const SHEET_NX = '1etncdbnKDQg2jIsJjc556pvT1HI0HTrKnMbNDeRr4d0'
const TAB_TEN_GOI = 'Ghép tên gọi', TAB_XEM = 'Xem trước bot'
const BO_QUA = 'BỎ QUA'

const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})

// ---------------------------------------------------------------- Discord (chỉ đọc ở xem-truoc)
const snowflakeTu = (ms) => ((BigInt(ms) - 1420070400000n) << 22n).toString()
export async function docKenh(token, { tuMs }) {
  const ra = []
  let sau = snowflakeTu(tuMs)
  for (let vong = 0; vong < 50; vong++) {
    const r = await fetch(`https://discord.com/api/v10/channels/${KENH_NX}/messages?limit=100&after=${sau}`, { headers: { Authorization: `Bot ${token}` } })
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 2000)); continue }
    if (!r.ok) throw new Error(`Discord ${r.status}`)
    const trang = await r.json()
    if (!trang.length) break
    trang.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1))
    ra.push(...trang); sau = trang.at(-1).id
    if (trang.length < 100) break
  }
  return ra.map((m) => ({ id: m.id, luc: m.timestamp, sua: m.edited_timestamp, ai: m.author?.global_name || m.author?.username, ai_id: m.author?.id,
    bot: !!m.author?.bot, noi_dung: m.content ?? '', link: `https://discord.com/channels/${GUILD}/${KENH_NX}/${m.id}` }))
}

// ---------------------------------------------------------------- Supabase (REST, service_role — chỉ GET + rpc đọc ở xem-truoc)
function sb() {
  const e = env(join(homedir(), 'Bots', '.secrets', 'admin.env'))
  if (!e.SUPABASE_URL?.includes('qynpywysgltspmgnhhga') || !e.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Thiếu SUPABASE_URL/KEY (Masterdata) trong admin.env')
  const h = { apikey: e.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${e.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
  const goi = async (path, init = {}) => {
    const r = await fetch(`${e.SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...h, ...(init.headers ?? {}) } })
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`)
    return r.status === 204 ? null : r.json()
  }
  return {
    tinDaGhi: async () => goi(`wh_master?select=discord_msg_id,source_ts&warehouse=eq.NX&discord_msg_id=not.is.null&order=source_ts.desc&limit=5000`),
    tenGoiDb: async () => goi('wh_alias?select=raw_norm,internal_code'),
    tenMa: async () => goi(`catalog_item?select=${encodeURIComponent('"Mã nội bộ","Tên ngắn gọn (đề xuất)"')}`),
    goiY: async (ten) => goi('rpc/search_catalog', { method: 'POST', body: JSON.stringify({ query: ten, limit_n: 5 }) }),
    // ---- cho các tab sổ trên Sheet (admin/kho/nx-sheet.mjs)
    tonNX: async () => goi('v_wh_stock_nguyen_xien?select=*'),
    nhatKyNX: async () => goi('v_wh_log?select=*&warehouse=eq.NX&order=ngay.desc,created_at.desc&limit=5000'),
    choDuyetNX: async () => goi('v_wh_pending?select=*&warehouse=eq.NX&order=ngay.asc,id.asc'),
    baoCao: async (thang) => goi('rpc/v_wh_bao_cao_thang', { method: 'POST', body: JSON.stringify({ p_warehouse: 'NX', p_thang: thang }) }),
    danhMuc: async () => goi(`catalog_item?select=${encodeURIComponent('"Mã nội bộ","Tên ngắn gọn (đề xuất)","Danh mục cấp 2"')}`),
    // Ghi — CHỈ khi người dùng gõ ô "Mã duyệt" / "SL đếm" trên Sheet.
    duyet: async (id, ma, rawNorm) => goi('rpc/approve_wh_movement', { method: 'POST', body: JSON.stringify({ p_id: id, p_internal_code: ma, p_make_alias: !!rawNorm, p_raw_norm: rawNorm || null, p_reviewer: 'sheet' }) }),
    boQua: async (id) => goi('rpc/reject_wh_movement', { method: 'POST', body: JSON.stringify({ p_id: id, p_note: 'BỎ QUA (không phải hàng kho) — duyệt trên Sheet', p_reviewer: 'sheet' }) }),
    kiemKe: async (items, nguoi) => goi('rpc/apply_kiemke', { method: 'POST', body: JSON.stringify({ p_warehouse: 'NX', p_items: items, p_nguon: 'sheet', p_nguoi: nguoi }) }),
  }
}

// ---------------------------------------------------------------- Google Sheets
async function sheets() {
  const admin = dirname(dirname(fileURLToPath(import.meta.url)))
  for (const [k, f] of [['GOOGLE_OAUTH_CREDENTIALS_JSON', 'credentials.json'], ['GOOGLE_OAUTH_TOKEN_JSON', 'token.json']]) {
    const p = join(admin, 'bo-may', f); if (!process.env[k] && existsSync(p)) process.env[k] = readFileSync(p, 'utf8')
  }
  const { google } = await import('googleapis')
  const { getAuthClient } = await import('../bo-may/lib/google-auth.mjs')
  return google.sheets({ version: 'v4', auth: getAuthClient() })
}

/** Tab "Ghép tên gọi": cột "Mã đúng" (người soát) thắng; tamDung=true thì dùng tạm "Mã đề xuất" mức "chắc" cho bản xem trước. */
export function docTenGoi(values, { tamDung = false } = {}) {
  const [dau, ...dong] = values
  const c = (ten) => dau.findIndex((x) => String(x).trim().startsWith(ten))
  const iTen = c('Tên ghi trong tin'), iDung = c('Mã đúng'), iDx = c('Mã đề xuất'), iMuc = c('Mức')
  const ma = new Map(), boQua = new Set()
  for (const r of dong) {
    const k = chuanTen(r[iTen]); if (!k) continue
    const dung = String(r[iDung] ?? '').trim(), dx = String(r[iDx] ?? '').trim(), muc = String(r[iMuc] ?? '')
    const chon = dung || (tamDung && muc === 'chắc' ? dx : '')
    if (!chon) continue
    if (chon.toUpperCase().startsWith(BO_QUA)) boQua.add(k)
    else ma.set(k, { ma: chon.split(/\s+[—-]\s+/)[0].trim(), nguon: dung ? 'đã soát' : 'tạm (gợi ý chắc)' })
  }
  return { ma, boQua }
}

async function xemTruoc({ tu }) {
  const token = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
  if (!token) throw new Error('Thiếu token Discord của Bắp')
  const db = sb(), api = await sheets()
  const [daGhi, aliasDb, catalog, tenGoiTab] = await Promise.all([db.tinDaGhi(), db.tenGoiDb(), db.tenMa(),
    api.spreadsheets.values.get({ spreadsheetId: SHEET_NX, range: `'${TAB_TEN_GOI}'!A1:J` }).then((r) => r.data.values ?? [])])
  const tenMa = new Map(catalog.map((c) => [c['Mã nội bộ'], c['Tên ngắn gọn (đề xuất)']]))
  const daGhiId = new Set(daGhi.map((x) => x.discord_msg_id))
  const tuMs = tu ? Date.parse(`${tu}T00:00:00+07:00`) : Date.parse(daGhi[0]?.source_ts ?? '2026-08-05T00:00:00Z') + 1000
  const tg = docTenGoi(tenGoiTab, { tamDung: true })
  const tenGoi = new Map([...aliasDb.map((a) => [a.raw_norm, { ma: a.internal_code, ten: tenMa.get(a.internal_code), nguon: 'đã học (wh_alias)' }]),
    ...[...tg.ma].filter(([, v]) => tenMa.has(v.ma)).map(([k, v]) => [k, { ...v, ten: tenMa.get(v.ma) }])])

  const tin = (await docKenh(token, { tuMs })).filter((m) => !m.bot && KY_THUAT.has(m.ai_id) && !daGhiId.has(m.id))
  const goiYCache = new Map(), out = []
  let soPhieu = 0, soDong = 0, tuVao = 0, choDuyet = 0, loi = 0
  for (const m of tin) {
    const tach = tachTin(m.noi_dung, { thoiDiemGui: m.luc })
    if (!tach.la_phieu) continue
    for (const d of tach.doan) for (const h of d.hang) {
      const k = chuanTen(h.ten)
      if (!tenGoi.has(k) && !tg.boQua.has(k) && !goiYCache.has(k)) goiYCache.set(k, await db.goiY(h.ten).catch(() => []))
    }
    const r = dungDongSo(m, tach, { tenGoi, boQua: tg.boQua, goiY: goiYCache })
    soPhieu++
    const ngayNhan = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' }).format(new Date(m.luc))
    for (const d of r.dong) {
      soDong++; d.review_status === 'approved' ? tuVao++ : choDuyet++
      const nguon = d.review_status === 'approved' ? tenGoi.get(chuanTen(d.raw_name))?.nguon : null
      out.push([ngayNhan, m.ai, d.ngay.split('-').reverse().join('/'), d.loai, d.raw_name, d.qty, d.purpose ?? '', d.note ?? '',
        d.internal_code ?? (d.suggest_code ? `(gợi ý) ${d.suggest_code}` : ''), d.internal_code ? (tenMa.get(d.internal_code) ?? '') : (d.suggest_name ?? ''),
        d.review_status === 'approved' ? `✅ tự vào sổ — tên ${nguon}` : '⏳ chờ ghép mã', r.bieu_tuong, m.link])
    }
    for (const t of r.bo_qua) out.push([ngayNhan, m.ai, '', '', t, '', '', '', '', '', '— bỏ qua (không phải hàng kho)', r.bieu_tuong, m.link])
    for (const l of r.loi) { loi++; out.push([ngayNhan, m.ai, '', '', l.dong, '', '', '', '', '', `❌ ${l.ly_do} — nhắc anh em sửa tin`, r.bieu_tuong, m.link]) }
  }
  const tom = `Bản XEM TRƯỚC (chưa ghi sổ, chưa thả biểu tượng) — tin từ ${new Date(tuMs).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} · ` +
    `${soPhieu} tin kho · ${soDong} dòng: ${tuVao} tự vào sổ, ${choDuyet} chờ ghép mã · ${loi} dòng không đọc được. Lập ${new Date().toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.`
  const dau = ['Nhắn lúc', 'Người nhắn', 'Ngày nghiệp vụ', 'Nhập/Xuất', 'Tên ghi trong tin', 'SL', 'Lý do / cho ai', 'Ghi chú', 'Mã', 'Tên mã', 'Bot sẽ làm', 'Biểu tượng', 'Link tin']
  const meta = (await api.spreadsheets.get({ spreadsheetId: SHEET_NX, fields: 'sheets(properties(sheetId,title))' })).data.sheets.map((s) => s.properties)
  let tab = meta.find((p) => p.title === TAB_XEM)
  if (!tab) {
    const r = await api.spreadsheets.batchUpdate({ spreadsheetId: SHEET_NX, requestBody: { requests: [{ addSheet: { properties: { title: TAB_XEM, index: 1,
      tabColor: { red: 0.4, green: 0.4, blue: 0.4 }, gridProperties: { frozenRowCount: 2 } } } }] } })
    tab = r.data.replies[0].addSheet.properties
  }
  await api.spreadsheets.values.clear({ spreadsheetId: SHEET_NX, range: `'${TAB_XEM}'!A1:M` })
  await api.spreadsheets.values.update({ spreadsheetId: SHEET_NX, range: `'${TAB_XEM}'!A1`, valueInputOption: 'RAW', requestBody: { values: [[tom], dau, ...out] } })
  const W = [110, 100, 90, 70, 200, 45, 170, 170, 140, 200, 230, 60, 90]
  await api.spreadsheets.batchUpdate({ spreadsheetId: SHEET_NX, requestBody: { requests: [
    { repeatCell: { range: { sheetId: tab.sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true, foregroundColor: { red: 0.6, green: 0.2, blue: 0 } } } }, fields: 'userEnteredFormat.textFormat' } },
    { repeatCell: { range: { sheetId: tab.sheetId, startRowIndex: 1, endRowIndex: 2 }, cell: { userEnteredFormat: { backgroundColor: { red: 0.35, green: 0.35, blue: 0.35 }, textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } } } }, fields: 'userEnteredFormat(backgroundColor,textFormat)' } },
    ...W.map((px, i) => ({ updateDimensionProperties: { range: { sheetId: tab.sheetId, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } })),
  ] } })
  return tom
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const [lenh, ...a] = process.argv.slice(2)
  const tu = a.includes('--tu') ? a[a.indexOf('--tu') + 1] : undefined
  const viec = {
    'xem-truoc': () => xemTruoc({ tu }),
    // Đồng bộ các tab sổ (Tồn, Nhật ký, Chờ duyệt, Kiểm kê, Báo cáo tháng, Danh mục mã); áp ô "Mã duyệt"/"SL đếm" người dùng đã gõ.
    'dong-bo-sheet': async () => JSON.stringify(await dongBoSheet({ api: await sheets(), db: sb(), sheetId: SHEET_NX, chuanTen }), null, 1),
  }[lenh]
  if (!viec) { console.error('dùng: node admin/kho/nx-chay.mjs xem-truoc [--tu YYYY-MM-DD] | dong-bo-sheet'); process.exit(2) }
  viec().then((x) => console.log(x)).catch((e) => { console.error(String(e?.message ?? e).replace(/(key|token|secret)["'=:\s]+[^\s"',}]+/gi, '$1=***')); process.exit(1) })
}

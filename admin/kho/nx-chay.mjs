// Bot đọc kênh kho Nguyễn Xiển → sổ kho v2 (wh_master, DB GWT-Masterdata) + bảng theo dõi. Anh Dũng chốt 03/11/2026:
// không gọi Bắp; 2 anh kỹ thuật nhắn "<ngày> kho xuất/nhập" + "tên : SL lý do". Spec: docs/kho-nx-doc-tin.md.
//   node admin/kho/nx-chay.mjs xem-truoc [--tu YYYY-MM-DD]   CHỈ ĐỌC: ghi tab "Xem trước bot" trên Sheet, không ghi sổ, không thả biểu tượng
//   node admin/kho/nx-chay.mjs dong-bo-sheet                  ghi các tab sổ từ DB; áp ô "Mã duyệt" / "SL đếm" người dùng đã gõ
//   node admin/kho/nx-chay.mjs theo-doi [--trong 270] [--moi 20]  CHẠY LIÊN TỤC (launchd 5 phút gọi): lặp `chay` mỗi 20 giây, chỉ ghi tab Sheet có đổi
//   node admin/kho/nx-chay.mjs chuyen-anh                     chuyển thư mục ảnh đã up (cây cũ) sang cây mới trong drive_goc ("7. Tồn kho")
//   node admin/kho/nx-chay.mjs chay [--tu YYYY-MM-DD]          CHẠY THẬT (launchd 5 phút): lần đầu lấy mốc = lúc bật; --tu = ghi bù từ ngày đó
// (chế độ ghi thật `chay` bật sau khi anh Dũng duyệt bản xem trước.)
// Khoá: Discord = token Bắp (~/.claude/channels/discord/.env); Supabase = ~/Bots/.secrets/admin.env; Google = OAuth admin/bo-may.
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tachTin, chuanTen } from '../../shopee/kho-nx-doc.mjs'
import { dungDongSo, keHoachLuot, ghepAnh, duongDanAnh, tepKem, duyetTheoTenDaHoc } from './nx-so.mjs'
import { dongBoSheet, oLink } from './nx-sheet.mjs'
import { suKienSerial, bieuTuongCoSerial, laTinTinhTrang, chiMucSerial, ketNoiSerial } from '../../shopee/kho-nx-serial.mjs'
import { taoBoDem, bocDb, demLuuLuong, chotLuuLuong, laLoiHanMuc } from './bo-dem.mjs'
import { qApp } from './db-app.mjs'

export const KENH_NX = '1484056527173062737'
export const GUILD = '1484009253831315456'
export const KY_THUAT = new Set(['592039352138203139', '1484044185479811234'])   // Ngọc Bình, DPLinh — chỉ đọc tin của 2 anh

/** kenh/kho-nx.json: chế độ test (kênh Kho test, mọi người, nhãn test_batch) hay thật (kênh kho NX, 2 anh kỹ thuật). */
export function cauHinhNX(file = fileURLToPath(new URL('../../kenh/kho-nx.json', import.meta.url))) {
  const c = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { che_do: 'that' }
  const chung = { baoDon: !!c.bao_don_bat, daChotDauKy: !!c.da_chot_dau_ky, dot3: !!c.dot3_bat, serialBat: !!c.serial_bat, driveGoc: c.drive_goc ?? null, tenKho: c.ten_kho || 'Nguyễn Xiển', videoToiDa: (c.video_toi_da_mb ?? 200) * 1e6 }
  // test_tin_bot (CHỈ chế độ test): đọc cả tin do CHÍNH Bắp gửi — để tự chạy kịch bản kiểm thử (gửi / sửa / xoá tin qua API). Tắt sau khi test.
  if (c.che_do === 'test') return { ...chung, cheDo: 'test', kenh: c.kenh_test, kyThuat: null, testBatch: c.test_batch || 'kenh-test', testTinBot: !!c.test_tin_bot }
  return { ...chung, cheDo: 'that', kenh: c.kenh_that || KENH_NX, kyThuat: new Set(c.nguoi_that?.length ? c.nguoi_that : [...KY_THUAT]), testBatch: null }
}
export const SHEET_NX = '1etncdbnKDQg2jIsJjc556pvT1HI0HTrKnMbNDeRr4d0'
const TAB_TEN_GOI = 'Ghép tên gọi', TAB_XEM = 'Xem trước bot'
const BO_QUA = 'BỎ QUA'

const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})

// ---------------------------------------------------------------- Discord (chỉ đọc ở xem-truoc)
const snowflakeTu = (ms) => ((BigInt(ms) - 1420070400000n) << 22n).toString()
export async function docKenh(token, { tuMs, kenh = KENH_NX }) {
  const ra = []
  let sau = snowflakeTu(tuMs)
  for (let vong = 0; vong < 50; vong++) {
    const r = await fetch(`https://discord.com/api/v10/channels/${kenh}/messages?limit=100&after=${sau}`, { headers: { Authorization: `Bot ${token}` } })
    if (r.status === 429) { await new Promise((ok) => setTimeout(ok, 2000)); continue }
    if (!r.ok) throw new Error(`Discord ${r.status}`)
    const trang = await r.json()
    if (!trang.length) break
    trang.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1))
    ra.push(...trang); sau = trang.at(-1).id
    if (trang.length < 100) break
  }
  return ra.map((m) => ({ id: m.id, luc: m.timestamp, sua: m.edited_timestamp, ai: m.author?.global_name || m.author?.username, ai_id: m.author?.id,
    bot: !!m.author?.bot, noi_dung: m.content ?? '', link: `https://discord.com/channels/${GUILD}/${kenh}/${m.id}`,
    anh: tepKem(m.attachments) }))                       // ảnh + video kèm tin
}

// ---------------------------------------------------------------- Supabase (REST, service_role — chỉ GET + rpc đọc ở xem-truoc)
// `thu` = { url, key } chỉ dùng khi thử trên Supabase local; bot thật luôn đọc admin.env.
export function sb({ dot3 = false, thu = null } = {}) {   // dot3 = DB đã có hàm sửa hai chiều (migration wh_sua_hai_chieu)
  const e = thu ? { SUPABASE_URL: thu.url, SUPABASE_SERVICE_ROLE_KEY: thu.key } : env(join(homedir(), 'Bots', '.secrets', 'admin.env'))
  if (!thu && (!e.SUPABASE_URL?.includes('qynpywysgltspmgnhhga') || !e.SUPABASE_SERVICE_ROLE_KEY)) throw new Error('Thiếu SUPABASE_URL/KEY (Masterdata) trong admin.env')
  const h = { apikey: e.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${e.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
  const goi = async (path, init = {}) => {
    const r = await fetch(`${e.SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...h, ...(init.headers ?? {}) } })
    const txt = await r.text()
    demLuuLuong('masterdata', Buffer.byteLength(txt) + 400)      // + ~400 byte header phản hồi
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${txt.slice(0, 200)}`)
    return txt ? JSON.parse(txt) : null      // 201/204 với Prefer return=minimal: thân rỗng
  }
  return {
    // Dấu vân tay sổ kho (md5 các bảng bot đọc, tính trên DB — db/kho-nx/dau-van-tay-masterdata.sql). Chưa áp hàm → null.
    dauVanTay: async () => {
      try { return await goi('rpc/kho_nx_dau_van_tay', { method: 'POST', body: '{}' }) }
      catch (e) { if (/PGRST202|Supabase 404/.test(String(e.message))) return null; throw e }
    },
    tinDaGhi: async () => goi(`wh_master?select=discord_msg_id,source_ts&warehouse=eq.NX&discord_msg_id=not.is.null&order=source_ts.desc&limit=5000`),
    tenGoiDb: async () => goi('wh_alias?select=raw_norm,internal_code'),
    tenMa: async () => goi(`catalog_item?select=${encodeURIComponent('"Mã nội bộ","Tên ngắn gọn (đề xuất)"')}`),
    goiY: async (ten) => goi('rpc/search_catalog', { method: 'POST', body: JSON.stringify({ query: ten, limit_n: 5 }) }),
    // ---- cho các tab sổ trên Sheet (admin/kho/nx-sheet.mjs)
    tonNX: async () => goi('v_wh_stock_nguyen_xien?select=*'),
    // Đọc thẳng wh_master (view v_wh_log không có id — Sheet cần id để biết người dùng sửa dòng nào); tên mã ghép từ danh mục.
    nhatKyNX: async () => {
      const [ds, ten] = await Promise.all([
        goi(`wh_master?select=id,ngay,loai,internal_code,raw_name,qty,purpose,note,keeper,review_status,discord_msg_id,image_folder_url,created_at${dot3 ? ',sua_tay_boi' : ''}&warehouse=eq.NX&order=ngay.desc,created_at.desc&limit=5000`),
        goi(`catalog_item?select=${encodeURIComponent('"Mã nội bộ","Tên ngắn gọn (đề xuất)"')}`)])
      const m = new Map(ten.map((c) => [c['Mã nội bộ'], c['Tên ngắn gọn (đề xuất)']]))
      return ds.map((r) => ({ ...r, name: m.get(r.internal_code) ?? null }))
    },
    choDuyetNX: async () => goi('v_wh_pending?select=*&warehouse=eq.NX&order=ngay.asc,id.asc'),
    baoCao: async (thang) => goi('rpc/v_wh_bao_cao_thang', { method: 'POST', body: JSON.stringify({ p_warehouse: 'NX', p_thang: thang }) }),
    danhMuc: async () => goi(`catalog_item?select=${encodeURIComponent('"Mã nội bộ","Tên ngắn gọn (đề xuất)","Danh mục cấp 2"')}`),
    // Ghi — CHỈ khi người dùng gõ ô "Mã duyệt" / "SL đếm" trên Sheet.
    // Đợt 3: qua hàm có LỊCH SỬ SỬA (nguồn sheet + email người sửa); chưa áp migration thì dùng hàm cũ của kho v2.
    duyet: async (id, ma, rawNorm, nguoi) => (dot3
      ? goi('rpc/wh_duyet_dong', { method: 'POST', body: JSON.stringify({ p: { id, ma, raw_norm: rawNorm || null, nguon: 'sheet', nguoi } }) })
      : goi('rpc/approve_wh_movement', { method: 'POST', body: JSON.stringify({ p_id: id, p_internal_code: ma, p_make_alias: !!rawNorm, p_raw_norm: rawNorm || null, p_reviewer: 'sheet' }) })),
    boQua: async (id, nguoi) => (dot3
      ? goi('rpc/wh_bo_qua_dong', { method: 'POST', body: JSON.stringify({ p: { id, nguon: 'sheet', nguoi, ly_do: 'gõ BỎ QUA trên Sheet' } }) })
      : goi('rpc/reject_wh_movement', { method: 'POST', body: JSON.stringify({ p_id: id, p_note: 'BỎ QUA (không phải hàng kho) — duyệt trên Sheet', p_reviewer: 'sheet' }) })),
    duyetTuDong: async (id, ma) => (dot3
      ? goi('rpc/wh_duyet_dong', { method: 'POST', body: JSON.stringify({ p: { id, ma, nguon: 'bot', nguoi: 'bot (tên đã học)' } }) })
      : goi('rpc/approve_wh_movement', { method: 'POST', body: JSON.stringify({ p_id: id, p_internal_code: ma, p_reviewer: 'bot:ten-goi' }) })),
    sua: async (id, sua, nguoi) => goi('rpc/wh_sua_dong', { method: 'POST', body: JSON.stringify({ p: { id, sua, nguon: 'sheet', nguoi, ly_do: 'sửa trên Sheet' } }) }),
    huy: async (id, lyDo, nguoi) => goi('rpc/wh_huy_dong', { method: 'POST', body: JSON.stringify({ p: { id, nguon: 'sheet', nguoi, ly_do: lyDo } }) }),
    lichSuSua: async () => (await goi('rpc/wh_app_lich_su_sua', { method: 'POST', body: JSON.stringify({ p: { gioi_han: 500 } }) }))?.dong ?? [],
    coSuaTay: async (id) => (await goi(`wh_master?select=id&warehouse=eq.NX&sua_tay_luc=not.is.null&discord_msg_id=eq.${encodeURIComponent(id)}`)).length,
    // ---- chạy thật
    daCoTrongSo: async () => new Set((await goi('wh_master?select=discord_msg_id&warehouse=eq.NX&discord_msg_id=not.is.null&limit=20000')).map((x) => x.discord_msg_id)),
    ghiDong: async (rows) => rows.length ? goi('wh_master?on_conflict=discord_msg_id,line_no', { method: 'POST', body: JSON.stringify(rows),
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } }) : null,
    // Dòng đã SỬA TAY (app / Sheet) bị khoá: tin Discord sửa lại không xoá / ghi đè dòng đó.
    xoaDongCuaTin: async (id) => goi(`wh_master?warehouse=eq.NX&discord_msg_id=eq.${encodeURIComponent(id)}${dot3 ? '&sua_tay_luc=is.null' : ''}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }),
    // Tin sửa / xoá → ghi lại TẠI CHỖ (db/kho-serial/ghi-lai-tin.sql, review 26/11/2026): giữ quyết định duyệt / bỏ qua của người,
    // huỷ (rejected) thay vì xoá, lịch sử nguồn discord. DB chưa có hàm → null: người gọi quay về xoaDongCuaTin + ghiDong như cũ.
    ghiLaiTin: async (id, dong, nguoi, lyDo) => {
      try {
        return await goi('rpc/wh_ghi_lai_tin', { method: 'POST', body: JSON.stringify({ p: { kho: 'NX', discord_msg_id: id, nguon: 'discord',
          nguoi: nguoi || 'không rõ', ...(lyDo ? { ly_do: lyDo } : {}), dong } }) })
      } catch (e) { if (/PGRST202|Supabase 404/.test(String(e.message))) return null; throw e }
    },
    conChoDuyet: async (id) => (await goi(`wh_master?select=id&warehouse=eq.NX&review_status=eq.need_review&discord_msg_id=eq.${encodeURIComponent(id)}`)).length,
    donTest: async (nhan) => goi(`wh_master?warehouse=eq.NX&test_batch=eq.${encodeURIComponent(nhan)}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } }),
    ganAnh: async (id, link) => goi(`wh_master?warehouse=eq.NX&discord_msg_id=eq.${encodeURIComponent(id)}`, { method: 'PATCH',
      body: JSON.stringify({ image_folder_url: link }), headers: { Prefer: 'return=minimal' } }),
    hocTen: async (raw_norm, ma) => goi('wh_alias?on_conflict=raw_norm', { method: 'POST', body: JSON.stringify([{ raw_norm, internal_code: ma, source: 'seed', created_by: 'sheet:ghep-ten-goi' }]),
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }),
    ngayCuaTin: async (id) => (await goi(`wh_master?select=ngay&warehouse=eq.NX&discord_msg_id=eq.${encodeURIComponent(id)}&limit=1`))[0]?.ngay ?? null,
    kiemKe: async (items, nguoi) => (dot3
      ? goi('rpc/wh_kiem_ke', { method: 'POST', body: JSON.stringify({ p: { kho: 'NX', items, nguon: 'sheet', nguoi } }) })
      : goi('rpc/apply_kiemke', { method: 'POST', body: JSON.stringify({ p_warehouse: 'NX', p_items: items, p_nguon: 'sheet', p_nguoi: nguoi }) })),
  }
}

// Bộ đệm Masterdata dùng suốt vòng theo-doi (admin/kho/bo-dem.mjs): đọc lại chỉ khi dấu vân tay đổi; ghi bất kỳ → bỏ đệm.
export const DOC_MD = ['tenGoiDb', 'tenMa', 'tonNX', 'nhatKyNX', 'choDuyetNX', 'baoCao', 'danhMuc', 'lichSuSua', 'daCoTrongSo', 'conChoDuyet', 'coSuaTay', 'ngayCuaTin']
export const GHI_MD = ['duyet', 'boQua', 'duyetTuDong', 'sua', 'huy', 'ghiDong', 'xoaDongCuaTin', 'ghiLaiTin', 'donTest', 'ganAnh', 'hocTen', 'kiemKe']
function sbDem({ dot3 = false } = {}) {
  const goc = sb({ dot3 })
  const c = globalThis.__boDemMD
  if (!c || c.dot3 !== dot3) globalThis.__boDemMD = { dot3, bd: taoBoDem({ layDau: () => goc.dauVanTay(), tep: join(homedir(), 'Bots', '.state', `bo-dem-masterdata${dot3 ? '-d3' : ''}.bin`) }) }
  return bocDb(goc, globalThis.__boDemMD.bd, { doc: DOC_MD, ghi: GHI_MD })
}

// ---------------------------------------------------------------- Serial (DB app GWT, role kho_bot_serial) — Đợt 2
// Bật bằng kenh/kho-nx.json serial_bat = true (sau khi migration kho_bot_serial đã áp lên DB app + role có mật khẩu).
const urlSerial = () => env(join(homedir(), 'Bots', '.secrets', 'kho-bot-serial.env')).KHO_BOT_SERIAL_DB_URL
// Kết nối = pool dùng chung (admin/kho/db-app.mjs, giữ mở suốt vòng); danh sách serial + lịch sử đọc qua bộ đệm dấu vân tay
// (kho_bot_dau_van_tay — db/kho-serial/dau-van-tay-app.sql). Dấu mới nhất để ở globalThis.__dauSerialApp cho bot ticket dùng.
function moSerial(caTest) {
  let db = null, cm = null
  const bds = (globalThis.__boDemSerial ??= {})
  const lay = async () => {
    if (db) return db
    const goc = await ketNoiSerial(null, { q: qApp })
    const bd = (bds[!!caTest] ??= taoBoDem({ layDau: async () => (globalThis.__dauSerialApp = await goc.dauVanTay(!!caTest)),
      tep: join(homedir(), 'Bots', '.state', `bo-dem-serial${caTest ? '-test' : ''}.bin`) }))
    return (db = bocDb(goc, bd, { doc: ['dsSerial', 'lichSu'], ghi: ['ghi', 'xoaTin', 'donTest'] }))
  }
  return { lay, chiMuc: async (c) => (cm ??= chiMucSerial(await (await lay()).dsSerial(c))), dong: async () => {} }   // pool chung: không đóng
}

// ---------------------------------------------------------------- Google Drive — ảnh kèm tin kho
// Cây thư mục (trong thư mục gốc kenh/kho-nx.json drive_goc = "7. Tồn kho"):
//   Nguyễn Xiển[ (TEST)] / YYYY / MM/YYYY / DD/MM / DD-MM-YYYY_<Nhập|Xuất>_<người>_<mã tin> / 01.jpg, 02.mp4 …
// Ngày = ngày nhập xuất ghi trong tin. Thư mục cũ "Ảnh kho NX (bot)" chỉ còn dùng khi chưa đặt drive_goc.
const THU_MUC_GOC_CU = 'Ảnh kho NX (bot)'
async function drive() {
  await sheets()                                         // nạp credential OAuth (cùng tài khoản, có scope drive)
  const { google } = await import('googleapis')
  const { getAuthClient } = await import('../bo-may/lib/google-auth.mjs')
  const d = google.drive({ version: 'v3', auth: getAuthClient() })
  const thuMuc = async (ten, cha) => {
    const q = `name='${ten.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false` + (cha ? ` and '${cha}' in parents` : ` and 'root' in parents`)
    const co = (await d.files.list({ q, fields: 'files(id,webViewLink)', pageSize: 1, supportsAllDrives: true, includeItemsFromAllDrives: true })).data.files?.[0]
    if (co) return co
    return (await d.files.create({ requestBody: { name: ten, mimeType: 'application/vnd.google-apps.folder', ...(cha ? { parents: [cha] } : {}) }, fields: 'id,webViewLink', supportsAllDrives: true })).data
  }
  const cay = async (ds, goc) => { let cha = goc; for (const ten of ds) cha = (await thuMuc(ten, cha)).id; return cha }
  const { Readable } = await import('node:stream')
  return {
    thuMuc, cay,
    // Tải từ Discord rồi đẩy thẳng lên Drive theo luồng (video lớn không phải nạp hết vào bộ nhớ).
    taiLen: async (url, ten, cha) => {
      const r = await fetch(url)
      if (!r.ok) throw new Error(`tải tệp Discord ${r.status}`)
      await d.files.create({ requestBody: { name: ten, parents: [cha] }, media: { mimeType: r.headers.get('content-type') ?? 'application/octet-stream', body: Readable.fromWeb(r.body) },
        fields: 'id', supportsAllDrives: true })
    },
    ghiChu: async (ten, noiDung, cha) => d.files.create({ requestBody: { name: ten, parents: [cha] }, media: { mimeType: 'text/plain', body: Readable.from([noiDung]) },
      fields: 'id', supportsAllDrives: true }),
    chuyen: async (id, chaMoi) => {
      const cu = (await d.files.get({ fileId: id, fields: 'parents', supportsAllDrives: true })).data.parents ?? []
      await d.files.update({ fileId: id, addParents: chaMoi, removeParents: cu.join(','), fields: 'id', supportsAllDrives: true })
    },
  }
}

/** Thư mục ngày (theo cây mới) của một tin kho. */
const thuMucNgay = async (dv, ch, ngayIso) => dv.cay(duongDanAnh(ngayIso, ch), ch.driveGoc)
const tenThuMucTin = (m, tach, ngayIso) => `${ngayIso.split('-').reverse().join('-')}_${tach.doan.map((d) => d.loai).filter((x, i, l) => l.indexOf(x) === i).join('+') || 'Tình trạng'}_${(m.ai ?? '').replace(/[\/:*?"<>|]/g, '')}_${m.id}`

/** Đưa ảnh / video của một tin kho lên Drive (chỉ tệp chưa up), trả link thư mục. Ghi nhớ vào tt.tin[id].anh. Video quá lớn → ghi chú .txt kèm link tin. */
async function upAnh(dv, tt, ch, m, tach, ds) {
  const ghi = tt.tin[m.id] ?? (tt.tin[m.id] = { luc: m.luc })
  const a = ghi.anh ?? (ghi.anh = { da_up: [] })
  const moi = ds.filter((x) => !a.da_up.includes(`${x.tu}/${x.filename}`))
  if (!moi.length) return a.link ?? null
  if (!a.thu_muc) {
    const ngayIso = tach.doan[0]?.ngay ?? new Date(m.luc).toISOString().slice(0, 10)
    let cha
    if (ch.driveGoc) cha = await thuMucNgay(dv, ch, ngayIso)
    else {                                               // chưa đặt drive_goc: cây cũ trong My Drive
      tt.thu_muc_goc ??= (await dv.thuMuc(THU_MUC_GOC_CU)).id
      cha = ch.cheDo === 'test' ? (await dv.thuMuc('TEST', tt.thu_muc_goc)).id : tt.thu_muc_goc
    }
    const f = await dv.thuMuc(tenThuMucTin(m, tach, ngayIso), cha)
    a.thu_muc = f.id; a.link = f.webViewLink; a.cay = ch.driveGoc ? 'moi' : 'cu'
  }
  for (const x of moi) {
    const so = String(a.da_up.length + 1).padStart(2, '0')
    const duoi = (x.filename.match(/\.[a-z0-9]+$/i)?.[0] ?? (x.loai === 'video' ? '.mp4' : '.jpg')).toLowerCase()
    if (x.loai === 'video' && x.size > ch.videoToiDa) {
      await dv.ghiChu(`${so}_video-qua-lon.txt`, `Video "${x.filename}" (${Math.round(x.size / 1e6)} MB) quá ${Math.round(ch.videoToiDa / 1e6)} MB nên bot không tải lên.\nXem trên Discord: https://discord.com/channels/${GUILD}/${ch.kenh}/${x.tu}\n`, a.thu_muc)
    } else await dv.taiLen(x.url, `${so}${duoi}`, a.thu_muc)
    a.da_up.push(`${x.tu}/${x.filename}`)
  }
  return a.link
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

// ---------------------------------------------------------------- chạy thật
const FILE_TT = join(homedir(), 'Bots', '.state', 'kho-nx.json')
const CUA_SO_MS = 3 * 86400e3                       // đọc lại 3 ngày gần nhất mỗi lượt: bắt tin sửa / xoá
// Ảnh chụp các ô sửa được ở tab Nhật ký lần ghi trước — để biết ô nào người dùng SỬA trên Sheet (Đợt 3).
const FILE_ANH_CHUP = join(homedir(), 'Bots', '.state', 'kho-nx-sheet.json')
// Cùng file: dấu vân tay từng tab (chỉ ghi tab đổi) + lúc ghi toàn bộ gần nhất (ép ghi lại hết mỗi 30 phút — sửa nếu ai lỡ tay phá tab).
const EP_GHI_MS = 30 * 60e3
async function dongBoSheetCoAnh({ api, db, ch, serial = null, epGhi = false }) {
  const cu = existsSync(FILE_ANH_CHUP) ? JSON.parse(readFileSync(FILE_ANH_CHUP, 'utf8')) : {}
  const ep = epGhi || !cu.ghi_het_luc || Date.now() - Date.parse(cu.ghi_het_luc) > EP_GHI_MS
  const so = await dongBoSheet({ api, db, sheetId: SHEET_NX, chuanTen, kenh: ch.kenh, serial, dot3: ch.dot3, anhChup: cu.anh_chup ?? {}, daChotDauKy: ch.daChotDauKy,
    dauCu: cu.dau ?? {}, epGhi: ep })
  const tam = `${FILE_ANH_CHUP}.tam`
  writeFileSync(tam, JSON.stringify({ luc: new Date().toISOString(), ghi_het_luc: ep ? new Date().toISOString() : cu.ghi_het_luc,
    anh_chup: so.anh_chup, dau: so.dau })); renameSync(tam, FILE_ANH_CHUP)
  return so
}
const docTT = () => (existsSync(FILE_TT) ? JSON.parse(readFileSync(FILE_TT, 'utf8')) : null)
const ghiTT = (tt) => { mkdirSync(dirname(FILE_TT), { recursive: true }); writeFileSync(`${FILE_TT}.tmp`, JSON.stringify(tt, null, 1)); renameSync(`${FILE_TT}.tmp`, FILE_TT) }
let ID_BOT = null
async function layIdBot(token) {
  if (!ID_BOT) ID_BOT = (await (await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: `Bot ${token}` } })).json()).id
  return ID_BOT
}
async function bieuTuong(token, id, them, bo, kenh = KENH_NX) {
  const u = (e) => `https://discord.com/api/v10/channels/${kenh}/messages/${id}/reactions/${encodeURIComponent(e)}/@me`
  const h = { Authorization: `Bot ${token}` }
  if (bo && bo !== them) await fetch(u(bo), { method: 'DELETE', headers: h }).catch(() => {})
  if (them) { const r = await fetch(u(them), { method: 'PUT', headers: h }); if (!r.ok && r.status !== 204) throw new Error(`thả ${them} lỗi ${r.status}`) }
}

const NGHI_HAN_MUC_MS = 30 * 60e3
const CANH_BAO_MB_NGAY = 100                           // ~3 GB/tháng = 60% hạn mức egress Free → báo động trong log
/** Mỗi giờ ghi một dòng log lưu lượng DB (KB theo nguồn, số lần hỏi dấu / tải / dùng đệm). moiMs = 0 → ghi ngay (lúc thoát). */
function logLuuLuong(moiMs = 3600e3) {
  const r = chotLuuLuong(moiMs)
  if (!r || !r.tong_kb) return
  const bd = { masterdata: globalThis.__boDemMD?.bd.thongKe(), serial: Object.fromEntries(Object.entries(globalThis.__boDemSerial ?? {}).map(([k, v]) => [k, v.thongKe()])) }
  console.log(new Date().toISOString(), r.uoc_mb_ngay > CANH_BAO_MB_NGAY ? `CẢNH BÁO lưu lượng DB cao (> ${CANH_BAO_MB_NGAY} MB/ngày):` : 'lưu lượng DB:', JSON.stringify({ ...r, bo_dem: bd }))
}

async function chay({ tu }) {
  const token = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
  if (!token) throw new Error('Thiếu token Discord của Bắp')
  const ch = cauHinhNX(), db = sbDem({ dot3: ch.dot3 }), api = await sheets()
  let tt = docTT()
  // Lần đầu, hoặc vừa đổi kênh (test ↔ thật): mốc mới = lúc này — chỉ ghi tin MỚI, không quét lại tin cũ của kênh.
  if (!tt || (tt.kenh ?? KENH_NX) !== ch.kenh) tt = { kenh: ch.kenh, che_do: ch.cheDo, bat_dau: new Date().toISOString(), tin: {} }
  if (tu) tt.bat_dau = new Date(`${tu}T00:00:00+07:00`).toISOString()      // ghi bù có chủ đích
  // Vừa bật serial: tin "không phải phiếu" xử lý trước đó (chưa biết đọc tin tình trạng máy) → đọc lại một lần.
  if (ch.serialBat) for (const [id, v] of Object.entries(tt.tin)) if (v.la_phieu === false && !v.serial_v) delete tt.tin[id]
  const sr = ch.serialBat ? moSerial(!!ch.testBatch) : null
  const kq = { moi: 0, sua: 0, xoa: 0, dong: 0, len_xanh: 0, hoc_ten: 0, loi: [] }

  // 1) Học tên gọi đã soát (cột "Mã đúng" ở tab Ghép tên gọi) → wh_alias.
  const [catalog, aliasDb, tab] = await Promise.all([db.tenMa(), db.tenGoiDb(),
    api.spreadsheets.values.get({ spreadsheetId: SHEET_NX, range: `'${TAB_TEN_GOI}'!A1:J` }).then((r) => r.data.values ?? [])])
  const tenMa = new Map(catalog.map((c) => [c['Mã nội bộ'], c['Tên ngắn gọn (đề xuất)']]))
  const daHoc = new Map(aliasDb.map((a) => [a.raw_norm, a.internal_code]))
  const tg = docTenGoi(tab)                                                // CHỈ "Mã đúng" (không dùng gợi ý tạm)
  for (const [k, v] of tg.ma) {
    if (!tenMa.has(v.ma)) { kq.loi.push(`Ghép tên gọi: mã "${v.ma}" không có trong danh mục`); continue }
    if (daHoc.get(k) !== v.ma) { await db.hocTen(k, v.ma); daHoc.set(k, v.ma); kq.hoc_ten++ }
  }
  // Tên gọi đã học + CHÍNH MÃ NỘI BỘ (anh em gõ đúng mã, vd "CTS10NB : 1" → nhận luôn, không bắt duyệt). Tên đã học ưu tiên.
  const tenGoi = new Map([...[...tenMa.keys()].filter(Boolean).map((ma) => [chuanTen(ma), { ma, ten: tenMa.get(ma) }]),
    ...[...daHoc].map(([k, ma]) => [k, { ma, ten: tenMa.get(ma) }])])

  // 2) Đọc kênh, lập kế hoạch.
  const tuMs = Math.max(Date.parse(tt.bat_dau), Date.now() - CUA_SO_MS)
  const tin = await docKenh(token, { tuMs, kenh: ch.kenh })
  if (ch.testTinBot) {                                   // kiểm thử tự động: tin của chính Bắp coi như tin người
    const toi = await layIdBot(token)
    for (const m of tin) if (m.bot && m.ai_id === toi) m.bot = false
  }
  const k = keHoachLuot(tt, tin, { kyThuat: ch.kyThuat, daCoTrongSo: await db.daCoTrongSo(), tuMs })
  const goiY = new Map()
  // Ảnh: tin kho (đã ghi + sắp ghi) trong cửa sổ đọc ↔ ảnh trong tin / tin chỉ-ảnh kề bên của cùng người.
  const laKho = (m) => !m.bot && (ch.kyThuat == null || ch.kyThuat.has(m.ai_id)) && Date.parse(m.luc) >= Date.parse(tt.bat_dau)
    && (tachTin(m.noi_dung, { thoiDiemGui: m.luc }).la_phieu || (ch.serialBat && laTinTinhTrang(m.noi_dung)))
  const anhTheoTin = ghepAnh(tin.filter(laKho), tin.filter((m) => !m.bot && !laKho(m)))
  let dv = null
  const layAnh = async (m, tach) => {
    const ds = anhTheoTin.get(m.id)
    if (!ds?.length) return tt.tin[m.id]?.anh?.link ?? null
    try { dv ??= await drive(); const l = await upAnh(dv, tt, ch, m, tach, ds); kq.anh = (kq.anh ?? 0) + 1; return l }
    catch (e) { kq.loi.push(`ảnh tin ${m.id}: ${String(e.message).slice(0, 120)}`); return tt.tin[m.id]?.anh?.link ?? null }
  }
  const ghiTin = async (m, laSua) => {
    const tach = tachTin(m.noi_dung, { thoiDiemGui: m.luc })
    for (const d of tach.doan) for (const h of d.hang) {
      const c = chuanTen(h.ten)
      if (!tenGoi.has(c) && !tg.boQua.has(c) && !goiY.has(c)) goiY.set(c, await db.goiY(h.ten).catch(() => []))
    }
    const r = dungDongSo(m, tach, { tenGoi, boQua: tg.boQua, goiY, testBatch: ch.testBatch })
    const cu = tt.tin[m.id] ? { ...tt.tin[m.id] } : undefined
    const coTinhTrang = !!sr && !tach.la_phieu && laTinTinhTrang(m.noi_dung)
    const linkAnh = r.dong.length || coTinhTrang ? await layAnh(m, tach) : null
    const bayGio = new Date().toISOString()
    const dongGhi = r.dong.map((d) => ({ ...d, image_folder_url: linkAnh, reviewed_at: d.review_status === 'approved' ? bayGio : null }))
    const lai = laSua ? await db.ghiLaiTin(m.id, dongGhi, m.ai) : null
    if (!lai) {                                          // tin mới, hoặc DB chưa có wh_ghi_lai_tin
      if (laSua) await db.xoaDongCuaTin(m.id)
      await db.ghiDong(dongGhi)
    }
    // Serial (phiếu có serial / tin tình trạng máy) → lịch sử máy trên app. Lỗi serial không làm hỏng phần sổ.
    let bt = r.bieu_tuong, soSerial = cu?.so_serial ?? 0, canhBao = cu?.canh_bao_serial ?? []
    if (sr && (tach.la_phieu || coTinhTrang || soSerial)) {
      try {
        const ks = suKienSerial(m, tach, r.dong, await sr.chiMuc(!!ch.testBatch), { linkTin: m.link, linkAnh })
        if (ks.so_serial || soSerial) await (await sr.lay()).ghi({ discord_msg_id: m.id, test_batch: ch.testBatch, nguoi: m.ai, luc: m.luc, su_kien: ks.su_kien, cho_duyet: ks.cho_duyet })
        bt = bieuTuongCoSerial(bt, ks); soSerial = ks.so_serial; canhBao = ks.canh_bao
        kq.serial = (kq.serial ?? 0) + ks.so_serial
        for (const c of ks.canh_bao) kq.loi.push(`tin ${m.id}: ${c}`)
      } catch (e) { kq.loi.push(`serial tin ${m.id}: ${String(e.message).slice(0, 160)}`) }
    }
    try { await bieuTuong(token, m.id, bt, cu?.bieu_tuong, ch.kenh) } catch (e) { kq.loi.push(`tin ${m.id}: ${e.message}`) }
    // Tin bị sửa trên Discord mà có dòng đã SỬA TAY → bot giữ dòng sửa tay, thả ⚠️ để người quản lý xem lại.
    if (laSua && ch.dot3) {
      try {
        if (lai ? lai.khoa > 0 : await db.coSuaTay(m.id)) { await bieuTuong(token, m.id, '⚠️', null, ch.kenh); kq.loi.push(`tin ${m.id}: sửa trên Discord nhưng có dòng đã sửa tay — giữ bản sửa tay, cần xem lại`) }
      } catch (e) { kq.loi.push(`tin ${m.id}: ${e.message}`) }
    }
    tt.tin[m.id] = { ...(tt.tin[m.id] ?? {}), luc: m.luc, sua: m.sua ?? null, so_dong: r.dong.length, bieu_tuong: bt,
      la_phieu: r.trang_thai !== 'khong_phai_phieu' || coTinhTrang, ...(sr ? { serial_v: 1, so_serial: soSerial, canh_bao_serial: canhBao } : {}) }
    kq.dong += r.dong.length
  }
  for (const m of k.moi) { try { await ghiTin(m, false); kq.moi++ } catch (e) { kq.loi.push(`tin ${m.id}: ${String(e.message).slice(0, 160)}`) } }
  for (const m of k.sua) { try { await ghiTin(m, true); kq.sua++ } catch (e) { kq.loi.push(`sửa tin ${m.id}: ${String(e.message).slice(0, 160)}`) } }
  for (const id of k.xoa) {
    try {
      // Tin xoá → huỷ các dòng (rejected + lịch sử), không xoá vật lý; dòng đã sửa tay giữ lại và báo (tin đã mất, không thả ⚠️ được).
      const lai = await db.ghiLaiTin(id, [], 'Discord (tin đã xoá)', 'tin Discord bị xoá')
      if (!lai) await db.xoaDongCuaTin(id)
      else if (lai.khoa) kq.loi.push(`xoá tin ${id}: ${lai.khoa} dòng đã sửa tay — giữ lại trên sổ, cần xem lại`)
      if (sr && tt.tin[id]?.so_serial) await (await sr.lay()).xoaTin(id)
      tt.tin[id] = { ...tt.tin[id], da_xoa: true }; kq.xoa++
    } catch (e) { kq.loi.push(`xoá tin ${id}: ${e.message}`) }
  }

  // 2b) Ảnh gửi SAU khi tin kho đã ghi (lượt trước) → up bổ sung, gắn link vào các dòng của tin đó.
  const daGhiLuotNay = new Set([...k.moi, ...k.sua].map((m) => m.id))
  for (const m of tin) {
    if (daGhiLuotNay.has(m.id) || !tt.tin[m.id]?.so_dong || tt.tin[m.id].da_xoa || !anhTheoTin.get(m.id)?.length) continue
    const truoc = tt.tin[m.id].anh?.da_up?.length ?? 0
    const link = await layAnh(m, tachTin(m.noi_dung, { thoiDiemGui: m.luc }))
    if (link && (tt.tin[m.id].anh?.da_up?.length ?? 0) > truoc) { try { await db.ganAnh(m.id, link) } catch (e) { kq.loi.push(`gắn ảnh tin ${m.id}: ${e.message}`) } }
  }

  // 2c) Dòng đang CHỜ DUYỆT mà tên đã được học (vừa duyệt kèm "nhớ tên" / gõ Mã đúng ở tab Ghép tên gọi) → duyệt luôn theo tên đã học.
  try {
    for (const d of duyetTheoTenDaHoc(await db.choDuyetNX(), tenGoi)) {
      try { await db.duyetTuDong(d.id, d.ma); kq.tu_duyet = (kq.tu_duyet ?? 0) + 1 } catch (e) { kq.loi.push(`tự duyệt dòng #${d.id}: ${String(e.message).slice(0, 120)}`) }
    }
  } catch (e) { kq.loi.push(`tự duyệt: ${String(e.message).slice(0, 120)}`) }

  // 3) Tin ⏳ đã được duyệt hết mã (trên Sheet / Portal / app / tự duyệt theo tên đã học) → đổi thành ✅.
  for (const [id, v] of Object.entries(tt.tin)) {
    if (v.bieu_tuong !== '⏳' || v.da_xoa || v.canh_bao_serial?.length) continue   // ⏳ vì serial: chờ duyệt ở /serial, không tự đổi
    if ((await db.conChoDuyet(id)) === 0) { try { await bieuTuong(token, id, '✅', '⏳', ch.kenh); v.bieu_tuong = '✅'; kq.len_xanh++ } catch (e) { kq.loi.push(`tin ${id}: ${e.message}`) } }
  }
  ghiTT(tt)

  // 4) Đồng bộ các tab sổ (áp ô "Mã duyệt"/"SL đếm" người gõ, ghi lại bảng).
  let serial = null
  if (sr) {
    try { const s = await sr.lay(); serial = { ds: await s.dsSerial(!!ch.testBatch), lichSu: await s.lichSu(!!ch.testBatch) } }
    catch (e) { kq.loi.push(`đọc serial cho Sheet: ${String(e.message).slice(0, 160)}`) }
    finally { await sr.dong() }
  }
  const so = await dongBoSheetCoAnh({ api, db, ch, serial })
  return JSON.stringify({ che_do: ch.cheDo, ...kq, sheet: { duyet: so.duyet, bo_qua: so.bo_qua, kiem_ke: so.kiem_ke, sua: so.sua, huy: so.huy, ghi: so.ghi, loi: so.loi } })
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
    ...(out.length ? [{ updateCells: { range: { sheetId: tab.sheetId, startRowIndex: 2, endRowIndex: 2 + out.length, startColumnIndex: 12, endColumnIndex: 13 },
      rows: out.map((r) => ({ values: [oLink(r[12], 'tin ↗')] })), fields: 'userEnteredValue,textFormatRuns' } }] : []),   // link gọn
  ] } })
  return tom
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  const [lenh, ...a] = process.argv.slice(2)
  const tu = a.includes('--tu') ? a[a.indexOf('--tu') + 1] : undefined
  const viec = {
    'xem-truoc': () => xemTruoc({ tu }),
    // Đồng bộ các tab sổ (Tồn, Nhật ký, Chờ duyệt, Kiểm kê, Báo cáo tháng, Danh mục mã); áp ô "Mã duyệt"/"SL đếm" người dùng đã gõ.
    // Chạy thật: học tên gọi đã soát → đọc kênh → ghi sổ + thả ✅/⏳/❌ → đọc lại tin sửa / huỷ tin xoá → đồng bộ Sheet.
    chay: () => chay({ tu }),
    // Xoá SẠCH các dòng sổ ghi từ kênh test (nhãn test_batch) — chạy TRƯỚC khi đổi che_do sang 'that'. Tên đã học giữ lại.
    // CHẠY LIÊN TỤC (launchd khởi động mỗi 5 phút): lặp `chay` mỗi ~20 giây trong ~4 phút 30 giây rồi thoát. Lượt không có gì mới
    // chỉ đọc (Discord + DB + vài ô Sheet), không ghi gì lên Google. Khoá file chống hai vòng chạy chồng.
    'theo-doi': async () => {
      const trong = Number(a.includes('--trong') ? a[a.indexOf('--trong') + 1] : 270) * 1000, moi = Number(a.includes('--moi') ? a[a.indexOf('--moi') + 1] : 20) * 1000
      const khoa = join(homedir(), 'Bots', '.state', 'kho-nx.khoa')
      // Khoá = PID tiến trình đang chạy. Tiến trình đó còn sống → thoát; đã chết (bị tắt đột ngột) → khoá mồ côi, lấy lại.
      if (existsSync(khoa)) {
        const pid = Number(readFileSync(khoa, 'utf8'))
        let song = false
        try { process.kill(pid, 0); song = pid !== process.pid } catch {}
        if (song) { await new Promise((ok) => setTimeout(ok, 30e3)); return `vòng khác (PID ${pid}) đang chạy — thoát` }
      }
      writeFileSync(khoa, String(process.pid))
      const den = Date.now() + trong
      // Chó canh (05/11/2026: lượt bị treo 5,5 giờ vì kết nối DB chết ngầm sau khi mạng chập chờn): quá hạn + 10 phút → tự
      // thoát; launchd KeepAlive bật lại vòng mới. Khoá mang PID tiến trình chết → vòng sau tự lấy lại.
      setTimeout(() => { console.error(new Date().toISOString(), 'theo-doi TREO quá hạn → tự thoát để launchd chạy lại'); process.exit(3) }, trong + 10 * 60e3).unref()
      let luot = 0
      try {
        while (Date.now() < den) {
          const t0 = Date.now()
          // Đang nghỉ vì hạn mức (Supabase 402 / 429): không gọi gì, chờ hết giờ nghỉ.
          if (Date.now() < (globalThis.__nghiDen ?? 0)) { await new Promise((ok) => setTimeout(ok, Math.min(moi, den - Date.now()))); continue }
          try {
            const r = JSON.parse(await chay({}))
            luot++
            // Bot ticket (admin/ticket/tk-chay.mjs) — mỗi ~30 giây, bật bằng kenh/ticket.json bat (giai đoạn thử: chỉ xem trước).
            if (Date.now() - (globalThis.__ticketLuc ?? 0) > 28e3) {
              globalThis.__ticketLuc = Date.now()
              try {
                const { cauHinhTicket, chayTicket, ketNoiTicket } = await import('../ticket/tk-chay.mjs')
                const chT = cauHinhTicket()
                if (chT.bat) {
                  // Nạp lại danh sách serial của bot ticket (~230 KB) khi dấu vân tay serial đổi (tối đa 6 giờ/lần); chưa có dấu → 30 phút như cũ.
                  const dauS = globalThis.__dauSerialApp, tk = globalThis.__ketNoiTk
                  if (!tk || Date.now() - tk.luc > (dauS ? 6 * 3600e3 : 30 * 60e3) || (dauS && tk.dau !== dauS)) globalThis.__ketNoiTk = { ...(await ketNoiTicket(chT)), luc: Date.now(), dau: dauS }
                  const t = await chayTicket({ token: env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN, ...globalThis.__ketNoiTk, ch: chT })
                  if (t.thu_tra_loi || t.loi.length) console.log(new Date().toISOString(), 'ticket:', JSON.stringify(t))
                }
              } catch (e) { console.error(new Date().toISOString(), 'lỗi ticket:', String(e?.message ?? e).slice(0, 200)) }
            }
            // Báo ticket MỚI tạo trên app lên Discord, tag chị Trang + anh Như (admin/ticket/tk-bao-moi.mjs) — mỗi ~60 giây,
            // bật bằng kenh/ticket.json bao_moi.bat. Hỏi DB một câu dấu vân tay (~40 byte) — đổi mới tải danh sách.
            if (Date.now() - (globalThis.__baoTkLuc ?? 0) > 55e3) {
              globalThis.__baoTkLuc = Date.now()
              try {
                const { cauHinhTicket } = await import('../ticket/tk-chay.mjs')
                const chB = cauHinhTicket().bao_moi
                if (chB?.bat && chB.kenh) {
                  const B = await import('../ticket/tk-bao-moi.mjs')
                  const { qApp } = await import('./db-app.mjs')
                  const tokenB = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
                  const { tt, kq } = await B.chayBaoMoi({ q: qApp, gui: B.guiKenhCoTag(tokenB, chB.kenh), ch: chB, tt: B.docTT() })
                  B.luuTT(tt)
                  if (kq.khoi_tao !== undefined || kq.bao.length || kq.loi) console.log(new Date().toISOString(), 'báo ticket mới:', JSON.stringify(kq))
                }
                globalThis.__baoTkLoi = null
              } catch (e) {
                const loi = String(e?.message ?? e).slice(0, 200)                 // cùng lỗi (vd chưa chạy SQL bot_ticket_moi) chỉ ghi log một lần
                if (loi !== globalThis.__baoTkLoi) console.error(new Date().toISOString(), 'lỗi báo ticket mới:', loi)
                globalThis.__baoTkLoi = loi
              }
            }
            // Báo đơn mới vào #báo-cáo-doanh-thu (admin/sales/bao-don.mjs) — mỗi ~60 giây, bật bằng kenh/kho-nx.json bao_don_bat. Chờ đơn nhập xong (yên 10 phút) mới báo; đơn đổi sau khi báo → sửa tin cũ.
            if (cauHinhNX().baoDon && Date.now() - (globalThis.__baoDonLuc ?? 0) > 55e3) {
              globalThis.__baoDonLuc = Date.now()
              try {
                const { baoDon, ketNoiThat } = await import('../sales/bao-don.mjs')
                globalThis.__ketNoiDon ??= await ketNoiThat()
                const b = await baoDon({ token: env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN, ketNoi: globalThis.__ketNoiDon })
                if (b.moi || b.khoi_tao || b.sua) console.log(new Date().toISOString(), 'báo đơn:', JSON.stringify(b))
              } catch (e) { console.error(new Date().toISOString(), 'lỗi báo đơn:', String(e?.message ?? e).slice(0, 200)) }
            }
            // Đơn nhập trên app → ghi về Google Sheet Sales (admin/sales/ghi-sheet.mjs) — mỗi ~60 giây, bật bằng kenh/don-app-sheet.json bat.
            if (Date.now() - (globalThis.__ghiSheetLuc ?? 0) > 55e3) {
              globalThis.__ghiSheetLuc = Date.now()
              try {
                const G = await import('../sales/ghi-sheet.mjs')
                const chG = G.cauHinhGhiSheet()
                if (chG.bat) {
                  globalThis.__ghiSheetKn ??= { ketNoi: await G.ketNoiThat(), api: await G.sheetsApi() }
                  const tokenG = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
                  const g = await G.ghiSheet({ ch: chG, ...globalThis.__ghiSheetKn, gui: chG.kenh_bao ? G.guiDiscordKenh(tokenG, chG.kenh_bao) : null })
                  if (g.khoi_tao !== undefined || g.lam.length || g.canh_bao.length) console.log(new Date().toISOString(), 'ghi Sheet Sales:', JSON.stringify(g))
                }
                globalThis.__ghiSheetLoi = null
              } catch (e) {
                const loi = String(e?.message ?? e).slice(0, 200)                 // cùng lỗi (vd chưa chạy SQL bot_ds_don_app) chỉ ghi log một lần
                if (loi !== globalThis.__ghiSheetLoi) console.error(new Date().toISOString(), 'lỗi ghi Sheet Sales:', loi)
                globalThis.__ghiSheetLoi = loi
              }
            }
            // Đơn Hannah Olala: file HO → báo Discord + ghi sổ Sales (admin/sales/hannah.mjs) — theo khung giờ gio_quet (mặc định 9h, 11h, 15h, 17h
            // giờ VN, mỗi khung một lượt; lượt lỗi → thử lại sau ~10 phút trong cùng khung), bật bằng kenh/hannah.json bat.
            if (Date.now() - (globalThis.__hannahLuc ?? 0) > 10 * 60e3) {
              try {
                const H = await import('../sales/hannah.mjs')
                const chH = H.cauHinhHannah()
                const luotH = chH.bat ? H.denLuot(chH) : null
                if (luotH) {
                  globalThis.__hannahLuc = Date.now()
                  const G = await import('../sales/ghi-sheet.mjs')
                  globalThis.__hannahIo ??= await H.ioThat(await G.sheetsApi())
                  const tokenH = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
                  const h = await H.chayHannah({ ch: chH, io: globalThis.__hannahIo, gui: G.guiDiscordKenh(tokenH, chH.kenh_bao), luot: luotH })
                  if (h.bao.length || h.ghi.length || h.dien_ma.length || h.cap_nhat.length || h.canh_bao.length || h.loi.length) console.log(new Date().toISOString(), 'Hannah:', JSON.stringify(h))
                }
                globalThis.__hannahLoi = null
              } catch (e) {
                const loi = String(e?.message ?? e).slice(0, 200)
                if (loi !== globalThis.__hannahLoi) console.error(new Date().toISOString(), 'lỗi Hannah:', loi)
                globalThis.__hannahLoi = loi
              }
            }
            // Sheet lỗi CTS20 ↔ ticket CSKH (admin/ticket/sheet-cts20.mjs) — mỗi ~10 phút, bật bằng kenh/ticket-sheet-cts20.json bat.
            if (Date.now() - (globalThis.__cts20Luc ?? 0) > 55e3) {
              globalThis.__cts20Luc = Date.now()
              try {
                const C = await import('../ticket/sheet-cts20.mjs')
                const k = await C.chayDinhKy()
                if (k) {
                  if (k.chua_ap_db && !globalThis.__cts20ChuaAp) console.log(new Date().toISOString(), 'Sheet CTS20:', C.CHUA_AP_DB)
                  globalThis.__cts20ChuaAp = !!k.chua_ap_db
                  const { chua_ap_db, ...gon } = k
                  if (k.loi || k.viec.length || k.canh_bao.length) console.log(new Date().toISOString(), 'Sheet CTS20:', JSON.stringify(gon))
                }
                globalThis.__cts20Loi = null
              } catch (e) {
                const loi = String(e?.message ?? e).slice(0, 200)
                if (loi !== globalThis.__cts20Loi) console.error(new Date().toISOString(), 'lỗi Sheet CTS20:', loi)
                globalThis.__cts20Loi = loi
              }
            }
            const coViec = r.moi || r.sua || r.xoa || r.len_xanh || r.loi.length || r.sheet.ghi?.length || r.sheet.loi.length
            if (coViec) console.log(new Date().toISOString(), JSON.stringify(r))
          } catch (e) {
            console.error(new Date().toISOString(), 'lỗi lượt:', String(e?.message ?? e).slice(0, 300))
            if (laLoiHanMuc(e)) {                            // 20/11/2026: bị khoá 402 mà vẫn gọi lại mỗi 20 giây → nay nghỉ 30 phút
              globalThis.__nghiDen = Date.now() + NGHI_HAN_MUC_MS
              console.error(new Date().toISOString(), `HẠN MỨC: nghỉ ${NGHI_HAN_MUC_MS / 60e3} phút, không gọi DB/Discord`)
            }
          }
          logLuuLuong()
          const nghi = moi - (Date.now() - t0)
          if (Date.now() + Math.max(nghi, 0) >= den) break
          if (nghi > 0) await new Promise((ok) => setTimeout(ok, nghi))
        }
      } finally { logLuuLuong(0); try { (await import('node:fs')).unlinkSync(khoa) } catch {} }
      return `${new Date().toISOString()} theo-doi xong ${luot} lượt`
    },
    'don-test': async () => {
      const n = cauHinhNX(), nhan = JSON.parse(readFileSync(fileURLToPath(new URL('../../kenh/kho-nx.json', import.meta.url)), 'utf8')).test_batch || 'kenh-test'
      const x = await sb().donTest(nhan)
      let s = 0
      if (n.serialBat) { const k = await ketNoiSerial(urlSerial()); try { s = await k.donTest(nhan) } finally { await k.dong() } }
      return `Đã xoá ${x?.length ?? 0} dòng sổ test + ${s} sự kiện / serial chờ duyệt test (chế độ hiện tại: ${n.cheDo})`
    },
    // Chuyển thư mục ảnh của các tin đã ghi (cây cũ "Ảnh kho NX (bot)") sang cây mới trong drive_goc. Giữ nguyên id thư mục → link trên sổ / Sheet không đổi.
    'chuyen-anh': async () => {
      const ch = cauHinhNX(); if (!ch.driveGoc) throw new Error('Chưa đặt drive_goc trong kenh/kho-nx.json')
      const tt = docTT(), dv = await drive(), db = sb(), ra = []
      for (const [id, v] of Object.entries(tt?.tin ?? {})) {
        if (!v.anh?.thu_muc || v.anh.cay === 'moi') continue
        const ngay = (await db.ngayCuaTin(id)) ?? new Date(v.luc).toISOString().slice(0, 10)
        await dv.chuyen(v.anh.thu_muc, await thuMucNgay(dv, ch, ngay)); v.anh.cay = 'moi'; ra.push(`${id} → ${duongDanAnh(ngay, ch).join(' / ')}`)
      }
      ghiTT(tt)
      return `Đã chuyển ${ra.length} thư mục ảnh sang cây mới:\n${ra.join('\n')}`
    },
    'dong-bo-sheet': async () => { const ch = cauHinhNX(); const { anh_chup, ...r } = await dongBoSheetCoAnh({ api: await sheets(), db: sb({ dot3: ch.dot3 }), ch }); return JSON.stringify(r, null, 1) },
  }[lenh]
  if (!viec) { console.error('dùng: node admin/kho/nx-chay.mjs xem-truoc [--tu YYYY-MM-DD] | dong-bo-sheet | chay [--tu YYYY-MM-DD] | theo-doi [--trong 270] [--moi 20] | don-test | chuyen-anh'); process.exit(2) }
  viec().then((x) => console.log(x)).catch((e) => { console.error(String(e?.message ?? e).replace(/(key|token|secret)["'=:\s]+[^\s"',}]+/gi, '$1=***')); process.exit(1) })
}

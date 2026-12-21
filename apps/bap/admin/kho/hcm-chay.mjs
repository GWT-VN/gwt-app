// Bot kho HCM: Eton CCP (đọc) → wh_master (HCM) → tin thông báo Discord; lỗi báo DM qua Bắp (chống lặp, hcm-so.quyetBaoLoi).
//   node admin/kho/hcm-chay.mjs luot                  một lượt (launchd)
//   node admin/kho/hcm-chay.mjs dang-nhap             mở CCP có giao diện, đăng nhập, đóng cửa sổ
//   node admin/kho/hcm-chay.mjs nap-cu --tu YYYY-MM-DD  nạp lịch sử, KHÔNG gửi tin, in tổng qty có dấu theo mã
import { existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { taoGhepMa, dongSo, gopTrungKhoa, tinThongBao, quyetBaoLoi } from './hcm-so.mjs'
import { LoiDangNhap } from './hcm-doc.mjs'
import { demLuuLuong } from './bo-dem.mjs'

export const TRANG_THAI = join(homedir(), 'Bots', 'logs', 'khohcm-trang-thai.json')
const env = (f) => (existsSync(f) ? Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')])) : {})
const ngayVN = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10)
const tom = (e, n = 200) => String(e?.message ?? e).slice(0, n)
const luiNgay = (ngay, n) => new Date(Date.parse(`${ngay}T00:00:00Z`) - n * 86400e3).toISOString().slice(0, 10)

export function docTrangThai(file = TRANG_THAI) {
  try { const t = JSON.parse(readFileSync(file, 'utf8')); return { tin: t.tin ?? {}, mo: t.mo ?? {} } } catch { return { tin: {}, mo: {} } }
}
export function ghiTrangThai(tt, file = TRANG_THAI) {
  mkdirSync(dirname(file), { recursive: true })
  const tam = `${file}.tmp`
  writeFileSync(tam, JSON.stringify(tt, null, 1)); renameSync(tam, file)
}

/**
 * Đọc + ghi sổ phần chung của lượt thường và nap-cu. Lỗi trả về {loi}, không ném.
 * Ghi lô lỗi (1 dòng độc: trigger WHE01 serial, FK…) → ghi lại từng dòng; dòng vẫn lỗi bỏ qua, nằm ở loiGhi,
 * và bị loại khỏi `dongs` (không báo tin) — lượt sau daCo không thấy nên thử lại.
 */
async function docVaGhi({ doc, db, tu, den, luc }) {
  let items
  try { items = await doc({ tu, den }) } catch (e) {
    return { loi: { loai: e instanceof LoiDangNhap ? 'dang_nhap' : 'eton_loi', chi_tiet: String(e?.message ?? e).slice(0, 200) } }
  }
  try {
    const [catalog, aliasSp, whAlias] = await Promise.all([db.danhMuc(), db.aliasSp(), db.whAlias()])
    const ghep = taoGhepMa({ catalog, aliasSp, whAlias })
    const canh_bao = [], dongs = []
    const g = gopTrungKhoa(items)
    if (g.trung.length) canh_bao.push(`Eton trùng khoá, đã gộp qty (${g.trung.length}): ${g.trung.slice(0, 3).join(', ')}`)
    for (const it of g.items) {
      const r = dongSo(it, ghep, { luc }); dongs.push(r.dong); if (r.canh_bao) canh_bao.push(r.canh_bao)
    }
    const co = await db.daCo(dongs.map((d) => d.eton_key))
    let moi = dongs.filter((d) => !co.has(d.eton_key))
    const hong = []
    if (moi.length) {
      try { await db.ghi(moi) } catch {
        for (const d of moi) try { await db.ghi([d]) } catch (e) { hong.push([d.eton_key, tom(e, 80)]) }
      }
    }
    const boQua = new Set(hong.map(([k]) => k))
    moi = moi.filter((d) => !boQua.has(d.eton_key))
    const tenMa = new Map(catalog.map((c) => [c['Mã nội bộ'], c['Tên ngắn gọn (đề xuất)']]))
    const loiGhi = hong.length ? { loai: 'ghi_loi', chi_tiet: `bỏ qua ${hong.length} dòng: ${hong.map(([k, m]) => `${k}: ${m}`).join(' ; ')}`.slice(0, 300) } : null
    return { dongs: dongs.filter((d) => !boQua.has(d.eton_key)), moi, canh_bao, tenMa, loiGhi }
  } catch (e) { return { loi: { loai: 'ghi_loi', chi_tiet: tom(e) } } }
}

/**
 * Một lượt. doc({tu,den}) → Items; db = dbHcm; gui(kenh, nd) → id tin; dm(nhan); ch = {kenh, bat_dau, lui_ngay};
 * biChan = mảng URL bị chặn (moTrinhDuyet đẩy vào). Đọc lỗi → không ghi, không gửi.
 * Tin báo cho MỌI chứng từ ngày >= bat_dau chưa có trong tt.tin (kể cả dòng ghi từ lượt trước → gửi lỗi thì lượt sau gửi lại).
 */
export async function chayLuot({ doc, db, gui, dm, ch, tt, homNay, biChan = [], luc = new Date().toISOString() }) {
  tt = { ...tt, tin: { ...(tt?.tin ?? {}) } }
  const kq = { moi: 0, tin: 0, canh_bao: [], loi: null }
  const r = await docVaGhi({ doc, db, tu: luiNgay(homNay, ch.lui_ngay ?? 7), den: homNay, luc })
  const chan = [...new Set(biChan)].slice(0, 3).join(' ')
  if (r.loi) kq.loi = chan ? { ...r.loi, chi_tiet: `${r.loi.chi_tiet} | bị chặn: ${chan}` } : r.loi
  else {
    kq.moi = r.moi.length; kq.canh_bao = r.canh_bao
    const mocTin = String(ch.bat_dau).slice(0, 10)
    const can = r.dongs.filter((d) => d.ngay >= mocTin && !(d.eton_key.split('|')[0] in tt.tin))
    try {
      for (const t of tinThongBao(can, r.tenMa)) {
        tt.tin[t.chung_tu] = await gui(ch.kenh, t.noi_dung) ?? true; kq.tin++
      }
    } catch (e) { kq.loi = { loai: 'ghi_loi', chi_tiet: tom(e) } }
    if (!kq.loi && r.loiGhi) kq.loi = r.loiGhi
    if (!kq.loi && chan) kq.loi = { loai: 'bi_chan', chi_tiet: chan }
  }
  const q = quyetBaoLoi(tt, { loi: kq.loi }, luc)
  tt = { ...tt, ...q.trangThai }
  if (q.nhan) await dm(q.nhan)
  return { tt, ket_qua: kq }
}

/** nap-cu: ghi sổ tu..homNay, không gửi tin; mọi chứng từ ghi được vào tt.tin (đã báo). Trả {tt, tong:{mã→qty có dấu}, loi} (loi = dòng bị bỏ qua, nếu có). */
export async function napCu({ doc, db, tt, tu, homNay, luc = new Date().toISOString() }) {
  const r = await docVaGhi({ doc, db, tu, den: homNay, luc })
  if (r.loi) return { tt, tong: {}, loi: r.loi }
  const tin = { ...tt.tin }, tong = {}
  for (const d of r.dongs) {
    tin[d.eton_key.split('|')[0]] ??= true
    const ma = d.internal_code ?? `(chưa mã) ${d.raw_name}`
    tong[ma] = (tong[ma] ?? 0) + (d.loai === 'Xuất' ? -d.qty : d.qty)   // quy ước wh__qty_dau
  }
  return { tt: { ...tt, tin }, tong, loi: r.loiGhi }
}

const loc = (v) => `"${String(v).replace(/[\\"]/g, '\\$&')}"`

/** REST Masterdata (cùng khuôn sb() của nx-chay). */
export function dbHcm(e) {
  if (!e.SUPABASE_URL?.includes('qynpywysgltspmgnhhga') || !e.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Thiếu SUPABASE_URL/KEY (Masterdata) trong admin.env')
  const h = { apikey: e.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${e.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' }
  const goi = async (path, init = {}) => {
    const r = await fetch(`${e.SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { ...h, ...(init.headers ?? {}) } })
    const txt = await r.text()
    demLuuLuong('masterdata', Buffer.byteLength(txt) + 400)
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${txt.slice(0, 200)}`)
    return txt ? JSON.parse(txt) : null
  }
  return {
    danhMuc: () => goi(`catalog_item?select=${encodeURIComponent('"Mã nội bộ","Mã đối tác/Kho","Tên ngắn gọn (đề xuất)"')}`),
    aliasSp: () => goi('product_code_alias?select=alias,internal_code'),
    whAlias: () => goi('wh_alias?select=raw_norm,internal_code'),
    daCo: async (khoas) => {
      const co = new Set()
      for (let i = 0; i < khoas.length; i += 100) {
        const ds = khoas.slice(i, i + 100)
        for (const x of await goi(`wh_master?select=eton_key&eton_key=in.(${encodeURIComponent(ds.map(loc).join(','))})`)) co.add(x.eton_key)
      }
      return co
    },
    ghi: (dongs) => dongs.length ? goi('wh_master?on_conflict=eton_key', { method: 'POST', body: JSON.stringify(dongs),
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } }) : null,
  }
}

/** Lỗi trước khi chạy được lượt (cấu hình, env Supabase…): báo DM 1 lần (mo.cau_hinh), lượt sạch kế tiếp tự xoá + báo chạy lại. */
export async function baoLoiCauHinh({ tt, dm, e, luc = new Date().toISOString() }) {
  const q = quyetBaoLoi(tt, { loi: { loai: 'cau_hinh', chi_tiet: tom(e) } }, luc)
  if (q.nhan) await dm(q.nhan)
  return { ...tt, ...q.trangThai }
}

export function cauHinhHcm(file = fileURLToPath(new URL('../../kenh/kho-hcm.json', import.meta.url))) {
  const c = JSON.parse(readFileSync(file, 'utf8'))
  const kenh = c.che_do === 'that' ? c.kenh_that : c.kenh_test
  if (!kenh) throw new Error(`kenh/kho-hcm.json: che_do '${c.che_do}' nhưng chưa có id kênh (kenh_that trống)`)
  return { kenh, bat_dau: c.bat_dau, lui_ngay: c.lui_ngay ?? 7 }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [lenh, ...a] = process.argv.slice(2)
  const tu = a.includes('--tu') ? a[a.indexOf('--tu') + 1] : undefined
  const { moTrinhDuyet, docNhapXuat } = await import('./hcm-doc.mjs')
  const { guiKenh } = await import('../sales/bao-don.mjs')
  const { dmDung } = await import('../chung/dm.mjs')
  const admin = env(join(homedir(), 'Bots', '.secrets', 'admin.env'))
  const token = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
  const dm = (t) => dmDung(t, { env: { DISCORD_BOT_TOKEN: token, DUNG_USER_ID: admin.DUNG_USER_ID } })
  if (lenh === 'luot' && (!token || !admin.DUNG_USER_ID)) {
    console.error('Thiếu DISCORD_BOT_TOKEN (~/.claude/channels/discord/.env) hoặc DUNG_USER_ID (admin.env): không gửi tin/DM được, dừng.')
    process.exit(1)
  }
  try {
    if (lenh === 'dang-nhap') {
      // Treo trình duyệt (CEO chốt 26/11): mở CÓ cửa sổ + cổng nội bộ; các lượt bot mở tab trong trình duyệt này. Chạy trong tmux.
      const { ctx, page } = await moTrinhDuyet({ giu: true })
      await page.goto('https://ccp.eton.vn/ActionCenter').catch(() => {})   // mở sẵn trang CCP (→ trang đăng nhập), không để about:blank
      console.log('Đăng nhập CCP Eton trong cửa sổ vừa mở (tích ghi nhớ nếu có), rồi CỨ ĐỂ cửa sổ mở — bot dùng chung trình duyệt này.')
      await ctx.waitForEvent('close', { timeout: 0 })
    } else if (lenh === 'luot' || lenh === 'nap-cu') {
      const ch = cauHinhHcm(), db = dbHcm(admin), tt = docTrangThai(), homNay = ngayVN()
      const biChan = []
      let tr   // mở trình duyệt khi cần, trong doc: lỗi mở (khoá hồ sơ, thiếu Chromium) thành eton_loi, đi đường báo lỗi chung
      const doc = async (kt) => docNhapXuat((tr ??= await moTrinhDuyet({ biChan: (m, u) => biChan.push(`${m} ${u}`) })).page, kt)
      try {
        if (lenh === 'luot') {
          const r = await chayLuot({ doc, db, gui: (k, nd) => guiKenh(token, k, nd), dm, ch, tt, homNay, biChan })
          ghiTrangThai(r.tt)
          console.log(`${new Date().toISOString()} moi=${r.ket_qua.moi} tin=${r.ket_qua.tin} loi=${r.ket_qua.loi?.loai ?? '-'}`, ...r.ket_qua.canh_bao)
          if (r.ket_qua.loi) process.exitCode = 1
        } else {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(tu ?? '')) throw new Error('nap-cu cần --tu YYYY-MM-DD')
          const r = await napCu({ doc, db, tt, tu, homNay })
          if (r.loi) { console.error(`nap-cu lỗi ${r.loi.loai}: ${r.loi.chi_tiet}`); process.exitCode = 1 }
          ghiTrangThai(r.tt)   // lỗi đọc: tt không đổi; dòng bị bỏ qua: chứng từ đã ghi vẫn vào tt.tin
          if (Object.keys(r.tong).length) {
            console.log(`Tổng qty có dấu theo mã (${tu} → ${homNay}):`)
            for (const [ma, q] of Object.entries(r.tong).sort()) console.log(`${ma}\t${q}`)
          }
        }
      } finally { if (tr) await tr.dong() }
    } else console.error('Dùng: luot | dang-nhap | nap-cu --tu YYYY-MM-DD')
  } catch (e) {
    console.error(String(e?.message ?? e)); process.exitCode = 1
    if (lenh === 'luot') ghiTrangThai(await baoLoiCauHinh({ tt: docTrangThai(), dm, e }))
  }
}

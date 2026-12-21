#!/usr/bin/env node
// THÊM NGƯỜI VÀO CHẤM CÔNG — một lệnh, đủ các bước (chuẩn hoá 04/11/2026 sau 2 lần làm tay cho Hồ Tùng Hiệp, Vũ Ngân Hà).
//
//   node cham-cong/them-nguoi.mjs --id <Discord user id> --ten "<Tên tab>" --loai official|intern [--tu YYYY-MM] [--chay-thu]
//   (chạy từ thư mục admin/bo-may)
//
// Các bước:
//   1. Kiểm: id chưa có trong members.json, tên tab chưa ai dùng.
//   2. Tạo TAB "<Tên>" trong Sheet chung của nhóm (roots.<loai>.sheetId) — chưa có thì tạo; có rồi thì dùng (vd tab cũ để lại).
//   3. Tạo THƯ MỤC ẢNH "<Tên>" trong roots.<loai>.imageRootId.
//   4. Thêm dòng vào members.json (một dòng, cuối danh sách). Bắp đọc file này mỗi lệnh → có hiệu lực ngay, không cần khởi động lại.
//   5. GHI BÙ tin người đó đã nhắn trước khi được thêm (từ tháng --tu, mặc định tháng này): chamcong.mjs run --only <id> --no-state
//      --all-history --quiet theo từng tháng.
//   6. ĐÁNH DẤU các tin vừa ghi bù là "đã xử lý" (stateSheet) — nếu không, lượt quét bù khi Bắp khởi động lại sẽ ghi LẠI chúng
//      (giờ vào lấy SỚM NHẤT → một tin gõ "2h29" ý 14h29 sẽ đè giờ vào đúng).
//   7. BÁO GIỜ ĐÁNG NGỜ để sửa tay: giờ ra < 12:00 hoặc < giờ vào (vd "check out 6:33" gửi lúc 18:37 = 18:33), giờ vào gửi buổi chiều
//      mà ghi < 12:00 (gõ kiểu 12 giờ, hoặc tin nhiều dòng mà dòng giờ ra không ghi ngày nên bộ máy bỏ qua — gặp với Vũ Ngân Hà 02/11). Luật bộ máy là giờ 24h (Dũng chốt 18/07) nên bot KHÔNG tự cộng 12 — người sửa ô trên Sheet.
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { homedir } from 'node:os'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BO_MAY = path.resolve(__dirname, '..')
const FILE_TV = path.join(__dirname, 'members.json')

/** "9:16" → phút. */
export const phut = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0) }
/** Giờ gửi tin (VN, phút trong ngày) từ timestamp Discord. */
export const phutGui = (iso) => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes() }

/** Kết quả ghi bù [{id, date, type, time, guiLuc?}] → danh sách giờ đáng ngờ [{date, type, time, ly_do}]. */
export function gioDangNgo(ds) {
  const ra = [], theoNgay = new Map()
  for (const r of ds) { const k = r.date; if (!theoNgay.has(k)) theoNgay.set(k, []); theoNgay.get(k).push(r) }
  for (const [date, l] of theoNgay) {
    const vao = l.filter((r) => r.type === 'checkin'), raa = l.filter((r) => r.type === 'checkout')
    const vaoSom = vao.length ? Math.min(...vao.map((r) => phut(r.time))) : null
    for (const r of raa) {
      if (phut(r.time) < 12 * 60) ra.push({ ...r, ly_do: `giờ ra ${r.time} buổi sáng — có lẽ ${phut(r.time) / 60 + 12 | 0}:${r.time.split(':')[1]} (gõ kiểu 12 giờ)` })
      else if (vaoSom != null && phut(r.time) < vaoSom) ra.push({ ...r, ly_do: `giờ ra ${r.time} sớm hơn giờ vào` })
    }
    for (const r of vao) {
      if (r.guiLuc != null && r.guiLuc >= 12 * 60 && phut(r.time) < 12 * 60)
        ra.push({ ...r, ly_do: raa.length ? `tin gửi buổi chiều nhưng ghi giờ vào ${r.time} — có lẽ ${phut(r.time) / 60 + 12 | 0}:${r.time.split(':')[1]}`
          : `tin gửi buổi chiều chỉ đọc được giờ vào ${r.time}, chưa có giờ ra — xem tin: có dòng giờ ra bị sót (dòng không ghi ngày bộ máy bỏ qua)?` })
    }
  }
  return ra
}

/** Chèn một thành viên vào cuối mảng members (giữ định dạng một-dòng-một-người của file). */
export function chenThanhVien(noiDung, tv) {
  const dong = `    ${JSON.stringify(tv).replace(/":/g, '": ').replace(/,"/g, ', "').replace(/^\{/, '{ ').replace(/\}$/, ' }')}`
  const i = noiDung.lastIndexOf('}\n  ]')
  if (i < 0) throw new Error('members.json không đúng khuôn (không thấy cuối mảng members)')
  return noiDung.slice(0, i + 1) + ',\n' + dong + noiDung.slice(i + 1)
}

const thamSo = (a, k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined)

async function main(a) {
  const id = thamSo(a, '--id'), ten = thamSo(a, '--ten'), loai = thamSo(a, '--loai'), tu = thamSo(a, '--tu'), thu = a.includes('--chay-thu')
  if (!/^\d{15,22}$/.test(id ?? '') || !ten || !['official', 'intern'].includes(loai)) {
    console.error('dùng: node cham-cong/them-nguoi.mjs --id <Discord id> --ten "<Tên tab>" --loai official|intern [--tu YYYY-MM] [--chay-thu]'); process.exit(2)
  }
  // Khoá: Discord token của Bắp + kênh chấm công + OAuth Google (cùng tài khoản bộ máy).
  const env = (f) => Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')]))
  process.env.ATTENDANCE_CHANNEL_ID ??= env(path.join(homedir(), 'Bots', '.secrets', 'admin.env')).ATTENDANCE_CHANNEL_ID
  process.env.DISCORD_BOT_TOKEN ??= env(path.join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
  process.env.GOOGLE_OAUTH_CREDENTIALS_JSON ??= readFileSync(path.join(BO_MAY, 'credentials.json'), 'utf8')
  process.env.GOOGLE_OAUTH_TOKEN_JSON ??= readFileSync(path.join(BO_MAY, 'token.json'), 'utf8')
  const { getSheets, getDrive, markProcessed } = await import('./chamcong.mjs')

  // 1) kiểm
  const cfg = JSON.parse(readFileSync(FILE_TV, 'utf8')), goc = cfg.roots?.[loai]
  if (!goc?.sheetId || !goc?.imageRootId) throw new Error(`members.json thiếu roots.${loai}`)
  const cu = cfg.members.find((m) => m.userId === id)
  if (cu) throw new Error(`Discord id ${id} đã có trong chấm công (tab "${cu.tab}")`)
  if (cfg.members.some((m) => m.tab === ten && m.type === loai)) throw new Error(`Tab "${ten}" đã có người dùng`)
  const sheets = getSheets(), drive = getDrive(), log = (x) => console.log(x)

  // 2) tab
  const meta = await sheets.spreadsheets.get({ spreadsheetId: goc.sheetId, fields: 'properties.title,sheets.properties.title' })
  if (meta.data.sheets.some((s) => s.properties.title === ten)) log(`• Tab "${ten}" đã có sẵn trong "${meta.data.properties.title}" — dùng lại`)
  else if (!thu) { await sheets.spreadsheets.batchUpdate({ spreadsheetId: goc.sheetId, requestBody: { requests: [{ addSheet: { properties: { title: ten } } }] } }); log(`• Đã tạo tab "${ten}" trong "${meta.data.properties.title}"`) }
  // 3) thư mục ảnh
  const q = `name='${ten.replace(/'/g, "\\'")}' and '${goc.imageRootId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
  let f = (await drive.files.list({ q, fields: 'files(id)', supportsAllDrives: true, includeItemsFromAllDrives: true })).data.files?.[0]
  if (!f && !thu) f = (await drive.files.create({ requestBody: { name: ten, mimeType: 'application/vnd.google-apps.folder', parents: [goc.imageRootId] }, fields: 'id', supportsAllDrives: true })).data
  log(`• Thư mục ảnh: ${f?.id ?? '(chạy thử — chưa tạo)'}`)
  // 4) members.json
  const tv = { userId: id, name: ten, type: loai, tab: ten, imageFolderId: f?.id ?? '', email: '', hop_dong: '', trang_thai: '' }
  if (thu) { log('• (chạy thử) dừng trước khi ghi members.json + ghi bù'); return }
  writeFileSync(FILE_TV, chenThanhVien(readFileSync(FILE_TV, 'utf8'), tv)); JSON.parse(readFileSync(FILE_TV, 'utf8'))
  log('• Đã thêm vào members.json')

  // 5) ghi bù từng tháng
  const nay = new Date(Date.now() + 7 * 3600e3), [y0, m0] = (tu ?? `${nay.getUTCFullYear()}-${nay.getUTCMonth() + 1}`).split('-').map(Number)
  const ketQua = []
  for (let y = y0, m = m0; y < nay.getUTCFullYear() || (y === nay.getUTCFullYear() && m <= nay.getUTCMonth() + 1); m === 12 ? (y++, m = 1) : m++) {
    const out = execFileSync(process.execPath, ['cham-cong/chamcong.mjs', 'run', '--no-state', '--all-history', '--quiet', `--month=${m}`, `--year=${y}`, `--only=${id}`],
      { cwd: BO_MAY, env: process.env, encoding: 'utf8', maxBuffer: 50e6 })
    const j = JSON.parse(out.slice(out.indexOf('{')))
    ketQua.push(...(j.results ?? []).filter((r) => !r.err))
    log(`• Ghi bù ${String(m).padStart(2, '0')}/${y}: ${j.written ?? 0} lần chấm${j.failed ? `, ${j.failed} lỗi` : ''}`)
  }
  // 6) đánh dấu đã xử lý
  const ids = [...new Set(ketQua.map((r) => r.id))]
  await markProcessed(sheets, cfg.stateSheetId, ids)
  log(`• Đã đánh dấu ${ids.length} tin là đã xử lý`)
  // 7) giờ đáng ngờ (giờ gửi = từ snowflake id Discord)
  const guiLuc = (sid) => phutGui(new Date(Number((BigInt(sid) >> 22n) + 1420070400000n)).toISOString())
  const ng = gioDangNgo(ketQua.map((r) => ({ ...r, guiLuc: guiLuc(r.id) })))
  if (ng.length) { log(`\n⚠️ ${ng.length} giờ ĐÁNG NGỜ — kiểm và sửa tay ô trên tab "${ten}":`); for (const r of ng) log(`   ${r.date} ${r.type === 'checkin' ? 'vào' : 'ra'} ${r.time}: ${r.ly_do}`) }
  log(`\nXong. Sheet: https://docs.google.com/spreadsheets/d/${goc.sheetId}`)
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((e) => { console.error('LỖI:', e.message); process.exit(1) })
}

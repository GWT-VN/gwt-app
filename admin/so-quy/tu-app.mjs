// admin/so-quy/tu-app.mjs — job soquy-app (launchd mỗi 60 giây, qua mac/chay-dinh-ky.sh — script đó GIỮ khoá ghi chung
// ~/Bots/.khoa/admin-ghi cho mọi job, nên file này KHÔNG gọi voiKhoa: tự lấy lại là tự khoá chết).
// Khoản chị Hiền nhập trên Portal (bảng cashbook.requests + ảnh/PDF trong bucket cashbook-uploads) → ghi y hệt đường Discord:
// chặn trùng (chanTrung) → folder Drive (archiveTransaction, msgId giả app-<id>) → dòng sổ (buildFundRow) → commit + _state
// → mirror MỘT lần → da_ghi (Portal thấy da_ghi là tải lại bảng sổ, nên bảng phải có dòng trước).
// Dòng dựng từ các ô đã chọn trên app — KHÔNG đọc chữ diễn giải để đổi quỹ. Mọi luật lấy từ bộ máy, không chép.
// Chế độ (tu-app.json, đọc mỗi lượt — đổi chỉ cần git pull): nhap = đọc sổ thật, dựng preview → xem_truoc, KHÔNG ghi gì;
// that = ghi thật (đầu lượt mọi xem_truoc → huy, không bao giờ được ghi). Thứ khác → nhap.
// spec: GWT-Admin-Portal docs/superpowers/specs/2026-12-10-so-tien-nhap-tren-app-design.md
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import * as booksThat from '../bo-may/xet-duyet-chi-phi/books.mjs'
import * as driveThat from '../bo-may/xet-duyet-chi-phi/drive.mjs'
import { mirror as mirrorThat } from '../bo-may/xet-duyet-chi-phi/mirror.mjs'
import { CHANS, BOOKS, chanTrung, dongCuaKhoan } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'
import * as sbThat from './sb-app.mjs'

// Như so-quy/mot-tin.mjs: che chuỗi dài kiểu ID sheet/Drive/token trong lỗi lọt từ thư viện.
const che = (e) => new Error(String(e?.message ?? e).replace(/[A-Za-z0-9_-]{25,}/g, '…'))
// Cột D Người = đúng chuỗi tên chị Hiền ở kênh Discord (chặn trùng so được với khoản từ Discord), không suy từ tài khoản đăng nhập.
const ID_HIEN = '1481522492966305882'
const THU_TOI_DA = 3
// Lỗi cho người nhập (lưu vào error); chiTiet chỉ ra log (dòng ✗ → chay-dinh-ky.sh DM anh Dũng).
const loi = (error, e, them = {}) => Object.assign(new Error(error), { error, chiTiet: e && che(e).message }, them)

// THUẦN: một yêu cầu → khoản như route() trả cho kênh Hiền.
export function buildEntry(req, { books = booksThat, persons = CHANS._persons, link = '' } = {}) {
  const quy = req.book === 'tam_ung' ? 'tamung' : 'tienmat'
  const loai = req.kind === 'thu' ? 'thu' : 'chi'
  const ngay = books.toDMY(req.entry_date)
  const hoaDon = loai === 'thu' ? null : req.has_invoice || 'Không'
  const ghiChu = [req.note, 'Nhập trên app'].filter(Boolean).join('; ')
  const p = { amount: Number(req.amount), ngay, noiDung: req.description, hoaDon, ghiChu }
  const row = books.buildFundRow({ loai, ngay, dienGiai: p.noiDung, nguoi: persons[ID_HIEN], hoaDon, amount: p.amount, link, ghiChu })
  return { book: 'hien', quy, tab: BOOKS.hien.tabs[quy], loai, p, row }
}

// Đường folder dự kiến (preview chế độ nháp) — như archiveTransaction dựng; NN chỉ biết lúc ghi thật.
const folderDuKien = (e) => {
  const [, mm, yyyy] = e.p.ngay.split('/')
  return `${e.quy === 'tamung' ? '02. Sổ tạm ứng' : '01. Sổ tiền mặt'}/${yyyy}.${mm}/${e.loai === 'thu' ? '01. Thu' : '02. Chi'}/NN. ${driveThat.cleanName(e.p.noiDung, 60)}`
}

export async function runOnce({ sb, books, drive, mirror, readBook, loadProcessed, cheDo, now = () => new Date(), log = console.log }) {
  const that = cheDo === 'that', b = BOOKS.hien
  const kq = { done: 0, failed: 0, previewed: 0 }
  if (that) {
    try { for (const r of await sb.listByStatus('xem_truoc')) await sb.updateRequest(r.id, { status: 'huy' }, { status: 'xem_truoc' }) }
    catch (e) { log(`✗ không huỷ được khoản xem trước — ${che(e).message}`) }
  }
  const reqs = await sb.claimRequests(5)
  if (!reqs.length) return kq
  let seen, dongSo // đọc lười một lần mỗi lượt; đọc hỏng thì yêu cầu sau đọc lại
  const daVaoSo = [] // [req, patch, khop] đã vào Sheet — chờ mirror rồi mới báo da_ghi

  // Tệp chỉ xoá khỏi bucket sau da_ghi; hỏng chỉ ghi log (không ✗ — sổ đã đúng).
  async function xoaTep(req) {
    try { await sb.removeFiles(req.image_paths) } catch (e) { log(`⚠ khoản ${req.id}: đã ghi sổ, xoá tệp trong bucket lỗi — ${che(e).message}`) }
  }
  async function xuLy(req, khop) {
    const msgId = `app-${req.id}`, processed_at = now().toISOString()
    try { seen ??= await loadProcessed(b.sheetId) } catch (err) { throw loi('Không đọc được sổ để kiểm trùng — thử lại sau', err) }
    if (seen.has(msgId)) { // lượt trước chết sau commit → sổ đã có dòng (Drive có tệp từ trước commit)
      daVaoSo.push([req, { status: 'da_ghi', processed_at }, khop])
      return null
    }
    if (req.attempts > THU_TOI_DA) throw loi('Bot thử ghi 3 lần không được — báo anh Dũng')
    try { dongSo ??= await readBook(b.sheetId, Object.values(b.tabs || {})) } catch (e) { throw loi('Không đọc được sổ để kiểm trùng — thử lại sau', e) }
    const e = buildEntry(req, { books })
    if (!req.force_duplicate) {
      const k = chanTrung({ loai: 'ghi', p: e.p, rt: e }, dongSo, { giu: false })
      if (k.loai !== 'ghi') throw loi(k.reason, null, { nghiepVu: true }) // nghi trùng: việc bình thường (app có "Vẫn ghi"), không DM
    }
    if (!that) {
      const preview = { tab: e.tab, loai: e.loai, amount: e.p.amount, ngay: e.p.ngay, dienGiai: e.p.noiDung, hoaDon: e.row[4], nguoi: e.row[3], folder: folderDuKien(e) }
      await sb.updateRequest(req.id, { status: 'xem_truoc', preview }, khop)
      dongSo.push(dongCuaKhoan({ p: e.p, rt: e }))
      return 'previewed'
    }
    const buffers = []
    for (const duong of req.image_paths || []) {
      try { buffers.push(await sb.downloadFile(duong)) } catch (err) { throw loi('Không tải được tệp chứng từ từ app — chưa ghi sổ, thử gửi lại', err) }
    }
    // Drive hỏng → KHÔNG ghi sổ (khác Discord: bucket là bản chứng từ duy nhất, ảnh chỉ xoá sau da_ghi).
    let link
    try { link = await drive.archiveTransaction(drive.getDrive(), b.folderId, { quy: e.quy, loai: e.loai, dmy: e.p.ngay, msgId, desc: e.p.noiDung, buffers }) } catch (err) { throw loi('Lưu Drive lỗi — chưa ghi sổ, ảnh vẫn giữ', err) }
    if (!link) throw loi('Lưu Drive lỗi — chưa ghi sổ, ảnh vẫn giữ')
    const { row } = buildEntry(req, { books, link })
    try { await books.commit({ sheetId: b.sheetId, tab: e.tab, rows: [row], msgIds: [msgId] }) } catch (err) { throw loi(`Ghi sổ lỗi — có thể đã vào sổ một phần, kiểm sổ trước khi bấm Vẫn ghi (${che(err).message})`) }
    dongSo.push(dongCuaKhoan({ p: e.p, rt: e }))
    daVaoSo.push([req, { status: 'da_ghi', voucher_url: link, processed_at, error: null }, khop])
    return null
  }
  // Sổ đã ghi → báo da_ghi rồi mới xoá tệp. Cập nhật hỏng KHÔNG được thành loi — để dang_ghi, quá 10 phút được nhận lại →
  // thấy _state → da_ghi. Khớp 0 dòng = lượt này đã cũ (dòng bị nhận lại/đổi) → không xoá tệp, không đè gì, ✗ để soi.
  async function daGhi(req, patch, khop) {
    let n
    try { n = await sb.updateRequest(req.id, patch, khop) }
    catch (err) { log(`✗ khoản ${req.id}: đã ghi sổ nhưng chưa báo được da_ghi — lượt sau tự sửa (${che(err).message})`); return 'done' }
    if (!n) { log(`✗ khoản ${req.id}: đã ghi sổ nhưng da_ghi khớp 0 dòng (lượt cũ — dòng đã bị nhận lại hoặc đổi) — giữ tệp`); return 'failed' }
    await xoaTep(req)
    return 'done'
  }

  for (const req of reqs) {
    const khop = { status: 'dang_ghi', claimed_at: req.claimed_at }
    try { const x = await xuLy(req, khop); if (x) kq[x]++ } catch (e) {
      kq.failed++
      const error = che(e.error ?? `Bot lỗi: ${e.message}`).message
      log(`${e.nghiepVu ? '•' : '✗'} khoản ${req.id}: ${error}${e.chiTiet ? ` (${e.chiTiet})` : ''}`)
      try { await sb.updateRequest(req.id, { status: 'loi', error, processed_at: now().toISOString() }, khop) }
      catch (e2) { log(`✗ khoản ${req.id}: không ghi được trạng thái lỗi — ${che(e2).message}`) } // để dang_ghi → nhận lại sau 10 phút
    }
  }
  // Mirror hỏng vẫn báo da_ghi: Sheet là sự thật, bảng bắt kịp ở lần mirror sau (mirror còn xoá-rồi-chèn, không giao dịch).
  if (daVaoSo.length) { try { await mirror() } catch (e) { log(`✗ mirror lỗi — ${che(e).message}`) } }
  for (const [req, patch, khop] of daVaoSo) kq[await daGhi(req, patch, khop)]++
  return kq
}

// CLI (chay-dinh-ky.sh soquy-app, cwd admin/bo-may). Hàng chờ rỗng → không in gì (job chạy mỗi phút).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let cheDo = 'nhap'
  try { cheDo = JSON.parse(readFileSync(new URL('./tu-app.json', import.meta.url), 'utf8')).che_do === 'that' ? 'that' : 'nhap' }
  catch (e) { console.log(`⚠ đọc tu-app.json lỗi (${che(e).message}) — chạy nháp`) }
  try {
    const r = await runOnce({ sb: sbThat, books: booksThat, drive: driveThat, mirror: mirrorThat, readBook: booksThat.docDongSo, loadProcessed: booksThat.loadProcessed, cheDo })
    if (r.done + r.failed + r.previewed) console.log(`lượt ${cheDo}: ghi ${r.done} · xem trước ${r.previewed} · lỗi ${r.failed}`)
  } catch (e) { console.log(`✗ ${che(e).message}`); process.exitCode = 1 }
}

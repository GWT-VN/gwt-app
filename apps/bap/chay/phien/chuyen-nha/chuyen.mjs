// Chuyển Bắp từ repo cũ sang GWT-Agent-Team trên Mac mini, từng đợt, có lùi được. Bản đồ: ban-do.json cạnh file này.
//   node chay/phien/chuyen-nha/chuyen.mjs kiem                  kiểm trước (file trạng thái, node_modules ở repo mới)
//   node chay/phien/chuyen-nha/chuyen.mjs chep-trang-thai       chép file/thư mục trạng thái cũ → mới (không lùi con trỏ)
//   node chay/phien/chuyen-nha/chuyen.mjs chuyen --dot N        chuyển các job của đợt N
//   node chay/phien/chuyen-nha/chuyen.mjs lui --nhan <nhãn>     đưa một job về plist cũ
//   node chay/phien/chuyen-nha/chuyen.mjs go-han                gỡ hẳn các nhãn trong go_han
// Mọi lệnh nhận --thu (chạy thử: in từng lệnh sẽ chạy, không chạy gì, không ghi file), --cu <repo cũ>, --moi <repo mới>.
// Mọi lệnh hệ thống (launchctl, tmux, ps, lsof, zsh) đi qua MỘT hàm tiêm chay(cmd, args) → {code, stdout, stderr}: test không đụng máy thật.
// Chuyển một job = sao lưu plist cũ → bootout → tắt phiên tmux của job chạy từ repo cũ (bootout KHÔNG tắt tmux) → chờ bản cũ hết chạy
// → chạy bộ cài của repo MỚI với --chi <nhãn> → kiểm nhãn nạp từ repo mới → ghi nhật ký.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, copyFileSync, statSync, readdirSync, utimesSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const BO_CAI = { mac: 'mac/cai-launchd.sh', admin: 'admin/mac/cai-launchd.sh' }
const SEP = '|~|'
const NODE_MODULES = ['shopee', 'admin', 'tro-ly']

export const chayThat = (cmd, args) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8' })
  return { code: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? r.error?.message ?? '' }
}
const job = (banDo, nhan) => banDo.jobs.find((j) => j.nhan === nhan) ?? (() => { throw new Error(`nhãn không có trong ban-do.json: ${nhan}`) })()
const duoi = (p, repo) => p === repo || p.startsWith(`${repo}/`)
const khopPhien = (j, ten) => j.phien_tmux.some((m) => (m.endsWith('*') ? ten.startsWith(m.slice(0, -1)) : ten === m))
const cho = (ms) => new Promise((r) => setTimeout(r, ms))

export function kiemTruoc({ repoMoi, banDo, fs = { existsSync } }) {
  const thieu = []
  for (const t of banDo.trang_thai) if (t.bat_buoc && !t.tao_lai && !fs.existsSync(join(repoMoi, t.duong_dan))) thieu.push(t.duong_dan)
  for (const d of NODE_MODULES) if (!fs.existsSync(join(repoMoi, d, 'node_modules'))) thieu.push(`${d}/node_modules`)
  return { ok: thieu.length === 0, thieu }
}

// Các phiên tmux của job (theo phien_tmux) đang có pane chạy từ `repo` (thư mục hiện tại hoặc lệnh khởi động nằm trong repo).
function phienTuRepo(j, repo, chay) {
  if (!j.phien_tmux.length) return []
  // Phân cách `|~|`: tmux đổi TAB thành `_` khi in (đo trên Mac mini), còn `_` lại có trong tên phiên/đường dẫn.
  const r = chay('tmux', ['list-panes', '-a', '-F', `#{session_name}${SEP}#{pane_current_path}${SEP}#{pane_start_command}`])
  if (r.code !== 0) return [] // không có tmux server = không có phiên
  const ten = new Set()
  for (const dong of r.stdout.split('\n')) {
    if (!dong.trim()) continue
    const [t, duongDan, lenh] = dong.split(SEP)
    if (duongDan === undefined || lenh === undefined) throw new Error(`tmux list-panes trả dòng lạ (thiếu dấu phân cách ${SEP}): ${dong.slice(0, 80)}`)
    if (t && khopPhien(j, t) && (duoi(duongDan, repo) || lenh.includes(`${repo}/`))) ten.add(t)
  }
  return [...ten]
}

export function banCuConChay(nhan, { repoCu, banDo, chay, uid = process.getuid() }) {
  const j = job(banDo, nhan)
  const p = chay('launchctl', ['print', `gui/${uid}/${nhan}`])
  if (p.code === 0 && p.stdout.includes(`${repoCu}/`)) return true
  if (phienTuRepo(j, repoCu, chay).length) return true
  const re = j.tien_trinh.map((x) => new RegExp(x))
  for (const dong of chay('ps', ['-axo', 'pid,ppid,command']).stdout.split('\n')) {
    const m = dong.trim().match(/^(\d+)\s+\d+\s+(.*)$/)
    if (!m || m[1] === String(process.pid) || !re.some((r) => r.test(m[2]))) continue
    if (m[2].includes(`${repoCu}/`)) return true
    // exec đã làm mất đường dẫn tuyệt đối trên dòng lệnh (vd `node shopee/ban-tin.mjs`) → xem thư mục làm việc
    const l = chay('lsof', ['-a', '-d', 'cwd', '-Fn', '-p', m[1]])
    if (l.stdout.split('\n').some((x) => x.startsWith('n') && duoi(x.slice(1), repoCu))) return true
  }
  return false
}

// Tắt các phiên tmux của job chạy từ repoCu. Ghi lại TRƯỚC khi kill mọi PID trong cây tiến trình của các pane (claude, bun...):
// sau kill chúng có thể mồ côi (ppid=1) và không còn lần ngược về pane được; cwd không dùng được vì kenh dùng chung thư mục.
export function dungPhien(nhan, { repoCu, banDo, chay }) {
  const ten = phienTuRepo(job(banDo, nhan), repoCu, chay)
  const goc = []
  for (const t of ten) for (const x of chay('tmux', ['list-panes', '-s', '-t', `=${t}`, '-F', '#{pane_pid}']).stdout.split('\n')) if (Number(x) > 0) goc.push(Number(x))
  const pids = new Set(goc)
  if (goc.length) {
    const con = new Map()
    for (const dong of chay('ps', ['-axo', 'pid,ppid,command']).stdout.split('\n')) {
      const m = dong.trim().match(/^(\d+)\s+(\d+)/); if (m) con.set(m[2], [...(con.get(m[2]) ?? []), Number(m[1])])
    }
    for (const q of pids) for (const c of con.get(String(q)) ?? []) pids.add(c) // Set duyệt được phần tử thêm giữa chừng
  }
  for (const t of ten) chay('tmux', ['kill-session', '-t', `=${t}`])
  return { ten, pids: [...pids] }
}
export const dungPhienCu = (nhan, ctx) => dungPhien(nhan, ctx).ten

// Còn tiến trình nào trong danh sách PID đã ghi?
const conSong = (pids, chay) => {
  if (!pids.length) return false
  const song = new Set(chay('ps', ['-axo', 'pid,ppid,command']).stdout.split('\n').map((d) => d.trim().match(/^(\d+)/)?.[1]).filter(Boolean).map(Number))
  return pids.some((p) => song.has(p))
}
async function choHet(nhan, repo, pids, { banDo, chay, uid, choToiDaMs, buocMs }) {
  const han = Date.now() + choToiDaMs
  while (banCuConChay(nhan, { repoCu: repo, banDo, chay, uid }) || conSong(pids, chay)) {
    if (Date.now() >= han) throw new Error(`tiến trình của ${nhan} chạy từ ${repo} vẫn chưa thoát sau ${choToiDaMs / 1000}s`)
    await cho(buocMs)
  }
}

const thuMucLA = (home) => join(home, 'Library', 'LaunchAgents')
const thuMucBackup = (home) => join(home, 'Bots', '.chuyen-nha', 'backup')

// Chạy thử ở mức hàm: thu=true thì MỌI lệnh chỉ được in (không chạy), kể cả khi gọi thẳng chuyenJob/lui không qua main.
const boChay = (thu, chay, ra) => (thu ? (c, a) => { ra(`$ ${[c, ...a].join(' ')}`); return { code: 0, stdout: '', stderr: '' } } : chay)

export async function chuyenJob(nhan, { repoCu, repoMoi, banDo, chay: chayThucTe, nhatKy, home = homedir(), uid = process.getuid(), thu = false, choToiDaMs = 60_000, buocMs = 1000, in: ra = () => {} }) {
  const chay = boChay(thu, chayThucTe, ra)
  const j = job(banDo, nhan)
  const plist = join(thuMucLA(home), `${nhan}.plist`), backup = join(thuMucBackup(home), `${nhan}.plist`)
  const ghiNhatKy = (kq) => { if (!thu && nhatKy) { mkdirSync(dirname(nhatKy), { recursive: true }); appendFileSync(nhatKy, `- ${new Date().toISOString()} | ${nhan} | ${kq}\n`) } }
  // 1. sao lưu plist hiện hành (chạy lại lần hai thì plist đã là của repo mới → giữ bản sao lưu cũ, không ghi đè). Lỗi ở đây: bản cũ còn nguyên.
  if (!thu && existsSync(plist) && (readFileSync(plist, 'utf8').includes(repoCu) || !existsSync(backup))) {
    try { mkdirSync(dirname(backup), { recursive: true }); copyFileSync(plist, backup) } catch (e) {
      ghiNhatKy(`LỖI sao lưu plist: ${e.message}`)
      throw new Error(`${nhan}: sao lưu plist lỗi, chưa bootout (bản cũ còn nguyên): ${e.message}`)
    }
  }
  // 2. tắt job. Từ đây mọi lỗi để job tắt/dở dang → báo rõ và chỉ cách lùi, KHÔNG tự lùi (bản cũ có thể còn sống nửa chừng).
  chay('launchctl', ['bootout', `gui/${uid}/${nhan}`])
  try {
    const { pids } = dungPhien(nhan, { repoCu, banDo, chay }) // 3. tắt phiên tmux từ repo cũ, ghi PID trước khi kill
    await choHet(nhan, repoCu, pids, { banDo, chay, uid, choToiDaMs, buocMs }) // 4. chờ bản cũ hết hẳn; quá hạn thì KHÔNG cài bản mới
    // 5. job ghi dữ liệu: chép trạng thái SAU khi bản cũ đã hết (không mất lần ghi cuối), TRƯỚC khi bản mới chạy
    for (const t of j.ghi ? j.trang_thai ?? [] : []) {
      if (thu) { ra(`chép ${t}: ${join(repoCu, t)} -> ${join(repoMoi, t)}`); continue }
      if (existsSync(join(repoCu, t))) chepTrangThai(join(repoCu, t), join(repoMoi, t))
    }
    // 6. cài đúng nhãn này từ bộ cài của repo mới
    const cai = chay('zsh', [join(repoMoi, BO_CAI[j.cai]), '--chi', nhan])
    if (cai.code !== 0) throw new Error(`cài lỗi: ${cai.stderr || cai.stdout}`)
    // 7. kiểm nhãn nạp từ repo mới
    if (!thu) {
      const p = chay('launchctl', ['print', `gui/${uid}/${nhan}`])
      if (p.code !== 0 || !p.stdout.includes(`${repoMoi}/`)) throw new Error('không nạp từ repo mới sau khi cài')
    }
    ghiNhatKy('OK')
  } catch (e) {
    ghiNhatKy(`LỖI ${e.message}`)
    throw new Error(`${nhan}: ${e.message}. Lúc này bản cũ đã bootout — job đang tắt hoặc dở dang, chưa tự lùi. Lùi: node chay/phien/chuyen-nha/chuyen.mjs lui --nhan ${nhan}`)
  }
}

export async function lui(nhan, { repoMoi, banDo, chay: chayThucTe, nhatKy, home = homedir(), uid = process.getuid(), thu = false, choToiDaMs = 60_000, buocMs = 1000, in: ra = () => {} }) {
  const chay = boChay(thu, chayThucTe, ra)
  job(banDo, nhan)
  const plist = join(thuMucLA(home), `${nhan}.plist`), backup = join(thuMucBackup(home), `${nhan}.plist`)
  if (!thu && !existsSync(backup)) { // nhãn mới (vd saoluu) chưa từng có bản cũ: lùi = tắt nó
    chay('launchctl', ['bootout', `gui/${uid}/${nhan}`])
    ra(`${nhan}: nhãn mới, không có bản cũ để lùi — chỉ bootout`)
    return
  }
  chay('launchctl', ['bootout', `gui/${uid}/${nhan}`])
  const { pids } = dungPhien(nhan, { repoCu: repoMoi, banDo, chay })
  await choHet(nhan, repoMoi, pids, { banDo, chay, uid, choToiDaMs, buocMs }) // bản mới hết hẳn rồi mới nạp bản cũ: không để hai bot chồng nhau
  if (!thu) copyFileSync(backup, plist)
  const r = chay('launchctl', ['bootstrap', `gui/${uid}`, plist])
  if (r.code !== 0) throw new Error(`nạp lại plist cũ của ${nhan} lỗi: ${r.stderr}`)
  if (!thu && nhatKy) appendFileSync(nhatKy, `- ${new Date().toISOString()} | ${nhan} | LÙI\n`)
}

// lan_cuoi: số hoặc chuỗi thời gian. null = không so được.
const lanCuoi = (f) => { try { const v = JSON.parse(readFileSync(f, 'utf8'))?.lan_cuoi; return v === undefined ? null : v } catch { return null } }
const thuTu = (a, b) => { const [x, y] = [a, b].map((v) => (typeof v === 'number' ? v : Date.parse(v))); return Number.isNaN(x) || Number.isNaN(y) ? String(a).localeCompare(String(b)) : x - y }

export function chepTrangThai(cu, moi) {
  if (!existsSync(cu)) throw new Error(`không có ${cu}`)
  if (statSync(cu).isDirectory()) {
    mkdirSync(moi, { recursive: true })
    for (const t of readdirSync(cu)) chepTrangThai(join(cu, t), join(moi, t))
    return
  }
  if (existsSync(moi)) {
    if (readFileSync(cu).equals(readFileSync(moi))) return // y hệt: không có gì để chép, không bao giờ từ chối
    const [lc, lm] = [lanCuoi(cu), lanCuoi(moi)]
    if (lc !== null && lm !== null) {
      if (thuTu(lm, lc) > 0) throw new Error(`từ chối: lan_cuoi ở ${moi} (${lm}) lớn hơn bản cũ (${lc})`)
    } else if (statSync(moi).mtimeMs - statSync(cu).mtimeMs > 1) throw new Error(`từ chối: ${moi} mới hơn ${cu}`)
  }
  mkdirSync(dirname(moi), { recursive: true })
  copyFileSync(cu, moi)
  const s = statSync(cu); utimesSync(moi, s.atime, s.mtime) // giữ mtime nguồn để chạy lại không bị coi là "đích mới hơn"
}

export async function main(argv, tuy = {}) {
  const home = tuy.home ?? homedir()
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined }
  const thu = argv.includes('--thu')
  const ra = tuy.in ?? console.log
  const chay = thu ? (c, a) => { ra(`$ ${[c, ...a].join(' ')}`); return { code: 0, stdout: '', stderr: '' } } : (tuy.chay ?? chayThat)
  const banDo = tuy.banDo ?? JSON.parse(readFileSync(join(AQUI, 'ban-do.json'), 'utf8'))
  const repoCu = resolve(opt('--cu') ?? tuy.repoCu ?? join(home, 'Bots', 'gwt-discord-bot'))
  const repoMoi = resolve(opt('--moi') ?? tuy.repoMoi ?? join(AQUI, '..', '..', '..'))
  const ctx = { repoCu, repoMoi, banDo, chay, nhatKy: join(repoMoi, 'chay/phien/chuyen-nha/nhat-ky.md'), home, uid: tuy.uid ?? process.getuid(), thu, in: ra, ...(tuy.nhanh ?? {}) }
  const lenh = argv[0]
  const kiem = () => { const k = kiemTruoc({ repoMoi, banDo }); ra(k.ok ? 'kiểm trước: ĐỦ' : `kiểm trước: THIẾU ${k.thieu.join(', ')}`); return k.ok }
  try {
    if (lenh === 'kiem') return kiem() ? 0 : 1
    if (lenh === 'chep-trang-thai') {
      for (const t of banDo.trang_thai) {
        if (t.tao_lai || !existsSync(join(repoCu, t.duong_dan))) continue
        ra(`chép ${t.duong_dan}`); if (!thu) chepTrangThai(join(repoCu, t.duong_dan), join(repoMoi, t.duong_dan))
      }
      return 0
    }
    if (lenh === 'chuyen') {
      const dot = Number(opt('--dot'))
      const ds = banDo.jobs.filter((j) => j.dot === dot)
      if (!ds.length) { ra('dùng: chuyen --dot N (N = 1..5)'); return 2 }
      if (!kiem()) return 1
      for (const j of ds) { ra(`== ${j.nhan}`); await chuyenJob(j.nhan, ctx) }
      return 0
    }
    if (lenh === 'lui') {
      const nhan = opt('--nhan'); if (!nhan) { ra('dùng: lui --nhan <nhãn>'); return 2 }
      await lui(nhan, ctx); return 0
    }
    if (lenh === 'go-han') {
      for (const nhan of banDo.go_han) {
        chay('launchctl', ['bootout', `gui/${ctx.uid}/${nhan}`])
        const plist = join(thuMucLA(home), `${nhan}.plist`)
        if (thu) ra(`$ rm -f ${plist}`); else rmSync(plist, { force: true })
      }
      return 0
    }
  } catch (e) { ra(`LỖI: ${e.message}`); return 1 }
  ra('dùng: chuyen.mjs kiem | chep-trang-thai | chuyen --dot N | lui --nhan X | go-han   (thêm --thu để chạy thử)')
  return 2
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(await main(process.argv.slice(2)))

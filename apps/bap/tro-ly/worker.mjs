#!/usr/bin/env node
// Tiến trình trợ lý nội bộ ERP trên Mac mini (launchd com.gwt.troly, KeepAlive). Spec GWT-ERP 2026-10-07-tro-ly-noi-bo-session-design §2.
// Mỗi 2 giây nhận việc (tối đa 2 câu cùng lúc). Mỗi câu: claude -p trong phiên riêng của hội thoại, MCP troly chỉ đọc với
// quyền tài chính của người hỏi trong env, ghi chữ dần ≤ 1 lần/giây, gắn file Excel, quá 3 phút thì dừng. Hết hạn mức gói
// Max → nghỉ nhận việc 10 phút (không dội liên tục). Khởi động: gỡ câu kẹt từ lần chết trước — release_stuck(0), vì launchd
// chỉ chạy MỘT tiến trình nên mọi câu answering lúc khởi động đều mồ côi (KeepAlive khởi động lại sau vài giây). Khi đang chạy:
// mỗi 60 giây gọi release_stuck(10) — câu answering quá 10 phút không ai ghi (ghi kết quả lỗi cũng đứt) thì đổi thành lỗi.
import { spawn, execFileSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { homedir, tmpdir } from 'node:os'
import { join, dirname, extname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { thamSoClaude, taoDocLuong, ketThucLuong, chuHienThi, cauHoiCoNguCanh } from './lenh.mjs'

const DIR = dirname(fileURLToPath(import.meta.url))
const MIME = { '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }
const TEN_FILE = /^[A-Za-z0-9._-]{1,120}$/ // khớp CHECK của assistant.files.name
const ngu = (ms) => new Promise((ok) => setTimeout(ok, ms))

const HAN_SIGKILL_MS = 5000 // SIGTERM mà claude không chịu thoát → SIGKILL, để một câu kẹt không giữ chỗ mãi

// Câu hỏi đi qua stdin (không argv). Giữ 2000 ký tự cuối của stderr để báo lỗi khi luồng không có sự kiện `result`.
// Không bao giờ ném lỗi chưa bắt (sự kiện 'error' không ai nghe làm sập cả worker): claude không chạy được (ENOENT khi không có
// trong PATH hay thiếu cwd) → `xong` báo { code: 'ENOENT', loi }; EPIPE trên stdin bỏ qua vì kết cục thật do 'close' báo.
// `xong` chốt đúng một lần và đóng luôn luồng dòng, nên `for await` trên `dong` luôn kết thúc.
// dung(): SIGTERM; quá HAN_SIGKILL_MS mà tiến trình chưa đóng thì SIGKILL (hẹn giờ unref, xoá khi đóng).
export function chayClaudeThat({ args, stdin, cwd, env }) {
  const p = spawn('claude', args, { cwd, env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] })
  const dong = createInterface({ input: p.stdout })
  let loi = '', daXong = false, henKill = null, chot
  const xong = new Promise((ok) => {
    chot = (kq) => { if (daXong) return; daXong = true; clearTimeout(henKill); dong.close(); ok(kq) }
  })
  p.stdin.on('error', () => {})
  p.stdin.end(stdin)
  p.stderr.on('data', (d) => { loi = (loi + d).slice(-2000) })
  p.on('error', (e) => chot({ code: e.code ?? 'error', loi: String(e.message) }))
  p.on('close', (code, signal) => chot({ code: code ?? signal, loi }))
  return { dong, xong, dung: () => {
    if (daXong) return
    p.kill('SIGTERM')
    henKill ??= setTimeout(() => { if (!daXong) p.kill('SIGKILL') }, HAN_SIGKILL_MS).unref()
  } }
}

export function taoWorker({ db, chayClaude, now = () => Date.now(), toiDa = 2, hanMs = 180_000, ghiMoiMs = 1000,
  nghiHanMucMs = 600_000, goKetMoiMs = 60_000, goKetPhut = 10, thuMuc, taoUuid = randomUUID, phienBan = '?' }) {
  let chay = 0, nghiDen = 0, lanGoKet = now()

  // Một lần chạy claude cho một câu. Thư mục tạm riêng: mcp.json (env quyền của người hỏi) + RA (file xuất).
  async function mot(v, sid, moi) {
    const lanDir = mkdtempSync(join(tmpdir(), 'tro-ly-lan-'))
    try {
      const ra = join(lanDir, 'ra'); mkdirSync(ra)
      const mcpPath = join(lanDir, 'mcp.json')
      // Quyền của NGƯỜI HỎI theo staff.roles (claim_jobs) — không bao giờ lấy từ lời nhắn. Home của ERP mở cho mọi staff đang
      // hoạt động (spec GWT-ERP 2026-10-08 §4): mcp.mjs gác bài Wiki theo TRO_LY_WIKI, đơn/báo cáo Shopee theo TRO_LY_SHOPEE.
      const co = (vai) => ((v.roles || []).includes(vai) ? '1' : '0')
      writeFileSync(mcpPath, JSON.stringify({ mcpServers: { troly: { command: 'node', args: [thuMuc.mcp], // 'node' qua PATH: brew nâng node thì execPath cũ mất (2026-10-08)
        env: { TRO_LY_TAI_CHINH: co('tai_chinh'), TRO_LY_WIKI: co('wiki_reader'), TRO_LY_SHOPEE: co('work_user'), TRO_LY_RA: ra } } } }))
      const lan = chayClaude({ args: thamSoClaude({ sessionId: sid, moi, mcpPath, settingsPath: thuMuc.settings, huongDanPath: thuMuc.huongDan }),
        stdin: cauHoiCoNguCanh(v, now()), cwd: thuMuc.phien, env: {} })
      const doc = taoDocLuong()
      let quaGio = false, daGhi = '', lanGhi = -Infinity
      const hen = setTimeout(() => { quaGio = true; lan.dung() }, hanMs)
      try {
        for await (const dong of lan.dong) {
          const st = doc.dong(dong)
          const chu = chuHienThi(st)
          if (!st.xong && chu && chu !== daGhi && now() - lanGhi >= ghiMoiMs) {
            daGhi = chu; lanGhi = now()
            await db.writeReply(v.reply_id, chu, 'answering', null)
          }
        }
      } catch (e) { // lỗi giữa luồng (vd ghi dần ném lỗi): hẹn giờ bị xoá ở finally nên PHẢI dừng claude tại đây, không để chạy mồ côi
        lan.dung(); throw e
      } finally { clearTimeout(hen) }
      ketThucLuong(doc.trangThai(), await lan.xong)
      const tep = readdirSync(ra).filter((f) => MIME[extname(f)] && TEN_FILE.test(f))
        .map((f) => ({ ten: f, mime: MIME[extname(f)], buf: readFileSync(join(ra, f)) }))
      return { st: doc.trangThai(), quaGio, tep }
    } finally { rmSync(lanDir, { recursive: true, force: true }) }
  }

  async function xuLy(v) {
    try {
      let moi = !v.claude_session_id, sid = v.claude_session_id || taoUuid()
      if (moi) await db.setSession(v.conversation_id, sid)
      let { st, quaGio, tep } = await mot(v, sid, moi)
      let dau = ''
      if (!quaGio && st.matPhien && !moi) { // ~/.claude bị xoá / phiên hỏng → phiên mới, nói rõ với người hỏi
        sid = taoUuid(); moi = true; await db.setSession(v.conversation_id, sid)
        ;({ st, quaGio, tep } = await mot(v, sid, moi))
        dau = '_(Phiên cũ không còn trên máy chủ — bắt đầu lại ngữ cảnh.)_\n\n'
      }
      let cuoi = ''
      for (const f of tep) {
        try { await db.attachFile(v.reply_id, f.ten, f.mime, f.buf) } catch {
          cuoi += `\n\n_(Không gắn được file ${f.ten} — quá 5 MB hoặc lỗi lưu; thử xuất khoảng ngắn hơn.)_`
        }
      }
      const chu = dau + chuHienThi(st) + cuoi
      if (quaGio) return void await db.writeReply(v.reply_id, chu, 'error', 'Quá thời gian (3 phút) — hỏi ngắn hơn hoặc thử lại.')
      if (st.hetHanMuc) {
        nghiDen = now() + nghiHanMucMs
        return void await db.writeReply(v.reply_id, chu, 'error',
          `Trợ lý tạm hết lượt dùng của gói Claude — thử lại sau${st.moLai ? ` (mở lại: ${st.moLai})` : ''}.`)
      }
      if (st.loi) return void await db.writeReply(v.reply_id, chu, 'error', `Trợ lý gặp lỗi: ${st.loi.slice(0, 200)}`)
      await db.writeReply(v.reply_id, chu, 'done', null)
    } catch (e) {
      try { await db.writeReply(v.reply_id, '', 'error', `Lỗi máy chủ trợ lý: ${String(e?.message ?? e).slice(0, 200)}`) } catch {}
    }
  }

  // Câu `answering` bị bỏ rơi KHI worker vẫn sống (ghi kết quả — kể cả ghi lỗi — đứt vì DB/pooler không với tới) thì hội thoại kẹt
  // BUSY và claim_jobs bỏ qua nó tới lần khởi động sau → gỡ định kỳ. 10 phút vì mỗi lần nhận/ghi đều tăng updated_at (trigger) và việc
  // đang chạy bị cắt ở hanMs 3 phút (+5 giây SIGKILL): quá 10 phút không động đậy = chắc chắn bị bỏ rơi. Tối đa 1 lần/goKetMoiMs;
  // đóng dấu giờ TRƯỚC khi gọi nên lỗi cũng không bị thử lại mỗi nhịp 2 giây; lỗi chỉ ghi 1 dòng, không ném, không chặn nhận việc.
  async function goKetDinhKy() {
    if (now() - lanGoKet < goKetMoiMs) return
    lanGoKet = now()
    try { await db.releaseStuck(goKetPhut) } catch (e) {
      process.stderr.write(`[tro-ly] ${new Date().toISOString()} gỡ câu kẹt định kỳ lỗi (vẫn nhận việc): ${String(e?.message ?? e).replace(/\s+/g, ' ').slice(0, 200)}\n`)
    }
  }

  async function buocVong() {
    await goKetDinhKy() // TRƯỚC lối thoát sớm: đang nghỉ hạn mức hay đầy chỗ vẫn phải gỡ câu kẹt
    if (now() < nghiDen || chay >= toiDa) return
    for (const v of await db.claimJobs(toiDa - chay)) {
      chay++
      xuLy(v).finally(() => { chay-- })
    }
  }

  async function batDau({ lap = true } = {}) {
    await db.releaseStuck(0)
    lanGoKet = now() // lần gỡ lúc khởi động tính là lần gỡ đầu: gỡ định kỳ đầu tiên sau goKetMoiMs, không gỡ thêm ngay
    await db.heartbeat(phienBan)
    await buocVong()
    if (!lap) return
    setInterval(() => { db.heartbeat(phienBan).catch(() => {}) }, 30_000)
    for (;;) {
      await ngu(2000)
      try { await buocVong() } catch (e) { process.stderr.write(`[tro-ly] ${new Date().toISOString()} ${e?.message ?? e}\n`) }
    }
  }

  return { buocVong, xuLy, batDau, dangChay: () => chay }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { taoDb } = await import('./db.mjs')
  let phienBan = '?'
  try { phienBan = execFileSync('git', ['-C', DIR, 'rev-parse', '--short', 'HEAD']).toString().trim() } catch {}
  // Đo 2026-10-07 (plan Task 0): thư mục nhà Mac mini là git repo rỗng; cwd của phiên rơi vào repo đó thì claude treo ở
  // "requesting" (chờ git status cả thư mục nhà). Phiên phải nằm trong repo bot — sai thì dừng ngay, không treo 3 phút/câu.
  const gocPhien = execFileSync('git', ['-C', join(DIR, 'phien'), 'rev-parse', '--show-toplevel']).toString().trim()
  if (gocPhien === homedir()) throw new Error(`tro-ly/phien đang thuộc git repo ở thư mục nhà (${gocPhien}) — claude sẽ treo`)
  process.stderr.write(`[tro-ly] khởi động ${phienBan}\n`)
  await taoWorker({ db: taoDb(), chayClaude: chayClaudeThat, phienBan,
    thuMuc: { phien: join(DIR, 'phien'), mcp: join(DIR, 'mcp.mjs'), settings: join(DIR, 'settings.json'), huongDan: join(DIR, 'huong-dan.md') } }).batDau()
}

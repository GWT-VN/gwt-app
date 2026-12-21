// chay/api/agent.mjs — bộ chạy API: agent Discord (Bơ, Nho, Dâu) trả lời qua Claude Agent SDK, tính tiền vào key công ty.
//   node chay/api/agent.mjs <tên>
// Một tiến trình = một kết nối Gateway (token bot của agent) → xetTin → hàng đợi (mỗi kênh/thread 1 lượt, cả agent tối đa 2)
// → query() streaming input (chữ + ảnh) resume theo kênh → chữ cuối → taoTinGui → Discord REST.
// Chạm trần chi ngày / 3 lỗi phía API / 5 lỗi không rõ liên tiếp → ghi ~/Bots/agent-<tên>/duong = phien|<mai> rồi thoát 0 (watchdog 6c đổi đường).
// Mã thoát: 0 dừng có chủ đích · 1 từ chối/thiếu cấu hình · 2 tên sai · 3 đã có bản đang chạy (api.lock) · 4 Gateway đóng hẳn.
//   node chay/api/agent.mjs --duong <tên>   → in đường hiệu lực (api|phien), không mở Gateway, không đọc khoá.
// Không bật plugin Discord (một token chỉ một kết nối Gateway); hook chặn tag + nhật ký là hàm JS, bản port của hooks/*.mjs.
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync, unlinkSync, statSync, readdirSync, rmSync } from 'node:fs'
import { dirname, join, basename, isAbsolute } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { docAgent, nhaAgent, taoMcp, luatCuaAgent, trongNha } from '../phien/agent.mjs'
import { moGateway as moGatewayThat } from '../../thu-vien/gateway.mjs'
import { ghiNhatKy } from '../../hooks/nhat-ky.mjs'
import { xetTin, anhDuocDung, taoTinGui } from './cong-tin.mjs'
import { ngayVN, ngayMaiVN, chenhLech, congChi, docChi } from './so-chi.mjs'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const API = 'https://discord.com/api/v10'
const INTENTS = 1 | 512 | 32768 // GUILDS | GUILD_MESSAGES | MESSAGE_CONTENT, không DM
const TOI_DA_CHAY = 2, TOI_DA_HANG = 10, NHIP_GO = 8000, MB5 = 5 * 1024 * 1024, MB10 = 10 * 1024 * 1024
const DUOI_ANH = /\.(png|jpe?g|webp|gif)$/i
const MENTION = /<@|@everyone|@here/i
const TIN = {
  nghi: 'Em tạm nghỉ tới mai, anh/chị hỏi Bắp nhé',
  loiKetNoi: 'Em đang lỗi kết nối, anh/chị hỏi Bắp nhé',
  loi: 'Em gặp lỗi, anh/chị hỏi lại giúp em sau ít phút nhé',
  dai: 'Câu này dài quá, anh/chị tách nhỏ giúp em',
  lau: 'Câu này lâu quá, anh/chị thử lại hoặc tách nhỏ giúp em',
}
// Đầu system prompt: cố định (không ngày giờ) để cache prompt trúng.
const DAU_TRANG = `# Cách em làm việc trên Discord
- Mỗi tin đến có dạng "[Tên (id) trong #kênh]: nội dung". Em chỉ viết câu trả lời cuối cùng; hệ thống tự đăng nó vào đúng kênh/thread cho em, em không cần (và không có) công cụ gửi tin.
- Không bao giờ tag ai: không viết <@…>, @everyone hay @here.
- Không cần trả lời (tin không dành cho em) thì để trống câu trả lời.
- Muốn gửi ảnh/tệp, ghi mỗi tệp một dòng \`ĐÍNH KÈM: <đường dẫn>\`.`

// Thay khoá/token (giá trị thật và mọi chuỗi cùng dạng) trước khi ra log hay ra Discord.
const TOKEN_RE = /[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}/g
export function che(s, bimat = []) {
  let r = String(s)
  for (const b of bimat) if (b) r = r.split(b).join('[ẩn]')
  return r.replace(/sk-ant-[A-Za-z0-9_-]*/g, '[ẩn]').replace(TOKEN_RE, '[ẩn]')
}

// Phân loại lỗi một lượt: 'api' (phía API/mạng: 3 lần liên tiếp → về phien), 'nguoi' (phía người gửi: 4xx khác, ảnh hỏng…;
// không tính, cắt mọi chuỗi), 'la' (không rõ: chuỗi riêng, 5 lần liên tiếp → về phien). Mã lấy từ trường có cấu trúc trước
// (status / error.type / "API Error: <mã>" do SDK in); chữ thường chỉ khớp vài cụm lỗi mạng rõ ràng.
const LOAI_API = new Set(['overloaded_error', 'rate_limit_error', 'api_error', 'authentication_error', 'permission_error',
  'rate_limit', 'overloaded', 'server_error', 'authentication_failed', 'billing_error']) // *_error: body API; còn lại: SDKAssistantMessage.error
const LOAI_NGUOI = new Set(['invalid_request_error', 'request_too_large', 'not_found_error', 'invalid_request', 'max_output_tokens'])
const MANG = /ECONNRESET|ETIMEDOUT|ENOTFOUND|socket hang up|fetch failed|overloaded/i
export function phanLoaiLoi({ status, type, text = '' } = {}) {
  const t = String(text ?? '')
  const ma = (typeof status === 'number' && status > 0) ? status : Number(t.match(/\bAPI Error: (\d{3})\b/)?.[1] ?? 0)
  if (ma) return ([401, 403, 429].includes(ma) || ma >= 500) ? 'api' : (ma >= 400 ? 'nguoi' : 'la')
  const loai = type ?? t.match(/"error"\s*:\s*\{\s*"type"\s*:\s*"([a-z_]+)"/)?.[1]
  if (LOAI_API.has(loai)) return 'api'
  if (LOAI_NGUOI.has(loai)) return 'nguoi'
  return MANG.test(t) ? 'api' : 'la'
}
export const laLoiApi = (o) => phanLoaiLoi(o) === 'api'
const PHIEN_MAT = /no conversation found|session.{0,40}(not found|does not exist|không tồn tại)|could not (find|resume)|failed to resume/i

// Dòng "ĐÍNH KÈM: <đường dẫn>" trong câu trả lời → danh sách tệp; gỡ các dòng đó khỏi chữ hiện ra.
export function tachDinhKem(s) {
  const tep = []
  const chu = String(s ?? '').normalize('NFC').split('\n')
    .filter((d) => { const m = d.match(/^\s*ĐÍNH KÈM:\s*(.+?)\s*$/); if (m) tep.push(m[1]); return !m }).join('\n')
  return { chu, tep }
}
// Đường dẫn tuyệt đối tới ảnh trong kết quả công cụ (string hoặc mảng khối text), mỗi dòng một tệp như tao_anh trả.
const duongDanAnh = (c) => (typeof c === 'string' ? c : (Array.isArray(c) ? c.map((x) => x?.text ?? '').join('\n') : ''))
  .split('\n').map((d) => d.trim()).filter((d) => d.startsWith('/') && DUOI_ANH.test(d))

// Một bộ chạy một agent: ~/Bots/agent-<tên>/api.lock (pid). pid còn sống VÀ dòng lệnh là "chay/api/agent.mjs <tên>" → từ
// chối (ma 3); pid chết, hoặc sống nhưng là tiến trình khác (pid bị dùng lại sau reboot/SIGKILL) → khoá cũ, chiếm.
// ps không chạy được (null) → coi như đang chạy (fail-closed: thà không chạy còn hơn hai kết nối Gateway).
// ponytail: hai bản cùng thấy khoá chết có thể cùng chiếm (cửa sổ rất hẹp); watchdog chỉ mở một bản mỗi lần nên chấp nhận.
const conSong = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }
// ps thoát 1 = không có pid đó → ''; lỗi khác (không chạy được ps…) → null.
export const psThat = (pid, chayLenh = execFileSync) => { try { return chayLenh('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch (e) { return e.status === 1 ? '' : null } }
const laBanChay = (lenh, ten) => lenh === null || new RegExp(`chay/api/agent\\.mjs ${ten}(\\s|$)`).test(lenh)
export function giuKhoa(wd, { pid = process.pid, ten = basename(wd).replace(/^agent-/, ''), ps = psThat } = {}) {
  if (!/^[a-z]+$/.test(ten)) throw new Error(`tên agent không hợp lệ: ${ten}`)
  const f = join(wd, 'api.lock')
  mkdirSync(wd, { recursive: true })
  for (let lan = 0; lan < 3; lan++) {
    try {
      writeFileSync(f, `${pid}\n`, { flag: 'wx' })
      return () => { try { if (readFileSync(f, 'utf8').trim() === String(pid)) unlinkSync(f) } catch {} }
    } catch (e) { if (e.code !== 'EEXIST') throw e }
    let cu = 0
    try { cu = Number(readFileSync(f, 'utf8').trim()) } catch {}
    if (Number.isInteger(cu) && cu > 0 && conSong(cu) && laBanChay(ps(cu), ten)) throw Object.assign(new Error(`đã có bản đang chạy pid ${cu}`), { ma: 3 })
    try { unlinkSync(f) } catch {}
  }
  throw Object.assign(new Error('không lấy được api.lock'), { ma: 3 })
}
export function khoaKhiThoat(tha) {
  process.once('exit', tha)
  for (const [s, n] of [['SIGTERM', 15], ['SIGINT', 2], ['SIGHUP', 1]]) process.once(s, () => { tha(); process.exit(128 + n) })
}
export const maThoat = (lyDo) => (lyDo === 'gateway' ? 4 : 0)

export function docEnv(f) {
  const ra = {}
  for (const d of readFileSync(f, 'utf8').split('\n')) {
    const m = d.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (m) ra[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return ra
}

// Đường hiệu lực: ~/Bots/agent-<tên>/duong ("api" | "phien" | "phien|<YYYY-MM-DD hết hạn>"), không có/hết hạn/rác → duong_chay.
export function docDuong(ten, duongChay, { home = process.env.HOME, now = new Date() } = {}) {
  if (duongChay !== 'api' && duongChay !== 'phien') return duongChay // giá trị lạ: không file duong nào cứu được → người gọi từ chối
  let s
  try { s = readFileSync(join(home, 'Bots', `agent-${ten}`, 'duong'), 'utf8').trim() } catch { return duongChay }
  if (s === 'api') return 'api'
  const m = s.match(/^phien(?:\|(\d{4}-\d{2}-\d{2}))?$/)
  return m && (!m[1] || m[1] > ngayVN(now)) ? 'phien' : duongChay
}

export function chuanBi(ten, { repo = GOC, mkt, home = process.env.HOME, now = new Date() } = {}) {
  if (!/^[a-z]+$/.test(String(ten))) throw Object.assign(new Error(`tên agent không hợp lệ: ${ten}`), { ma: 2 })
  const a = docAgent(ten, repo, mkt)
  const d = docDuong(ten, a.duong_chay, { home, now })
  if (d !== 'api') throw new Error(`từ chối chạy agent ${ten}: đường hiệu lực là ${d} (chỉ 'api' chạy bộ chạy API)`)
  if (!a.model) throw new Error(`từ chối chạy agent ${ten}: agent.json chưa có model`)
  return a
}

export function taoTuyChon(a, { repo, mkt, home, key, ghi = ghiNhatKy }) {
  const ten = a.ten
  const nha = nhaAgent(ten, repo, mkt)
  const wd = join(home, 'Bots', `agent-${ten}`)
  const bap = JSON.parse(readFileSync(join(repo, 'bot-settings.json'), 'utf8'))
  const vt = join(nha, 'agents', ten, 'vai-tro.md')
  const luat = luatCuaAgent(ten, nha) // kiểm luôn vai-tro.md tồn tại, luật nằm trong nhà
  if (!trongNha(nha, vt)) throw new Error(`${vt} trỏ ra ngoài repo nhà`)
  const doc = (f) => readFileSync(f, 'utf8').trim()
  const phan = [DAU_TRANG, doc(vt).replace(/^@\S+[ \t]*$\n?/gm, '').trim()]
  for (const p of luat) phan.push(`# ${p}\n\n${doc(join(nha, p))}`)
  phan.push(`# agents/doi.md\n\n${doc(join(repo, 'agents', 'doi.md'))}`)
  if (existsSync(join(wd, 'so-tay.md'))) phan.push(`# so-tay.md\n\n${doc(join(wd, 'so-tay.md'))}`)

  const tran = a.tran_prompt_ky_tu ?? 120000
  const prompt = phan.join('\n\n')
  if (prompt.length > tran) throw new Error(`system prompt quá lớn: ${prompt.length} ký tự > tran_prompt_ky_tu ${tran} — không cắt, từ chối chạy (bớt luật/kỹ năng trong vai-tro.md hoặc nâng tran_prompt_ky_tu)`)

  const nhatKy = (pha) => async (i) => {
    try {
      const t = (i?.tool_input && typeof i.tool_input === 'object') ? i.tool_input : {}
      ghi({ pha, tool: i?.tool_name, chat_id: t.chat_id ?? t.channel ?? null, message_id: t.message_id ?? t.reply_to ?? null, ok: pha === 'xong', agent: ten })
    } catch {} // nhật ký hỏng không làm hỏng lượt trả lời
    return {}
  }
  const chanTag = async (i) => {
    if (!MENTION.test(JSON.stringify(i?.tool_input ?? null))) return {}
    try { ghi({ pha: 'pre', tool: i?.tool_name, chan: 'mention', agent: ten }) } catch {}
    return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
      permissionDecisionReason: 'Không được tag người, role, @everyone hay @here.' } }
  }
  return {
    model: a.model,
    systemPrompt: prompt,
    cwd: wd,
    settingSources: [],
    settings: { permissions: { deny: [...bap.permissions.deny], allow: [...(a.cong_cu_goc ?? []), ...(a.cho_phep ?? [])] } },
    permissionMode: 'dontAsk',
    tools: [...(a.cong_cu_goc ?? [])],
    ...taoMcp(a, repo, home, mkt),
    strictMcpConfig: true,
    allowedTools: [...(a.cho_phep ?? [])],
    maxTurns: 12,
    maxBudgetUsd: a.tran_chi_luot_usd ?? 0.5,
    env: { ...process.env, ANTHROPIC_API_KEY: key, CLAUDE_CONFIG_DIR: join(wd, '.claude-api'), CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
      BAP_REPO: repo, MKT_REPO: mkt, AGENT_TEN: ten,
      MCP_TOOL_TIMEOUT: String((a.thoi_gian_luot_giay ?? 300) * 1000), // ms; công cụ MCP dài (chạy workflow) không bị cắt trước hạn lượt
      DISCORD_BOT_TOKEN: undefined, CLAUDE_CODE_OAUTH_TOKEN: undefined, ANTHROPIC_AUTH_TOKEN: undefined },
    hooks: {
      PreToolUse: [{ hooks: [chanTag], onFailure: 'block' }],
      PostToolUse: [{ hooks: [nhatKy('xong')] }],
      PostToolUseFailure: [{ hooks: [nhatKy('loi')] }],
    },
  }
}

// Discord REST: tin (JSON, hoặc multipart khi có tệp) + "đang gõ". Tệp chỉ lấy trong ~/Bots/agent-<tên>/ (realpath).
export function taoGui({ fetch, token, ten, home, log = () => {} }) {
  const goc = join(home, 'Bots', `agent-${ten}`)
  const auth = { Authorization: `Bot ${token}` }
  const kenhOk = (k) => { if (!/^\d+$/.test(String(k))) throw new Error(`kênh không hợp lệ: ${k}`) }
  async function goi(path, body) {
    for (let lan = 0; ; lan++) {
      const fd = body instanceof FormData
      const r = await fetch(API + path, { method: 'POST', headers: fd || !body ? auth : { ...auth, 'Content-Type': 'application/json' },
        body: fd ? body : body && JSON.stringify(body) })
      if (r.status === 429 && lan === 0) {
        const j = await r.json().catch(() => ({}))
        await new Promise((x) => setTimeout(x, Math.min((j.retry_after ?? 1) * 1000, 10_000)))
        continue
      }
      if (!r.ok) log(`Discord POST ${path}: HTTP ${r.status}`)
      return r
    }
  }
  // Chỉ ảnh png/jpg/webp/gif ≤ 10MB, đường dẫn tuyệt đối, realpath nằm trong ~/Bots/agent-<tên>/.
  const tepHopLe = (f) => { try { return typeof f === 'string' && isAbsolute(f) && DUOI_ANH.test(f) && trongNha(goc, f) && statSync(f).isFile() && statSync(f).size <= MB10 } catch { return false } }
  const loc = (files) => (files ?? []).filter((f) => tepHopLe(f) || (log(`không đính kèm tệp (ngoài agent-${ten}, không phải ảnh hoặc quá 10MB): ${basename(String(f))}`), false))
  return {
    loc,
    async gui(kenh, tin) {
      kenhOk(kenh)
      const { files, ...p } = tin
      const tep = loc(files)
      if (!tep.length && !p.content) return null
      if (!tep.length) return goi(`/channels/${kenh}/messages`, p)
      const fd = new FormData()
      fd.append('payload_json', JSON.stringify({ ...p, attachments: tep.map((f, i) => ({ id: i, filename: basename(f) })) }))
      tep.forEach((f, i) => fd.append(`files[${i}]`, new Blob([readFileSync(f)]), basename(f)))
      return goi(`/channels/${kenh}/messages`, fd)
    },
    async go(kenh) { kenhOk(kenh); return goi(`/channels/${kenh}/typing`) },
  }
}

// Vòng chạy. Trả Promise<lý do dừng> ('het-tien' | 'loi-api' | 'loi-la' | 'gateway'); chạy bình thường thì không bao giờ xong.
export function chay({ ten, a, tuyChon, token, key, home, logsDir, query, fetch, moGateway = moGatewayThat, now = () => new Date(), log = console.error, nghe }) {
  const wd = join(home, 'Bots', `agent-${ten}`)
  const bimat = [key, token]
  const ghiLog = (s) => log(che(s, bimat))
  const { gui, go, loc } = taoGui({ fetch, token, ten, home, log: ghiLog })
  const fPhien = join(wd, 'phien-kenh.json')
  const fAccess = join(home, '.claude', 'channels', a.discord.state, 'access.json')
  const tranNgay = a.tran_chi_ngay_usd ?? 5
  const giayLuot = a.thoi_gian_luot_giay ?? 300
  const cha = new Map() // thread → kênh cha (Gateway MESSAGE_CREATE không mang kênh cha)
  const loiResume = new Map() // kênh → số lần resume hỏng liên tiếp
  const hang = [], dangChay = new Set()
  let loiApi = 0, loiLa = 0, dung = null, gw, xong // chuỗi lỗi phía API / không rõ; thành công hoặc lỗi phía người gửi đặt lại cả hai
  const ketThuc = new Promise((r) => { xong = r })

  // Ảnh nhận vào lưu ở vao/<ngày VN>/ (công cụ MCP chỉ nhận đường dẫn dưới ~/Bots/agent-<tên>/); dọn thư mục quá 7 ngày khi khởi động.
  const vao = join(wd, 'vao')
  try {
    const han = ngayVN(new Date(now().getTime() - 7 * 864e5))
    for (const n of readdirSync(vao)) if (/^\d{4}-\d{2}-\d{2}$/.test(n) && n < han) rmSync(join(vao, n), { recursive: true, force: true })
  } catch {} // chưa có vao/ thì thôi

  const docPhien = () => { try { return JSON.parse(readFileSync(fPhien, 'utf8')) } catch { return {} } }
  const ghiPhien = (k, v) => { const p = docPhien(); if (v) p[k] = v; else delete p[k]; writeFileSync(fPhien, JSON.stringify(p, null, 1)) }
  const guiChu = async (kenh, traLoi, chu, tep) => { for (const t of taoTinGui({ chu: che(chu, bimat), traLoi, tep })) await gui(kenh, t) }

  // ghiDuong: trần/lỗi API → về phien tới mai. Gateway đóng hẳn (token/intent sai) → không đổi đường, chỉ thoát mã 4.
  async function dungLai(lyDo, { ghiDuong = true, kenh, chu } = {}) {
    if (dung) return
    dung = lyDo
    if (ghiDuong) {
      mkdirSync(wd, { recursive: true })
      writeFileSync(join(wd, 'duong'), `phien|${ngayMaiVN(now())}\n`)
      ghiLog(`agent ${ten}: dừng (${lyDo}) → duong = phien tới mai`)
    } else ghiLog(`agent ${ten}: dừng (${lyDo})`)
    hang.length = 0
    gw?.dung()
    if (kenh) await guiChu(kenh, null, chu).catch((e) => ghiLog(`không gửi được tin báo dừng: ${e?.message ?? e}`))
    if (!dangChay.size) xong(lyDo)
  }

  // Resume hỏng: bỏ phiên kênh khi lỗi nói rõ không tìm thấy phiên, hoặc hỏng lần thứ hai liên tiếp.
  function xetPhienHong(k, lyDo) {
    const n = (loiResume.get(k) ?? 0) + 1
    if (PHIEN_MAT.test(lyDo) || n >= 2) { ghiPhien(k, null); loiResume.delete(k); ghiLog(`agent ${ten}: bỏ phiên kênh ${k} (resume hỏng)`) } else loiResume.set(k, n)
  }

  async function loiLuot(k, tin, { lyDo, loai, dangResume, quaGio = false }) {
    if (dangResume) xetPhienHong(k, lyDo)
    if (loai === 'api') {
      loiApi++
      ghiLog(`agent ${ten}: lỗi API ${loiApi}/3 (kênh ${k}): ${lyDo}`)
      if (loiApi >= 3) return dungLai('loi-api', { kenh: k, chu: TIN.loiKetNoi })
    } else if (loai === 'la') {
      loiLa++
      ghiLog(`agent ${ten}: lỗi không rõ loại ${loiLa}/5 (kênh ${k}): ${lyDo}`)
      if (loiLa >= 5) return dungLai('loi-la', { kenh: k, chu: TIN.loiKetNoi })
    } else {
      loiApi = 0; loiLa = 0
      ghiLog(`agent ${ten}: lỗi phía người gửi, không tính (kênh ${k}): ${lyDo}`)
    }
    await guiChu(k, tin.id, quaGio ? TIN.lau : TIN.loi)
  }

  async function luot(tin) {
    const k = tin.channel_id
    const anh = [], daLuu = []
    for (const [i, x] of anhDuocDung(tin.attachments).entries()) {
      try {
        const r = await fetch(x.url)
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const b = Buffer.from(await r.arrayBuffer())
        if (b.length > MB5) throw new Error('quá 5MB')
        anh.push({ type: 'image', source: { type: 'base64', media_type: x.media_type, data: b.toString('base64') } })
        try {
          const dir = join(vao, ngayVN(now())), f = join(dir, `${tin.id}-${i}.${x.media_type === 'image/jpeg' ? 'jpg' : x.media_type.slice(6)}`)
          mkdirSync(dir, { recursive: true }); writeFileSync(f, b, { mode: 0o600 }); daLuu.push(f)
        } catch (e) { ghiLog(`không lưu được ảnh tin ${tin.id}: ${e?.message ?? e}`) }
      } catch (e) { ghiLog(`bỏ ảnh ở tin ${tin.id}: ${e?.message ?? e}`) }
    }
    const nguoi = tin.member?.nick ?? tin.author.global_name ?? tin.author.username ?? '?'
    const tinVao = { type: 'user', parent_tool_use_id: null,
      message: { role: 'user', content: [{ type: 'text', text: `[${nguoi} (${tin.author.id}) trong #${k}]: ${tin.content ?? ''}${daLuu.length ? `\nẢnh gửi kèm đã lưu (dùng làm đầu vào công cụ): ${daLuu.join(', ')}` : ''}` }, ...anh] } }
    const cu = docPhien()[k]
    const dangResume = !!cu?.id

    // Hạn mỗi lượt: hết giờ → abort + Query.close() (SDK: "terminate the underlying process… MCP transports and the CLI
    // subprocess"); không chờ generator vì query treo có thể không bao giờ trả lời abort.
    const ac = new AbortController()
    const congCu = new Map(), tuAnh = []
    let q, r, loiNem, quaGio = false, choCongCu = false, henGio, loiTroLy
    const het = new Promise((_, loiHet) => { henGio = setTimeout(() => { quaGio = true; loiHet(new Error(`quá ${giayLuot}s`)) }, giayLuot * 1000) })
    try {
      const vao = (async function* () { yield tinVao })() // SDK tự giữ stdin tới hết lượt khi có hook
      q = query({ prompt: vao, options: { ...tuyChon, abortController: ac, ...(dangResume ? { resume: cu.id } : {}) } })
      const it = q[Symbol.asyncIterator]()
      for (;;) {
        const { value: m, done } = await Promise.race([it.next(), het])
        if (done) break
        if (m?.type === 'result') r = m
        else if (m?.type === 'assistant') {
          if (m.error) loiTroLy = m.error // SDKAssistantMessage.error: 'rate_limit' | 'overloaded' | 'invalid_request' | …
          const ds = Array.isArray(m.message?.content) ? m.message.content : []
          for (const c of ds) if (c?.type === 'tool_use') congCu.set(c.id, c.name)
          choCongCu = ds.some((c) => c?.type === 'tool_use')
        } else if (m?.type === 'user') {
          choCongCu = false
          // Kết quả công cụ nằm trong khối tool_result của tin user (SDKUserMessage.message.content); tên công cụ lấy từ tool_use.
          for (const c of Array.isArray(m.message?.content) ? m.message.content : [])
            if (c?.type === 'tool_result' && /(^|__)tao_anh$/.test(congCu.get(c.tool_use_id) ?? '')) tuAnh.push(...duongDanAnh(c.content))
        }
      }
    } catch (e) { loiNem = e } finally {
      clearTimeout(henGio)
      if (quaGio || loiNem) { try { ac.abort() } catch {} try { q?.close?.() } catch {} }
    }

    if (!r) {
      // Không có result → SDK không báo chi phí lượt này: không ghi gì vào sổ chi (ước tính thiếu, không đoán).
      // Treo lúc chờ API = luồng treo → 'api'; treo lúc chờ công cụ (MCP) → 'la'. Luồng hết mà không có result → 'api'.
      if (quaGio) return loiLuot(k, tin, { lyDo: `quá ${giayLuot}s${choCongCu ? ' khi chờ công cụ' : ' chờ API'}`, loai: choCongCu ? 'la' : 'api', dangResume, quaGio: true })
      if (!loiNem) return loiLuot(k, tin, { lyDo: 'luồng kết thúc không có result', loai: 'api', dangResume })
      const lyDo = loiNem.message ?? String(loiNem)
      const loai = phanLoaiLoi({ status: loiNem.status, type: loiNem.error?.error?.type ?? loiNem.error?.type ?? loiTroLy, text: lyDo })
      return loiLuot(k, tin, { lyDo, loai, dangResume })
    }
    // Đã có result (kể cả khi sau đó ném lỗi/quá giờ): lượt coi như xong, chi phí + phiên vẫn được ghi.
    if (loiNem || quaGio) ghiLog(`agent ${ten}: lỗi sau result ở kênh ${k} (đã ghi chi): ${loiNem?.message ?? 'quá giờ'}`)
    loiResume.delete(k)
    const tong = congChi({ dir: logsDir, ten, delta: chenhLech(cu?.id === r.session_id ? cu.chi : undefined, r.total_cost_usd), now: now() })
    if (r.session_id) ghiPhien(k, { id: r.session_id, chi: r.total_cost_usd ?? 0 })
    if (r.subtype === 'error_max_budget_usd' || r.subtype === 'error_max_turns') {
      loiApi = 0; loiLa = 0
      ghiLog(`agent ${ten}: ${r.subtype} ở kênh ${k}`)
      await guiChu(k, tin.id, TIN.dai)
    } else if (r.subtype !== 'success' || r.is_error) {
      const lyDo = `${r.subtype}${r.api_error_status ? ` HTTP ${r.api_error_status}` : ''} ${[r.result, ...(r.errors ?? [])].filter(Boolean).join('; ')}`.trim()
      await loiLuot(k, tin, { lyDo, loai: phanLoaiLoi({ status: r.api_error_status, type: loiTroLy, text: lyDo }), dangResume: false })
    } else {
      loiApi = 0; loiLa = 0
      const dk = tachDinhKem(r.result)
      await guiChu(k, tin.id, dk.chu, loc([...new Set([...tuAnh, ...dk.tep])]))
    }
    // ponytail: trần ngày kiểm SAU mỗi lượt và tối đa 2 lượt chạy song song, nên có thể vượt trần tối đa khoảng
    // 2 × maxBudgetUsd (mặc định 2 × $0.5); maxBudgetUsd cũng là ước tính phía client nên có thể vượt chút ít. Cần chặt
    // hơn thì giữ chỗ ngân sách trước mỗi lượt.
    if (tong >= tranNgay) await dungLai('het-tien', { kenh: k, chu: TIN.nghi })
  }

  async function chayLuot(tin) {
    const k = tin.channel_id
    dangChay.add(k)
    const goTin = () => go(k).catch(() => {})
    goTin()
    const nhip = setInterval(goTin, NHIP_GO)
    nhip.unref?.() // "đang gõ" không giữ tiến trình sống (Gateway đã giữ)
    try { await luot(tin) } catch (e) { ghiLog(`agent ${ten}: lỗi xử lý tin ${tin.id} kênh ${k}: ${e?.message ?? e}`) } finally {
      clearInterval(nhip)
      dangChay.delete(k)
      if (dung) { if (!dangChay.size) xong(dung) } else day()
    }
  }

  function day() {
    for (let i = 0; i < hang.length && dangChay.size < TOI_DA_CHAY;) {
      if (dangChay.has(hang[i].channel_id)) { i++; continue }
      chayLuot(hang.splice(i, 1)[0])
    }
  }

  function nhan(d) {
    if (dung || !d?.guild_id) return
    let access
    try { access = JSON.parse(readFileSync(fAccess, 'utf8')) } catch { return ghiLog(`agent ${ten}: không đọc được access.json, bỏ tin`) }
    const tin = { ...d, thread_parent_id: cha.get(d.channel_id) } // thread chưa rõ kênh cha → xetTin bỏ (không có trong groups)
    if (nghe) Promise.resolve().then(() => nghe(tin)).catch((e) => ghiLog(`agent ${ten}: nghe tin lỗi: ${e?.message ?? e}`)) // vd Nho ghi việc cú pháp
    if (!xetTin(tin, access, a.discord.bot_id)) return
    hang.push(tin)
    if (hang.length > TOI_DA_HANG) { const b = hang.shift(); ghiLog(`agent ${ten}: hàng đợi đầy, bỏ tin ${b.id} kênh ${b.channel_id}`) }
    day()
  }

  if (docChi({ dir: logsDir, ten, now: now() }) >= tranNgay) { dungLai('het-tien'); return ketThuc }
  gw = moGateway({ token, intents: INTENTS, log: ghiLog,
    onThoi: (ma) => { ghiLog(`agent ${ten}: Gateway dừng hẳn: ${ma}`); dungLai('gateway', { ghiDuong: false }) },
    onDispatch: (t, d) => {
      try {
        if (t === 'GUILD_CREATE' || t === 'THREAD_LIST_SYNC') for (const th of d?.threads ?? []) cha.set(th.id, th.parent_id)
        else if (t === 'THREAD_CREATE' || t === 'THREAD_UPDATE') cha.set(d.id, d.parent_id)
        else if (t === 'THREAD_DELETE') cha.delete(d.id)
        else if (t === 'MESSAGE_CREATE') nhan(d)
      } catch (e) { ghiLog(`agent ${ten}: lỗi sự kiện ${t}: ${e?.message ?? e}`) }
    } })
  return ketThuc
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const home = process.env.HOME
  const mkt = process.env.MKT_REPO || join(home, 'Bots', 'GWT-Marketing-kit')
  if (process.argv[2] === '--duong') {
    // Cho watchdog (6c): chỉ đọc agent.json + file duong. Không Gateway, không khoá, không log.
    const ten = process.argv[3]
    if (!/^[a-z]+$/.test(String(ten))) { process.stderr.write(`tên agent không hợp lệ: ${ten}\n`); process.exit(2) }
    try { process.stdout.write(docDuong(ten, docAgent(ten, GOC, mkt).duong_chay, { home }) + '\n'); process.exit(0) } catch (e) { process.stderr.write(`${e?.message ?? e}\n`); process.exit(1) }
  }
  const ten = process.argv[2]
  const logsDir = join(GOC, 'logs')
  let bimat = []
  const log = (s) => {
    const d = `${new Date().toISOString()} ${che(s, bimat)}`
    process.stderr.write(d + '\n')
    if (/^[a-z]+$/.test(String(ten))) try { mkdirSync(logsDir, { recursive: true }); appendFileSync(join(logsDir, `agent-${ten}.log`), d + '\n') } catch {}
  }
  process.on('unhandledRejection', (e) => log(`lỗi không bắt: ${e?.message ?? e}`))
  try {
    const a = chuanBi(ten, { repo: GOC, mkt, home })
    const wd = join(home, 'Bots', `agent-${ten}`)
    khoaKhiThoat(giuKhoa(wd))
    const key = docEnv(join(home, 'Bots', '.secrets', 'anthropic.env')).ANTHROPIC_API_KEY
    const token = docEnv(join(home, '.claude', 'channels', a.discord.state, '.env')).DISCORD_BOT_TOKEN
    bimat = [key, token]
    if (!key) throw new Error('thiếu ANTHROPIC_API_KEY trong ~/Bots/.secrets/anthropic.env')
    if (!token) throw new Error(`thiếu DISCORD_BOT_TOKEN trong ~/.claude/channels/${a.discord.state}/.env`)
    const tuyChon = taoTuyChon(a, { repo: GOC, mkt, home, key })
    const { query } = await import('@anthropic-ai/claude-agent-sdk')
    log(`agent ${ten}: bắt đầu bộ chạy API (model ${a.model})`)
    let nghe
    if (a.cu_phap) { // Nho: tin "Task/Work/Việc: …" ở các kênh nhóm công việc → ghi sổ + ☑️ ngay
      const Q = await import('./quet-kenh.mjs')
      const ch = Q.kenhQuet(JSON.parse(readFileSync(join(GOC, 'kenh', 'nhom-cv.json'), 'utf8')), JSON.parse(readFileSync(join(GOC, 'agents', ten, 'quet-kenh.json'), 'utf8')))
      const api = Q.taoApi(token), goc = join(home, 'Bots', `agent-${ten}`, 'quet')
      nghe = async (tin) => { const v = await Q.ghiViecCuPhap({ tin, ch, goc, api }); if (v) log(`agent ${ten}: ghi việc cú pháp ${v.id} "${v.viec}" kênh ${tin.channel_id}`) }
    }
    const lyDo = await chay({ ten, a, tuyChon, token, key, home, logsDir, query, fetch: globalThis.fetch, log, nghe })
    log(`agent ${ten}: thoát (${lyDo})`)
    process.exit(maThoat(lyDo))
  } catch (e) {
    log(e?.message ?? String(e))
    process.exit(e?.ma ?? 1)
  }
}

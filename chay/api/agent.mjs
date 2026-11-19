// chay/api/agent.mjs — bộ chạy API: agent Discord (Bơ, Nho, Dâu) trả lời qua Claude Agent SDK, tính tiền vào key công ty.
//   node chay/api/agent.mjs <tên>
// Một tiến trình = một kết nối Gateway (token bot của agent) → xetTin → hàng đợi (mỗi kênh/thread 1 lượt, cả agent tối đa 2)
// → query() streaming input (chữ + ảnh) resume theo kênh → chữ cuối → taoTinGui → Discord REST.
// Chạm trần chi ngày / 3 lỗi API liên tiếp → ghi ~/Bots/agent-<tên>/duong = phien|<mai> rồi thoát 0 (watchdog 6c đổi đường).
// Không bật plugin Discord (một token chỉ một kết nối Gateway); hook chặn tag + nhật ký là hàm JS, bản port của hooks/*.mjs.
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs'
import { dirname, join, basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { docAgent, nhaAgent, taoMcp, luatCuaAgent, trongNha } from '../phien/agent.mjs'
import { moGateway as moGatewayThat } from '../../thu-vien/gateway.mjs'
import { ghiNhatKy } from '../../hooks/nhat-ky.mjs'
import { xetTin, anhDuocDung, taoTinGui } from './cong-tin.mjs'
import { ngayVN, ngayMaiVN, chenhLech, congChi, docChi } from './so-chi.mjs'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const API = 'https://discord.com/api/v10'
const INTENTS = 1 | 512 | 32768 // GUILDS | GUILD_MESSAGES | MESSAGE_CONTENT, không DM
const TOI_DA_CHAY = 2, TOI_DA_HANG = 10, NHIP_GO = 8000, MB5 = 5 * 1024 * 1024
const MENTION = /<@|@everyone|@here/i
const TIN = {
  nghi: 'Em tạm nghỉ tới mai, anh/chị hỏi Bắp nhé',
  loiKetNoi: 'Em đang lỗi kết nối, anh/chị hỏi Bắp nhé',
  loi: 'Em gặp lỗi, anh/chị hỏi lại giúp em sau ít phút nhé',
  dai: 'Câu này dài quá, anh/chị tách nhỏ giúp em',
}
// Đầu system prompt: cố định (không ngày giờ) để cache prompt trúng.
const DAU_TRANG = `# Cách em làm việc trên Discord
- Mỗi tin đến có dạng "[Tên (id) trong #kênh]: nội dung". Em chỉ viết câu trả lời cuối cùng; hệ thống tự đăng nó vào đúng kênh/thread cho em, em không cần (và không có) công cụ gửi tin.
- Không bao giờ tag ai: không viết <@…>, @everyone hay @here.
- Không cần trả lời (tin không dành cho em) thì để trống câu trả lời.`

// Thay khoá/token (giá trị thật và mọi chuỗi cùng dạng) trước khi ra log hay ra Discord.
const TOKEN_RE = /[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,}/g
export function che(s, bimat = []) {
  let r = String(s)
  for (const b of bimat) if (b) r = r.split(b).join('[ẩn]')
  return r.replace(/sk-ant-[A-Za-z0-9_-]*/g, '[ẩn]').replace(TOKEN_RE, '[ẩn]')
}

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
    systemPrompt: phan.join('\n\n'),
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
  const tepHopLe = (f) => { try { return trongNha(goc, f) } catch { return false } }
  return {
    async gui(kenh, tin) {
      kenhOk(kenh)
      const { files, ...p } = tin
      const tep = (files ?? []).filter((f) => tepHopLe(f) || (log(`không đính kèm tệp ngoài agent-${ten}: ${basename(String(f))}`), false))
      if (!tep.length) return goi(`/channels/${kenh}/messages`, p)
      const fd = new FormData()
      fd.append('payload_json', JSON.stringify({ ...p, attachments: tep.map((f, i) => ({ id: i, filename: basename(f) })) }))
      tep.forEach((f, i) => fd.append(`files[${i}]`, new Blob([readFileSync(f)]), basename(f)))
      return goi(`/channels/${kenh}/messages`, fd)
    },
    async go(kenh) { kenhOk(kenh); return goi(`/channels/${kenh}/typing`) },
  }
}

// Vòng chạy. Trả Promise<lý do dừng> ('het-tien' | 'loi-api'); chạy bình thường thì không bao giờ xong.
export function chay({ ten, a, tuyChon, token, key, home, logsDir, query, fetch, moGateway = moGatewayThat, now = () => new Date(), log = console.error }) {
  const wd = join(home, 'Bots', `agent-${ten}`)
  const bimat = [key, token]
  const ghiLog = (s) => log(che(s, bimat))
  const { gui, go } = taoGui({ fetch, token, ten, home, log: ghiLog })
  const fPhien = join(wd, 'phien-kenh.json')
  const fAccess = join(home, '.claude', 'channels', a.discord.state, 'access.json')
  const tranNgay = a.tran_chi_ngay_usd ?? 5
  const cha = new Map() // thread → kênh cha (Gateway MESSAGE_CREATE không mang kênh cha)
  const hang = [], dangChay = new Set()
  let loi = 0, dung = null, gw, xong
  const ketThuc = new Promise((r) => { xong = r })

  const docPhien = () => { try { return JSON.parse(readFileSync(fPhien, 'utf8')) } catch { return {} } }
  const ghiPhien = (k, v) => { const p = docPhien(); if (v) p[k] = v; else delete p[k]; writeFileSync(fPhien, JSON.stringify(p, null, 1)) }
  const guiChu = async (kenh, traLoi, chu) => { for (const t of taoTinGui({ chu: che(chu, bimat), traLoi })) await gui(kenh, t) }

  async function thoi(lyDo, kenh, chu) {
    if (dung) return
    dung = lyDo
    mkdirSync(wd, { recursive: true })
    writeFileSync(join(wd, 'duong'), `phien|${ngayMaiVN(now())}\n`)
    ghiLog(`agent ${ten}: dừng (${lyDo}) → duong = phien tới mai`)
    hang.length = 0
    gw?.dung()
    if (kenh) await guiChu(kenh, null, chu).catch((e) => ghiLog(`không gửi được tin báo dừng: ${e?.message ?? e}`))
    if (!dangChay.size) xong(lyDo)
  }

  async function loiApi(k, tin, lyDo, dangResume) {
    if (dangResume) ghiPhien(k, null) // phiên hỏng/không resume được → lượt sau mở phiên mới
    loi++
    ghiLog(`agent ${ten}: lỗi API ${loi}/3 (kênh ${k}): ${lyDo}`)
    if (loi >= 3) return thoi('loi-api', k, TIN.loiKetNoi)
    await guiChu(k, tin.id, TIN.loi)
  }

  async function luot(tin) {
    const k = tin.channel_id
    const anh = []
    for (const x of anhDuocDung(tin.attachments)) {
      try {
        const r = await fetch(x.url)
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const b = Buffer.from(await r.arrayBuffer())
        if (b.length > MB5) throw new Error('quá 5MB')
        anh.push({ type: 'image', source: { type: 'base64', media_type: x.media_type, data: b.toString('base64') } })
      } catch (e) { ghiLog(`bỏ ảnh ở tin ${tin.id}: ${e?.message ?? e}`) }
    }
    const nguoi = tin.member?.nick ?? tin.author.global_name ?? tin.author.username ?? '?'
    const tinVao = { type: 'user', parent_tool_use_id: null,
      message: { role: 'user', content: [{ type: 'text', text: `[${nguoi} (${tin.author.id}) trong #${k}]: ${tin.content ?? ''}` }, ...anh] } }
    const cu = docPhien()[k]
    let r
    try {
      const vao = (async function* () { yield tinVao })() // SDK tự giữ stdin tới hết lượt khi có hook
      for await (const m of query({ prompt: vao, options: { ...tuyChon, ...(cu?.id ? { resume: cu.id } : {}) } })) if (m?.type === 'result') r = m
    } catch (e) { return loiApi(k, tin, e?.message ?? String(e), !!cu?.id) }
    if (!r) return loiApi(k, tin, 'không có result', !!cu?.id)

    const tong = congChi({ dir: logsDir, ten, delta: chenhLech(cu?.id === r.session_id ? cu.chi : undefined, r.total_cost_usd), now: now() })
    if (r.session_id) ghiPhien(k, { id: r.session_id, chi: r.total_cost_usd ?? 0 })
    if (r.subtype === 'error_max_budget_usd' || r.subtype === 'error_max_turns') {
      loi = 0
      ghiLog(`agent ${ten}: ${r.subtype} ở kênh ${k}`)
      await guiChu(k, tin.id, TIN.dai)
    } else if (r.subtype !== 'success' || r.is_error) {
      await loiApi(k, tin, `${r.subtype}${r.api_error_status ? ` HTTP ${r.api_error_status}` : ''} ${(r.errors ?? []).join('; ')}`.trim(), false)
    } else {
      loi = 0
      await guiChu(k, tin.id, r.result ?? '')
    }
    if (tong >= tranNgay) await thoi('het-tien', k, TIN.nghi)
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
    if (!xetTin(tin, access, a.discord.bot_id)) return
    hang.push(tin)
    if (hang.length > TOI_DA_HANG) { const b = hang.shift(); ghiLog(`agent ${ten}: hàng đợi đầy, bỏ tin ${b.id} kênh ${b.channel_id}`) }
    day()
  }

  if (docChi({ dir: logsDir, ten, now: now() }) >= tranNgay) { thoi('het-tien'); return ketThuc }
  gw = moGateway({ token, intents: INTENTS, log: ghiLog, onDispatch: (t, d) => {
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
  const ten = process.argv[2]
  const home = process.env.HOME
  const mkt = process.env.MKT_REPO || join(home, 'Bots', 'GWT-Marketing-kit')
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
    const key = docEnv(join(home, 'Bots', '.secrets', 'anthropic.env')).ANTHROPIC_API_KEY
    const token = docEnv(join(home, '.claude', 'channels', a.discord.state, '.env')).DISCORD_BOT_TOKEN
    bimat = [key, token]
    if (!key) throw new Error('thiếu ANTHROPIC_API_KEY trong ~/Bots/.secrets/anthropic.env')
    if (!token) throw new Error(`thiếu DISCORD_BOT_TOKEN trong ~/.claude/channels/${a.discord.state}/.env`)
    mkdirSync(join(home, 'Bots', `agent-${ten}`), { recursive: true })
    const tuyChon = taoTuyChon(a, { repo: GOC, mkt, home, key })
    const { query } = await import('@anthropic-ai/claude-agent-sdk')
    log(`agent ${ten}: bắt đầu bộ chạy API (model ${a.model})`)
    const lyDo = await chay({ ten, a, tuyChon, token, key, home, logsDir, query, fetch: globalThis.fetch, log })
    log(`agent ${ten}: thoát (${lyDo})`)
    process.exit(0)
  } catch (e) {
    log(e?.message ?? String(e))
    process.exit(e?.ma ?? 1)
  }
}

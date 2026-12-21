// Định nghĩa agent -> cấu hình phiên Claude Code (settings, mcp, model, tools, state). Chạy: node agent.mjs <settings|mcp|model|tools|state|duong|nha|vai-tro|luat|da-trust> <tên>
import { readFileSync, existsSync, realpathSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join, normalize, isAbsolute, sep } from 'node:path'

const PL = 'mcp__plugin_discord_discord__'
const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const mo = (v, home) => v.replace(/^~(?=\/|$)/, home)

const docJson = (f) => {
  if (!existsSync(f)) throw new Error(`thiếu file ${f}`)
  return JSON.parse(readFileSync(f, 'utf8'))
}
const mktMacDinh = () => process.env.MKT_REPO || join(process.env.HOME ?? '', 'Bots', 'GWT-Marketing-kit')

// Nhà của agent: repo này, hoặc GWT-Marketing-kit khi agents/<tên>/agent.json local là con trỏ { nha: "mkt" }. Không bao giờ rơi về bản khác.
export function nhaAgent(ten, repo, mkt = mktMacDinh()) {
  if (!/^[a-z]+$/.test(ten)) throw new Error(`tên agent không hợp lệ: ${ten}`)
  const loc = docJson(join(repo, 'agents', ten, 'agent.json'))
  if (loc.nha === undefined) return repo
  if (loc.nha !== 'mkt') throw new Error(`agent ${ten}: nha="${loc.nha}" không hỗ trợ`)
  if (!existsSync(mkt)) throw new Error(`thiếu repo nhà Marketing-kit (MKT_REPO=${mkt}) cho agent ${ten}`)
  return mkt
}

export function docAgent(ten, repo, mkt = mktMacDinh()) {
  const nha = nhaAgent(ten, repo, mkt)
  const a = docJson(join(nha, 'agents', ten, 'agent.json'))
  const loc = nha === repo ? a : docJson(join(repo, 'agents', ten, 'agent.json'))
  if (loc.duong_chay !== undefined && loc.duong_chay !== a.duong_chay)
    throw new Error(`agent ${ten}: duong_chay local "${loc.duong_chay}" khác nhà "${a.duong_chay}"`)
  const thieu = ['ten', 'ten_hien_thi', 'duong_chay', 'model'].filter((k) => typeof a[k] !== 'string')
  if (a.ten !== ten) thieu.push('ten khớp thư mục')
  if (!a.discord?.state || !a.discord?.bot_id) thieu.push('discord')
  if (a.duong_chay === 'phien' && ten !== 'bap' && (!a.mcp || !a.cho_phep)) thieu.push('mcp/cho_phep')
  if (thieu.length) throw new Error(`agent ${ten} thiếu/sai: ${thieu.join(', ')}`)
  return a
}

// Nhật ký: chép hook Post* của Bắp, gắn AGENT_TEN ngay trong lệnh (không phụ thuộc launcher export env).
const nhatKy = (g, ten) => g.map((x) => ({ ...x, hooks: x.hooks.map((h) => ({ ...h, command: `AGENT_TEN=${ten} node "$BAP_REPO/hooks/nhat-ky.mjs"` })) }))

export function taoSettings(a, bap) {
  if (!["phien", "api"].includes(a.duong_chay)) throw new Error(`agent ${a.ten}: duong_chay "${a.duong_chay}" không hợp lệ (api|phien)`)
  const p = bap.permissions
  return {
    permissions: { defaultMode: p.defaultMode, deny: [...p.deny],
      allow: [...(a.cong_cu_goc ?? []), PL + 'reply', PL + 'fetch_messages', PL + 'react', ...(a.cho_phep ?? [])] },
    enabledPlugins: bap.enabledPlugins,
    deniedMcpServers: bap.deniedMcpServers,
    syncClaudeAiPlugins: false,
    syncClaudeAiSkills: false,
    hooks: { PreToolUse: [{ matcher: PL + '.*',
      hooks: [{ type: 'command', command: 'node "$BAP_REPO/hooks/chan-discord.mjs" || exit 2', timeout: 10 }] }],
      PostToolUse: nhatKy(bap.hooks.PostToolUse, a.ten), PostToolUseFailure: nhatKy(bap.hooks.PostToolUseFailure, a.ten) },
  }
}

// m.o: "agent-team" (mặc định, file tính từ repo này) | "mkt" (tính từ Marketing-kit).
export function taoMcp(a, repo, home, mkt = mktMacDinh()) {
  const mcpServers = {}
  for (const [ten, m] of Object.entries(a.mcp ?? {})) {
    const o = m.o ?? 'agent-team'
    if (o !== 'agent-team' && o !== 'mkt') throw new Error(`mcp ${ten}: o="${o}" không hợp lệ`)
    const goc = o === 'mkt' ? mkt : repo
    if (typeof m.file !== 'string' || isAbsolute(m.file) || normalize(m.file).split(sep)[0] === '..')
      throw new Error(`mcp ${ten}: file "${m.file}" phải là đường dẫn tương đối nằm trong repo`)
    mcpServers[ten] = { command: 'node', args: [join(goc, m.file)],
      env: Object.fromEntries(Object.entries(m.env ?? {}).map(([k, v]) => [k, mo(v, home)])) }
  }
  return { mcpServers }
}

export const trongNha = (nha, f) => { const g = realpathSync(nha); const r = realpathSync(f); return r.startsWith(g + sep) }

// Các dòng "@rules/…" và "@.claude/skills/….md" (kỹ năng = playbook) trong vai-tro.md → đường dẫn tương đối từ gốc repo nhà (có thể lồng nhau).
// Kỹ năng chỉ nhận file .md. @-dòng khác (vd @doi.md) không phải luật/kỹ năng: bỏ qua, không nạp.
export function luatCuaAgent(ten, nha) {
  const vt = join(nha, 'agents', ten, 'vai-tro.md')
  if (!existsSync(vt)) throw new Error(`thiếu ${vt}`)
  const ra = []
  for (const m of readFileSync(vt, 'utf8').matchAll(/^@((?:rules|\.claude\/skills)\/\S+)\s*$/gm)) {
    const p = normalize(m[1])
    if (!/^(rules|\.claude\/skills)\//.test(p) || m[1].split('/').includes('..')) throw new Error(`luật không hợp lệ trong vai-tro.md của ${ten}: ${m[1]}`)
    if (p.startsWith('.claude/') && !p.endsWith('.md')) throw new Error(`kỹ năng chỉ nhận file .md: ${m[1]} (agent ${ten})`)
    if (!existsSync(join(nha, p))) throw new Error(`thiếu file luật ${join(nha, p)} (agent ${ten})`)
    if (!trongNha(nha, join(nha, p))) throw new Error(`file luật trỏ ra ngoài repo nhà: ${m[1]} (agent ${ten})`)
    ra.push(p)
  }
  return ra
}

export function daTrust(dir, claudeJsonText) {
  try { return JSON.parse(claudeJsonText).projects?.[dir]?.hasTrustDialogAccepted === true } catch { return false }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [lenh, ten] = process.argv.slice(2)
  const home = process.env.HOME
  const doc = (f) => readFileSync(f, 'utf8')
  try {
    const mkt = mktMacDinh()
    if (lenh === 'cau-hinh-phien') {
      // Đọc agent.json thô, KHÔNG qua docAgent (docAgent ném lỗi khác nữa sẽ thành exit 1 = fail-open). 0 có · 3 không có · 1 lỗi thật.
      let raw; try { raw = docJson(join(nhaAgent(ten, GOC, mkt), 'agents', ten, 'agent.json')) } catch (e) { process.stderr.write(`${e.message}\n`); process.exit(1) }
      if (ten !== 'bap' && (!raw.mcp || !raw.cho_phep)) { process.stderr.write(`agent ${ten} chưa có cấu hình phiên (mcp/cho_phep)\n`); process.exit(3) }
      process.stdout.write('ok\n'); process.exit(0)
    }
    const a = docAgent(ten, GOC, mkt)
    const nha = nhaAgent(ten, GOC, mkt)
    const ra = {
      settings: () => JSON.stringify(taoSettings(a, JSON.parse(doc(join(GOC, 'bot-settings.json')))), null, 2),
      mcp: () => JSON.stringify(taoMcp(a, GOC, home, mkt), null, 2),
      model: () => a.model,
      tools: () => (a.cho_phep ?? []).join(','),
      state: () => a.discord.state,
      duong: () => a.duong_chay,
      nha: () => nha,
      'vai-tro': () => { const f = join(nha, 'agents', ten, 'vai-tro.md'); if (!existsSync(f)) throw new Error(`thiếu ${f}`); if (!trongNha(nha, f)) throw new Error(`${f} trỏ ra ngoài repo nhà`); return f },
      luat: () => luatCuaAgent(ten, nha).map((p) => join(nha, p)).join('\n'),
    }
    if (lenh === 'da-trust') {
      let t = ''; try { t = doc(join(home, '.claude.json')) } catch {}
      process.exit(daTrust(join(home, 'Bots', `agent-${ten}`), t) ? 0 : 1) // thư mục chạy phiên: ~/Bots/agent-<tên>
    }
    if (!ra[lenh]) throw new Error('lệnh: settings|mcp|model|tools|state|duong|nha|vai-tro|luat|da-trust')
    process.stdout.write(ra[lenh]() + '\n')
  } catch (e) { process.stderr.write(`${e.message}\n`); process.exit(2) }
}

// Định nghĩa agent -> cấu hình phiên Claude Code (settings, mcp, model, tools, state). Chạy: node agent.mjs <settings|mcp|model|tools|state|da-trust> <tên>
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const PL = 'mcp__plugin_discord_discord__'
const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const mo = (v, home) => v.replace(/^~(?=\/|$)/, home)

export function docAgent(ten, repo) {
  if (!/^[a-z]+$/.test(ten)) throw new Error(`tên agent không hợp lệ: ${ten}`)
  const a = JSON.parse(readFileSync(join(repo, 'agents', ten, 'agent.json'), 'utf8'))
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
  if (a.duong_chay !== 'phien') throw new Error(`agent ${a.ten} chạy đường ${a.duong_chay}, không có settings phiên`)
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

export function taoMcp(a, repo, home) {
  const mcpServers = {}
  for (const [ten, m] of Object.entries(a.mcp ?? {}))
    mcpServers[ten] = { command: 'node', args: [join(repo, m.file)],
      env: Object.fromEntries(Object.entries(m.env ?? {}).map(([k, v]) => [k, mo(v, home)])) }
  return { mcpServers }
}

export function daTrust(dir, claudeJsonText) {
  try { return JSON.parse(claudeJsonText).projects?.[dir]?.hasTrustDialogAccepted === true } catch { return false }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [lenh, ten] = process.argv.slice(2)
  const home = process.env.HOME
  const doc = (f) => readFileSync(f, 'utf8')
  try {
    const a = docAgent(ten, GOC)
    const ra = {
      settings: () => JSON.stringify(taoSettings(a, JSON.parse(doc(join(GOC, 'bot-settings.json')))), null, 2),
      mcp: () => JSON.stringify(taoMcp(a, GOC, home), null, 2),
      model: () => a.model,
      tools: () => (a.cho_phep ?? []).join(','),
      state: () => a.discord.state,
    }
    if (lenh === 'da-trust') {
      let t = ''; try { t = doc(join(home, '.claude.json')) } catch {}
      process.exit(daTrust(join(home, 'Bots', `agent-${ten}`), t) ? 0 : 1) // thư mục chạy phiên: ~/Bots/agent-<tên>
    }
    if (!ra[lenh]) throw new Error('lệnh: settings|mcp|model|tools|state|da-trust')
    process.stdout.write(ra[lenh]() + '\n')
  } catch (e) { process.stderr.write(`${e.message}\n`); process.exit(2) }
}

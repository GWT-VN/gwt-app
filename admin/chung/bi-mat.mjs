// admin/chung/bi-mat.mjs — nạp ~/Bots/.secrets/admin.env + token Discord của GWT Admin Bot (thư mục discord-admin).
import { readFileSync } from 'node:fs'
const doc = (f) => { try { return readFileSync(f, 'utf8') } catch { return '' } }
export function napBiMat({ fileEnv = `${process.env.HOME}/Bots/.secrets/admin.env`,
  fileDiscord = `${process.env.DISCORD_STATE_DIR ?? `${process.env.HOME}/.claude/channels/discord-admin`}/.env`, env = process.env } = {}) {
  for (const f of [fileEnv, fileDiscord]) for (const l of doc(f).split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(l); if (m && env[m[1]] === undefined) env[m[1]] = m[2].trim()
  }
  return env
}

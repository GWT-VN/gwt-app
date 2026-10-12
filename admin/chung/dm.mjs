// admin/chung/dm.mjs — DM anh Dũng (chế độ nháp, báo lỗi). DUNG_USER_ID trong admin.env.
// Không ném lỗi ra ngoài; false khi thiếu env / HTTP lỗi / thiếu id kênh. Không đưa token hay ID vào giá trị trả về.
export async function dmDung(text, { env = process.env, fetch = globalThis.fetch } = {}) {
  if (!env.DISCORD_BOT_TOKEN || !env.DUNG_USER_ID) return false
  const H = { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, 'Content-Type': 'application/json' }
  try {
    const r1 = await fetch('https://discord.com/api/v10/users/@me/channels', { method: 'POST', headers: H, body: JSON.stringify({ recipient_id: env.DUNG_USER_ID }) })
    if (!r1.ok) return false
    const ch = await r1.json()
    if (typeof ch?.id !== 'string') return false
    const r2 = await fetch(`https://discord.com/api/v10/channels/${ch.id}/messages`, { method: 'POST', headers: H, body: JSON.stringify({ content: String(text).slice(0, 1990), allowed_mentions: { parse: [] } }) })
    return r2.ok
  } catch { return false }
}

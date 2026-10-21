// admin/so-quy/doc-kenh.test.mjs — lượt quét mất quyền đọc một kênh (đo 2026-10-20: "Tìm thấy 0 tin", không ai hay):
// buildWorklist phải in MỘT dòng ✗ (chay-dinh-ky.sh DM anh Dũng) rồi vẫn xét các kênh còn lại. fetch giả, sổ giả.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { buildWorklist, CHANS, laKenh } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')

const KENH = Object.entries(CHANS).filter(([id, c]) => laKenh(id, c))
const MAT = KENH.find(([, c]) => c.name === 'sổ-chi-chị-hiền')[0]
const tin = (i) => ({ id: String(1600000000000000000n + BigInt(i)), timestamp: new Date(Date.now() - 3600_000).toISOString(), content: 'Mua mực in 350k',
  author: { id: '7', username: 'a' }, attachments: [{ url: 'https://x/a.jpg', filename: 'a.jpg', content_type: 'image/jpeg', size: 9 }] })

async function chay(traLoi) {
  const cu = { fetch: globalThis.fetch, log: console.log }, goi = [], log = []
  globalThis.fetch = async (u) => { goi.push(String(u)); return traLoi(String(u)) }
  console.log = (s) => log.push(String(s))
  try { return { work: await buildWorklist({ loadProcessed: async () => new Set(), loadRepped: async () => new Map() }), goi, log } }
  finally { Object.assign(globalThis, { fetch: cu.fetch }); console.log = cu.log }
}

test('buildWorklist: kênh 403 → ĐÚNG MỘT dòng ✗ có tên kênh + HTTP 403, không id/token; các kênh khác vẫn xét', async () => {
  let i = 0
  const { work, goi, log } = await chay((u) => (u.includes(`/channels/${MAT}/`) ? new Response('{"message":"Missing Access"}', { status: 403 }) : new Response(JSON.stringify([tin(++i)]), { status: 200 })))
  assert.equal(goi.length, KENH.length) // đọc đủ mọi kênh
  const x = log.filter((l) => l.startsWith('✗'))
  assert.deepEqual(x, ['✗ không đọc được kênh sổ-chi-chị-hiền (HTTP 403) — kiểm quyền của Bắp trong kênh'])
  assert.equal(work.length, KENH.length - 1); assert.ok(work.every((w) => w.channelId !== MAT))
})

test('buildWorklist: fetch ném (mạng) → ✗ với lỗi, kênh khác vẫn xét; kênh trống (200 []) → không ✗', async () => {
  const { work, log } = await chay((u) => { if (u.includes(`/channels/${MAT}/`)) throw new Error('fetch failed'); return new Response('[]', { status: 200 }) })
  assert.deepEqual(log.filter((l) => l.startsWith('✗')), ['✗ không đọc được kênh sổ-chi-chị-hiền (fetch failed) — kiểm quyền của Bắp trong kênh'])
  assert.deepEqual(work, [])
})

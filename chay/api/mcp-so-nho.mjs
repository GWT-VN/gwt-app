#!/usr/bin/env node
// chay/api/mcp-so-nho.mjs — MCP "so" của Nho khi chat (anh Dũng 20/11): CHỈ ĐỌC sổ việc / ghi nhớ mà lượt quét 8h-17h ghi
// (~/Bots/agent-nho/quet/<kênh>/so.json) và lịch sử các kênh nhóm công việc bằng TOKEN NHO (không mượn token Bắp).
// Kênh được đọc = kenh/nhom-cv.json trừ agents/nho/quet-kenh.json (kenhQuet) — cùng danh sách với lượt quét.
//   xem_viec     việc đang mở, lọc theo kênh / người / quá hạn
//   xem_ghi_nho  ghi nhớ đang dùng của một kênh hoặc mọi kênh
//   doc_kenh     đọc lùi lịch sử một kênh trong danh sách (100 tin/lần)
// Token đọc lúc chạy từ ~/.claude/channels/nho/.env, không qua env của MCP.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { kenhQuet, taoApi, dongTin } from './quet-kenh.mjs'
import { ngayVN } from './so-chi.mjs'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const docJson = (f, macDinh) => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return macDinh } }
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

// "#sales-poe" / "sales-poe" / "sales poe" / id → kênh trong danh sách, hoặc null.
export function timKenh(ds, q) {
  if (!q) return null
  const t = boDau(q).replace(/^#/, '').trim().replace(/\s+/g, '-')
  return ds.find((k) => k.id === String(q).trim() || boDau(k.ten) === t) ?? ds.find((k) => boDau(k.ten).includes(t)) ?? null
}

// sổ: [{ kenh: {id, ten}, so }]. nguoi: khớp tên (không dấu, chứa) hoặc id Discord.
export function locViec(sos, { nguoi, quaHan = false, homNay, guild }) {
  const n = nguoi && boDau(nguoi).replace(/^@/, '')
  const ra = []
  for (const { kenh, so } of sos) for (const v of so.viec) {
    if (n && !(boDau(v.ai).includes(n) || (v.ai_ids ?? []).includes(String(nguoi).replace(/^@/, '')))) continue
    const tre = v.han && v.han < homNay
    if (quaHan && !tre) continue
    ra.push(`#${kenh.ten} · [${v.id}] ${v.ai || '?'} · ${v.viec}${v.chi_tiet ? ` (${v.chi_tiet})` : ''}${v.han ? ` · hạn ${v.han}` : ''}${tre ? ' · ⚠️ QUÁ HẠN' : ''}` +
      `${v.trang_thai === 'dang_lam' ? ' · đang làm' : ''}${v.can_xac_nhan ? ' · cần xác nhận' : ''}${v.tin ? ` · https://discord.com/channels/${guild}/${v.tin}` : ''}`)
  }
  return ra
}

export function taoServer({ ch, goc, api, now = () => new Date() }) {
  const s = new McpServer({ name: 'so', version: '1.0.0' })
  const docSo = (k) => ({ kenh: k, so: docJson(join(goc, k.id, 'so.json'), { viec: [], nho: [] }) })
  const chonKenh = (q) => { if (!q) return { ds: ch.kenh }; const k = timKenh(ch.kenh, q); return k ? { ds: [k] } : { loi: `Không có kênh "${q}" trong danh sách Nho đọc. Các kênh: ${ch.kenh.map((x) => '#' + x.ten).join(', ')}` } }

  s.registerTool('xem_viec', { description: 'Xem VIỆC ĐANG MỞ trong sổ Nho ghi từ các kênh nhóm công việc (cập nhật 8h, 17h). Lọc theo kênh, người (tên hoặc id Discord), chỉ quá hạn. CHỈ ĐỌC.',
    inputSchema: { kenh: z.string().optional().describe('tên kênh (vd sales-poe) hoặc id; bỏ trống = mọi kênh'),
      nguoi: z.string().optional().describe('tên người làm (vd Sơn) hoặc id Discord'), qua_han: z.boolean().optional() } },
  async ({ kenh, nguoi, qua_han }) => {
    const c = chonKenh(kenh); if (c.loi) return chu(c.loi, true)
    const ra = locViec(c.ds.map(docSo), { nguoi, quaHan: !!qua_han, homNay: ngayVN(now()), guild: ch.guild })
    return chu(ra.length ? `${ra.length} việc:\n${ra.join('\n')}` : 'Không có việc nào khớp.')
  })

  s.registerTool('xem_ghi_nho', { description: 'Xem GHI NHỚ đang dùng (quyết định, quy định, giá đã chốt…) Nho ghi từ các kênh nhóm công việc. CHỈ ĐỌC.',
    inputSchema: { kenh: z.string().optional().describe('tên kênh hoặc id; bỏ trống = mọi kênh') } },
  async ({ kenh }) => {
    const c = chonKenh(kenh); if (c.loi) return chu(c.loi, true)
    const ra = c.ds.map(docSo).flatMap(({ kenh: k, so }) => so.nho.map((n) => `#${k.ten} · [${n.id}] ${n.ngay} · ${n.noi_dung}${n.han ? ` · tới ${n.han}` : ''}`))
    return chu(ra.length ? ra.join('\n') : 'Chưa có ghi nhớ.')
  })

  s.registerTool('xem_can_check', { description: 'Xem THÔNG TIN CẦN CHECK đang mở (câu hỏi chưa ai trả lời, sự cố, xin duyệt…) Nho ghi từ các kênh nhóm công việc. CHỈ ĐỌC.',
    inputSchema: { kenh: z.string().optional().describe('tên kênh hoặc id; bỏ trống = mọi kênh') } },
  async ({ kenh }) => {
    const c = chonKenh(kenh); if (c.loi) return chu(c.loi, true)
    const ra = c.ds.map(docSo).flatMap(({ kenh: k, so }) => (so.check ?? []).map((x) => `#${k.ten} · [${x.id}] từ ${x.ngay} · ${x.noi_dung}${x.nguoi ? ` · ${x.nguoi}` : ''}${x.tin ? ` · https://discord.com/channels/${ch.guild}/${x.tin}` : ''}`))
    return chu(ra.length ? ra.join('\n') : 'Không có mục cần check.')
  })

  s.registerTool('doc_kenh', { description: 'Đọc lịch sử tin của MỘT kênh nhóm công việc (cũ → mới, tối đa 100 tin/lần). Đọc lùi: truyền truoc = id ở dòng "Đọc tiếp". CHỈ ĐỌC.',
    inputSchema: { kenh: z.string().describe('tên kênh hoặc id'), truoc: z.string().regex(/^\d{5,25}$/).optional(), so_tin: z.number().int().min(1).max(100).optional() } },
  async ({ kenh, truoc, so_tin = 50 }) => {
    const k = timKenh(ch.kenh, kenh)
    if (!k) return chu(`Không có kênh "${kenh}" trong danh sách Nho đọc.`, true)
    const r = await api('GET', `/channels/${k.id}/messages?${new URLSearchParams({ limit: String(so_tin), ...(truoc ? { before: truoc } : {}) })}`)
    if (r.status !== 200) return chu(`Không đọc được #${k.ten} (Discord ${r.status}${r.status === 403 ? ' — Nho chưa có quyền xem kênh này' : ''}).`, true)
    if (!r.json.length) return chu('Hết lịch sử kênh.')
    return chu([...r.json].reverse().map(dongTin).concat(r.json.length < so_tin ? 'Hết lịch sử kênh.' : `Đọc tiếp tin cũ hơn: truoc=${r.json.at(-1).id}`).join('\n'))
  })
  return s
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { docEnv } = await import('./agent.mjs')
  const token = docEnv(join(homedir(), '.claude', 'channels', 'nho', '.env')).DISCORD_BOT_TOKEN
  if (!token) { process.stderr.write('mcp-so-nho: thiếu DISCORD_BOT_TOKEN của Nho\n'); process.exit(1) }
  const ch = kenhQuet(JSON.parse(readFileSync(join(GOC, 'kenh', 'nhom-cv.json'), 'utf8')), docJson(join(GOC, 'agents', 'nho', 'quet-kenh.json'), {}))
  await taoServer({ ch, goc: join(homedir(), 'Bots', 'agent-nho', 'quet'), api: taoApi(token) }).connect(new StdioServerTransport())
}

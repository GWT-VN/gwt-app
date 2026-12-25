#!/usr/bin/env node
// MCP "admin" — lệnh của phiên Claude Admin (spec §6; khai qua admin/bot/mcp.json). File này CHỈ LÀ ROUTER (khuôn
// shopee/mcp.mjs): mỗi tính năng một thư mục, `lenh.mjs` tự đăng ký 4 lệnh qua dangKy(s, ctx), kèm lenh.test.mjs +
// huong-dan.md (nạp trong bot/CLAUDE.md). Tính năng mới = thêm vào TINH_NANG — tinh-nang.test.mjs kiểm đủ các thứ đó.
//   so-quy/lenh.mjs    xem_tin_quy · ghi_tin_quy · hoi_ghi_quy · hoi_bo_quy · tin_chua_xu_ly_quy · xem_anh_quy · bao_cao_quy
//   cham-cong/lenh.mjs xem_tin_cham_cong · ghi_tin_cham_cong · nhac_sua_cham_cong · tin_chua_xu_ly_cham_cong · xem_anh_cham_cong
// Bộ máy KHÔNG import tĩnh ở đây: lenh.mjs nạp mot-tin.mjs ở lần gọi lệnh đầu — tức SAU khi entry (cuối file) đã
// napBiMat (bộ máy đọc env) và giữ stdout cho JSON-RPC. tools/list không đụng bộ máy, không đụng mạng.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { napBiMat } from './chung/bi-mat.mjs'
import { dmDung } from './chung/dm.mjs'
import { dmNhap, KE } from './chung/dm-nhap.mjs'
import * as soQuy from './so-quy/lenh.mjs'
import * as chamCong from './cham-cong/lenh.mjs'

export const TINH_NANG = { 'so-quy': soQuy, 'cham-cong': chamCong }
const BO_MAY = fileURLToPath(new URL('./bo-may/', import.meta.url))

// guildId của server sổ quỹ (channels.json đã commit) — chỉ để dựng link [Mở tin] trong DM nháp; thiếu thì DM không có link.
function docGuild() {
  try { return JSON.parse(readFileSync(join(BO_MAY, 'xet-duyet-chi-phi', 'channels.json'), 'utf8')).guildId ?? null } catch { return null }
}

// Giá trị bí mật trong env (token Discord, khoá/URL Supabase, ID sổ + thư mục Drive, JSON creds/token Google) → che
// khỏi mọi chữ trả về Claude / DM: lỗi thư viện có thể kéo theo token/URL có khoá. JSON Google (thô hoặc base64 — giải
// y như google-auth.mjs loadJson) che thêm từng giá trị bí mật bên trong (refresh/access/id_token, client_secret, private_key).
const TEN_BI_MAT = /TOKEN|KEY|SECRET|PASSWORD|GOOGLE_OAUTH|SHEET_ID|FOLDER_ID|SUPABASE_URL/
const KHOA_BI_MAT = /token|secret|private_key/i
function giaTriBiMat(env) {
  const ds = []
  for (const [k, v] of Object.entries(env)) if (TEN_BI_MAT.test(k) && v) {
    const raw = String(v).trim()
    ds.push(raw)
    try {
      JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'),
        (khoa, x) => { if (typeof x === 'string' && KHOA_BI_MAT.test(khoa)) ds.push(x); return x })
    } catch {}
  }
  return ds.filter((x) => x.length >= 8).sort((a, b) => b.length - a.length) // dài trước: che cả chuỗi rồi mới tới mảnh
}
const che = (text, env) => giaTriBiMat(env).reduce((s, v) => s.split(v).join('***'), String(text))

// ctx dùng chung cho mọi lenh.mjs. `may[ten]` (test) thay cho mot-tin thật; `che_do` chỉ 'that' khi nói ĐÚNG 'that'
// (gõ sai/thiếu → nháp: an toàn hơn ghi thật nhầm).
export function taoCtx({ che_do = process.env.CHE_DO, env = process.env, dm = dmDung, guildId = docGuild(), may = {} } = {}) {
  che_do = che_do === 'that' ? 'that' : 'nhap'
  const chu = (text, isError = false) => ({ content: [{ type: 'text', text: che(text, env) }], ...(isError ? { isError: true } : {}) })
  return {
    che_do, guildId,
    id: z.string().regex(/^\d{15,21}$/),
    // Bộ máy lười: tạo ở lần gọi đầu, nhớ lại; tạo hỏng thì lần sau thử lại (không nhớ lỗi).
    may(ten, taoThat) {
      const tao = may[ten] ?? taoThat
      let p
      return () => (p ??= Promise.resolve().then(tao).catch((e) => { p = undefined; throw e }))
    },
    // Chạy một lệnh: kết quả → chữ (đối tượng → JSON); lỗi → isError đã che, KHÔNG bao giờ ném ra SDK.
    // Nháp: mot-tin trả { nhap } (dữ liệu "sẽ …") thay vì ghi → dm-nhap dựng chữ, gửi anh Dũng xem; Claude chỉ được báo đã gửi.
    async traLoi({ guild } = {}, { chat_id, message_id }, fn) {
      try {
        const r = await fn()
        if (che_do === 'nhap' && r?.nhap) {
          const link = guild ? `https://discord.com/channels/${guild}/${chat_id}/${message_id}` : null
          return (await dm(che(`${dmNhap(r.nhap, { link })}\n${KE}`, env)))
            ? chu('chế độ nháp: đã gửi anh Dũng xem, không ghi gì — không react, không trả lời trong kênh.')
            : chu('chế độ nháp: KHÔNG gửi được DM cho anh Dũng (thiếu DUNG_USER_ID/token hoặc Discord lỗi); không ghi gì.')
        }
        return chu(typeof r === 'string' ? r : JSON.stringify(r))
      } catch (e) { return chu(String(e?.message ?? e), true) }
    },
  }
}

export function taoServer(tuyChon = {}) {
  const s = new McpServer({ name: 'admin', version: '1.0.0' })
  const ctx = taoCtx(tuyChon)
  for (const f of Object.values(TINH_NANG)) f.dangKy(s, ctx)
  return s
}

// Google creds/token: google-auth.mjs đọc env GOOGLE_OAUTH_*_JSON, thiếu thì file credentials.json/token.json THEO CWD
// (CLI bộ máy chdir vào bo-may/). Phiên Admin chạy ở admin/bot → nạp file ở bo-may/ (đường tuyệt đối) vào env khi env
// chưa có — không chdir cả process (bộ máy còn đường tương đối khác, và stdio không cần đổi cwd).
export function napGoogle(env = process.env, dir = BO_MAY) {
  for (const [bien, file] of [['GOOGLE_OAUTH_CREDENTIALS_JSON', 'credentials.json'], ['GOOGLE_OAUTH_TOKEN_JSON', 'token.json']])
    if (!env[bien] && existsSync(join(dir, file))) env[bien] = readFileSync(join(dir, file), 'utf8')
  return env
}

// stdout = kênh JSON-RPC: một dòng rác là phiên Claude mất kết nối MCP. Bộ máy in log bằng console.log (logLine của
// scanner/report) → chuyển console sang stderr; out() của chamcong (chỉ lệnh CLI) / thứ khác ghi thẳng process.stdout →
// chặn: mỗi lần ghi phải là ĐÚNG một thông điệp JSON-RPC (transport SDK ghi nguyên thông điệp), không thì sang stderr.
function giuStdout() {
  for (const k of ['log', 'info', 'warn', 'debug']) console[k] = console.error
  const ghi = process.stdout.write.bind(process.stdout)
  process.stdout.write = (chunk, ...r) => {
    let jsonRpc = false
    try { jsonRpc = JSON.parse(String(chunk)).jsonrpc === '2.0' } catch {}
    return jsonRpc ? ghi(chunk, ...r) : process.stderr.write(chunk, ...r)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  giuStdout()
  napBiMat()
  napGoogle()
  // Process KHÔNG được thoát (phiên Claude mất mọi lệnh tới khi watchdog dựng lại): lỗi ngoài lệnh chỉ log stderr đã che.
  for (const ev of ['unhandledRejection', 'uncaughtException']) process.on(ev, (e) => console.error(`admin MCP: ${ev}`, che(e?.stack ?? e, process.env)))
  const s = taoServer()
  await s.connect(new StdioServerTransport())
  console.error(`admin MCP sẵn sàng (CHE_DO=${taoCtx().che_do})`)
  // Tin bị SỬA ở 4 kênh → prompt "Tin sửa" vào tmux admin (chung/nghe-sua.mjs). ADMIN_NGHE_SUA=0 tắt. Lỗi chỉ log stderr đã che.
  if (process.env.ADMIN_NGHE_SUA !== '0' && process.env.DISCORD_BOT_TOKEN) {
    try {
      const { ngheSua, kenhTheoDoi } = await import('./chung/nghe-sua.mjs')
      const n = ngheSua({ token: process.env.DISCORD_BOT_TOKEN, kenh: kenhTheoDoi(), log: (s) => console.error(che(s, process.env)) })
      process.stdin.once('end', () => n.dung()) // phiên Claude đóng stdio → thôi nghe, không để process mồ côi gõ vào tmux phiên sau
    } catch (e) { console.error('nghe-sua:', che(e?.stack ?? e, process.env)) }
  }
}

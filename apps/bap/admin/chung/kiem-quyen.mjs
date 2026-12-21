#!/usr/bin/env node
// admin/chung/kiem-quyen.mjs — bước đầu của soquy / soquy-bu (admin/mac/chay-dinh-ky.sh): Bắp còn đọc được 4 kênh không.
// 401/403/404 → `✗ Bắp mất quyền đọc kênh <tên> (HTTP <mã>)`; mã khác / lỗi mạng → `✗ lỗi đọc kênh … — có thể tạm thời`. Dòng ✗ làm chay-dinh-ky.sh DM anh Dũng
// (dm-loi → DUNG_USER_ID, KHÔNG BAO GIỜ người nhận báo cáo). File này chỉ GET, không DM ai. Không in id/token. Luôn thoát 0.
// Đo 2026-10-20: Bắp mất quyền sổ-chi-chị-hiền + chấm-công-in-out, lượt quét chỉ in "Tìm thấy 0 tin" — không ai hay.
import { pathToFileURL } from 'node:url'
import { napBiMat } from './bi-mat.mjs'
import { kenhTheoDoi } from './nghe-sua.mjs'

export async function kiemQuyen({ env = process.env, fetch = globalThis.fetch, log = console.log } = {}) {
  if (!env.DISCORD_BOT_TOKEN) return log('✗ thiếu DISCORD_BOT_TOKEN — không kiểm được quyền đọc kênh') // khỏi báo oan "mất quyền" (401)
  for (const k of kenhTheoDoi(env)) {
    // 401/403/404 = mất quyền; mã khác (500, 429…) / lỗi mạng = có thể tạm thời — đừng báo oan "mất quyền".
    try {
      const r = await fetch(`https://discord.com/api/v10/channels/${k.id}/messages?limit=1`, { headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` } })
      if ([401, 403, 404].includes(r.status)) log(`✗ Bắp mất quyền đọc kênh ${k.ten} (HTTP ${r.status})`)
      else if (r.status !== 200) log(`✗ lỗi đọc kênh ${k.ten} (HTTP ${r.status}) — có thể tạm thời`)
    } catch (e) { log(`✗ lỗi đọc kênh ${k.ten} (${String(e?.message ?? e).slice(0, 80)}) — có thể tạm thời`) }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  napBiMat()
  try { await kiemQuyen() } catch (e) { console.log(`✗ kiểm quyền kênh lỗi: ${String(e?.message ?? e).slice(0, 80)}`) }
  process.exit(0)
}

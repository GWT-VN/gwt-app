#!/usr/bin/env node
// MCP "bap" — lệnh riêng của Bắp (khai qua --mcp-config shopee/mcp.json trong mac/start-bot.sh; file nằm ở shopee/ vì
// dùng chung node_modules). File này CHỈ LÀ ROUTER: mỗi tính năng một file, tự đăng ký lệnh của nó qua dangKy(s, ctx);
// thao tác GHI không tự làm rào mà trả { thaoTac, moTa, truong } để gộp vào luồng duyệt chung (duyet.mjs).
// Tính năng mới = 1 file có dangKy + test + mục hướng dẫn, thêm vào TINH_NANG — tinh-nang.test.mjs kiểm đủ các thứ đó.
//   don.mjs        tra_don · don_can_xu_ly
//   khuyen-mai.mjs cap_nhat_khuyen_mai
//   thread.mjs     mo_thread
//   tri-thuc.mjs   tim_tri_thuc · doc_tai_lieu · so_lieu_may
//   sua.mjs        tim_san_pham · xem_giam_gia · xem_cach_giao  + thao tác sửa shop / chuẩn bị đơn / in phiếu
//   bao-cao.mjs    bao_cao_ban_hang · xuat_don_hang
//   ban-tin.mjs    (thao tác lich_ban_tin)
//   duyet.mjs      de_xuat_sua_shop → thuc_hien_sua_shop (rào người + Reply xác nhận, spec 2026-10-06)
import { pathToFileURL } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { taoKhach } from './api.mjs'
import { kenhChaMacDinh } from './kenh.mjs'
import { discordThat } from './thread.mjs'
import { taoDuyet, dangKyDuyet } from './duyet.mjs'
import * as don from './don.mjs'
import * as khuyenMai from './khuyen-mai.mjs'
import * as thread from './thread.mjs'
import * as triThuc from './tri-thuc.mjs'
import * as sua from './sua.mjs'
import * as baoCao from './bao-cao.mjs'
import * as banTin from './ban-tin.mjs'

export const TINH_NANG = { don, 'khuyen-mai': khuyenMai, thread, 'tri-thuc': triThuc, sua, 'bao-cao': baoCao, 'ban-tin': banTin }

export function taoServer(khach = taoKhach(), tuyChon = {}) {
  const s = new McpServer({ name: 'bap', version: '1.5.0' })
  const ctx = { khach, tuyChon, discord: tuyChon.discord ?? discordThat(), kenhCha: tuyChon.kenhCha ?? kenhChaMacDinh,
    chatId: z.string().describe('chat_id của kênh Discord đang hỏi (lấy từ tin nhắn đến)') }
  const phan = Object.values(TINH_NANG).map((f) => f.dangKy(s, ctx)).filter(Boolean)
  const duyet = taoDuyet({ discord: ctx.discord, kenhCha: ctx.kenhCha, thaoTac: Object.assign({}, ...phan.map((p) => p.thaoTac)) })
  dangKyDuyet(s, duyet, phan, ctx.chatId)
  return s
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await taoServer().connect(new StdioServerTransport())
}

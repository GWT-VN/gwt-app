// node --test hooks/  : kiểm hook chặn, cả đường chạy thật qua stdin (exit code).
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { xet } from './chan-discord.mjs'

const R = 'mcp__plugin_discord_discord__reply'
const HOOK = fileURLToPath(new URL('./chan-discord.mjs', import.meta.url))
const chay = (stdin) => spawnSync(process.execPath, [HOOK], { input: stdin, encoding: 'utf8' }).status

// Phiếu vận đơn PDF (Dũng cho phép 2026-10-06): CHỈ file .pdf đặt tên theo mã đơn, nằm ĐÚNG thư mục phiếu do lệnh MCP tạo.
// Mọi file khác vẫn chặn — plugin tự đọc file trên máy, mở rộng là Bắp gửi được .env / bí mật ra kênh.
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const GOC_TMP = mkdtempSync(join(tmpdir(), 'van-don-'))
const VD = join(GOC_TMP, 'van-don'); mkdirSync(VD)
writeFileSync(join(VD, '2410059ABCDEF.pdf'), '%PDF'); writeFileSync(join(GOC_TMP, 'bi-mat.pdf'), '%PDF')
// Thẻ đi kèm phiếu (do lệnh MCP ghi): kênh được gửi + hạn — review I3: không gửi sang kênh khác, không gửi lại phiếu cũ.
writeFileSync(join(VD, '2410059ABCDEF.json'), JSON.stringify({ chat_id: '1', het_han: Date.now() + 600e3 }))
writeFileSync(join(VD, '2410059CUCU00.pdf'), '%PDF'); writeFileSync(join(VD, '2410059CUCU00.json'), JSON.stringify({ chat_id: '1', het_han: Date.now() - 1 }))
writeFileSync(join(VD, '2410059KHONGT.pdf'), '%PDF')
symlinkSync(join(GOC_TMP, 'bi-mat.pdf'), join(VD, '2410059ZZZZZZ.pdf'))
test('phiếu vận đơn PDF trong thư mục phiếu → được gửi', () => {
  assert.equal(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'phiếu đây', files: [join(VD, '2410059ABCDEF.pdf')] } }, { thuMucVanDon: VD }), null)
})
// File xuất (xlsx) do lệnh xuat_don_hang tạo: cùng luật thẻ kênh + hạn, thư mục riêng (2026-10-06).
const XU = join(GOC_TMP, 'xuat'); mkdirSync(XU)
writeFileSync(join(XU, 'don-hang-2026-07-2026-08-ab12.xlsx'), 'PK'); writeFileSync(join(XU, 'don-hang-2026-07-2026-08-ab12.json'), JSON.stringify({ chat_id: '1', het_han: Date.now() + 600e3 }))
writeFileSync(join(XU, 'bi-mat.env'), 'x'); writeFileSync(join(XU, 'bi-mat.json'), JSON.stringify({ chat_id: '1', het_han: Date.now() + 600e3 }))
test('file xuất .xlsx trong thư mục xuất, đúng kênh, còn hạn → gửi được; sai kênh / sai đuôi → chặn', () => {
  const o = { thuMucVanDon: VD, thuMucXuat: XU }
  assert.equal(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'file', files: [join(XU, 'don-hang-2026-07-2026-08-ab12.xlsx')] } }, o), null)
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '2', text: 'file', files: [join(XU, 'don-hang-2026-07-2026-08-ab12.xlsx')] } }, o))
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'file', files: [join(XU, 'bi-mat.env')] } }, o))
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'file', files: [join(VD, '..', 'xuat', 'don-hang-2026-07-2026-08-ab12.xlsx')] } }, { thuMucVanDon: VD }))
})
test('[I3] phiếu gửi sang kênh khác / quá hạn / không có thẻ → chặn', () => {
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '2', text: 'x', files: [join(VD, '2410059ABCDEF.pdf')] } }, { thuMucVanDon: VD }))
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'x', files: [join(VD, '2410059CUCU00.pdf')] } }, { thuMucVanDon: VD }))
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'x', files: [join(VD, '2410059KHONGT.pdf')] } }, { thuMucVanDon: VD }))
})
test('file ngoài thư mục phiếu / không phải PDF / lách bằng .. hay symlink → vẫn chặn', () => {
  for (const f of [join(GOC_TMP, 'bi-mat.pdf'), join(VD, '..', 'bi-mat.pdf'), join(VD, '2410059ZZZZZZ.pdf'), join(VD, 'x.env'),
    join(VD, 'ten lạ.pdf'), 'van-don/2410059ABCDEF.pdf', join(VD, 'khong-co.pdf')])
    assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'x', files: [f] } }, { thuMucVanDon: VD }), f)
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'x', files: [join(VD, '2410059ABCDEF.pdf'), '/etc/passwd'] } }, { thuMucVanDon: VD }))
})
test('đính kèm file bị chặn', () => {
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'đây', files: ['D:/x/.env.local'] } }))
  assert.ok(xet({ tool_name: R, tool_input: { chat_id: '1', text: 'đây', files: 'D:/x/.env.local' } }))
})
test('mention bị chặn', () => {
  for (const t of ['chào <@123>', 'báo <@&456>', 'hi <@!789>', '@everyone', 'gọi @here'])
    assert.ok(xet({ tool_name: R, tool_input: { text: t } }), t)
})
test('khuôn câu trả lời ERP bị chặn', () => {
  for (const t of ['xx\nmã: L-12', 'Nguồn: [1] Bài · Hạng C', 'Tài liệu đã duyệt', 'GWT ERP · mã: L-1'])
    assert.ok(xet({ tool_name: R, tool_input: { text: t } }), t)
})
test('sửa tin, tải tệp bị chặn', () => {
  assert.ok(xet({ tool_name: 'mcp__plugin_discord_discord__edit_message', tool_input: {} }))
  assert.ok(xet({ tool_name: 'mcp__plugin_discord_discord__download_attachment', tool_input: {} }))
})
test('tải tệp: chỉ kênh nạp kiến thức (kenh/nap.json) được, kênh khác vẫn chặn', () => {
  const D = 'mcp__plugin_discord_discord__download_attachment', kenhTaiTep = new Set(['158'])
  assert.equal(xet({ tool_name: D, tool_input: { chat_id: '158', message_id: '1' } }, { kenhTaiTep }), null)
  assert.ok(xet({ tool_name: D, tool_input: { chat_id: '999', message_id: '1' } }, { kenhTaiTep }))
  assert.ok(xet({ tool_name: D, tool_input: { message_id: '1' } }, { kenhTaiTep }))
})
test('câu thường, câu web có Nguồn + link, react, fetch đi qua', () => {
  assert.equal(xet({ tool_name: R, tool_input: { text: 'CTD50 bảo hành 24 tháng (nguồn: CTD50NG.md)', files: [] } }), null)
  assert.equal(xet({ tool_name: R, tool_input: { text: 'Nguồn: https://example.com (web, không phải tri thức GWT)' } }), null)
  assert.equal(xet({ tool_name: 'mcp__plugin_discord_discord__react', tool_input: { emoji: '👀' } }), null)
  assert.equal(xet({ tool_name: 'mcp__plugin_discord_discord__fetch_messages', tool_input: { channel: '1' } }), null)
})
test('chạy thật: exit 2 khi chặn, 0 khi qua, 2 khi input hỏng', () => {
  assert.equal(chay(JSON.stringify({ tool_name: R, tool_input: { text: 'x', files: ['a'] } })), 2)
  assert.equal(chay(JSON.stringify({ tool_name: R, tool_input: { text: 'bình thường' } })), 0)
  assert.equal(chay('{hỏng'), 2)
  assert.equal(chay(JSON.stringify({ tool_name: R })), 2)
  assert.equal(chay(''), 2)
})

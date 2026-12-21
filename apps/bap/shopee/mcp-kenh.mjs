#!/usr/bin/env node
// MCP "kenh" — lệnh của phiên Bắp RIÊNG theo kênh (kenh/start-kenh.sh sinh mcp.json, env KENH_ID + KENH_DIR; spec
// docs/superpowers/specs/2026-10-19-bap-kenh-rieng-design.md). Nằm ở shopee/ vì dùng chung node_modules (ESM tìm thư viện
// theo vị trí file). Phiên kênh KHÔNG có Edit/Write/Bash và không nạp MCP bap (Shopee): ghi nhớ/tasklist chỉ qua lệnh ở đây,
// rào (kênh ghim bằng env, trần dung lượng) nằm trong lệnh chứ không trong hướng dẫn.
//   doc_lich_su_kenh  đọc lùi trang lịch sử kênh của phiên (fetch_messages của plugin chỉ 100 tin mới nhất, không có before)
//   luu_tasklist · ghi_nho   ghi đè KENH_DIR/tasklist.md · nho.md
//   tim_tri_thuc · doc_tai_lieu · so_lieu_may   (tri-thuc.mjs, như MCP bap)
//   kho_*   kho theo serial (kho.mjs) — chỉ ở kênh trong kenh/kho.json
//   nap_nhap · nap_duyet   nạp kiến thức sản phẩm vào Masterdata qua cổng duyệt (nap-tri-thuc.mjs) — chỉ ở kênh trong kenh/nap.json kenh_nap
//   doanh_so   doanh số theo khoảng ngày (admin/sales/doanh-so.mjs) — chỉ ở kênh trong kenh/kho-nx.json doanh_so_kenh (cả phiên nhóm)
// Phiên NHÓM công việc (kenh/nhom-cv.mjs, env KENH_IDS = "id,id,…"): một phiên nhiều kênh. chat_id / kenh_id BẮT BUỘC và phải
// thuộc danh sách; nhớ/tasklist ở KENH_DIR/<id>/; không lệnh đơn tặng / kho.
import { writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { apiThat } from './thread.mjs'
import * as triThuc from './tri-thuc.mjs'
import { dangKyDonTang } from '../admin/hang-tang/mcp.mjs'
import { dangKyKho } from './kho.mjs'
import { dangKyDoanhSo } from '../admin/sales/doanh-so.mjs'
import { dangKyNap } from './nap-tri-thuc.mjs'

const ID = /^\d{5,25}$/
export const TRAN = { 'tasklist.md': 20000, 'nho.md': 6000 }
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })

// Một tin một dòng như fetch_messages của plugin: xuống dòng → " ⏎ " để nội dung tin không giả được dòng khác.
// Embed ghép như noiDungDayDu trong mac/va-plugin.mjs (tin bot khác đăng bằng embed không hiện trống).
export function dongTin(m) {
  const phan = [m.content || '']
  for (const e of m.embeds ?? [])
    phan.push([e.title, e.description, ...(e.fields ?? []).map((f) => `${f.name}: ${f.value}`), e.url, e.footer?.text].filter(Boolean).join('\n'))
  const ai = `${m.author?.global_name || m.author?.username || '?'}${m.author?.bot ? ' (bot)' : ''}`
  const tep = m.attachments?.length ? ` +${m.attachments.length} tệp` : ''
  return `[${new Date(m.timestamp).toISOString()}] ${ai}: ${phan.filter(Boolean).join('\n')}  (id: ${m.id}${tep})`.replace(/[\r\n]+/g, ' ⏎ ')
}

export async function docLichSu({ chat_id, truoc, so_tin = 100 }, { kenhId, kenhIds, api = apiThat }) {
  const duoc = new Set(kenhIds ?? [kenhId])
  if (!chat_id && kenhIds) return chu('Phiên nhóm: phải truyền chat_id (id kênh đang hỏi, hoặc id thread trong kênh đó).', true)
  const ch = String(chat_id || kenhId)
  if (!ID.test(ch)) return chu('chat_id không đúng dạng id Discord.', true)
  try {
    const k = await api('GET', `/channels/${ch}`)
    if (k.status !== 200) return chu(`Không đọc được kênh (Discord ${k.status}).`, true)
    // Chỉ kênh của phiên + thread trong kênh đó (S2): kênh khác có thể có người ngoài không được xem.
    if (!duoc.has(ch) && !duoc.has(String(k.json.parent_id))) return chu('Phiên này chỉ đọc được kênh của mình và thread trong kênh đó.', true)
    if (k.json.type === 15) return chu('Kênh forum không có tin ở cấp kênh: đọc từng bài bằng doc_lich_su_kenh với chat_id của bài (id bài = chat_id khi có người nhắn trong bài).')
    const q = new URLSearchParams({ limit: String(so_tin), ...(truoc ? { before: truoc } : {}) })
    const r = await api('GET', `/channels/${ch}/messages?${q}`)
    if (r.status !== 200) return chu(`Không đọc được tin (Discord ${r.status}).`, true)
    const ds = r.json // mới → cũ
    if (!ds.length) return chu('Hết lịch sử kênh.')
    return chu([...ds].reverse().map(dongTin)
      .concat(ds.length < so_tin ? 'Hết lịch sử kênh.' : `Đọc tiếp tin cũ hơn: truoc=${ds.at(-1).id}`).join('\n'))
  } catch (e) {
    return chu(`Không đọc được lịch sử (${String(e?.message ?? e).slice(0, 120)}).`, true)
  }
}

// Ghi đè toàn bộ (tmp + rename: chết giữa chừng không để file nửa vời). Quá trần → từ chối, không cắt bớt.
// "@" → "＠": CLAUDE.md kênh import nho.md/tasklist.md và Claude Code xử lý import LỒNG → người trong kênh nhờ "nhớ giúp
// @~/Bots/.secrets/…" thì lần khởi động sau nạp file ngoài thư mục kênh (hoặc kẹt hộp thoại duyệt trong tmux, S9). 2026-10-19.
export function ghiFile(kenhDir, ten, noiDung) {
  if (noiDung.length > TRAN[ten]) return chu(`Quá dài (${noiDung.length} > ${TRAN[ten]} ký tự) — rút gọn rồi gửi lại bản đầy đủ.`, true)
  const f = join(kenhDir, ten)
  writeFileSync(`${f}.tmp`, noiDung.replaceAll('@', '＠')); renameSync(`${f}.tmp`, f)
  return chu(`Đã lưu (${noiDung.length} ký tự).`)
}

export function taoServer({ kenhId, kenhIds, kenhDir, api = apiThat, triThuc: tt, donTang, kho, doanhSo, nap } = {}) {
  const s = new McpServer({ name: 'kenh', version: '1.0.0' })
  const nhom = Array.isArray(kenhIds)
  // Phiên nhóm: thư mục con theo kênh, kenh_id bắt buộc và phải thuộc danh sách (rào trong lệnh, không trong hướng dẫn).
  const ghi = (ten) => async (a) => {
    if (!nhom) return ghiFile(kenhDir, ten, a.noi_dung)
    let id = a.kenh_id
    if (id && ID.test(id) && !kenhIds.includes(id)) { // thread: plugin chỉ đưa chat_id của thread → tra kênh cha
      try { const k = await api('GET', `/channels/${id}`); if (k.status === 200) id = String(k.json.parent_id) } catch {}
    }
    if (!kenhIds.includes(id)) return chu('kenh_id phải là chat_id của tin đang hỏi (kênh trong nhóm hoặc thread của nó).', true)
    mkdirSync(join(kenhDir, id), { recursive: true })
    return ghiFile(join(kenhDir, id), ten, a.noi_dung)
  }
  const kenhIdSchema = nhom ? { kenh_id: z.string().regex(ID).optional().describe('BẮT BUỘC: chat_id của tin đang hỏi (kênh hoặc thread)') } : {}
  s.registerTool('doc_lich_su_kenh', { description: nhom
    ? 'Đọc lịch sử tin của MỘT kênh trong nhóm (hoặc thread trong kênh đó), cũ → mới, tối đa 100 tin/lần. chat_id BẮT BUỘC. Đọc lùi: truyền truoc = id ở dòng "Đọc tiếp tin cũ hơn" của lần trước. CHỈ ĐỌC.'
    : 'Đọc lịch sử tin của kênh này (mặc định) hoặc một thread trong kênh, cũ → mới, tối đa 100 tin/lần. Đọc lùi: truyền truoc = id ở dòng "Đọc tiếp tin cũ hơn" của lần trước. CHỈ ĐỌC, chỉ kênh của phiên này.',
    inputSchema: { chat_id: z.string().regex(ID).optional().describe(nhom ? 'id kênh đang hỏi, hoặc id thread trong kênh đó' : 'bỏ trống = kênh của phiên; id thread trong kênh để đọc thread'),
      truoc: z.string().regex(ID).optional().describe('chỉ lấy tin cũ hơn tin có id này'), so_tin: z.number().int().min(1).max(100).optional() } },
  (a) => docLichSu(a, { kenhId, kenhIds, api }))
  s.registerTool('luu_tasklist', { description: `GHI ĐÈ TOÀN BỘ tasklist của kênh (tasklist.md, tối đa ${TRAN['tasklist.md']} ký tự). Phải gửi bản ĐẦY ĐỦ đã cập nhật (gồm cả việc cũ còn giữ), không gửi riêng phần thay đổi.`,
    inputSchema: { ...kenhIdSchema, noi_dung: z.string() } }, ghi('tasklist.md'))
  s.registerTool('ghi_nho', { description: `GHI ĐÈ TOÀN BỘ phần nhớ của kênh (nho.md, tối đa ${TRAN['nho.md']} ký tự). Phải gửi bản ĐẦY ĐỦ đã cập nhật (gồm cả điều cũ còn giữ).`,
    inputSchema: { ...kenhIdSchema, noi_dung: z.string() } }, ghi('nho.md'))
  triThuc.dangKy(s, { tuyChon: { triThuc: tt } })
  dangKyDoanhSo(s, { kenhId, kenhIds, api, ...doanhSo })
  if (!nhom) {
    dangKyDonTang(s,{kenhId,kenhDir,api,writer:donTang})
    dangKyKho(s, { kenhId, kenhDir, api, ...kho })
    dangKyNap(s, { kenhId, kenhDir, api, ...nap })
  }
  return s
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { KENH_ID, KENH_IDS, KENH_DIR } = process.env
  const ids = KENH_IDS ? KENH_IDS.split(',').map((x) => x.trim()).filter(Boolean) : null
  if (ids ? (!ids.length || !ids.every((x) => ID.test(x)) || !KENH_DIR) : (!ID.test(KENH_ID ?? '') || !KENH_DIR)) {
    process.stderr.write('mcp-kenh: thiếu env KENH_ID (hoặc KENH_IDS) / KENH_DIR (kenh/start-kenh.sh, kenh/start-nhom.sh sinh)\n'); process.exit(1)
  }
  await taoServer(ids ? { kenhIds: ids, kenhDir: KENH_DIR } : { kenhId: KENH_ID, kenhDir: KENH_DIR }).connect(new StdioServerTransport())
}

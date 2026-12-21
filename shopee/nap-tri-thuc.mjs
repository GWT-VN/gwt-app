// Nạp kiến thức sản phẩm từ kênh Discord vào Masterdata chatbot.knowledge_docs (anh Dũng giao 21/12/2026). Đăng ký trong
// mcp-kenh.mjs CHỈ khi kênh của phiên nằm trong kenh/nap.json `kenh_nap`. Kênh hỏi đáp đọc lại bằng tim_tri_thuc (bap_doc).
// Rào: role Postgres `bap_nap` (Masterdata 20261221050434) chỉ thêm/sửa dòng source='discord_nap', slug 'nap/…', không xoá.
// Người nạp lấy từ TÁC GIẢ tin Discord (Claude không tự khai người), phải nằm trong `nguoi_nap`. Chuỗi kết nối BAP_NAP_URL ở
// ~/Bots/.secrets/bap-nap.env — Bắp bị deny đọc thư mục đó, chỉ tiến trình MCP đọc. SQL cố định, tham số truyền rời.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { khongDau, truyVanThat } from './tri-thuc.mjs'

const ID = /^\d{5,25}$/
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const FILE_CAU_HINH = fileURLToPath(new URL('../kenh/nap.json', import.meta.url))
const ngayVN = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
export const TRAN_ND = 30000

/** kenh/nap.json: kenh_nap (kênh được ghi), guild (để dựng link tin), nguoi_nap { id Discord: tên } (nguồn kiến thức chuẩn). */
export function cauHinhNap(file = FILE_CAU_HINH) {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'))
    return { kenh: new Set((c.kenh_nap ?? []).map(String)), guild: String(c.guild ?? ''), nguoi: c.nguoi_nap ?? {} }
  } catch { return { kenh: new Set(), guild: '', nguoi: {} } }
}

export const slugTu = (tieuDe, tinId) =>
  `nap/${khongDau(tieuDe).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'bai'}-${tinId}`

export function dangKyNap(server, { kenhId, api, truyVan = truyVanThat('bap-nap.env', 'BAP_NAP_URL'), cauHinh = cauHinhNap(), now = () => Date.now() }) {
  if (!cauHinh.kenh.has(String(kenhId))) return false
  server.registerTool('nap_tri_thuc', {
    description: 'GHI một bài kiến thức sản phẩm (markdown) vào kho tri thức Masterdata, kênh hỏi đáp đọc được ngay. tin_id = id tin Discord '
      + 'TRONG KÊNH NÀY chứa kiến thức gốc (người nạp lấy từ tác giả tin đó, phải là người có quyền). Không truyền slug_cu = thêm bài mới; '
      + 'truyền slug_cu (nap/…) = GHI ĐÈ bài đó bằng nội dung mới đầy đủ. Không xoá được bài.',
    inputSchema: {
      tin_id: z.string().regex(ID),
      tieu_de: z.string().min(3).max(200),
      noi_dung_md: z.string().min(20).max(TRAN_ND).describe('Bài đầy đủ đã bóc tách: mã máy liên quan, thông số/điểm chính, nguồn tài liệu.'),
      loai: z.enum(['san_pham', 'so_sanh', 'loi_loc', 'huong_dan', 'faq', 'chinh_sach']).optional(),
      slug_cu: z.string().regex(/^nap\/[a-z0-9-]+$/).optional(),
    },
  }, async (a) => {
    try {
      const r = await api('GET', `/channels/${kenhId}/messages/${a.tin_id}`)
      if (r.status !== 200) return chu(`Không đọc được tin ${a.tin_id} trong kênh này (Discord ${r.status}) — tin_id phải là tin gốc ở kênh nạp.`, true)
      const tac = r.json.author ?? {}
      if (tac.bot) return chu('Tin gốc phải do người gửi, không phải bot.', true)
      const nguoi = cauHinh.nguoi[String(tac.id)]
      if (!nguoi) return chu('Người gửi tin này chưa có quyền nạp kiến thức (kenh/nap.json nguoi_nap).', true)
      const dau = `> Nạp bởi ${nguoi} · ${ngayVN(now())} · tin gốc https://discord.com/channels/${cauHinh.guild}/${kenhId}/${a.tin_id}\n\n`
      const nd = dau + a.noi_dung_md.replace(/^> Nạp bởi .*\n\n/, '')
      const loai = a.loai ?? 'san_pham'
      if (a.slug_cu) {
        const kq = await truyVan('update chatbot.knowledge_docs set title = $2, doc_type = $3, content_md = $4 where slug = $1 returning slug', [a.slug_cu, a.tieu_de, loai, nd])
        return kq.length ? chu(`Đã ghi đè ${a.slug_cu} (${nd.length} ký tự).`) : chu(`Không có bài ${a.slug_cu} do kênh nạp tạo.`, true)
      }
      const slug = slugTu(a.tieu_de, a.tin_id)
      const kq = await truyVan("insert into chatbot.knowledge_docs (slug, title, doc_type, content_md, source) values ($1, $2, $3, $4, 'discord_nap') on conflict (slug) do nothing returning slug", [slug, a.tieu_de, loai, nd])
      return kq.length ? chu(`Đã nạp ${slug} (${nd.length} ký tự).`) : chu(`Bài ${slug} đã có — muốn sửa thì gọi lại với slug_cu=${slug}.`, true)
    } catch (e) {
      return chu(`Chưa ghi được: ${String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 200)}. Đừng báo là đã nạp.`, true)
    }
  })
  return true
}

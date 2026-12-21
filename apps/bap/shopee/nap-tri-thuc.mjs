// Nạp kiến thức sản phẩm từ kênh Discord vào Masterdata chatbot.knowledge_docs QUA CỔNG DUYỆT (anh Dũng giao 21/12/2026).
// Đăng ký trong mcp-kenh.mjs CHỈ khi kênh của phiên nằm trong kenh/nap.json `kenh_nap`. Kênh hỏi đáp đọc lại bằng tim_tri_thuc.
//   nap_nhap  — người nạp (nguoi_nap) gửi kiến thức → Bắp bóc tách → lệnh TỰ ĐĂNG bản nháp có mã vào kênh và lưu nháp ở
//               <kenhDir>/nap-nhap/ (phiên Bắp bị deny Write/Edit/Bash nên không sửa được nháp đã lưu). Chưa ghi DB.
//               Góp ý → gọi lại với thay_nhap = mã cũ: nháp mới thay nháp cũ (giữ người nạp + tin gốc), phải duyệt lại.
//   nap_duyet — người duyệt (nguoi_duyet: chị Trang, chị Hiền, anh Như) REPLY vào tin nháp: "duyệt" → ghi ĐÚNG nội dung đã
//               lưu; "bỏ" → huỷ. Người duyệt, tin được reply, chữ duyệt đều do code kiểm qua Discord REST, không tin lời Claude.
// Rào DB: role Postgres `bap_nap` (Masterdata 20261221050434) chỉ thêm/sửa dòng source='discord_nap', slug 'nap/…', không xoá.
// Chuỗi kết nối BAP_NAP_URL ở ~/Bots/.secrets/bap-nap.env — Bắp bị deny đọc thư mục đó, chỉ tiến trình MCP đọc.
import { readFileSync, writeFileSync, readdirSync, unlinkSync, mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { khongDau, truyVanThat } from './tri-thuc.mjs'

const ID = /^\d{5,25}$/
const MA = /^N-[0-9a-f]{6}$/
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const FILE_CAU_HINH = fileURLToPath(new URL('../kenh/nap.json', import.meta.url))
const ngayVN = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
export const TRAN_ND = 30000
const TRAN_TIN = 1900

/** kenh/nap.json: kenh_nap, guild (dựng link tin), nguoi_nap { id: tên } (được nạp), nguoi_duyet { id: tên } (được duyệt). */
export function cauHinhNap(file = FILE_CAU_HINH) {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'))
    return { kenh: new Set((c.kenh_nap ?? []).map(String)), guild: String(c.guild ?? ''), nguoi: c.nguoi_nap ?? {}, duyet: c.nguoi_duyet ?? {} }
  } catch { return { kenh: new Set(), guild: '', nguoi: {}, duyet: {} } }
}

export const slugTu = (tieuDe, tinId) =>
  `nap/${khongDau(tieuDe).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'bai'}-${tinId}`

/** Chia theo dòng, mỗi phần ≤ TRAN_TIN ký tự (Discord tối đa 2000); dòng quá dài thì cắt cứng. */
export function chiaTin(s, tran = TRAN_TIN) {
  const phan = []
  let cur = ''
  for (const dong of String(s).split('\n')) {
    for (const d of dong.length > tran ? dong.match(new RegExp(`.{1,${tran}}`, 'g')) : [dong]) {
      if (cur && cur.length + 1 + d.length > tran) { phan.push(cur); cur = d } else cur = cur ? `${cur}\n${d}` : d
    }
  }
  if (cur) phan.push(cur)
  return phan
}

/** Hiển thị trên thẻ Discord (không đổi nội dung lưu kho): bảng markdown → khối chữ đều cột; bảng nhiều cột hơn dòng thì
 *  xoay dọc cho vừa màn hình điện thoại. Discord không vẽ bảng markdown. */
export function bangGon(md) {
  const ra = [], dong = String(md).split('\n')
  for (let i = 0; i < dong.length;) {
    if (!/^\s*\|/.test(dong[i])) { ra.push(dong[i++]); continue }
    const hang = []
    while (i < dong.length && /^\s*\|/.test(dong[i])) hang.push(dong[i++])
    let o = hang.filter((h) => !/^\s*\|[\s:|-]+\|?\s*$/.test(h)).map((h) => h.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((x) => x.trim()))
    const cot = Math.max(...o.map((r) => r.length))
    if (cot > o.length) o = Array.from({ length: cot }, (_, j) => o.map((r) => r[j] ?? ''))
    const rong = o[0].map((_, j) => Math.max(...o.map((r) => (r[j] ?? '').length)))
    ra.push('```', ...o.map((r) => r.map((x, j) => (x ?? '').padEnd(rong[j])).join('  ').trimEnd()), '```')
  }
  return ra.join('\n')
}

const TRAN_THE = 3900 // mô tả embed tối đa 4096
const MAU = { cho: 0xf1c40f, duyet: 0x2ecc71, bo: 0x95a5a6 }
/** Thẻ nháp: tiêu đề · nội dung sẽ ghi · "So với kho" · chân thẻ trạng thái. trang: { loai: cho|duyet|bo|thay, ai?, moi? } */
export function theNhap(n, trang = { loai: 'cho' }) {
  const [p0] = chiaTin(bangGon(n.noi_dung_md), TRAN_THE)
  const tt = { cho: '🟡 Chờ duyệt · nội dung trên sẽ ghi vào kho', duyet: `✅ Đã vào kho · duyệt bởi ${trang.ai}`,
    bo: `⛔ Đã bỏ · ${trang.ai}`, thay: `↪️ Đã thay bằng nháp ${trang.moi}` }[trang.loai]
  return {
    author: { name: `📝 Nháp ${n.ma}${n.ghi_de ? ' · sửa bài đã có' : ' · bài mới'}` },
    title: n.tieu_de.slice(0, 256), description: p0,
    color: MAU[trang.loai] ?? MAU.bo,
    ...(n.so_voi_kho ? { fields: [{ name: 'So với kho', value: n.so_voi_kho.slice(0, 1000) }] } : {}),
    footer: { text: `${tt} · nạp bởi ${n.nguoi}` },
  }
}

export function dangKyNap(server, { kenhId, kenhDir, api, truyVan = truyVanThat('bap-nap.env', 'BAP_NAP_URL'), cauHinh = cauHinhNap(), now = () => Date.now() }) {
  if (!cauHinh.kenh.has(String(kenhId))) return false
  const thuMuc = join(kenhDir, 'nap-nhap')
  const tepNhap = (ma) => join(thuMuc, `${ma}.json`)
  const docNhap = (ma) => { try { return JSON.parse(readFileSync(tepNhap(ma), 'utf8')) } catch { return null } }
  const timNhapTheoTin = (tinId) => {
    try { for (const f of readdirSync(thuMuc)) if (f.endsWith('.json')) { const n = docNhap(f.slice(0, -5)); if (n && [].concat(n.tin_nhap).includes(tinId)) return n } } catch {}
    return null
  }
  const tenDuyet = Object.values(cauHinh.duyet).join(', ') || '(chưa có ai)'
  const docTin = async (tinId) => {
    const r = await api('GET', `/channels/${kenhId}/messages/${tinId}`)
    if (r.status !== 200) throw new Error(`Không đọc được tin ${tinId} trong kênh này (Discord ${r.status}).`)
    if (r.json.author?.bot) throw new Error('Tin phải do người gửi, không phải bot.')
    return r.json
  }
  const dang = async (embed, ref) => {
    const r = await api('POST', `/channels/${kenhId}/messages`, { embeds: [embed], allowed_mentions: { parse: [] }, ...(ref ? { message_reference: { message_id: ref } } : {}) })
    if (r.status !== 200 || !r.json.id) throw new Error(`Không đăng được tin nháp (Discord ${r.status}).`)
    return r.json.id
  }

  const doiThe = async (n, trang) => {
    if (!n.the) return
    try { await api('PATCH', `/channels/${kenhId}/messages/${[].concat(n.tin_nhap)[0]}`, { embeds: [theNhap(n, trang)] }) } catch {}
  }

  server.registerTool('nap_nhap', {
    description: 'ĐĂNG BẢN NHÁP bài kiến thức sản phẩm (markdown) vào kênh để người duyệt xem. CHƯA ghi vào kho: chỉ ghi khi người '
      + `duyệt (${tenDuyet}) reply "duyệt" vào tin nháp. Lệnh tự đăng nháp có mã N-xxxxxx, bạn KHÔNG chép lại nội dung nháp. `
      + 'Bài mới: tin_id = id tin gốc chứa kiến thức (người nạp lấy từ tác giả tin, phải có quyền). Sửa bài đã có trong kho: thêm '
      + 'slug_cu (nap/…). Sửa nháp theo góp ý: thay_nhap = mã nháp cũ, tin_id = tin góp ý, noi_dung_md = bài ĐẦY ĐỦ đã sửa. '
      + 'so_voi_kho: tối đa 4 dòng, mỗi dòng mở đầu "⚠️ Khác kho:" / "➕ Thêm mới:" / "🟰 Đã có:" (xem quy định) — hiện trong thẻ nháp.',
    inputSchema: {
      tin_id: z.string().regex(ID),
      tieu_de: z.string().min(3).max(200),
      noi_dung_md: z.string().min(20).max(TRAN_ND).describe('Bài đầy đủ đã bóc tách: mã máy liên quan, thông số/điểm chính, nguồn tài liệu.'),
      loai: z.enum(['san_pham', 'so_sanh', 'loi_loc', 'huong_dan', 'faq', 'chinh_sach']).optional(),
      slug_cu: z.string().regex(/^nap\/[a-z0-9-]+$/).optional(),
      thay_nhap: z.string().regex(MA).optional(),
      so_voi_kho: z.string().min(5).max(600).optional(),
    },
  }, async (a) => {
    try {
      const tin = await docTin(a.tin_id)
      const tacGia = cauHinh.nguoi[String(tin.author?.id)]
      if (!tacGia) return chu('Người gửi tin này chưa có quyền nạp kiến thức (kenh/nap.json nguoi_nap).', true)
      let goc = { nguoi: tacGia, tin_goc: a.tin_id }, cu = null
      if (a.thay_nhap) {
        cu = docNhap(a.thay_nhap)
        if (!cu) return chu(`Không có nháp ${a.thay_nhap} đang chờ (đã duyệt, đã bỏ hoặc sai mã).`, true)
        goc = { nguoi: cu.nguoi, tin_goc: cu.tin_goc }
      }
      if (a.slug_cu && !(await truyVan('select slug from chatbot.knowledge_docs where slug = $1', [a.slug_cu])).length)
        return chu(`Không có bài ${a.slug_cu} do kênh nạp tạo — bỏ slug_cu để nạp thành bài mới.`, true)
      const loai = a.loai ?? 'san_pham'
      const slug = a.slug_cu ?? slugTu(a.tieu_de, goc.tin_goc)
      const ma = `N-${randomBytes(3).toString('hex')}`
      const nd = a.noi_dung_md.replace(/^> Nạp bởi .*\n\n/, '')
      const n = { ma, ...goc, tieu_de: a.tieu_de, loai, slug, ghi_de: !!a.slug_cu, noi_dung_md: nd, so_voi_kho: a.so_voi_kho ?? null, the: true, tao: now() }
      const [, ...con] = chiaTin(bangGon(nd), TRAN_THE)
      const tinNhap = [await dang(theNhap(n))]
      for (const p of con) tinNhap.push(await dang({ description: p, color: MAU.cho }, tinNhap[0]))
      mkdirSync(thuMuc, { recursive: true })
      writeFileSync(tepNhap(ma), JSON.stringify({ ...n, tin_nhap: tinNhap }, null, 2))
      if (cu) { try { unlinkSync(tepNhap(cu.ma)) } catch {}; await doiThe(cu, { loai: 'thay', moi: ma }) }
      return chu(`Đã đăng thẻ nháp ${ma}. Chưa ghi vào kho. KHÔNG nhắn thêm gì (thẻ đã có nội dung + so với kho + trạng thái).`)
    } catch (e) {
      return chu(`Chưa đăng được nháp: ${String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 200)}`, true)
    }
  })

  server.registerTool('nap_duyet', {
    description: `Xử lý tin của người duyệt (${tenDuyet}) REPLY vào tin nháp N-xxxxxx: chữ "duyệt" → ghi nháp vào kho; "bỏ" → huỷ nháp. `
      + 'tin_id = id tin reply đó. Reply là góp ý (không phải duyệt/bỏ) → KHÔNG gọi lệnh này, sửa bằng nap_nhap thay_nhap. '
      + 'Lệnh báo lỗi → nói đúng lý do, KHÔNG báo là đã ghi.',
    inputSchema: { tin_id: z.string().regex(ID) },
  }, async (a) => {
    try {
      const tin = await docTin(a.tin_id)
      const nguoiDuyet = cauHinh.duyet[String(tin.author?.id)]
      if (!nguoiDuyet) return chu(`Người gửi tin này không có quyền duyệt (chỉ ${tenDuyet}).`, true)
      const nhap = tin.message_reference?.message_id && timNhapTheoTin(String(tin.message_reference.message_id))
      if (!nhap) return chu('Tin này không reply vào tin nháp nào đang chờ (nháp đã duyệt/bỏ/được thay bằng nháp mới?).', true)
      const lenh = khongDau(tin.content).trim().toLowerCase()
      if (/^bo\b/.test(lenh)) {
        unlinkSync(tepNhap(nhap.ma)); await doiThe(nhap, { loai: 'bo', ai: nguoiDuyet })
        return chu(`Đã bỏ nháp ${nhap.ma} theo ${nguoiDuyet}, thẻ đã đổi trạng thái. Chỉ thả ✅ vào tin "bỏ", không nhắn thêm.`)
      }
      if (!/^duyet\b/.test(lenh)) return chu('Tin này không phải "duyệt"/"bỏ" — nếu là góp ý thì sửa bằng nap_nhap với thay_nhap.', true)
      const nd = `> Nạp bởi ${nhap.nguoi} · duyệt bởi ${nguoiDuyet} · ${ngayVN(now())} · tin gốc https://discord.com/channels/${cauHinh.guild}/${kenhId}/${nhap.tin_goc}\n\n${nhap.noi_dung_md}`
      const kq = nhap.ghi_de
        ? await truyVan('update chatbot.knowledge_docs set title = $2, doc_type = $3, content_md = $4 where slug = $1 returning slug', [nhap.slug, nhap.tieu_de, nhap.loai, nd])
        : await truyVan("insert into chatbot.knowledge_docs (slug, title, doc_type, content_md, source) values ($1, $2, $3, $4, 'discord_nap') on conflict (slug) do nothing returning slug", [nhap.slug, nhap.tieu_de, nhap.loai, nd])
      if (!kq.length) return chu(nhap.ghi_de ? `Không còn bài ${nhap.slug} để ghi đè.` : `Bài ${nhap.slug} đã có trong kho — cần nháp ghi đè (slug_cu).`, true)
      unlinkSync(tepNhap(nhap.ma)); await doiThe(nhap, { loai: 'duyet', ai: nguoiDuyet })
      return chu(`Đã ghi ${nhap.slug} vào kho (${nhap.ghi_de ? 'ghi đè' : 'bài mới'}), duyệt bởi ${nguoiDuyet}; thẻ đã đổi trạng thái. Chỉ thả ✅ vào tin "duyệt", không nhắn thêm.`)
    } catch (e) {
      return chu(`Chưa ghi được: ${String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 200)}. Đừng báo là đã nạp.`, true)
    }
  })
  return true
}

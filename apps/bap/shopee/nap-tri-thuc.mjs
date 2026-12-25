// Nạp kiến thức sản phẩm từ kênh Discord vào Masterdata chatbot.knowledge_docs QUA CỔNG DUYỆT (anh Dũng giao 21/12/2026).
// Đăng ký trong mcp-kenh.mjs CHỈ khi kênh của phiên nằm trong kenh/nap.json `kenh_nap`. Kênh hỏi đáp đọc lại bằng tim_tri_thuc.
//   nap_nhap  — người nạp (nguoi_nap) gửi kiến thức → Bắp bóc tách → lệnh TỰ ĐĂNG bản nháp có mã vào kênh và lưu nháp ở
//               <kenhDir>/nap-nhap/ (phiên Bắp bị deny Write/Edit/Bash nên không sửa được nháp đã lưu). Chưa ghi DB.
//               Góp ý → gọi lại với thay_nhap = mã cũ: nháp mới thay nháp cũ (giữ người nạp + tin gốc), phải duyệt lại.
//   nap_duyet — người duyệt (nguoi_duyet: chị Trang, chị Hiền, anh Như) REPLY vào tin nháp: "duyệt" → ghi ĐÚNG nội dung đã
//               lưu; "bỏ" → huỷ. Người duyệt, tin được reply, chữ duyệt đều do code kiểm qua Discord REST, không tin lời Claude.
//   doc_training — người nạp nhờ "đề xuất từ training" → đọc tin N ngày qua của kênh #training-sales-và-cskh (kenh_training)
//               qua REST; Bắp KHÔNG được bật ở kênh đó (không nhận tin, không trả lời). Câu trả lời của nguồn chuẩn
//               (nguon_training) thành thẻ nháp bằng nap_nhap tin_training = id câu trả lời (code kiểm tác giả).
//   doc_tai_lieu_gui (tai-lieu-gui.mjs) — đọc link Google Docs/Sheets, tệp Word/Excel trong tin của người nạp
//   quan_ly_kenh (them-kenh.mjs) — anh Dũng gửi id để thêm kênh nguồn / kênh hỏi đáp; tim_/doc_marketing_kit (marketing-kit.mjs)
// Rào DB: role Postgres `bap_nap` (Masterdata 20261221050434) chỉ thêm/sửa dòng source='discord_nap', slug 'nap/…', không xoá.
// Chuỗi kết nối BAP_NAP_URL ở ~/Bots/.secrets/bap-nap.env — Bắp bị deny đọc thư mục đó, chỉ tiến trình MCP đọc.
import { readFileSync, writeFileSync, readdirSync, unlinkSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { khongDau, truyVanThat } from './tri-thuc.mjs'
import { dangKyThemKenh, docThem } from './them-kenh.mjs'
import { dangKyMarketingKit } from './marketing-kit.mjs'
import { dangKyTaiLieu } from './tai-lieu-gui.mjs'

const ID = /^\d{5,25}$/
// Mã nháp theo cách của Marketing Kit (anh Dũng 22/12/2026): KT-<số chạy>, mã không chứa nội dung; góp ý → giữ số, thêm -v2, -v3.
// N-xxxxxx = nháp cũ còn chờ duyệt lúc đổi cách đặt mã.
const MA = /^(KT-\d{3,}(-v\d+)?|N-[0-9a-f]{6})$/
/** Mã kế tiếp: có nháp cũ KT-… thì lên phiên bản, không thì lấy số mới (laySo). */
export function maKe(maCu, laySo) {
  const m = /^(KT-\d+)(?:-v(\d+))?$/.exec(maCu ?? '')
  return m ? `${m[1]}-v${Number(m[2] ?? 1) + 1}` : `KT-${String(laySo()).padStart(3, '0')}`
}
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const FILE_CAU_HINH = fileURLToPath(new URL('../kenh/nap.json', import.meta.url))
const ngayVN = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
export const TRAN_ND = 30000
const TRAN_TIN = 1900

/** kenh/nap.json: kenh_nap, guild (dựng link tin), nguoi_nap { id: tên } (được nạp), nguoi_duyet { id: tên } (được duyệt),
 *  kenh_training (kênh đọc đề xuất), nguon_training { id: tên } (chỉ lời những người này mới thành nháp). */
export function cauHinhNap(file = FILE_CAU_HINH) {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'))
    return { kenh: new Set((c.kenh_nap ?? []).map(String)), guild: String(c.guild ?? ''), nguoi: c.nguoi_nap ?? {}, duyet: c.nguoi_duyet ?? {},
      training: String(c.kenh_training ?? ''), nguon: c.nguon_training ?? {}, quanLy: c.nguoi_quan_ly_kenh ?? [], cam: c.kenh_cam ?? [], hoi: c.kenh_hoi ?? [] }
  } catch { return { kenh: new Set(), guild: '', nguoi: {}, duyet: {}, training: '', nguon: {}, quanLy: [], cam: [], hoi: [] } }
}

const gioVN = (iso) => new Date(Date.parse(iso) + 7 * 3600e3).toISOString().replace(/^\d{4}-(\d\d)-(\d\d)T(\d\d:\d\d).*/, '$2/$1 $3')
/** Tin Discord (mới → cũ như API trả) → dòng gọn cũ → mới; ★ = nguồn chuẩn. */
export function dongTraining(tins, nguon) {
  return [...tins].reverse().filter((m) => !m.author?.bot && (m.content || m.attachments?.length)).map((m) => {
    const ten = nguon[String(m.author?.id)] ? `${nguon[String(m.author.id)]} ★` : (m.author?.global_name || m.author?.username || '?')
    const ref = m.message_reference?.message_id ? ` ↪${m.message_reference.message_id}` : ''
    const tep = m.attachments?.length ? ` (📎 ${m.attachments.length} tệp)` : ''
    return `[${m.id}] ${gioVN(m.timestamp)} ${ten}${ref}: ${String(m.content ?? '').replace(/\s+/g, ' ').slice(0, 600)}${tep}`
  })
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

// Khung thẻ trên máy tính chứa ~56 ký tự (đo ảnh chụp 22/12/2026). ponytail: ngắt theo máy tính; điện thoại hẹp hơn sẽ bẻ thêm.
const RONG_KHUNG = 54
/** Ngắt theo từ, mỗi dòng ≤ w ký tự; từ dài hơn w thì cắt cứng. */
function ngat(s, w) {
  const ra = ['']
  for (let tu of String(s).split(/\s+/).filter(Boolean)) {
    if (ra.at(-1) && ra.at(-1).length + 1 + tu.length <= w) { ra[ra.length - 1] += ` ${tu}`; continue }
    if (ra.at(-1)) ra.push('')
    while (tu.length > w) { ra[ra.length - 1] = tu.slice(0, w); ra.push(''); tu = tu.slice(w) }
    ra[ra.length - 1] = tu
  }
  return ra
}
/** Hiển thị trên thẻ Discord (không đổi nội dung lưu kho): bảng markdown → chữ đều cột (nằm trong khung của khungNd); bảng nhiều cột hơn dòng thì
 *  xoay dọc cho vừa màn hình điện thoại. Discord không vẽ bảng markdown. */
export function bangGon(md, sang = (x) => x, toi = (x) => x) {
  const ra = [], dong = String(md).split('\n')
  for (let i = 0; i < dong.length;) {
    if (!/^\s*\|/.test(dong[i])) { ra.push(dong[i++]); continue }
    const hang = []
    while (i < dong.length && /^\s*\|/.test(dong[i])) hang.push(dong[i++])
    let o = hang.filter((h) => !/^\s*\|[\s:|-]+\|?\s*$/.test(h)).map((h) => h.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((x) => x.trim()))
    if (!o.length) continue
    const cot = Math.max(...o.map((r) => r.length))
    if (cot > o.length) o = Array.from({ length: cot }, (_, j) => o.map((r) => r[j] ?? ''))
    const rong = o[0].map((_, j) => Math.max(...o.map((r) => (r[j] ?? '').length)))
    // Rộng hơn khung thì Discord tự bẻ dòng, chữ cột cuối rơi về đầu hàng (anh Dũng 22/12/2026) → chia lại độ rộng cột, ngắt chữ
    // TRONG ô. Cột hẹp giữ nguyên, cột dài chia nhau phần còn lại.
    let con = RONG_KHUNG - 2 * (rong.length - 1)
    if (rong.reduce((a, b) => a + b, 0) > con) {
      rong.map((r, j) => [r, j]).sort((a, b) => a[0] - b[0]).forEach(([r, j], k) => { rong[j] = Math.min(r, Math.max(4, Math.floor(con / (rong.length - k)))); con -= rong[j] })
    }
    const o2 = o.map((r) => rong.map((w, j) => ngat(r[j] ?? '', w))), thua = o2.slice(1).filter((r) => r.some((x) => x.length > 1)).length * 3 > o2.length - 1
    o2.forEach((r, i) => {
      for (let k = 0; k < Math.max(...r.map((x) => x.length)); k++) ra.push(r.map((x, j) => { const c = j === r.length - 1 ? x[k] ?? '' : (x[k] ?? '').padEnd(rong[j]); return !c.trim() ? c : i && j ? toi(c) : sang(c) }).join('  ').trimEnd())
      if (thua && i < o2.length - 1) ra.push('')
    })
  }
  return ra.join('\n')
}

const TRAN_THE = 3900 // mô tả embed tối đa 4096
// Màu trong khung ```ansi, đo trên ảnh chụp Discord của anh Dũng 22/12/2026: chữ KHÔNG tô sáng nhất (201), mã 37 dịu hơn ~10% (182).
// → tiêu đề: đậm, không tô màu; nội dung dưới tiêu đề và ô bảng: 37; ý không có tiêu đề: để nguyên. App điện thoại có thể không tô.
const SANG = (x) => `\x1b[1m${x}\x1b[0m`
const MO = (x) => `\x1b[37m${x}\x1b[0m`
const can = (x) => x.split('"').length % 2 === 1 && x.split('(').length === x.split(')').length
/** "Tiêu đề: nội dung" → tiêu đề đậm sáng ở trên, nội dung dịu ngay dòng dưới; không có tiêu đề → chữ thường. */
function tachY(y) {
  const m = /^(.{3,70}?):(?:\s+(.+))?$/.exec(y)
  if (!m || !can(m[1])) return [y]
  return [SANG(m[1]), ...(m[2] ? [MO(m[2].charAt(0).toUpperCase() + m[2].slice(1))] : [])]
}
/** Nội dung bài → các khung cho thẻ, mỗi phần một khung (anh Dũng 22/12/2026, chốt theo thẻ KT-004 và KT-006): mỗi ý một cụm cách nhau
 *  dòng trống, không dấu đầu dòng. Trong khung Discord không vẽ markdown; chỉ đổi cách hiện, bài lưu kho giữ nguyên. */
export function khungNd(md) {
  const sach = String(md).normalize('NFC').replace(/\x1b/g, '').replace(/^\s*```.*$\n?/gm, '').replace(/```/g, "'''").replace(/\*\*(.+?)\*\*/g, '$1')
  const ra = []
  let trongY = false
  for (const d of bangGon(sach, SANG, MO).split('\n')) {
    const y = /^[-*]\s+(.*)/.exec(d), con = /^\s+[-*]\s+(.*)/.exec(d), h = /^#{1,6}\s+(.*)/.exec(d)
    if (y || h) { ra.push('', ...(h ? [SANG(h[1])] : tachY(y[1]))); trongY = !!y } else if (con) ra.push(MO(con[1]))
    else { if (trongY && d.trim() && !/^\s/.test(d)) { ra.push(''); trongY = false } ra.push(d) }
  }
  return chiaTin(ra.join('\n').replace(/\n{3,}/g, '\n\n').trim(), TRAN_THE).map((p) => `\`\`\`ansi\n${p}\n\`\`\``)
}
/** Tách dòng "Mã máy:" và "Nguồn:" khỏi phần trong khung (anh Dũng 22/12/2026): khung chỉ còn nội dung. Chỉ đổi cách hiện — bài lưu
 *  kho giữ đủ hai dòng (doc_tai_lieu và bot khách tìm máy theo dòng "Mã máy"). */
export function tachThe(md) {
  const ra = { may: '', nguon: [] }
  const than = String(md).split('\n').filter((d) => {
    const m = /^[\s>*_-]*(Mã máy|Nguồn)[\s*_]*:[\s*_]*(.*?)[\s*_]*$/i.exec(d)
    if (!m) return true
    if (/^m/i.test(m[1])) ra.may = m[2]; else if (m[2]) ra.nguon.push(m[2])
    return false
  }).join('\n').trim()
  return { than: than || String(md), may: ra.may, nguon: ra.nguon.join('; ') }
}
// ➕ 🟰 hiện xám đậm trên nền tối Discord → chấm màu sáng (đổi cả khi Bắp quen tay viết dấu cũ).
const iconSang = (s) => s.replace(/➕/g, '🟢').replace(/🟰/g, '🔵')
const MAU = { cho: 0xf1c40f, duyet: 0x2ecc71, bo: 0x95a5a6 }
// Tên mục Discord tự in sáng đậm; giá trị in mờ bằng "-# " (anh Dũng 22/12/2026). Dòng ⚠️ Khác kho giữ sáng: người duyệt phải thấy.
const mo = (s) => s.split('\n').map((d) => (!d.trim() || d.startsWith('⚠️') ? d : `-# ${d.replace(/^[-*] /, '')}`)).join('\n')
/** Thẻ nháp: tiêu đề · nội dung sẽ ghi · "So với kho" · chân thẻ trạng thái. trang: { loai: cho|duyet|bo|thay, ai?, moi? } */
export function theNhap(n, trang = { loai: 'cho' }) {
  const { than, may, nguon } = tachThe(n.noi_dung_md), [p0] = khungNd(than)
  // Mã máy đã có ở tiêu đề → không lặp; tiêu đề thiếu mã thì ghi ở dòng mã nháp để người duyệt thấy bài gắn vào máy nào.
  const ma1 = /[A-Z0-9-]*\d[A-Z0-9-]*/i.exec(may)?.[0], thieuMa = ma1 && !n.tieu_de.toUpperCase().includes(ma1.toUpperCase())
  const nguonThe = [nguon.slice(0, 400), n.lien_ket].filter(Boolean).join('\n')
  const tt = { cho: '🟡 Chờ duyệt · nội dung trên sẽ ghi vào kho', duyet: `✅ Đã vào kho · duyệt bởi ${trang.ai}`,
    bo: `⛔ Đã bỏ · ${trang.ai}`, thay: `↪️ Đã thay bằng nháp ${trang.moi}`, loi: `⚠️ Chưa ghi được: ${trang.ai}` }[trang.loai]
  return {
    author: { name: `📝 ${n.ma} · ${n.ghi_de ? 'sửa bài đã có' : 'bài mới'}${thieuMa ? ` · máy ${may.slice(0, 80)}` : ''}` }, // sáng, trên cùng: dễ rà soát
    title: n.tieu_de.slice(0, 256), description: p0,
    color: MAU[trang.loai] ?? MAU.bo,
    fields: [
      { name: 'Ai được biết', value: mo(n.loai === 'noi_bo' ? '🔒 Chỉ nội bộ (Bắp trả lời nhân viên)' : '👥 Cả khách (bot trả lời khách được dùng)') },
      ...(n.so_voi_kho ? [{ name: 'So với kho', value: mo(iconSang(n.so_voi_kho)).slice(0, 1000) }] : []),
      ...(nguonThe ? [{ name: 'Nguồn', value: mo(nguonThe) }] : []),
    ],
    footer: { text: `${tt} · nạp bởi ${n.nguoi}` },
  }
}

// henGio: hẹn quét emoji định kỳ (test truyền hàm giữ lại để gọi tay).
export function dangKyNap(server, { kenhId, kenhDir, api, truyVan = truyVanThat('bap-nap.env', 'BAP_NAP_URL'), cauHinh = cauHinhNap(),
  tepThem = join(dirname(kenhDir), 'kenh-them.json'), marketingKit, taiVe, chanKenh, now = () => Date.now(), henGio = (fn) => setInterval(fn, 30e3).unref() }) {
  if (!cauHinh.kenh.has(String(kenhId))) return false
  const thuMuc = join(kenhDir, 'nap-nhap')
  const tepNhap = (ma) => join(thuMuc, `${ma}.json`)
  const docNhap = (ma) => { try { return JSON.parse(readFileSync(tepNhap(ma), 'utf8')) } catch { return null } }
  const timNhapTheoTin = (tinId) => {
    try { for (const f of readdirSync(thuMuc)) if (f.endsWith('.json')) { const n = docNhap(f.slice(0, -5)); if (n && [].concat(n.tin_nhap).includes(tinId)) return n } } catch {}
    return null
  }
  // Số chạy lưu cạnh thư mục nháp: nháp duyệt/bỏ xong bị xoá nên không đếm theo file được. Số đã cấp không dùng lại.
  const laySo = () => {
    const f = join(kenhDir, 'nap-so.json')
    let so = 0
    try { so = Number(JSON.parse(readFileSync(f, 'utf8')).so) || 0 } catch {}
    mkdirSync(kenhDir, { recursive: true }); writeFileSync(f, JSON.stringify({ so: so + 1 }))
    return so + 1
  }
  const tenDuyet = Object.values(cauHinh.duyet).join(', ') || '(chưa có ai)'
  const docTin = async (tinId, kenh = kenhId) => {
    const r = await api('GET', `/channels/${kenh}/messages/${tinId}`)
    if (r.status !== 200) throw new Error(`Không đọc được tin ${tinId} trong kênh này (Discord ${r.status}).`)
    if (r.json.author?.bot) throw new Error('Tin phải do người gửi, không phải bot.')
    return r.json
  }
  const dang = async (embed, ref) => {
    const r = await api('POST', `/channels/${kenhId}/messages`, { embeds: [embed], allowed_mentions: { parse: [] }, ...(ref ? { message_reference: { message_id: ref } } : {}) })
    if (r.status !== 200 || !r.json.id) throw new Error(`Không đăng được tin nháp (Discord ${r.status}).`)
    return r.json.id
  }

  const kenhNguon = () => ({ ...(cauHinh.training ? { [cauHinh.training]: 'training' } : {}), ...docThem(tepThem).nguon })
  const doiThe = async (n, trang) => {
    if (!n.the) return
    try { await api('PATCH', `/channels/${kenhId}/messages/${[].concat(n.tin_nhap)[0]}`, { embeds: [theNhap(n, trang)] }) } catch {}
  }

  server.registerTool('nap_nhap', {
    description: 'ĐĂNG BẢN NHÁP bài kiến thức sản phẩm (markdown) vào kênh để người duyệt xem. CHƯA ghi vào kho: chỉ ghi khi người '
      + `duyệt (${tenDuyet}) reply "duyệt" vào tin nháp. Lệnh tự đăng nháp có mã KT-001 (sửa theo góp ý → KT-001-v2), bạn KHÔNG chép lại nội dung nháp. `
      + 'Bài mới: tin_id = id tin gốc chứa kiến thức (người nạp lấy từ tác giả tin, phải có quyền). Sửa bài đã có trong kho: thêm '
      + 'slug_cu (nap/…). Sửa nháp theo góp ý: thay_nhap = mã nháp cũ, tin_id = tin góp ý, noi_dung_md = bài ĐẦY ĐỦ đã sửa. '
      + 'Đề xuất từ kênh training: tin_id = tin người nạp nhờ đề xuất, tin_training = id câu trả lời của nguồn chuẩn (★ trong '
      + 'doc_training); tin_hoi = id câu hỏi gốc nếu câu trả lời không reply thẳng vào nó (reply thẳng thì lệnh tự lấy). so_voi_kho: tối đa 4 dòng, mỗi dòng mở đầu "⚠️ Khác kho:" / "🟢 Thêm mới:" / "🔵 Đã có:" (xem quy định) — hiện trong thẻ nháp.',
    inputSchema: {
      tin_id: z.string().regex(ID),
      tieu_de: z.string().min(3).max(200),
      noi_dung_md: z.string().min(20).max(TRAN_ND).describe('Bài đầy đủ đã bóc tách: mã máy liên quan, thông số/điểm chính, nguồn tài liệu.'),
      cho_khach: z.boolean().describe('true = khách được biết (thông số, tính năng, cách dùng máy). false = chỉ nội bộ (quy trình, cách tư vấn/chốt, lưu ý cho nhân viên). Không chắc → false.'),
      loai: z.enum(['san_pham', 'so_sanh', 'loi_loc', 'huong_dan', 'faq', 'chinh_sach']).optional(),
      slug_cu: z.string().regex(/^nap\/[a-z0-9-]+$/).optional(),
      thay_nhap: z.string().regex(MA).optional(),
      so_voi_kho: z.string().min(5).max(600).optional(),
      tin_training: z.string().regex(ID).optional(),
      kenh_nguon: z.string().regex(ID).optional().describe('kênh chứa tin_training nếu không phải #training (id doc_training trả về)'),
      tin_hoi: z.string().regex(ID).optional(),
    },
  }, async (a) => {
    try {
      // Tài liệu gửi vào có thể kèm danh sách khách → chặn cứng SĐT di động; tổng đài 1900/1800 và số bàn vẫn qua.
      if (/(?<!\d)(?:\+?84|0)[\s.-]?[35789](?:[\s.-]?\d){8}(?!\d)/.test(`${a.tieu_de}\n${a.noi_dung_md}\n${a.so_voi_kho ?? ''}`))
        return chu('Bài có số điện thoại di động (có thể là của khách). Bỏ số đó và tên/địa chỉ đi kèm rồi gọi lại.', true)
      const tin = await docTin(a.tin_id)
      const tacGia = cauHinh.nguoi[String(tin.author?.id)]
      if (!tacGia) return chu('Người gửi tin này chưa có quyền nạp kiến thức (kenh/nap.json nguoi_nap).', true)
      let goc = { nguoi: tacGia, tin_goc: a.tin_id }, cu = null
      if (a.tin_training) {
        const kn = a.kenh_nguon ?? cauHinh.training, tenKn = kenhNguon()[kn]
        if (!tenKn) return chu('kenh_nguon không nằm trong danh sách kênh nguồn (quan_ly_kenh xem).', true)
        const tt = await docTin(a.tin_training, kn)
        const nguon = cauHinh.nguon[String(tt.author?.id)]
        if (!nguon) return chu('tin_training phải là lời của nguồn chuẩn (★ trong doc_training), không phải người hỏi.', true)
        const hoi = a.tin_hoi ?? tt.message_reference?.message_id
        if (hoi && a.tin_hoi) await docTin(a.tin_hoi, kn) // ném lỗi nếu không có ở kênh nguồn
        goc = { nguoi: `${nguon} (#${tenKn})`, tin_goc: a.tin_training, kenh_goc: kn, ...(hoi ? { tin_hoi: String(hoi) } : {}) }
      } else if (a.tin_hoi) return chu('tin_hoi chỉ dùng kèm tin_training.', true)
      if (a.thay_nhap) {
        cu = docNhap(a.thay_nhap)
        if (!cu) return chu(`Không có nháp ${a.thay_nhap} đang chờ (đã duyệt, đã bỏ hoặc sai mã).`, true)
        goc = { nguoi: cu.nguoi, tin_goc: cu.tin_goc, ...(cu.kenh_goc ? { kenh_goc: cu.kenh_goc } : {}), ...(cu.tin_hoi ? { tin_hoi: cu.tin_hoi } : {}) }
      }
      if (a.slug_cu && !(await truyVan('select slug from chatbot.knowledge_docs where slug = $1', [a.slug_cu])).length)
        return chu(`Không có bài ${a.slug_cu} do kênh nạp tạo — bỏ slug_cu để nạp thành bài mới.`, true)
      // doc_type 'noi_bo' = bot trả lời khách KHÔNG được đọc (anh Dũng 22/12/2026). Thiếu cờ → nội bộ.
      const loai = a.cho_khach === true ? a.loai ?? 'san_pham' : 'noi_bo'
      const slug = a.slug_cu ?? slugTu(a.tieu_de, goc.tin_goc)
      const ma = maKe(cu?.ma, laySo)
      const nd = a.noi_dung_md.replace(/^> Nạp bởi .*\n\n/, '')
      const lk = (id) => `https://discord.com/channels/${cauHinh.guild}/${goc.kenh_goc ?? kenhId}/${id}`
      const lien_ket = goc.tin_hoi ? `[Câu hỏi](${lk(goc.tin_hoi)}) · [Trả lời](${lk(goc.tin_goc)})` : `[Tin gốc](${lk(goc.tin_goc)})`
      const n = { ma, ...goc, lien_ket, tieu_de: a.tieu_de, loai, slug, ghi_de: !!a.slug_cu, noi_dung_md: nd, so_voi_kho: a.so_voi_kho ?? null, the: true, tao: now() }
      const [, ...con] = khungNd(tachThe(nd).than)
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

  // Ghi / bỏ một nháp — dùng chung cho reply "duyệt"/"bỏ" (nap_duyet) và emoji ✅/❌ (quetCamXuc). Lỗi → ném Error.
  const dangLam = new Set()
  const boNhap = async (nhap, ai) => { unlinkSync(tepNhap(nhap.ma)); await doiThe(nhap, { loai: 'bo', ai }) }
  const ghiNhap = async (nhap, ai) => {
    if (dangLam.has(nhap.ma)) throw new Error('Nháp đang được ghi.')
    dangLam.add(nhap.ma)
    try {
      const nd = `> Nạp bởi ${nhap.nguoi} · duyệt bởi ${ai} · ${ngayVN(now())} · tin gốc https://discord.com/channels/${cauHinh.guild}/${nhap.kenh_goc ?? kenhId}/${nhap.tin_goc}${nhap.tin_hoi ? ` · câu hỏi https://discord.com/channels/${cauHinh.guild}/${nhap.kenh_goc}/${nhap.tin_hoi}` : ''}\n\n${nhap.noi_dung_md}`
      const kq = nhap.ghi_de
        ? await truyVan('update chatbot.knowledge_docs set title = $2, doc_type = $3, content_md = $4 where slug = $1 returning slug', [nhap.slug, nhap.tieu_de, nhap.loai, nd])
        : await truyVan("insert into chatbot.knowledge_docs (slug, title, doc_type, content_md, source) values ($1, $2, $3, $4, 'discord_nap') on conflict (slug) do nothing returning slug", [nhap.slug, nhap.tieu_de, nhap.loai, nd])
      if (!kq.length) throw new Error(nhap.ghi_de ? `Không còn bài ${nhap.slug} để ghi đè.` : `Bài ${nhap.slug} đã có trong kho — cần nháp ghi đè (slug_cu).`)
      unlinkSync(tepNhap(nhap.ma)); await doiThe(nhap, { loai: 'duyet', ai })
    } finally { dangLam.delete(nhap.ma) }
  }

  // Duyệt bằng emoji (anh Dũng 21/12/2026): plugin Discord không báo reaction → tiến trình MCP tự quét thẻ của nháp đang chờ.
  // ❌ của người duyệt → bỏ; ✅ của người duyệt → ghi. Emoji của người khác bị bỏ qua. Lỗi ghi → lưu vào nháp, không thử lại.
  const quetCamXuc = async () => {
    let tep = []
    try { tep = readdirSync(thuMuc).filter((f) => f.endsWith('.json')) } catch { return }
    const cho = tep.map((f) => docNhap(f.slice(0, -5))).filter((n) => n && !n.loi_emoji)
    if (!cho.length) return
    // Đọc theo TRANG tin, không GET từng thẻ: 16 thẻ chờ → 11 lần 429, emoji bị bỏ sót (đo 22/12/2026).
    const theoId = new Map(), cuNhat = cho.map((n) => BigInt([].concat(n.tin_nhap)[0])).reduce((a, b) => (a < b ? a : b))
    let truoc = ''
    for (let i = 0; i < 5; i++) { // ponytail: ≤ 500 tin gần nhất; nháp cũ hơn thì duyệt bằng reply chữ
      const r = await api('GET', `/channels/${kenhId}/messages?limit=100${truoc ? `&before=${truoc}` : ''}`).catch(() => null)
      if (r?.status !== 200 || !r.json.length) break
      for (const m of r.json) theoId.set(String(m.id), m)
      truoc = r.json.at(-1).id
      if (r.json.length < 100 || BigInt(truoc) <= cuNhat) break
    }
    for (const n of cho) {
      const tin = [].concat(n.tin_nhap)[0], m = theoId.get(String(tin))
      if (!m) continue
      try {
        for (const [emoji, lam] of [['❌', boNhap], ['✅', ghiNhap]]) {
          if (!(m.reactions ?? []).some((x) => x.emoji?.name === emoji && x.count > 0)) continue
          const u = await api('GET', `/channels/${kenhId}/messages/${tin}/reactions/${encodeURIComponent(emoji)}?limit=100`)
          const ai = (u.status === 200 ? u.json : []).map((x) => cauHinh.duyet[String(x.id)]).find(Boolean)
          if (!ai) continue
          try { await lam(n, ai) } catch (e) {
            const loi = String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 200)
            writeFileSync(tepNhap(n.ma), JSON.stringify({ ...n, loi_emoji: loi }, null, 2)); await doiThe(n, { loai: 'loi', ai: loi })
          }
          break
        }
      } catch {}
    }
  }
  henGio(quetCamXuc)

  server.registerTool('nap_duyet', {
    description: `Xử lý tin của người duyệt (${tenDuyet}) REPLY vào tin nháp KT-…: chữ "duyệt" → ghi nháp vào kho; "bỏ" → huỷ nháp. `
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
        await boNhap(nhap, nguoiDuyet)
        return chu(`Đã bỏ nháp ${nhap.ma} theo ${nguoiDuyet}, thẻ đã đổi trạng thái. Chỉ thả ✅ vào tin "bỏ", không nhắn thêm.`)
      }
      if (!/^duyet\b/.test(lenh)) return chu('Tin này không phải "duyệt"/"bỏ" — nếu là góp ý thì sửa bằng nap_nhap với thay_nhap.', true)
      await ghiNhap(nhap, nguoiDuyet)
      return chu(`Đã ghi ${nhap.slug} vào kho (${nhap.ghi_de ? 'ghi đè' : 'bài mới'}), duyệt bởi ${nguoiDuyet}; thẻ đã đổi trạng thái. Chỉ thả ✅ vào tin "duyệt", không nhắn thêm.`)
    } catch (e) {
      return chu(`Chưa ghi được: ${String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 200)}. Đừng báo là đã nạp.`, true)
    }
  })
  server.registerTool('doc_training', {
    description: 'Đọc tin N ngày qua (mặc định 7) của kênh #training-sales-và-cskh, hoặc kênh nguồn khác (kenh_id), để ĐỀ XUẤT kiến thức (xem quy định). tin_id = tin '
      + 'người nạp vừa nhờ. Trả mỗi tin một dòng "[id] ngày giờ Tên: nội dung", ★ = nguồn chuẩn, ↪id = trả lời tin id. Chỉ lời có ★ '
      + 'mới được thành nháp (nap_nhap tin_training). Chỉ đọc, không nhắn gì vào kênh training.',
    inputSchema: { tin_id: z.string().regex(ID), so_ngay: z.number().int().min(1).max(30).optional(), kenh_id: z.string().regex(ID).optional() },
  }, async (a) => {
    try {
      const tin = await docTin(a.tin_id)
      if (!cauHinh.nguoi[String(tin.author?.id)]) return chu('Người gửi tin này chưa có quyền nạp kiến thức (kenh/nap.json nguoi_nap).', true)
      const ds = kenhNguon(), kn = a.kenh_id ?? cauHinh.training
      if (!ds[kn]) return chu('Kênh này chưa nằm trong danh sách kênh nguồn (quan_ly_kenh xem).', true)
      const khac = Object.entries(ds).filter(([id]) => id !== kn).map(([id, t]) => `#${t} (${id})`).join(', ')
      const cuoi = khac ? `\nKênh nguồn khác: ${khac} — đọc bằng kenh_id.` : ''
      const moc = now() - (a.so_ngay ?? 7) * 86400e3
      const tins = []
      let truoc = '', cat = false
      for (let trang = 0; trang < 10; trang++) { // ponytail: ≤ 1000 tin, không đọc thread; cần thread thì thêm GET /threads
        const r = await api('GET', `/channels/${kn}/messages?limit=100${truoc ? `&before=${truoc}` : ''}`)
        if (r.status === 403) return chu(`Bắp chưa được xem kênh ${ds[kn]} (Discord 403): cần bật quyền View Channel + Read Message History cho Bắp ở kênh đó.`, true)
        if (r.status !== 200) throw new Error(`Discord ${r.status}`)
        const moi = (r.json ?? []).filter((m) => Date.parse(m.timestamp) >= moc)
        tins.push(...moi)
        if (moi.length < 100 || r.json.length < 100) { cat = false; break }
        truoc = r.json.at(-1).id; cat = true
      }
      const dong = dongTraining(tins, cauHinh.nguon)
      if (!dong.length) return chu(`Kênh ${ds[kn]} không có tin nào trong ${a.so_ngay ?? 7} ngày qua.${cuoi}`)
      let ra = dong.join('\n')
      if (ra.length > TRAN_ND) ra = `(cắt bớt, chỉ giữ phần mới nhất)\n${ra.slice(-TRAN_ND)}`
      return chu(`${dong.length} tin${cat ? ' (còn tin cũ hơn chưa đọc)' : ''} ở #${ds[kn]}:\n${ra}${cuoi}`)
    } catch (e) {
      return chu(`Chưa đọc được kênh nguồn: ${String(e?.message ?? e).slice(0, 200)}`, true)
    }
  })
  dangKyThemKenh(server, { kenhId, api, docTin, cauHinh, tepThem, now, ...(chanKenh ? { chan: chanKenh } : {}) })
  dangKyMarketingKit(server, marketingKit)
  dangKyTaiLieu(server, { docTin, cauHinh, ...(taiVe ? { tai: taiVe } : {}) })
  return true
}

// Bắp đọc tri thức Masterdata DẠNG CHỮ, không dùng embedding (Bắp là phiên Claude, tự đọc hiểu được văn bản).
// Spec: GWT-ERP docs/superpowers/specs/2026-10-05-wiki-ban-chuan-tri-thuc-design.md §3D.
//   tim_tri_thuc(tu_khoa)  tìm trong knowledge_docs (wiki + bài kỹ thuật) + tài liệu sản phẩm, có/không dấu đều được
//   doc_tai_lieu(ma)       nguyên văn 1 tài liệu theo slug hoặc mã/tên máy
//   so_lieu_may(ten)       giá, bảo hành, lõi lọc đọc live từ view api.chatbot_* (cùng nguồn chatbot API)
// Quyền: role Postgres `bap_doc` (chỉ SELECT — rào ở DB, không ở prompt). Chuỗi kết nối BAP_DOC_URL nằm ở
// ~/Bots/.secrets/bap-doc.env: Bắp bị deny đọc thư mục đó, chỉ tiến trình MCP này đọc. Mọi câu SQL cố định,
// tham số truyền rời — chữ người hỏi không bao giờ ghép vào SQL.
import { z } from 'zod'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const khongDau = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim()
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const TRAN = 8 // tối đa số tài liệu trả về mỗi lần tìm
const DOAN = 300 // độ dài đoạn trích quanh chỗ khớp

// ── Trình bày số liệu máy ───────────────────────────────────────────────────────────────────────────────────────
// Nhãn tiếng Việt CỐ ĐỊNH thay tên cột kỹ thuật (2026-10-06: Bắp trả lời lộ 'gia_ban', 'vat_pct', 'NIEM_YET'). Giá trị
// vẫn NGUYÊN VĂN từ view — chỉ đổi nhãn, định dạng số/ngày; không tính toán. Cột chỉ để máy dùng (internal_code,
// source_model, cach_khop, thang_min/max) bị ẩn. View thêm cột mới → hiện kèm tên cột gốc để không mất dữ liệu.
const LOAI_GIA = { NIEM_YET: 'niêm yết' }
const tien = (v) => (Number.isFinite(Number(v)) && v !== '' && v != null ? `${Number(v).toLocaleString('vi-VN')}đ` : String(v))
// pg trả cột date thành Date (nửa đêm giờ máy) → định dạng theo giờ VN; chuỗi 'YYYY-MM-DD' thì tách thẳng.
const ngay = (v) => {
  if (v instanceof Date) return v.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' })
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v ?? '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v)
}
const co = (v) => v != null && v !== ''
const conLai = (r, daDung) => Object.entries(r).filter(([k, v]) => !daDung.includes(k) && co(v)).map(([k, v]) => `${k}: ${v}`)

function dongGia(r) {
  const p = []
  if (co(r.gia_ban)) p.push(`Giá bán: ${tien(r.gia_ban)}`)
  if (co(r.vat_pct)) p.push(`VAT: ${r.vat_pct}%`)
  if (co(r.kenh)) p.push(`Loại giá: ${LOAI_GIA[r.kenh] ?? r.kenh}`)
  if (co(r.hieu_luc_tu)) p.push(`Hiệu lực từ: ${ngay(r.hieu_luc_tu)}`)
  p.push(...conLai(r, ['internal_code', 'product_name', 'gia_ban', 'vat_pct', 'kenh', 'hieu_luc_tu']))
  return `- ${r.product_name || r.internal_code} (${r.internal_code}): ${p.join(' · ')}`
}
function dongBaoHanh(r) {
  const p = []
  if (co(r.full_years)) p.push(`Bảo hành toàn máy: ${r.full_years} năm`)
  if (co(r.core_years)) p.push(`Bảo hành linh kiện chính: ${r.core_years} năm${co(r.core_scope) ? ` (${r.core_scope})` : ''}`)
  if (co(r.warranty_text)) p.push(`Ghi chú bảo hành: ${r.warranty_text}`)
  p.push(...conLai(r, ['internal_code', 'product_name', 'full_years', 'core_years', 'core_scope', 'warranty_text']))
  return `- ${r.product_name || r.internal_code} (${r.internal_code}): ${p.join(' · ')}`
}
function dongLoi(r) {
  const ten = `${r.filter_name || r.filter_code}${co(r.filter_code) && co(r.filter_name) ? ` (${r.filter_code})` : ''}`
  const p = co(r.chu_ky_raw) ? [`thay mỗi ${r.chu_ky_raw}`] : []
  p.push(...conLai(r, ['internal_code', 'filter_code', 'filter_name', 'chu_ky_raw', 'thang_min', 'thang_max', 'source_model', 'cach_khop']))
  return `- ${ten}: ${p.join(' · ') || '(chưa có chu kỳ thay)'} — máy ${r.internal_code}`
}

// Tên máy trong dòng "Mã máy: CTS20 (CTS20NG), WH15A ECO" của bài nạp.
const mayTrongBai = (md) => {
  const dong = /^\W*Mã máy\W*:(.*)$/mi.exec(md ?? '')?.[1] ?? ''
  return (dong.toUpperCase().replace(/[ -]+ECO\b/g, 'ECO').match(/[A-Z0-9-]+/g) ?? []).filter((x) => x.length >= 4 && /\d/.test(x))
}

export function taoTriThuc({ truyVan, coWiki = true }) {
  // coWiki = false: người hỏi trợ lý ERP thiếu vai wiki_reader (spec GWT-ERP 2026-10-08 §4) → bài wiki/* không tìm thấy, không
  // đọc được. Bắp (Discord) giữ mặc định true như cũ.
  const laWiki = (slug) => String(slug ?? '').trim().toLowerCase().startsWith('wiki/')
  // Bài đã bị wiki thay (thay_boi khác null) không còn là nguồn — wiki là bản chuẩn.
  const docs = async () => (await truyVan('select slug, title, hang, thay_boi, content_md from chatbot.knowledge_docs where thay_boi is null'))
    .filter((d) => coWiki || !laWiki(d.slug))
  const sanPham = () => truyVan('select internal_code, name_en, chatbot_doc_md from public.product_master where chatbot_doc_md is not null')
  // alias_norm là cột sinh upper(regexp_replace(alias,'[^A-Za-z0-9]','','g')) → chuẩn hoá giống hệt (bỏ dấu TRƯỚC, kẻo
  // "Máy" thành "MY"). Review I2: so chữ thường có dấu cách thì không bao giờ khớp dữ liệu thật.
  async function maCua(ten) {
    const n = khongDau(ten).toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!n) return []
    let rows = await truyVan('select alias_norm, internal_code from public.product_code_alias where alias_norm = $1 or upper(internal_code) = $1', [n])
    // Như maCuaTen (chatbot ERP): không trùng khít thì khớp tiền tố — khách gõ "CTS10", bảng chỉ có CTS10NB/CTS10NW.
    // n chỉ gồm [A-Z0-9] nên không có ký tự đại diện của LIKE lọt vào.
    if (!rows.length) rows = await truyVan("select alias_norm, internal_code from public.product_code_alias where alias_norm like $1 || '%'", [n])
    return [...new Set(rows.map((r) => r.internal_code))]
  }

  async function timTriThuc({ tu_khoa }) {
    const tu = khongDau(tu_khoa).split(' ').filter((x) => x.length >= 2)
    if (!tu.length) return chu('Từ khoá trống.', true)
    // ~100 tài liệu: đọc hết rồi tìm trong JS (bỏ dấu cả hai phía) — đơn giản và không phụ thuộc extension unaccent.
    const tatCa = [
      ...(await docs()).map((d) => ({ nguon: d.slug, title: d.title, hang: d.hang, md: d.content_md })),
      ...(await sanPham()).map((p) => ({ nguon: `san-pham/${p.internal_code}`, title: p.name_en || p.internal_code, hang: null, md: p.chatbot_doc_md })),
    ]
    const ket = tatCa
      .filter((d) => tu.every((w) => khongDau(`${d.title} ${d.md}`).includes(w)))
      .map((d) => {
        const kd = khongDau(d.md)
        const diem = tu.reduce((t, w) => t + (kd.split(w).length - 1), 0) + tu.filter((w) => khongDau(d.title).includes(w)).length * 3
        const goc = d.md.replace(/\s+/g, ' ')
        const i = Math.max(0, khongDau(goc).indexOf(tu[0]) - 80)
        return { ...d, diem, doan: goc.slice(i, i + DOAN) }
      })
      .sort((a, b) => b.diem - a.diem).slice(0, TRAN)
    if (!ket.length) return chu(`Không thấy tài liệu nào có "${String(tu_khoa).slice(0, 60)}" trong Masterdata.`)
    return chu(ket.map((d) => `• ${d.nguon} — ${d.title}${d.hang ? ` (hạng ${d.hang})` : ''}\n  …${d.doan}…`).join('\n'))
  }

  async function docTaiLieu({ ma }) {
    // Review I3: tim_tri_thuc trả nguồn tài liệu sản phẩm dạng 'san-pham/<MÃ>' → nhận lại được.
    const s = String(ma ?? '').trim().replace(/^san-pham\//i, '')
    if (!coWiki && laWiki(s)) return chu('Anh/chị chưa có quyền đọc bài Wiki (cần vai wiki_reader).')
    const d = (await truyVan('select slug, title, hang, content_md from chatbot.knowledge_docs where slug = $1 and thay_boi is null', [s]))[0]
    if (d) return chu(`${d.slug}${d.hang ? ` (hạng ${d.hang})` : ''}\n\n${d.content_md}`)
    const ds = await maCua(s)
    if (!ds.length) return chu(`Không thấy tài liệu "${s.slice(0, 60)}".`)
    const sp = await truyVan('select internal_code, chatbot_doc_md from public.product_master where internal_code = any($1) and chatbot_doc_md is not null', [ds])
    // Kèm bài từ kênh nạp của máy này (dòng "Mã máy: …"): thiếu thì Bắp đọc theo mã máy sẽ tưởng kho chưa có (22/12/2026,
    // CTS20 tốc độ ra vòi). Bài nạp đứng TRƯỚC vì mới hơn tài liệu sản phẩm.
    // Đổi tên trong bài ra mã qua cùng bảng tên máy (maCua): USH10 có mã nội bộ khác hẳn tên; WH15A không dính WH15A ECO.
    const nap = []
    for (const x of await docs()) {
      if (!x.slug.startsWith('nap/')) continue
      for (const ten of mayTrongBai(x.content_md)) if ((await maCua(ten)).some((m) => ds.includes(m))) { nap.push(x); break }
    }
    const bai = [...nap.map((x) => `${x.slug}\n\n${x.content_md}`), ...sp.map((p) => `san-pham/${p.internal_code}\n\n${p.chatbot_doc_md}`)]
    return chu(bai.length ? bai.join('\n\n---\n\n') : `Mã ${ds.join(', ')} chưa có tài liệu.`)
  }

  async function soLieuMay({ ten }) {
    const ds = await maCua(ten)
    if (!ds.length) return chu(`Không nhận ra máy "${String(ten ?? '').slice(0, 40)}".`)
    const [gia, bh, loi] = await Promise.all([
      truyVan('select * from api.chatbot_price where internal_code = any($1)', [ds]),
      truyVan('select * from api.chatbot_warranty where internal_code = any($1)', [ds]),
      truyVan('select * from api.chatbot_machine_filter where internal_code = any($1)', [ds]),
    ])
    const phan = [
      `## Giá\n${gia.length ? gia.map(dongGia).join('\n') : '(Masterdata chưa có giá)'}`,
      `## Bảo hành\n${bh.length ? bh.map(dongBaoHanh).join('\n') : '(Masterdata chưa có bảo hành)'}`,
      `## Lõi lọc\n${loi.length ? loi.map(dongLoi).join('\n') : '(Masterdata chưa có lõi lọc)'}`,
    ]
    return chu(`Mã: ${ds.join(', ')}\n\n${phan.join('\n\n')}`)
  }

  const boc = (f) => async (a) => {
    try { return await f(a) } catch (e) {
      return chu(`Lỗi đọc Masterdata: ${String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 200)}. Đừng đoán — báo người hỏi thử lại sau.`, true)
    }
  }
  return { timTriThuc: boc(timTriThuc), docTaiLieu: boc(docTaiLieu), soLieuMay: boc(soLieuMay) }
}

// [review M13] Xác minh chứng chỉ máy chủ bằng CA của Supabase (Dashboard → Database → SSL Configuration → Download
// certificate, lưu ~/Bots/.secrets/supabase-ca.crt). Chưa có file thì vẫn chạy (không xác minh) và cảnh báo một lần.
const FILE_CA = join(homedir(), 'Bots', '.secrets', 'supabase-ca.crt')
export function cauHinhSsl(docCa = () => readFileSync(FILE_CA, 'utf8')) {
  try { return { ssl: { ca: docCa(), rejectUnauthorized: true }, canhBao: null } } catch (e) {
    if (e?.code !== 'ENOENT') throw e
    return { ssl: { rejectUnauthorized: false }, canhBao: `chưa có ${FILE_CA}: kết nối Masterdata KHÔNG xác minh chứng chỉ máy chủ` }
  }
}

// Kết nối thật, mở lười ở lệnh đầu tiên (Bắp khởi động không cần DB; thiếu file bí mật thì chỉ lệnh này báo lỗi).
// tep/bien: bap-doc.env/BAP_DOC_URL (chỉ đọc, mặc định) · bap-nap.env/BAP_NAP_URL (nap-tri-thuc.mjs, ghi hẹp).
export function truyVanThat(tep = 'bap-doc.env', bien = 'BAP_DOC_URL') {
  let pool
  return async (sql, ts = []) => {
    if (!pool) {
      const env = readFileSync(join(homedir(), 'Bots', '.secrets', tep), 'utf8')
      const url = new RegExp(`^${bien}=(.+)$`, 'm').exec(env)?.[1]?.trim()
      if (!url) throw new Error(`thiếu ${bien} trong ~/Bots/.secrets/${tep}`)
      const { default: pg } = await import('pg')
      const { ssl, canhBao } = cauHinhSsl()
      if (canhBao) process.stderr.write(`[tri-thuc] ${canhBao}\n`)
      // URL có sslmode thì pg ghi đè cấu hình ssl → bỏ tham số đó, dùng cấu hình ở trên.
      pool = new pg.Pool({ connectionString: url.replace(/[?&]sslmode=[^&]*/g, ''), max: 2, statement_timeout: 10_000, connectionTimeoutMillis: 10_000, ssl })
    }
    return (await pool.query(sql, ts)).rows
  }
}

// Router mcp.mjs gọi.
export function dangKy(s, { tuyChon }) {
  const tt = tuyChon.triThuc ?? taoTriThuc({ truyVan: truyVanThat() })
  s.registerTool('tim_tri_thuc', { description: 'Tìm tài liệu tri thức GWT (wiki, bài kỹ thuật, tài liệu sản phẩm) trong Masterdata theo từ khoá, có/không dấu đều được. Trả nguồn (slug), hạng wiki, đoạn khớp. CHỈ ĐỌC.',
    inputSchema: { tu_khoa: z.string().min(1).max(100) } }, (a) => tt.timTriThuc(a))
  s.registerTool('doc_tai_lieu', { description: 'Đọc nguyên văn một tài liệu: slug (vd wiki/kien-thuc-nen/clo-du) hoặc mã/tên máy (vd CTS10). CHỈ ĐỌC.',
    inputSchema: { ma: z.string().min(1).max(100) } }, (a) => tt.docTaiLieu(a))
  s.registerTool('so_lieu_may', { description: 'Giá, bảo hành, lõi lọc của một máy, đọc live từ Masterdata (cùng nguồn chatbot API). Tên cột và giá trị nguyên văn. CHỈ ĐỌC.',
    inputSchema: { ten: z.string().min(1).max(60) } }, (a) => tt.soLieuMay(a))
}

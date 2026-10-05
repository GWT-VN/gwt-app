// Bắp đọc tri thức Masterdata DẠNG CHỮ, không dùng embedding (Bắp là phiên Claude, tự đọc hiểu được văn bản).
// Spec: GWT-ERP docs/superpowers/specs/2026-10-05-wiki-ban-chuan-tri-thuc-design.md §3D.
//   tim_tri_thuc(tu_khoa)  tìm trong knowledge_docs (wiki + bài kỹ thuật) + tài liệu sản phẩm, có/không dấu đều được
//   doc_tai_lieu(ma)       nguyên văn 1 tài liệu theo slug hoặc mã/tên máy
//   so_lieu_may(ten)       giá, bảo hành, lõi lọc đọc live từ view api.chatbot_* (cùng nguồn chatbot API)
// Quyền: role Postgres `bap_doc` (chỉ SELECT — rào ở DB, không ở prompt). Chuỗi kết nối BAP_DOC_URL nằm ở
// ~/Bots/.secrets/bap-doc.env: Bắp bị deny đọc thư mục đó, chỉ tiến trình MCP này đọc. Mọi câu SQL cố định,
// tham số truyền rời — chữ người hỏi không bao giờ ghép vào SQL.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const khongDau = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim()
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const TRAN = 8 // tối đa số tài liệu trả về mỗi lần tìm
const DOAN = 300 // độ dài đoạn trích quanh chỗ khớp

export function taoTriThuc({ truyVan }) {
  // Bài đã bị wiki thay (thay_boi khác null) không còn là nguồn — wiki là bản chuẩn.
  const docs = () => truyVan('select slug, title, hang, thay_boi, content_md from chatbot.knowledge_docs where thay_boi is null')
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
    const d = (await truyVan('select slug, title, hang, content_md from chatbot.knowledge_docs where slug = $1 and thay_boi is null', [s]))[0]
    if (d) return chu(`${d.slug}${d.hang ? ` (hạng ${d.hang})` : ''}\n\n${d.content_md}`)
    const ds = await maCua(s)
    if (!ds.length) return chu(`Không thấy tài liệu "${s.slice(0, 60)}".`)
    const sp = await truyVan('select internal_code, chatbot_doc_md from public.product_master where internal_code = any($1) and chatbot_doc_md is not null', [ds])
    return sp.length
      ? chu(sp.map((p) => `san-pham/${p.internal_code}\n\n${p.chatbot_doc_md}`).join('\n\n---\n\n'))
      : chu(`Mã ${ds.join(', ')} chưa có tài liệu.`)
  }

  async function soLieuMay({ ten }) {
    const ds = await maCua(ten)
    if (!ds.length) return chu(`Không nhận ra máy "${String(ten ?? '').slice(0, 40)}".`)
    const bang = [
      ['Giá', 'select * from api.chatbot_price where internal_code = any($1)'],
      ['Bảo hành', 'select * from api.chatbot_warranty where internal_code = any($1)'],
      ['Lõi lọc', 'select * from api.chatbot_machine_filter where internal_code = any($1)'],
    ]
    const phan = []
    for (const [tieuDe, sql] of bang) {
      const rows = await truyVan(sql, [ds])
      // Tên cột + giá trị NGUYÊN VĂN từ view: không đổi nhãn, không tính toán (tra cứu nội bộ, chống bịa).
      phan.push(`## ${tieuDe}\n` + (rows.length
        ? rows.map((r) => '- ' + Object.entries(r).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}: ${v}`).join(' · ')).join('\n')
        : '(view không có dòng)'))
    }
    return chu(`Mã: ${ds.join(', ')}\n\n${phan.join('\n\n')}`)
  }

  const boc = (f) => async (a) => {
    try { return await f(a) } catch (e) {
      return chu(`Lỗi đọc Masterdata: ${String(e?.message ?? e).replace(/postgres(ql)?:\/\/\S+/gi, '***').slice(0, 200)}. Đừng đoán — báo người hỏi thử lại sau.`, true)
    }
  }
  return { timTriThuc: boc(timTriThuc), docTaiLieu: boc(docTaiLieu), soLieuMay: boc(soLieuMay) }
}

// Kết nối thật, mở lười ở lệnh đầu tiên (Bắp khởi động không cần DB; thiếu file bí mật thì chỉ lệnh này báo lỗi).
export function truyVanThat() {
  let pool
  return async (sql, ts = []) => {
    if (!pool) {
      const env = readFileSync(join(homedir(), 'Bots', '.secrets', 'bap-doc.env'), 'utf8')
      const url = /^BAP_DOC_URL=(.+)$/m.exec(env)?.[1]?.trim()
      if (!url) throw new Error('thiếu BAP_DOC_URL trong ~/Bots/.secrets/bap-doc.env')
      const { default: pg } = await import('pg')
      pool = new pg.Pool({ connectionString: url, max: 2, statement_timeout: 10_000, connectionTimeoutMillis: 10_000, ssl: { rejectUnauthorized: false } })
    }
    return (await pool.query(sql, ts)).rows
  }
}

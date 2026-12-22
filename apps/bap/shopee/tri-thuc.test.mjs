// node --test shopee/tri-thuc.test.mjs : Bắp đọc tri thức Masterdata dạng chữ (DB giả, không mạng).
import test from 'node:test'
import assert from 'node:assert/strict'
import { taoTriThuc, khongDau } from './tri-thuc.mjs'

const DOCS = [
  { slug: 'wiki/kien-thuc-nen/clo-du', title: 'Clo dư', hang: 'A', thay_boi: null, content_md: '# Clo dư\n\nClo dư trong nước máy thường 0,3 mg/l.' },
  { slug: 'wiki/sales/quy-trinh', title: 'Quy trình bán', hang: 'C', thay_boi: null, content_md: 'Báo giá trong 24h.' },
  { slug: 'clo-du', title: 'Clo dư cũ', hang: null, thay_boi: 'wiki/kien-thuc-nen/clo-du', content_md: 'bản cũ clo dư' },
]
const SP = [{ internal_code: 'CTS10', name_en: 'CTS10', chatbot_doc_md: '# Máy CTS10\n\nNặng 15 kg.' }]
// alias_norm thật là cột sinh: upper(regexp_replace(alias,'[^A-Za-z0-9]','','g')) (baseline_01) — review I2.
const ALIAS = [{ alias_norm: 'CTS10', internal_code: 'CTS10' }, { alias_norm: 'MAYLOCCTS10', internal_code: 'CTS10' },
  { alias_norm: 'CTS20NB', internal_code: 'CTS20NB' }, { alias_norm: 'CTS20NW', internal_code: 'CTS20NW' }] // live: không có 'CTS20' trơn
// DB giả: lọc như SQL thật (thay_boi is null, slug = $1, alias_norm = $1) để test đúng hành vi, không chỉ đúng câu chữ.
function truyVanGia() {
  const goi = []
  const f = async (sql, ts = []) => {
    goi.push({ sql, ts })
    if (/from chatbot\.knowledge_docs/.test(sql)) {
      let ds = DOCS.filter((d) => !/thay_boi is null/.test(sql) || d.thay_boi == null)
      if (/slug = \$1/.test(sql)) ds = ds.filter((d) => d.slug === ts[0])
      return ds
    }
    if (/from public\.product_master/.test(sql)) return /any\(\$1\)/.test(sql) ? SP.filter((p) => ts[0].includes(p.internal_code)) : SP
    if (/from public\.product_code_alias/.test(sql)) return /like/.test(sql) ? ALIAS.filter((a) => a.alias_norm.startsWith(ts[0])) : ALIAS.filter((a) => a.alias_norm === ts[0] || a.internal_code.toUpperCase() === ts[0])
    if (/api\.chatbot_price/.test(sql)) return [{ internal_code: 'CTS10', product_name: 'Máy CTS10', gia_ban: 30950000, vat_pct: 8, kenh: 'NIEM_YET', hieu_luc_tu: '2026-07-29' }]
    if (/api\.chatbot_warranty/.test(sql)) return [{ internal_code: 'CTS10', product_name: 'Máy CTS10', full_years: 2, core_years: 5, core_scope: 'bơm và bo mạch điều khiển', warranty_text: '2 năm toàn máy' }]
    if (/api\.chatbot_machine_filter/.test(sql)) return [{ internal_code: 'CTS10', filter_code: 'LX-PCF', filter_name: 'Lõi PCF', chu_ky_raw: '12 tháng', thang_min: 12, thang_max: 12, source_model: 'CTS10', cach_khop: 'mã nội bộ' }]
    return []
  }
  return { f, goi }
}

test('khongDau: bỏ dấu, đ→d, chữ thường', () => assert.equal(khongDau('Clo Dư Đầu'), 'clo du dau'))

test('tim_tri_thuc: tìm không dấu, có hạng, bỏ bài đã bị wiki thay', async () => {
  const r = await taoTriThuc({ truyVan: truyVanGia().f }).timTriThuc({ tu_khoa: 'clo du' })
  const t = r.content[0].text
  assert.match(t, /wiki\/kien-thuc-nen\/clo-du/); assert.match(t, /hạng A/); assert.doesNotMatch(t, /bản cũ/)
})

test('tim_tri_thuc: không thấy → nói rõ, không bịa', async () => {
  const r = await taoTriThuc({ truyVan: truyVanGia().f }).timTriThuc({ tu_khoa: 'mã lỗi E3' })
  assert.match(r.content[0].text, /Không thấy/)
})

test('doc_tai_lieu: theo slug hoặc theo mã/alias máy, trả nguyên markdown', async () => {
  const t = taoTriThuc({ truyVan: truyVanGia().f })
  assert.match((await t.docTaiLieu({ ma: 'wiki/sales/quy-trinh' })).content[0].text, /Báo giá trong 24h/)
  assert.match((await t.docTaiLieu({ ma: 'CTS 10' })).content[0].text, /Nặng 15 kg/)
  assert.match((await t.docTaiLieu({ ma: 'máy lọc CTS-10' })).content[0].text, /Nặng 15 kg/)
  // [review I3] nguồn tim_tri_thuc trả cho tài liệu sản phẩm là 'san-pham/<MÃ>' — doc_tai_lieu phải nhận lại được
  assert.match((await t.docTaiLieu({ ma: 'san-pham/CTS10' })).content[0].text, /Nặng 15 kg/)
  assert.match((await t.docTaiLieu({ ma: 'clo-du' })).content[0].text, /Không thấy/) // bài đã bị thay
})

// Nhãn tiếng Việt cố định thay tên cột kỹ thuật (Dũng 2026-10-06: Bắp trả lời lộ 'gia_ban', 'vat_pct', 'NIEM_YET').
// Giá trị vẫn nguyên văn từ view — chỉ đổi nhãn và định dạng số, không tính toán.
test('so_lieu_may: nhãn tiếng Việt, số tiền định dạng, ẩn cột kỹ thuật', async () => {
  const t = (await taoTriThuc({ truyVan: truyVanGia().f }).soLieuMay({ ten: 'cts 10' })).content[0].text
  assert.match(t, /Giá bán: 30\.950\.000đ/); assert.match(t, /VAT: 8%/); assert.match(t, /Loại giá: niêm yết/); assert.match(t, /Hiệu lực từ: 29\/07\/2026/)
  assert.match(t, /Bảo hành toàn máy: 2 năm/); assert.match(t, /Bảo hành linh kiện chính: 5 năm \(bơm và bo mạch điều khiển\)/); assert.match(t, /Ghi chú bảo hành: 2 năm toàn máy/)
  assert.match(t, /Lõi PCF \(LX-PCF\): thay mỗi 12 tháng/)
  for (const ky of ['gia_ban', 'vat_pct', 'NIEM_YET', 'internal_code', 'cach_khop', 'thang_min', 'source_model', 'warranty_text', 'chu_ky_raw']) assert.doesNotMatch(t, new RegExp(ky))
})

test('chỉ câu SELECT, tham số truyền rời (không ghép chuỗi người hỏi vào SQL)', async () => {
  const g = truyVanGia()
  const t = taoTriThuc({ truyVan: g.f })
  await t.soLieuMay({ ten: "x'; drop table y; --" }); await t.docTaiLieu({ ma: "x'--" }); await t.timTriThuc({ tu_khoa: "x'; drop" })
  for (const c of g.goi) { assert.match(c.sql.trim(), /^select /i); assert.doesNotMatch(c.sql, /drop table|x'/) }
})

test('lỗi DB → isError, không lộ chuỗi kết nối', async () => {
  const t = taoTriThuc({ truyVan: async () => { throw new Error('connect fail postgresql://bap_doc.x:SECRETPW@host:6543/postgres') } })
  const r = await t.timTriThuc({ tu_khoa: 'clo' })
  assert.equal(r.isError, true); assert.doesNotMatch(r.content[0].text, /SECRETPW/)
})

// Như maCuaTen của chatbot ERP: không có alias trùng khít thì khớp TIỀN TỐ (live có CTS10NB/CTS10NW, không có CTS10 trơn).
test('so_lieu_may: không có alias trùng khít → khớp tiền tố ra các biến thể', async () => {
  const t = (await taoTriThuc({ truyVan: truyVanGia().f }).soLieuMay({ ten: 'CTS 20' })).content[0].text
  assert.match(t, /Mã: CTS20NB, CTS20NW/)
})

// Chạy thật 2026-10-06: pg trả cột date thành đối tượng Date → hiện "Wed Jul 29 2026 …" thay vì 29/07/2026.
test('so_lieu_may: ngày hiệu lực là Date (như pg trả) vẫn ra dd/mm/yyyy giờ VN', async () => {
  const gia = [{ internal_code: 'X1', product_name: 'Máy X1', gia_ban: 1000, hieu_luc_tu: new Date('2026-07-28T17:00:00.000Z') }]
  const f = async (sql, ts) => (/product_code_alias/.test(sql) ? [{ alias_norm: 'X1', internal_code: 'X1' }] : /chatbot_price/.test(sql) ? gia : [])
  const t = (await taoTriThuc({ truyVan: f }).soLieuMay({ ten: 'X1' })).content[0].text
  assert.match(t, /Hiệu lực từ: 29\/07\/2026/); assert.doesNotMatch(t, /GMT/)
})

// [review M13] kết nối Masterdata phải KIỂM chứng chỉ khi có CA của Supabase; chưa có file CA thì chạy nhưng cảnh báo.
test('cauHinhSsl: có file CA → xác minh chứng chỉ; không có → không xác minh + cảnh báo', async () => {
  const { cauHinhSsl } = await import('./tri-thuc.mjs')
  const co = cauHinhSsl(() => '-----BEGIN CERTIFICATE-----\nX\n-----END CERTIFICATE-----')
  assert.equal(co.ssl.rejectUnauthorized, true); assert.match(co.ssl.ca, /BEGIN CERTIFICATE/); assert.equal(co.canhBao, null)
  const khong = cauHinhSsl(() => { const e = new Error('ENOENT'); e.code = 'ENOENT'; throw e })
  assert.equal(khong.ssl.rejectUnauthorized, false); assert.match(khong.canhBao, /supabase-ca\.crt/)
})

test('coWiki = false (người hỏi trợ lý ERP thiếu wiki_reader): tìm bỏ bài wiki/*, đọc wiki/* bị từ chối kể cả hoa/thường và khoảng trắng; tài liệu sản phẩm vẫn đọc được', async () => {
  const t = taoTriThuc({ truyVan: truyVanGia().f, coWiki: false })
  const tim = (await t.timTriThuc({ tu_khoa: 'clo du' })).content[0].text
  assert.ok(!tim.includes('wiki/'), tim)
  for (const ma of ['wiki/kien-thuc-nen/clo-du', 'WIKI/kien-thuc-nen/clo-du', '  Wiki/sales/quy-trinh ']) {
    const doc = (await t.docTaiLieu({ ma })).content[0].text
    assert.match(doc, /chưa có quyền đọc bài Wiki/, ma)
    assert.ok(!doc.includes('0,3 mg/l') && !doc.includes('Báo giá'), ma)
  }
  assert.match((await t.docTaiLieu({ ma: 'CTS10' })).content[0].text, /Nặng 15 kg/)
})

test('mặc định (Bắp trên Discord): vẫn tìm và đọc được bài wiki như cũ', async () => {
  const t = taoTriThuc({ truyVan: truyVanGia().f })
  assert.match((await t.docTaiLieu({ ma: 'wiki/kien-thuc-nen/clo-du' })).content[0].text, /0,3 mg\/l/)
  assert.match((await t.timTriThuc({ tu_khoa: 'clo du' })).content[0].text, /wiki\/kien-thuc-nen\/clo-du/)
})

// 22/12/2026: bài CTS20 đã duyệt vào kho nhưng Bắp đọc theo mã máy vẫn báo "chưa có dữ liệu" tốc độ ra vòi.
test('doc_tai_lieu theo mã máy: kèm bài nạp của đúng máy, đổi tên bán ra mã nội bộ', async () => {
  const nap = (slug, may, md) => ({ slug, title: slug, hang: null, thay_boi: null, content_md: `> Nạp bởi A · duyệt bởi B\n\nMã máy: ${may}\n\n${md}` })
  const bai = [nap('nap/voi', 'CTS20', 'ra vòi 1,5'), nap('nap/hai-may', '**CTD50 (CTD50NG)**, CTS20NG', 'hai máy'), nap('nap/khac', 'CTS10', 'máy khác'),
    nap('nap/chung', 'tất cả', 'bài chung'), nap('wiki/x', 'CTS20', 'bài wiki'), nap('nap/ush', 'USH10', 'riêng ush'),
    nap('nap/wh', 'WH15A', 'bản thường'), nap('nap/eco', 'WH15A ECO', 'bản tiết kiệm')]
  const TEN = [['CTS20', 'CTS20NG'], ['CTS10NB', 'CTS10NB'], ['USH10', 'GTUN-8600HP-G'], ['WH15A', 'WH15A'], ['WH15AECO', 'WH15AECO']]
  const truyVan = async (sql, ts = []) => /knowledge_docs/.test(sql) ? (/slug = \$1/.test(sql) ? bai.filter((b) => b.slug === ts[0]) : bai)
    : /product_code_alias/.test(sql) ? TEN.filter(([a, m]) => (/like/.test(sql) ? a.startsWith(ts[0]) : a === ts[0] || m === ts[0])).map(([a, m]) => ({ alias_norm: a, internal_code: m }))
    : ts[0].map((m) => ({ internal_code: m, chatbot_doc_md: 'Tốc độ lọc: 0.26 L/phút' }))
  const doc = async (ma) => (await taoTriThuc({ truyVan }).docTaiLieu({ ma })).content[0].text
  for (const ma of ['CTS20', 'san-pham/CTS20NG']) {
    const t = await doc(ma)
    assert.match(t, /nap\/voi[\s\S]*ra vòi 1,5[\s\S]*hai máy[\s\S]*san-pham\/CTS20NG[\s\S]*0\.26/)
    assert.doesNotMatch(t, /máy khác|bài chung|bài wiki|riêng ush/)
  }
  assert.match(await doc('USH10'), /riêng ush[\s\S]*san-pham\/GTUN-8600HP-G/)
  const thuong = await doc('WH15A'), eco = await doc('WH15A ECO')
  assert.ok(thuong.includes('bản thường') && !thuong.includes('bản tiết kiệm'))
  assert.ok(eco.includes('bản tiết kiệm') && !eco.includes('bản thường'))
})

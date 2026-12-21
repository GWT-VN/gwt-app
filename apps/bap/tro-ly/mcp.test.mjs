// node --test tro-ly/mcp.test.mjs : MCP chỉ đọc của trợ lý ERP — danh sách lệnh, quyền tài chính theo env, file ra đúng thư mục.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServerTroLy, KHONG_QUYEN_SHOPEE } from './mcp.mjs'

const s = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d, 5) / 1000)
const DON = [{ order_sn: 'A1', create_time: s(2026, 7, 3), order_status: 'COMPLETED', total_amount: 6000000,
  item_list: [{ item_id: 1, model_id: 0, item_name: 'Máy lọc', item_sku: 'CTS10NW', model_quantity_purchased: 1, model_discounted_price: 6000000 }] }]
const khach = {
  listOrderSns: async () => ['A1'], chiTietDon: async () => DON, orderDetails: async () => DON, donGanDay: async () => DON,
  escrowLo: async () => [{ order_sn: 'A1', order_income: { order_discounted_price: 6000000, escrow_amount: 5400000 } }],
  danhSachSanPham: async () => [], sanPham: async () => null,
}
const triThuc = { timTriThuc: async () => ({ content: [{ type: 'text', text: 'tri thức' }] }),
  docTaiLieu: async () => ({ content: [{ type: 'text', text: 'tài liệu' }] }), soLieuMay: async () => ({ content: [{ type: 'text', text: 'số liệu' }] }) }
const KHO = () => ({ doc: () => ({}), ghi: () => {} }) // không đụng bộ đệm thật shopee/.bao-cao.json
async function noi(o) {
  const [a, b] = InMemoryTransport.createLinkedPair()
  await taoServerTroLy({ khach, triThuc, docKhuyenMai: () => 'Bảng khuyến mại', kho: KHO(), shopee: true, ...o }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b); return c
}
const goi = async (c, name, args = {}) => (await c.callTool({ name, arguments: args })).content[0].text
const taoKhachCoGhiDau = () => {
  const escrowLoCalls = []
  const k = {
    ...khach,
    escrowLo: async (...args) => { escrowLoCalls.push(args); return await khach.escrowLo(...args) }
  }
  return [k, escrowLoCalls]
}
const goiVaDocLoi = async (c, name, args = {}) => {
  const r = await c.callTool({ name, arguments: args })
  return { text: r.content[0].text, isError: r.isError || false }
}

test('chỉ lệnh ĐỌC — không có lệnh sửa shop / chuẩn bị đơn / in phiếu / làm mới khuyến mại', async () => {
  const c = await noi({ taiChinh: false, ra: mkdtempSync(join(tmpdir(), 'ra-')) })
  assert.deepEqual((await c.listTools()).tools.map((t) => t.name).sort(), ['bao_cao_ban_hang', 'doc_khuyen_mai', 'doc_tai_lieu', 'don_can_xu_ly',
    'so_lieu_may', 'tim_san_pham', 'tim_tri_thuc', 'tra_don', 'xem_giam_gia', 'xuat_don_hang'])
})
test('báo cáo: không có quyền tài chính → không lộ thực nhận; có quyền → có', async () => {
  const ra = mkdtempSync(join(tmpdir(), 'ra-'))
  assert.ok(!/Thực nhận/.test(await goi(await noi({ taiChinh: false, ra }), 'bao_cao_ban_hang', { tu_thang: '07/2026', den_thang: '07/2026' })))
  assert.match(await goi(await noi({ taiChinh: true, ra }), 'bao_cao_ban_hang', { tu_thang: '07/2026', den_thang: '07/2026' }), /Thực nhận/)
})
test('xuất Excel: file .xlsx nằm trong thư mục RA của lần chạy; không quyền → không cột tiền; không bảo gửi Discord', async () => {
  const ra = mkdtempSync(join(tmpdir(), 'ra-'))
  const t = await goi(await noi({ taiChinh: false, ra }), 'xuat_don_hang', { tu_thang: '07/2026', den_thang: '07/2026' })
  assert.ok(readdirSync(ra).some((f) => /^don-hang-2026-07-2026-07-[0-9a-f]{4}\.xlsx$/.test(f)), readdirSync(ra).join(','))
  assert.match(t, /KHÔNG có cột tiền/); assert.match(t, /Tải về/); assert.ok(!/reply|chat_id|Discord|\/xuat\//i.test(t), t)
})
// DB giả tối thiểu cho taoTriThuc THẬT (không mock triThuc) — 1 bài wiki + 1 bài thường; lọc slug như SQL thật.
const DOCS_GIA = [{ slug: 'wiki/kien-thuc-nen/clo-du', title: 'Clo dư', hang: 'A', thay_boi: null, content_md: 'clo du wiki' },
  { slug: 'ky-thuat/loi-loc', title: 'Lõi lọc', hang: null, thay_boi: null, content_md: 'clo du ky thuat' }]
const truyVanGia = async (sql, ts = []) =>
  /from chatbot\.knowledge_docs/.test(sql) ? DOCS_GIA.filter((d) => !/slug = \$1/.test(sql) || d.slug === ts[0]) : []
test('env TRO_LY_WIKI → triThuc mặc định (THẬT): chưa đặt → không đọc/không tìm thấy bài wiki; "1" → được', async () => {
  const cu = process.env.TRO_LY_WIKI
  try {
    delete process.env.TRO_LY_WIKI
    const cam = await noi({ triThuc: undefined, truyVan: truyVanGia })
    assert.match(await goi(cam, 'doc_tai_lieu', { ma: 'wiki/kien-thuc-nen/clo-du' }), /chưa có quyền đọc bài Wiki/)
    const t = await goi(cam, 'tim_tri_thuc', { tu_khoa: 'clo du' })
    assert.match(t, /ky-thuat\/loi-loc/); assert.doesNotMatch(t, /wiki\//)
    process.env.TRO_LY_WIKI = '1'
    const duoc = await noi({ triThuc: undefined, truyVan: truyVanGia })
    assert.match(await goi(duoc, 'doc_tai_lieu', { ma: 'wiki/kien-thuc-nen/clo-du' }), /clo du wiki/)
  } finally {
    if (cu === undefined) delete process.env.TRO_LY_WIKI; else process.env.TRO_LY_WIKI = cu
  }
})
test('khuyến mại + tri thức đi qua đúng nguồn', async () => {
  const c = await noi({ taiChinh: false, ra: mkdtempSync(join(tmpdir(), 'ra-')) })
  assert.equal(await goi(c, 'doc_khuyen_mai'), 'Bảng khuyến mại')
  assert.equal(await goi(c, 'tim_tri_thuc', { tu_khoa: 'CTD50' }), 'tri thức')
})
test('xuat_don_hang: TRO_LY_RA rỗng → từ chối xuất (không ghi tmp chung)', async () => {
  const c = await noi({ taiChinh: false, ra: '' })
  const r = await goiVaDocLoi(c, 'xuat_don_hang', { tu_thang: '07/2026', den_thang: '07/2026' })
  assert.equal(r.isError, true)
  assert.match(r.text, /thư mục xuất/)
})
test('TRO_LY_TAI_CHINH: unset, "0", "true" → không Thực nhận + escrowLo không gọi', async () => {
  for (const val of [undefined, '0', 'true']) {
    const oldVal = process.env.TRO_LY_TAI_CHINH
    try {
      if (val === undefined) delete process.env.TRO_LY_TAI_CHINH
      else process.env.TRO_LY_TAI_CHINH = val

      const [kCoGhi, ghi] = taoKhachCoGhiDau()
      const c = await noi({ khach: kCoGhi, kho: KHO() })
      const t = await goi(c, 'bao_cao_ban_hang', { tu_thang: '07/2026', den_thang: '07/2026' })
      assert.ok(!/Thực nhận/.test(t), `với TRO_LY_TAI_CHINH=${val}`)
      assert.equal(ghi.length, 0, `escrowLo không gọi với TRO_LY_TAI_CHINH=${val}`)
    } finally {
      if (oldVal === undefined) delete process.env.TRO_LY_TAI_CHINH
      else process.env.TRO_LY_TAI_CHINH = oldVal
    }
  }
})
test('TRO_LY_TAI_CHINH = "1" → có Thực nhận + escrowLo gọi', async () => {
  const oldVal = process.env.TRO_LY_TAI_CHINH
  try {
    process.env.TRO_LY_TAI_CHINH = '1'
    const [kCoGhi, ghi] = taoKhachCoGhiDau()
    const c = await noi({ khach: kCoGhi, kho: KHO() })
    const t = await goi(c, 'bao_cao_ban_hang', { tu_thang: '07/2026', den_thang: '07/2026' })
    assert.match(t, /Thực nhận/)
    assert.ok(ghi.length > 0, 'escrowLo được gọi')
  } finally {
    if (oldVal === undefined) delete process.env.TRO_LY_TAI_CHINH
    else process.env.TRO_LY_TAI_CHINH = oldVal
  }
})
test('TRO_LY_RA: env set → file .xlsx vào thư mục đó', async () => {
  const ra = mkdtempSync(join(tmpdir(), 'ra-'))
  const oldVal = process.env.TRO_LY_RA
  try {
    process.env.TRO_LY_RA = ra
    const c = await noi({ kho: KHO() })
    const t = await goi(c, 'xuat_don_hang', { tu_thang: '07/2026', den_thang: '07/2026' })
    assert.match(t, /đã tạo xong/)
    const files = readdirSync(ra)
    assert.ok(files.some((f) => /^don-hang-2026-07-2026-07-[0-9a-f]{4}\.xlsx$/.test(f)), `file nằm trong ${ra}: ${files.join(',')}`)
  } finally {
    if (oldVal === undefined) delete process.env.TRO_LY_RA
    else process.env.TRO_LY_RA = oldVal
  }
})

test('thiếu quyền Shopee (người hỏi không có work_user): 4 lệnh đơn/báo cáo trả câu từ chối, KHÔNG gọi API; giá/giảm giá đang bán vẫn mở', async () => {
  const goiApi = []
  const k = Object.fromEntries(Object.entries(khach).map(([ten, fn]) => [ten, async (...a) => { goiApi.push(ten); return fn(...a) }]))
  const c = await noi({ khach: k, shopee: false })
  const thang = { tu_thang: '07/2026', den_thang: '07/2026' }
  for (const [ten, args] of [['tra_don', { order_sn: 'A1' }], ['don_can_xu_ly', {}], ['bao_cao_ban_hang', thang], ['xuat_don_hang', thang]]) {
    assert.equal(await goi(c, ten, args), KHONG_QUYEN_SHOPEE, ten)
  }
  assert.deepEqual(goiApi, [])
  await goi(c, 'tim_san_pham', { tu_khoa: 'CTS10' })
  assert.ok(goiApi.length > 0, 'tim_san_pham vẫn đọc Shopee')
})

test('TRO_LY_SHOPEE: unset / "0" / "true" → không có quyền; "1" → tra_don chạy như cũ', async () => {
  const cu = process.env.TRO_LY_SHOPEE
  try {
    for (const val of [undefined, '0', 'true']) {
      if (val === undefined) delete process.env.TRO_LY_SHOPEE; else process.env.TRO_LY_SHOPEE = val
      assert.equal(await goi(await noi({ shopee: undefined }), 'tra_don', { order_sn: 'A1' }), KHONG_QUYEN_SHOPEE, `TRO_LY_SHOPEE=${val}`)
    }
    process.env.TRO_LY_SHOPEE = '1'
    assert.notEqual(await goi(await noi({ shopee: undefined }), 'tra_don', { order_sn: 'A1' }), KHONG_QUYEN_SHOPEE)
  } finally {
    if (cu === undefined) delete process.env.TRO_LY_SHOPEE; else process.env.TRO_LY_SHOPEE = cu
  }
})

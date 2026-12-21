// node --test admin/so-quy/tu-app.test.mjs — job soquy-app: khoản chị Hiền nhập trên Portal (cashbook.requests) → sổ.
// Mọi I/O giả (sb, Drive, commit, mirror) — không đụng Google/Supabase/Discord.
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const booksThat = await import('../bo-may/xet-duyet-chi-phi/books.mjs')
const { CHANS } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')
const { buildEntry, runOnce } = await import('./tu-app.mjs')

const PERSONS = CHANS._persons
const HIEN = PERSONS['1481522492966305882']
const REQ = {
  id: 'r1', fund: 'hien', book: 'tam_ung', kind: 'chi', entry_date: '2026-12-09', amount: 150000, description: 'Mua mực in',
  has_invoice: 'Có', note: 'giao gấp', image_paths: ['u1/r1/1.webp', 'u1/r1/2.pdf'], status: 'dang_ghi', attempts: 1,
  force_duplicate: false, claimed_at: '2026-12-10T03:00:00.123456+00:00',
}
const KHOP = { status: 'dang_ghi', claimed_at: REQ.claimed_at }
const LINK = 'https://drive.google.com/drive/folders/F1'

test('buildEntry: chi tạm ứng HĐ Có → Sổ tạm ứng, cột E Có, I Chưa, D tên chị Hiền đúng chuỗi kênh, M nối "Nhập trên app"', () => {
  const e = buildEntry(REQ, { books: booksThat, persons: PERSONS })
  assert.equal(e.book, 'hien'); assert.equal(e.quy, 'tamung'); assert.equal(e.loai, 'chi')
  assert.equal(e.tab, 'Sổ tạm ứng')
  assert.equal(e.row[1], '09/12/2026'); assert.equal(e.row[2], 'Mua mực in')
  assert.equal(e.row[3], HIEN)
  assert.equal(e.row[4], 'Có'); assert.equal(e.row[6], 150000); assert.equal(e.row[8], 'Chưa')
  assert.equal(e.row[12], 'giao gấp; Nhập trên app')
  assert.ok(e.row[12].endsWith('Nhập trên app'))
  assert.deepEqual(e.p, { amount: 150000, ngay: '09/12/2026', noiDung: 'Mua mực in', hoaDon: 'Có', ghiChu: 'giao gấp; Nhập trên app' })
})

test('buildEntry: thu tiền mặt → Sổ tiền mặt, cột E "—", Thu = số tiền, Chi trống; không ghi chú → chỉ "Nhập trên app"', () => {
  const e = buildEntry({ ...REQ, book: 'tien_mat', kind: 'thu', has_invoice: null, note: null }, { books: booksThat, persons: PERSONS })
  assert.equal(e.tab, 'Sổ tiền mặt'); assert.equal(e.quy, 'tienmat'); assert.equal(e.loai, 'thu')
  assert.equal(e.row[4], '—'); assert.equal(e.row[5], 150000); assert.equal(e.row[6], ''); assert.equal(e.row[8], '—')
  assert.equal(e.row[12], 'Nhập trên app')
})

test('buildEntry: link → cột K Link chứng từ', () => {
  assert.equal(buildEntry(REQ, { link: LINK }).row[10], LINK)
})

// Phụ thuộc giả: ghi lại mọi lần gọi theo thứ tự.
function gia({ reqs = [REQ], xemTruoc = [], seen = new Set(), dongSo = [], docHong = false, archive = async () => LINK } = {}) {
  const goi = [], logs = []
  const sb = {
    claimRequests: async (n) => { goi.push(['claim', n]); return reqs },
    listByStatus: async (s) => { goi.push(['list', s]); return xemTruoc },
    updateRequest: async (id, patch, khop) => { goi.push(['update', id, patch, khop]); return 1 },
    downloadFile: async (p) => { goi.push(['download', p]); return { buffer: Buffer.from(p), mime: 'x', name: p.split('/').pop() } },
    removeFiles: async (ps) => { goi.push(['remove', ps]) },
  }
  const books = { ...booksThat, commit: async (a) => { goi.push(['commit', a]) } }
  const drive = { getDrive: () => 'DRIVE', archiveTransaction: async (...a) => { goi.push(['archive', ...a]); return archive() } }
  const deps = {
    sb, books, drive, mirror: async () => { goi.push(['mirror']) },
    readBook: async (sheetId, tabs) => { goi.push(['readBook', sheetId, tabs]); if (docHong) throw new Error('Sheets 503 sheet 1voWwLTu0rRnCrbbgUikf_kX48ic1f053oijrKEMbJpk'); return dongSo },
    loadProcessed: async () => seen, now: () => new Date('2026-12-10T04:00:00Z'), log: (s) => logs.push(s),
  }
  const ten = () => goi.map((x) => x[0])
  const updates = () => goi.filter((x) => x[0] === 'update')
  return { goi, logs, deps, ten, updates }
}

test('nháp: dựng preview → xem_truoc (có điều kiện dang_ghi + claimed_at), KHÔNG tải ảnh / Drive / commit / mirror / xoá ảnh', async () => {
  const g = gia()
  const r = await runOnce({ ...g.deps, cheDo: 'nhap' })
  assert.deepEqual(r, { done: 0, failed: 0, previewed: 1 })
  for (const k of ['archive', 'commit', 'mirror', 'remove', 'download', 'list']) assert.ok(!g.ten().includes(k), k)
  const [[, id, patch, khop]] = g.updates()
  assert.equal(id, 'r1'); assert.deepEqual(khop, KHOP)
  assert.equal(patch.status, 'xem_truoc')
  assert.deepEqual(patch.preview, { tab: 'Sổ tạm ứng', loai: 'chi', amount: 150000, ngay: '09/12/2026', dienGiai: 'Mua mực in', hoaDon: 'Có', nguoi: HIEN,
    folder: '02. Sổ tạm ứng/2026.12/02. Chi/NN. Mua mực in' })
  assert.deepEqual(g.logs, [])
})

test('thật: tải tệp → archive → commit(app-<id>) từng khoản → mirror MỘT lần → RỒI MỚI da_ghi + voucher_url → xoá ảnh', async () => {
  const r2 = { ...REQ, id: 'r2', description: 'Ship hàng', amount: 30000, claimed_at: 'c2' }
  const g = gia({ reqs: [REQ, r2] })
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.deepEqual(r, { done: 2, failed: 0, previewed: 0 })
  const viec = g.ten().filter((k) => k !== 'download' && k !== 'readBook')
  // Portal thấy da_ghi là tải lại bảng sổ → bảng phải có dòng trước (mirror trước da_ghi).
  assert.deepEqual(viec, ['list', 'claim', 'archive', 'commit', 'archive', 'commit', 'mirror', 'update', 'remove', 'update', 'remove'])
  const [, driveApi, root, o] = g.goi.find((x) => x[0] === 'archive')
  assert.equal(driveApi, 'DRIVE'); assert.equal(root, CHANS._books.hien.folderId)
  assert.equal(o.quy, 'tamung'); assert.equal(o.loai, 'chi'); assert.equal(o.dmy, '09/12/2026'); assert.equal(o.msgId, 'app-r1'); assert.equal(o.desc, 'Mua mực in')
  assert.deepEqual(o.buffers.map((b) => b.name), ['1.webp', '2.pdf'], 'PDF đi thẳng, giữ đuôi')
  const c = g.goi.find((x) => x[0] === 'commit')[1]
  assert.equal(c.sheetId, CHANS._books.hien.sheetId); assert.equal(c.tab, 'Sổ tạm ứng'); assert.deepEqual(c.msgIds, ['app-r1'])
  assert.equal(c.rows.length, 1); assert.equal(c.rows[0][10], LINK); assert.equal(c.rows[0][3], HIEN)
  const [[, id, patch, khop]] = g.updates()
  assert.equal(id, 'r1'); assert.deepEqual(khop, KHOP)
  assert.deepEqual(patch, { status: 'da_ghi', voucher_url: LINK, processed_at: '2026-12-10T04:00:00.000Z', error: null })
  assert.deepEqual(g.goi.find((x) => x[0] === 'remove')[1], REQ.image_paths)
  assert.equal(g.goi.filter((x) => x[0] === 'readBook').length, 1, 'đọc sổ một lần mỗi lượt')
})

test('_state đã có app-<id> (lượt trước chết sau commit) → không Drive/commit, chỉ da_ghi', async () => {
  const g = gia({ seen: new Set(['app-r1']) })
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.done, 1)
  assert.ok(!g.ten().includes('archive')); assert.ok(!g.ten().includes('commit'))
  assert.deepEqual(g.ten(), ['list', 'claim', 'mirror', 'update', 'remove'], 'sổ có dòng nhưng bảng có thể chưa → mirror trước da_ghi')
  const [[, , patch, khop]] = g.updates()
  assert.equal(patch.status, 'da_ghi'); assert.equal(patch.processed_at, '2026-12-10T04:00:00.000Z'); assert.deepEqual(khop, KHOP)
})

test('mirror ném → vẫn da_ghi (Sheet là sự thật) + xoá tệp; ✗ mirror trong log, ID dài bị che', async () => {
  const g = gia()
  g.deps.mirror = async () => { g.goi.push(['mirror']); throw new Error('mirror 500 sheet 1voWwLTu0rRnCrbbgUikf_kX48ic1f053oijrKEMbJpk') }
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.deepEqual(r, { done: 1, failed: 0, previewed: 0 })
  assert.deepEqual(g.ten().filter((k) => !['download', 'readBook'].includes(k)), ['list', 'claim', 'archive', 'commit', 'mirror', 'update', 'remove'])
  assert.equal(g.updates()[0][2].status, 'da_ghi')
  assert.equal(g.logs.length, 1); assert.match(g.logs[0], /✗ mirror lỗi/); assert.ok(!g.logs[0].includes('1voWwLTu0rRnCrbbgUikf'), g.logs[0])
})

test('đọc sổ hỏng → loi "Không đọc được sổ…", không Drive/commit; ✗ trong log, ID dài bị che', async () => {
  for (const cheDo of ['nhap', 'that']) {
    const g = gia({ docHong: true })
    const r = await runOnce({ ...g.deps, cheDo })
    assert.equal(r.failed, 1)
    assert.ok(!g.ten().includes('archive')); assert.ok(!g.ten().includes('commit'))
    const [[, , patch, khop]] = g.updates()
    assert.equal(patch.status, 'loi'); assert.equal(patch.error, 'Không đọc được sổ để kiểm trùng — thử lại sau'); assert.deepEqual(khop, KHOP)
    assert.equal(g.logs.length, 1); assert.match(g.logs[0], /✗/)
    assert.ok(!g.logs[0].includes('1voWwLTu0rRnCrbbgUikf'), g.logs[0])
  }
})

test('trùng dòng sổ (cùng ngày/người/tiền/diễn giải) → loi "nghi trùng…"; cùng dữ liệu + force_duplicate → ghi', async () => {
  const dongSo = [{ tab: 'Sổ tạm ứng', ngay: '09/12/2026', dienGiai: 'mua muc in', nguoi: HIEN, thu: 0, chi: 150000 }]
  let g = gia({ dongSo })
  let r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.failed, 1); assert.ok(!g.ten().includes('archive'))
  const patch = g.updates()[0][2]
  assert.equal(patch.status, 'loi'); assert.ok(patch.error.startsWith('nghi trùng'), patch.error)
  assert.equal(g.logs.length, 1); assert.doesNotMatch(g.logs[0], /✗/, 'nghi trùng = nghiệp vụ, không DM')

  g = gia({ dongSo, reqs: [{ ...REQ, force_duplicate: true }] })
  r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.done, 1); assert.ok(g.ten().includes('commit'))
})

test('hai yêu cầu y hệt trong CÙNG lượt → cái sau nghi trùng (dòng vừa ghi nối vào dòng sổ)', async () => {
  const g = gia({ reqs: [REQ, { ...REQ, id: 'r2' }] })
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.deepEqual(r, { done: 1, failed: 1, previewed: 0 })
  assert.ok(g.updates().find((x) => x[1] === 'r2')[2].error.startsWith('nghi trùng'))
})

test('Drive ném / trả "" → loi "Lưu Drive lỗi…", không commit, không xoá ảnh, không mirror', async () => {
  for (const archive of [async () => { throw new Error('Drive 500') }, async () => '']) {
    const g = gia({ archive })
    const r = await runOnce({ ...g.deps, cheDo: 'that' })
    assert.equal(r.failed, 1)
    for (const k of ['commit', 'remove', 'mirror']) assert.ok(!g.ten().includes(k), k)
    const patch = g.updates()[0][2]
    assert.equal(patch.status, 'loi'); assert.equal(patch.error, 'Lưu Drive lỗi — chưa ghi sổ, ảnh vẫn giữ')
  }
})

test('tải tệp từ bucket hỏng → loi, không Drive/commit', async () => {
  const g = gia()
  g.deps.sb.downloadFile = async () => { throw new Error('downloadFile 404: not found') }
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.failed, 1); assert.ok(!g.ten().includes('archive'))
  assert.match(g.updates()[0][2].error, /^Không tải được tệp chứng từ/)
})

test('xoá ảnh hỏng chỉ ghi log (không ✗), khoản vẫn da_ghi', async () => {
  const g = gia()
  g.deps.sb.removeFiles = async () => { throw new Error('storage 500') }
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.done, 1); assert.equal(g.updates()[0][2].status, 'da_ghi')
  assert.equal(g.logs.length, 1); assert.doesNotMatch(g.logs[0], /✗/)
})

test('thật: dòng xem_truoc có sẵn → huy (điều kiện status=xem_truoc), trước khi nhận yêu cầu', async () => {
  const g = gia({ reqs: [], xemTruoc: [{ id: 'x1', status: 'xem_truoc' }, { id: 'x2', status: 'xem_truoc' }] })
  await runOnce({ ...g.deps, cheDo: 'that' })
  assert.deepEqual(g.ten(), ['list', 'update', 'update', 'claim'])
  assert.deepEqual(g.updates().map((x) => [x[1], x[2], x[3]]), [['x1', { status: 'huy' }, { status: 'xem_truoc' }], ['x2', { status: 'huy' }, { status: 'xem_truoc' }]])
  const n = gia({ xemTruoc: [{ id: 'x1' }] })
  await runOnce({ ...n.deps, cheDo: 'nhap' })
  assert.ok(!n.ten().includes('list'), 'nháp không huỷ xem_truoc')
})

test('da_ghi báo hỏng sau commit → KHÔNG thành loi (để dang_ghi, lượt sau thấy _state), giữ tệp', async () => {
  const g = gia()
  g.deps.sb.updateRequest = async (id, patch) => { g.goi.push(['update', id, patch]); throw new Error('PostgREST 503') }
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.done, 1); assert.equal(r.failed, 0)
  assert.deepEqual(g.updates().map((x) => x[2].status), ['da_ghi'])
  assert.ok(!g.ten().includes('remove')); assert.ok(g.ten().includes('mirror'))
  assert.equal(g.logs.length, 1); assert.match(g.logs[0], /✗ .*đã ghi sổ/)
})

test('_state đã có app-<id> mà attempts > 3 → vẫn da_ghi (sổ là sự thật), xoá tệp', async () => {
  const g = gia({ seen: new Set(['app-r1']), reqs: [{ ...REQ, attempts: 5 }] })
  assert.equal((await runOnce({ ...g.deps, cheDo: 'that' })).done, 1)
  assert.equal(g.updates()[0][2].status, 'da_ghi'); assert.deepEqual(g.goi.find((x) => x[0] === 'remove')[1], REQ.image_paths)
})

test('da_ghi khớp 0 dòng (lượt cũ, đã bị nhận lại) → ✗, KHÔNG xoá tệp, không tính done', async () => {
  const g = gia()
  g.deps.sb.updateRequest = async (id, patch, khop) => { g.goi.push(['update', id, patch, khop]); return 0 }
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.done, 0); assert.equal(r.failed, 1)
  assert.ok(g.ten().includes('commit')); assert.ok(!g.ten().includes('remove'))
  assert.deepEqual(g.updates().map((x) => x[2].status), ['da_ghi'], 'không đè loi lên dòng của lượt khác')
  assert.equal(g.logs.length, 1); assert.match(g.logs[0], /✗ .*0 dòng/)
})

test('commit ném → loi "Ghi sổ lỗi — có thể đã vào sổ một phần…" + chi tiết đã che', async () => {
  const g = gia()
  g.deps.books.commit = async () => { throw new Error('Sheets 500 sheet 1voWwLTu0rRnCrbbgUikf_kX48ic1f053oijrKEMbJpk') }
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.failed, 1); assert.ok(!g.ten().includes('remove'))
  const err = g.updates()[0][2].error
  assert.ok(err.startsWith('Ghi sổ lỗi — có thể đã vào sổ một phần, kiểm sổ trước khi bấm Vẫn ghi'), err)
  assert.match(err, /Sheets 500/); assert.ok(!err.includes('1voWwLTu0rRnCrbbgUikf'), err)
})

test('loadProcessed ném → loi "Không đọc được sổ để kiểm trùng — thử lại sau"', async () => {
  const g = gia()
  g.deps.loadProcessed = async () => { throw new Error('Sheets 503') }
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.failed, 1); assert.ok(!g.ten().includes('archive'))
  assert.equal(g.updates()[0][2].error, 'Không đọc được sổ để kiểm trùng — thử lại sau'); assert.match(g.logs[0], /✗ .*Sheets 503/)
})

test('yêu cầu đã nhận > 3 lần (attempts > 3) → loi, không đọc sổ / Drive / commit', async () => {
  const g = gia({ reqs: [{ ...REQ, attempts: 4 }] })
  const r = await runOnce({ ...g.deps, cheDo: 'that' })
  assert.equal(r.failed, 1)
  for (const k of ['readBook', 'archive', 'commit']) assert.ok(!g.ten().includes(k), k)
  assert.equal(g.updates()[0][2].error, 'Bot thử ghi 3 lần không được — báo anh Dũng')
})

test('hàng chờ rỗng → không gọi gì ngoài nhận, không log', async () => {
  const g = gia({ reqs: [] })
  assert.deepEqual(await runOnce({ ...g.deps, cheDo: 'nhap' }), { done: 0, failed: 0, previewed: 0 })
  assert.deepEqual(g.ten(), ['claim']); assert.deepEqual(g.logs, [])
})

test('sb-app: claim gọi RPC với Content-Profile cashbook; update lọc id + điều kiện, mã hoá claimed_at (dấu +)', async () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'khoa-gia'
  const sb = await import('./sb-app.mjs')
  const goc = globalThis.fetch, ds = []
  let n
  globalThis.fetch = async (url, init = {}) => { ds.push({ url: String(url), init }); return new Response('[]', { status: 200 }) }
  try {
    await sb.claimRequests(5)
    n = await sb.updateRequest('r1', { status: 'loi' }, KHOP)
    await sb.listByStatus('xem_truoc')
  } finally { globalThis.fetch = goc }
  assert.match(ds[0].url, /\/rest\/v1\/rpc\/claim_requests$/); assert.equal(ds[0].init.method, 'POST')
  assert.equal(ds[0].init.headers['Content-Profile'], 'cashbook'); assert.deepEqual(JSON.parse(ds[0].init.body), { p_limit: 5 })
  assert.ok(ds[1].url.endsWith('/rest/v1/requests?id=eq.r1&status=eq.dang_ghi&claimed_at=eq.2026-12-10T03%3A00%3A00.123456%2B00%3A00&select=id'), ds[1].url)
  assert.equal(ds[1].init.headers.Prefer, 'return=representation'); assert.equal(n, 0, 'trả số dòng khớp')
  assert.equal(ds[1].init.method, 'PATCH'); assert.equal(ds[1].init.headers['Content-Profile'], 'cashbook')
  assert.equal(ds[2].init.headers['Accept-Profile'], 'cashbook'); assert.match(ds[2].url, /status=eq\.xem_truoc/)
})

// Hàm đồng bộ Sheet CTS20 ↔ ticket (db/ticket/bot-dong-bo-cts20.sql): nối dòng Sheet với ticket (mã / khoá / serial / tạo), ghi chú
// không trùng, chạy lại không nhân đôi, không đụng ticket không liên quan; đọc ticket CTS20 thay đổi từ mốc.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SQL = readFileSync(new URL('../db/ticket/bot-dong-bo-cts20.sql', import.meta.url), 'utf8')
const S1 = 'F00000266V9400030093', S2 = 'F00000446W7T00010123', S3 = 'F00000266V9400030045'
async function db() {
  const d = new PGlite()
  await d.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create role kho_bot_serial nologin;
    create table staff (id uuid primary key, email text, ten text);
    create table cs_customers (id uuid primary key, full_name text);
    create table installed_base (serial text primary key, internal_code text, customer_id uuid references cs_customers(id), install_date date);
    create table serial_registry (serial text primary key, internal_code text);
    create table tickets (ticket_code text primary key, serial text references installed_base(serial), source_serial text, customer_id uuid references cs_customers(id),
      ticket_type text, state text not null default 'Open', description text, last_note text, province text, created_at timestamptz not null default now(),
      updated_at timestamptz default now(), khan boolean, cs_phu_trach uuid references staff(id), ky_thuat uuid, discord_msg_id text unique);
    create table ticket_note (id uuid primary key default gen_random_uuid(), ticket_code text, noi_dung text, tac_gia text, created_at timestamptz not null default now());
    insert into staff values ('00000000-0000-0000-0000-0000000000aa','tk@gwt.vn','Hiền');
    insert into cs_customers values ('00000000-0000-0000-0000-00000000000a','Chị A'), ('00000000-0000-0000-0000-00000000000b','Anh B');
    insert into installed_base values ('${S1}','CTS20NG','00000000-0000-0000-0000-00000000000a','2026-01-15'),
      ('${S3}','CTS20NG','00000000-0000-0000-0000-00000000000b','2025-10-24'), ('F00000270UC600010004','CTS10NW',null,null);
    insert into serial_registry values ('${S2}','CTS20NG'), ('F00000270UC600010004','CTS10NW');
    insert into tickets (ticket_code, serial, source_serial, ticket_type, state, description, created_at, customer_id) values
      ('TK-2611-001', null, null, 'Khác', 'Open', 'hỏi giá', '2026-11-02', null),
      ('TK-2610-001', '${S3}', '${S3}', 'Yêu cầu bảo trì', 'Open', 'thay lõi', '2026-10-01', null),
      ('TK-2610-002', '${S3}', '${S3}', 'Rò rỉ nước', 'Done', 'chảy nước đáy', '2026-10-05', '00000000-0000-0000-0000-00000000000b'),
      ('TK-2610-003', 'F00000270UC600010004', 'F00000270UC600010004', 'Rò rỉ nước', 'Open', 'CTS10 rò', '2026-10-06', null);`)
  await d.exec(SQL)
  return d
}
const ghi = async (d, p) => (await d.query('select bot_dong_bo_cts20_ghi($1::jsonb) r', [JSON.stringify(p)])).rows[0].r
const doc = async (d, tu, s = []) => (await d.query('select bot_dong_bo_cts20_doc($1, $2) r', [tu, s])).rows[0].r
const P = (o = {}) => ({ khoa: `sheet-cts20:${S1}:2026-05-08`, serial: S1, ticket_type: 'Rò rỉ nước', mau: 'rò|rỉ|chảy|leak', description: 'Máy chảy nước dưới đáy',
  ngay_tao: '2026-05-08', ghi_chu: ['08/11/2026: Máy đổi tiếp tục chảy nước'], tac_gia: 'Sheet CTS20', ...o })

test('chưa có ticket nào cho serial → TẠO: mã theo tháng ngày báo lỗi, gắn máy + khách từ installed_base, khoá ở discord_msg_id, ghi chú', async () => {
  const d = await db()
  const r = await ghi(d, P())
  assert.deepEqual(r, { ticket_code: 'TK-2605-001', moi: true, lien_ket: 'tao', them_ghi_chu: 1 })
  const [t] = (await d.query(`select * from tickets where ticket_code = 'TK-2605-001'`)).rows
  assert.equal(t.serial, S1); assert.equal(t.customer_id, '00000000-0000-0000-0000-00000000000a'); assert.equal(t.discord_msg_id, P().khoa)
  assert.equal(t.state, 'Open'); assert.equal(t.ticket_type, 'Rò rỉ nước'); assert.equal(new Date(t.created_at).toISOString().slice(0, 10), '2026-05-08')
  // chạy lại → cùng ticket (khoá), không thêm ghi chú trùng; ghi chú mới thì thêm
  assert.deepEqual(await ghi(d, P()), { ticket_code: 'TK-2605-001', moi: false, lien_ket: 'khoa', them_ghi_chu: 0 })
  assert.deepEqual(await ghi(d, P({ ghi_chu: ['08/11/2026: Máy đổi tiếp tục chảy nước', '09/11/2026: hẹn kỹ thuật'] })).then((x) => x.them_ghi_chu), 1)
  assert.equal((await d.query('select count(*)::int n from tickets')).rows[0].n, 5)
})

test('máy chưa lắp (không có trong installed_base) → vẫn tạo, serial để trống, giữ ở source_serial', async () => {
  const d = await db()
  const r = await ghi(d, P({ khoa: `sheet-cts20:${S2}:2026-09-17`, serial: S2, ngay_tao: '2026-09-17', ghi_chu: [] }))
  assert.equal(r.lien_ket, 'tao'); assert.equal(r.ticket_code, 'TK-2609-001')
  const [t] = (await d.query(`select serial, source_serial, customer_id from tickets where ticket_code = 'TK-2609-001'`)).rows
  assert.equal(t.serial, null); assert.equal(t.source_serial, S2); assert.equal(t.customer_id, null)
})

test('serial đã có ticket rò (kể cả Done) → NỐI, không tạo; ticket loại khác (bảo trì) không nối; không sửa cột nào ngoài updated_at', async () => {
  const d = await db()
  const truoc = (await d.query(`select ticket_type, state, description, customer_id, discord_msg_id from tickets where ticket_code = 'TK-2610-002'`)).rows[0]
  const r = await ghi(d, P({ khoa: `sheet-cts20:${S3}:2026-10-02`, serial: S3, ngay_tao: '2026-10-02', ghi_chu: ['13/10/2026: Đã tắt chế độ lạnh'] }))
  assert.deepEqual(r, { ticket_code: 'TK-2610-002', moi: false, lien_ket: 'serial', them_ghi_chu: 1 })
  assert.deepEqual((await d.query(`select ticket_type, state, description, customer_id, discord_msg_id from tickets where ticket_code = 'TK-2610-002'`)).rows[0], truoc)
  // "tranh" = mã đã nối với dòng khác → bỏ qua ticket đó, tạo mới
  const r2 = await ghi(d, P({ khoa: `sheet-cts20:${S3}:2026-11-05`, serial: S3, ngay_tao: '2026-11-05', tranh: ['TK-2610-002'], ghi_chu: [] }))
  assert.equal(r2.lien_ket, 'tao'); assert.equal(r2.ticket_code, 'TK-2611-002')
})

test('ưu tiên ticket Open hơn Done', async () => {
  const d = await db()
  await d.exec(`insert into tickets (ticket_code, serial, source_serial, ticket_type, state, description, created_at) values ('TK-2609-009', '${S3}', '${S3}', 'Yêu cầu bảo hành', 'Open', 'máy chảy nước', '2026-09-01')`)
  assert.equal((await ghi(d, P({ khoa: `sheet-cts20:${S3}:2026-10-02`, serial: S3, ghi_chu: [] }))).ticket_code, 'TK-2609-009')
})

test('mã ticket ghi trên Sheet → dùng đúng mã đó; mã không có → báo lỗi, không tạo', async () => {
  const d = await db()
  assert.deepEqual(await ghi(d, P({ ticket_code: 'tk-2611-001', ghi_chu: [] })), { ticket_code: 'TK-2611-001', moi: false, lien_ket: 'ma', them_ghi_chu: 0 })
  assert.deepEqual(await ghi(d, P({ ticket_code: 'TK-9999-999' })), { loi: 'khong_co_ma', ticket_code: 'TK-9999-999' })
  assert.equal((await d.query('select count(*)::int n from tickets')).rows[0].n, 4)
})

test('chặn serial sai dạng / khoá lạ', async () => {
  const d = await db()
  await assert.rejects(ghi(d, P({ serial: 'F00000266V94000300660' })), /serial sai dạng/)
  await assert.rejects(ghi(d, P({ khoa: 'abc' })), /khoá/)
})

test('đọc: chỉ ticket CTS20 (installed_base / serial_registry / khoá Sheet) tạo hoặc có ghi chú mới từ mốc; kèm tên khách, ngày lắp, ghi chú', async () => {
  const d = await db()
  await ghi(d, P())
  await d.exec(`insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at) values ('TK-2610-002', 'gọi lại khách', 'Hiền', '2026-11-09 08:00+07'),
    ('TK-2610-003', 'x', 'Hiền', '2026-11-09 08:00+07')`)
  const r = await doc(d, '2026-11-01T00:00:00Z', [S3])
  assert.ok(r.luc)
  const ma = r.doi.map((x) => x.ticket_code).sort()
  assert.deepEqual(ma, ['TK-2605-001', 'TK-2610-002'])               // CTS10 (TK-2610-003) và ticket không máy bị loại
  const t = r.doi.find((x) => x.ticket_code === 'TK-2610-002')
  assert.equal(t.ten_khach, 'Anh B'); assert.equal(t.install_date, '2025-10-24'); assert.equal(t.serial, S3); assert.equal(t.ghi_chu[0].noi_dung, 'gọi lại khách')
  assert.deepEqual(r.theo_serial.map((x) => x.ticket_code), ['TK-2610-001', 'TK-2610-002'])
  assert.equal((await doc(d, new Date(Date.now() + 86_400_000).toISOString())).doi.length, 0)
})

test('quyền: bot gọi được, anon không', async () => {
  const d = await db()
  await d.exec('set role kho_bot_serial'); assert.equal((await ghi(d, P())).moi, true); await doc(d, null)
  await d.exec('reset role; set role anon')
  await assert.rejects(ghi(d, P()), /permission denied/); await assert.rejects(doc(d, null), /permission denied/)
})

// ───── v2 (db/ticket/bot-dong-bo-cts20-v2.sql): nối theo serial + ngày báo lỗi ±7 ngày (mọi loại / trạng thái), ghi chú so chuẩn hoá, chỉ tạo khi cho_tao ─────
const SQL2 = readFileSync(new URL('../db/ticket/bot-dong-bo-cts20-v2.sql', import.meta.url), 'utf8')
const S4 = 'F00000266V9400030015', S5 = 'F00000266V9400030084'
async function db2() {
  const d = await db()
  await d.exec(`insert into installed_base values ('${S4}','CTS20NG',null,'2026-02-04'), ('${S5}','CTS20NG',null,'2026-03-11');
    insert into tickets (ticket_code, serial, source_serial, ticket_type, state, description, created_at) values
      ('GWT-260033', '${S4}', '${S4}', 'Yêu cầu bảo hành', 'Done', 'khách báo máy có vấn đề', '2026-06-14 16:42+07'),
      ('GWT-260049', '${S5}', '${S5}', 'Khác', 'Open', 'ảnh', '2026-07-30 23:41+07'),
      ('GWT-260060', '${S5}', '${S5}', 'Rò rỉ nước', 'Open', 'rò', '2026-08-03 10:00+07'),
      ('GWT-250001', '${S4}', '${S4}', 'Rò rỉ nước', 'Open', 'rò năm ngoái', '2025-06-14 10:00+07');
    insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at) values
      ('GWT-260033', '[Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/06/2026. Nước chảy', 'Hiền', '2026-09-16 11:55+07');`)
  await d.exec(SQL2)
  return d
}
const P2 = (o = {}) => P({ khoa: `sheet-cts20:${S4}:2026-06-14`, serial: S4, ngay_tao: '2026-06-14', ghi_chu: [], cho_tao: true, ...o })

test('v2: ticket Done, loại "Yêu cầu bảo hành", cùng ngày → NỐI (không tạo); trả phien_ban 2', async () => {
  const d = await db2()
  assert.deepEqual(await ghi(d, P2()), { ticket_code: 'GWT-260033', moi: false, lien_ket: 'serial', them_ghi_chu: 0, phien_ban: 2 })
  assert.equal((await d.query(`select count(*)::int n from tickets where serial = '${S4}'`)).rows[0].n, 2)
})

test('v2: ±7 ngày — ưu tiên đúng ngày, rồi Open, rồi mới nhất; loại rò chỉ phân định khi hoà', async () => {
  const d = await db2()
  // báo lỗi 30/07: GWT-260049 (Khác, 30/07 đúng ngày) thắng GWT-260060 (rò, Open, 03/08)
  assert.equal((await ghi(d, P2({ khoa: `sheet-cts20:${S5}:2026-07-30`, serial: S5, ngay_tao: '2026-07-30' }))).ticket_code, 'GWT-260049')
  // báo lỗi 01/08: không ticket nào đúng ngày; cả hai Open → mới nhất GWT-260060
  assert.equal((await ghi(d, P2({ khoa: `sheet-cts20:${S5}:2026-08-01`, serial: S5, ngay_tao: '2026-08-01' }))).ticket_code, 'GWT-260060')
  // báo lỗi 20/09 — ngoài ±7 ngày của mọi ticket cùng serial → tạo mới
  const r = await ghi(d, P2({ khoa: `sheet-cts20:${S5}:2026-09-20`, serial: S5, ngay_tao: '2026-09-20' }))
  assert.equal(r.lien_ket, 'tao'); assert.equal(r.moi, true)
})

test('v2: không có cho_tao → KHÔNG tạo, trả loi khong_tao', async () => {
  const d = await db2()
  const r = await ghi(d, P2({ khoa: `sheet-cts20:${S5}:2026-10-20`, serial: S5, ngay_tao: '2026-10-20', cho_tao: undefined }))
  assert.deepEqual(r, { loi: 'khong_tao', phien_ban: 2 })
  assert.equal((await d.query(`select count(*)::int n from tickets where serial = '${S5}'`)).rows[0].n, 2)
})

test('v2: ghi chú so theo dạng chuẩn hoá (ngày đầu dd/mm, dd/mm/yyyy, "Ngày …", hoa thường, khoảng trắng, dấu câu cuối) → không thêm trùng', async () => {
  const d = await db2()
  const r = await ghi(d, P2({ ghi_chu: ['16/09/2026: [Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/06/2026. Nước chảy.', 'Ngày 16/9:  [nhập từ file tổng hợp CTS20] ngày báo lỗi 14/06/2026. nước chảy',
    '20/10/2026: KT qua kiểm tra', '20/10: KT qua kiểm tra.'] }))
  assert.equal(r.them_ghi_chu, 1)
  assert.deepEqual((await d.query(`select noi_dung from ticket_note where ticket_code = 'GWT-260033' order by created_at`)).rows.map((x) => x.noi_dung),
    ['[Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/06/2026. Nước chảy', '20/10/2026: KT qua kiểm tra'])
  assert.equal((await d.query(`select bot__chuan_ghi_chu('+ 16/09: A  b.') c`)).rows[0].c, 'a b')
})

test('v2: mã ticket trên Sheet vẫn ưu tiên; khoá dòng đã tạo vẫn dùng; quyền như v1; hàm phiên bản', async () => {
  const d = await db2()
  assert.equal((await ghi(d, P2({ ticket_code: 'GWT-260049' }))).lien_ket, 'ma')
  await d.exec(`set role kho_bot_serial`)
  assert.equal((await d.query('select bot_dong_bo_cts20_phien_ban() v')).rows[0].v, 2)
  assert.equal((await ghi(d, P2())).ticket_code, 'GWT-260033')
  await d.exec('reset role; set role anon'); await assert.rejects(ghi(d, P2()), /permission denied/)
})

// ───── v3 (db/ticket/bot-dong-bo-cts20-v3.sql): ghi chú có ngày → created_at = ngày đó 09:00 VN; sửa một lần ghi chú bot ghi ngày 09/11 ─────
const SQL3 = readFileSync(new URL('../db/ticket/bot-dong-bo-cts20-v3.sql', import.meta.url), 'utf8')
async function db3(truoc = '') {
  const d = await db2()
  if (truoc) await d.exec(truoc)
  await d.exec(SQL3)
  return d
}
const vnLuc = async (d, ma) => (await d.query(`select noi_dung, to_char(created_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') l from ticket_note where ticket_code = $1 order by created_at, noi_dung`, [ma])).rows.map((x) => [x.l, x.noi_dung])

test('v3: ghi chú đối tượng có ngày → created_at = ngày đó 09:00 VN, đúng thứ tự; không ngày → giờ hiện tại; chuỗi (kiểu cũ) vẫn nhận; so trùng chuẩn hoá', async () => {
  const d = await db3()
  assert.equal((await d.query('select bot_dong_bo_cts20_phien_ban() v')).rows[0].v, 3)
  const r = await ghi(d, P2({ ghi_chu: [{ noi_dung: '07/10/2026: Mang máy về', ngay: '2026-10-07' }, { noi_dung: '07/10/2026: Báo khách', ngay: '2026-10-07' },
    { noi_dung: 'không ngày', ngay: null }, '20/10/2026: chuỗi kiểu cũ', { noi_dung: '16/09: [nhập từ file tổng hợp CTS20] ngày báo lỗi 14/06/2026. Nước chảy.', ngay: '2026-09-16' }] }))
  assert.equal(r.them_ghi_chu, 4); assert.equal(r.phien_ban, 3)
  const l = await vnLuc(d, 'GWT-260033')
  assert.deepEqual(l.slice(0, 3), [['2026-09-16 11:55', '[Nhập từ file tổng hợp CTS20] Ngày báo lỗi 14/06/2026. Nước chảy'], ['2026-10-07 09:00', '07/10/2026: Mang máy về'], ['2026-10-07 09:00', '07/10/2026: Báo khách']])
  const t = (await d.query(`select noi_dung from ticket_note where ticket_code = 'GWT-260033' and noi_dung like '07/10%' order by created_at`)).rows.map((x) => x.noi_dung)
  assert.deepEqual(t, ['07/10/2026: Mang máy về', '07/10/2026: Báo khách'])
  assert.ok(l.some(([, n]) => n === 'không ngày') && l.some(([, n]) => n === '20/10/2026: chuỗi kiểu cũ'))
})

test('v3: SỬA MỘT LẦN — ghi chú "Sheet CTS20" ghi ngày 09/11 mà nội dung bắt đầu dd/mm/yyyy → created_at = ngày đó 09:00 VN; chạy lại không đổi; không đụng ghi chú khác', async () => {
  const truoc = `insert into ticket_note (ticket_code, noi_dung, tac_gia, created_at) values
    ('GWT-260033', '07/10/2026: Mang máy về', 'Sheet CTS20', '2026-11-09 14:12:01.1+07'),
    ('GWT-260033', '16/10/2026: Sơn gel', 'Sheet CTS20', '2026-11-09 14:12:01.2+07'),
    ('GWT-260033', '09/11/2026: hôm nay', 'Sheet CTS20', '2026-11-09 14:12:01.3+07'),
    ('GWT-260033', 'không ngày', 'Sheet CTS20', '2026-11-09 14:12:01.4+07'),
    ('GWT-260033', '07/10/2026: người gõ', 'Hiền', '2026-11-09 14:12:01.5+07'),
    ('GWT-260033', '01/10/2026: hôm khác', 'Sheet CTS20', '2026-11-08 10:00+07')`
  const d = await db3(truoc)
  const l = Object.fromEntries((await vnLuc(d, 'GWT-260033')).map(([a, b]) => [b, a]))
  assert.equal(l['07/10/2026: Mang máy về'], '2026-10-07 09:00'); assert.equal(l['16/10/2026: Sơn gel'], '2026-10-16 09:00')
  assert.equal(l['09/11/2026: hôm nay'], '2026-11-09 14:12'); assert.equal(l['không ngày'], '2026-11-09 14:12')
  assert.equal(l['07/10/2026: người gõ'], '2026-11-09 14:12'); assert.equal(l['01/10/2026: hôm khác'], '2026-11-08 10:00')
  const t1 = (await d.query(`select created_at from ticket_note order by noi_dung`)).rows
  await d.exec(SQL3)
  assert.deepEqual((await d.query(`select created_at from ticket_note order by noi_dung`)).rows, t1)
})

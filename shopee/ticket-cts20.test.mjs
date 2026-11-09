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
  assert.equal((await doc(d, '2026-11-10T00:00:00Z')).doi.length, 0)
})

test('quyền: bot gọi được, anon không', async () => {
  const d = await db()
  await d.exec('set role kho_bot_serial'); assert.equal((await ghi(d, P())).moi, true); await doc(d, null)
  await d.exec('reset role; set role anon')
  await assert.rejects(ghi(d, P()), /permission denied/); await assert.rejects(doc(d, null), /permission denied/)
})

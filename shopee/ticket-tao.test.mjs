// Hàm tạo ticket của bot (db/ticket/bot-tao-ticket.sql): linh hoạt (thiếu khách/máy vẫn tạo), mỗi tin một ticket, mã TK-YYMM-NNN, ghi chú không trùng.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SQL = readFileSync(new URL('../db/ticket/bot-tao-ticket.sql', import.meta.url), 'utf8')
async function db() {
  const d = new PGlite()
  await d.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create role kho_bot_serial nologin;
    create table staff (id uuid primary key, email text, ten text);
    create table cs_customers (id uuid primary key, full_name text);
    create table installed_base (serial text primary key);
    create table tickets (ticket_code text primary key, serial text references installed_base(serial), source_serial text, customer_id uuid references cs_customers(id),
      ticket_type text, state text not null default 'Open', description text, last_note text, province text, created_at timestamptz not null default now(),
      updated_at timestamptz default now(), khan boolean, cs_phu_trach uuid references staff(id), ky_thuat uuid);
    create table ticket_note (id uuid primary key default gen_random_uuid(), ticket_code text, noi_dung text, tac_gia text, created_at timestamptz not null default now());
    insert into staff values ('00000000-0000-0000-0000-0000000000aa','tk@gwt.vn','Hiền');
    insert into cs_customers values ('00000000-0000-0000-0000-00000000000a','Chị A');
    insert into installed_base values ('F00000270UC600010004');
    insert into tickets (ticket_code, created_at) values ('TK-2607-001','2026-07-10'),('GWT-260055','2026-07-10');`)
  await d.exec(SQL)
  return d
}
const tao = async (d, p) => (await d.query('select bot_tao_ticket($1::jsonb) r', [JSON.stringify(p)])).rows[0].r
const DU = { discord_msg_id: '111', link: 'https://discord.com/x', customer_id: '00000000-0000-0000-0000-00000000000a', serial: 'F00000270UC600010004',
  source_serial: 'F00000270UC600010004', ticket_type: 'Yêu cầu bảo hành', description: 'máy không lạnh', ngay_tao: '2026-07-22', tac_gia: 'Thanh Hiền', ghi_chu: ['28/07: kỹ thuật thay bơm'] }

test('đủ thông tin → tạo ticket mã tiếp theo trong tháng, người phụ trách chị Hiền, ngày tạo theo tin, ghi chú', async () => {
  const d = await db()
  const r = await tao(d, DU)
  assert.deepEqual(r, { ticket_code: 'TK-2607-002', moi: true, them_ghi_chu: 1, co_khach: true, co_may: true })
  const [t] = (await d.query(`select t.*, s.email from tickets t join staff s on s.id = t.cs_phu_trach where ticket_code = 'TK-2607-002'`)).rows
  assert.equal(t.email, 'tk@gwt.vn'); assert.equal(t.state, 'Open'); assert.equal(t.discord_msg_id, '111')
  assert.equal(new Date(t.created_at).toISOString().slice(0, 10), '2026-07-22')
})

test('LINH HOẠT: thiếu khách / máy chưa lắp vẫn tạo; serial gõ giữ ở source_serial', async () => {
  const d = await db()
  const r = await tao(d, { ...DU, discord_msg_id: '222', customer_id: null, serial: 'F00000266V9400030041', source_serial: 'F00000266V9400030041', ngay_tao: '2026-11-04', ghi_chu: [] })
  assert.deepEqual(r, { ticket_code: 'TK-2611-001', moi: true, them_ghi_chu: 0, co_khach: false, co_may: false })
  assert.equal((await d.query(`select source_serial from tickets where ticket_code = 'TK-2611-001'`)).rows[0].source_serial, 'F00000266V9400030041')
})

test('cùng tin gọi lại (tin bị sửa) → KHÔNG tạo mới; chỉ thêm ghi chú chưa có; gắn khách / máy khi CSKH vừa bổ sung', async () => {
  const d = await db()
  await tao(d, { ...DU, customer_id: null, serial: null })
  const r = await tao(d, { ...DU, ghi_chu: ['28/07: kỹ thuật thay bơm', '04/11: khách báo đã ổn'] })
  assert.deepEqual(r, { ticket_code: 'TK-2607-002', moi: false, them_ghi_chu: 1, co_khach: true, co_may: true })
  assert.equal((await d.query(`select count(*)::int n from tickets where discord_msg_id = '111'`)).rows[0].n, 1)
  assert.equal((await d.query(`select count(*)::int n from ticket_note where ticket_code = 'TK-2607-002'`)).rows[0].n, 2)
})

test('quyền: bot gọi được, anon không', async () => {
  const d = await db()
  await d.exec('set role kho_bot_serial'); assert.equal((await tao(d, DU)).moi, true)
  await d.exec('reset role; set role anon'); await assert.rejects(tao(d, { ...DU, discord_msg_id: '9' }), /permission denied/)
})

test('ghi chú nhiều mục: mỗi mục một thời điểm, đúng thứ tự trong tin', async () => {
  const d = await db()
  await d.query('select bot_tao_ticket($1)', [{ discord_msg_id: 'thu-thu-tu', ngay_tao: '2026-07-22', description: 'x', ghi_chu: ['G1', 'G2', 'G3'], tac_gia: 'A' }])
  const r = (await d.query("select noi_dung from ticket_note where ticket_code = (select ticket_code from tickets where discord_msg_id = 'thu-thu-tu') order by created_at")).rows
  assert.deepEqual(r.map((x) => x.noi_dung), ['G1', 'G2', 'G3'])
})

// bot_tao_ticket BẢN 2 (db/ticket/bot-tao-ticket-v2.sql, áp sau bản 1): ghi chú mang ngày riêng { noi_dung, ngay } → created_at = ngày đó 09:00 VN.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SQL = readFileSync(new URL('../db/ticket/bot-tao-ticket.sql', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('../db/ticket/bot-tao-ticket-v2.sql', import.meta.url), 'utf8')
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
  source_serial: 'F00000270UC600010004', ticket_type: 'Rò rỉ nước', description: 'máy chảy nước', ngay_tao: '2026-10-17', tac_gia: 'Thanh Hiền' }
const ghiChu = async (d) => (await d.query(`select noi_dung, to_char(created_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') l from ticket_note order by created_at`)).rows.map((x) => [x.l, x.noi_dung])

test('bản 2: phiên bản = 2; ghi chú có ngày → 09:00 VN ngày đó, cùng ngày giữ thứ tự; không ngày → lúc ghi; chuỗi (kiểu cũ) vẫn nhận', async () => {
  const d = await db()
  assert.equal((await d.query('select bot_tao_ticket_phien_ban() v')).rows[0].v, 2)
  const r = await tao(d, { ...DU, ghi_chu: [{ noi_dung: '21/10/2026: KT qua', ngay: '2026-10-21' }, { noi_dung: '21/10/2026: đổi bơm', ngay: '2026-10-21' },
    { noi_dung: 'gọi lại sau', ngay: null }, '22/10/2026: chuỗi kiểu cũ'] })
  assert.deepEqual(r, { ticket_code: 'TK-2610-001', moi: true, them_ghi_chu: 4, co_khach: true, co_may: true })
  const l = await ghiChu(d)
  assert.deepEqual(l.slice(0, 2), [['2026-10-21 09:00', '21/10/2026: KT qua'], ['2026-10-21 09:00', '21/10/2026: đổi bơm']])
  const nay = (await d.query(`select to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') n`)).rows[0].n
  assert.ok(l.slice(2).every(([t]) => t.startsWith(nay)))
})

test('bản 2: tin sửa → không thêm trùng (trùng chữ, hoặc cùng nội dung chỉ khác dạng ngày / hoa thường / dấu câu cuối); chỉ thêm mục mới', async () => {
  const d = await db()
  await tao(d, { ...DU, ghi_chu: ['21/10/2026: KT qua'] })                                      // bản cũ đã ghi chuỗi
  const r = await tao(d, { ...DU, ghi_chu: [{ noi_dung: '21/10/2026: KT qua', ngay: '2026-10-21' }, { noi_dung: '21/10: kt qua.', ngay: '2026-10-21' },
    { noi_dung: '25/10/2026: khách báo ổn', ngay: '2026-10-25' }] })
  assert.equal(r.moi, false); assert.equal(r.them_ghi_chu, 1)
  const l = await ghiChu(d)
  assert.equal(l.length, 2); assert.ok(l.some(([t, n]) => t === '2026-10-25 09:00' && n === '25/10/2026: khách báo ổn'))
})

test('bản 2: quyền như bản 1 (bot gọi được, anon không) — kể cả hàm phiên bản', async () => {
  const d = await db()
  await d.exec('set role kho_bot_serial'); assert.equal((await tao(d, { ...DU, ghi_chu: [{ noi_dung: 'x', ngay: '2026-10-20' }] })).moi, true)
  assert.equal((await d.query('select bot_tao_ticket_phien_ban() v')).rows[0].v, 2)
  await d.exec('reset role; set role anon')
  await assert.rejects(tao(d, { ...DU, discord_msg_id: '9' }), /permission denied/); await assert.rejects(d.query('select bot_tao_ticket_phien_ban()'), /permission denied/)
})

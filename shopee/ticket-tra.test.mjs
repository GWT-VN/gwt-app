// Hàm chỉ đọc bot_tra_ticket (db/ticket/bot-tra-ticket.sql): tra khách theo SĐT (hồ sơ + danh bạ), máy đã lắp theo serial, máy của khách.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SQL = readFileSync(new URL('../db/ticket/bot-tra-ticket.sql', import.meta.url), 'utf8')
async function db() {
  const d = new PGlite()
  await d.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create role kho_bot_serial nologin;
    create table cs_customers (id uuid primary key, full_name text, customer_code text, primary_phone text, province text);
    create table customer_contacts (id uuid primary key default gen_random_uuid(), customer_id uuid, phone text);
    create table installed_base (serial text primary key, internal_code text, customer_id uuid, install_date date, status text);
    create table tickets (ticket_code text primary key, ticket_type text);
    insert into cs_customers values ('00000000-0000-0000-0000-00000000000a','Chị Phương Anh','KH00010','0888 606 568','TP. Hồ Chí Minh'),
                                    ('00000000-0000-0000-0000-00000000000b','Anh Tân','KH00011','0912000111','TP. Hồ Chí Minh');
    insert into customer_contacts (customer_id, phone) values ('00000000-0000-0000-0000-00000000000b','+84983544936');
    insert into installed_base values ('F00000270UC600010004','CTS10NB','00000000-0000-0000-0000-00000000000a','2026-05-01','da_lap'),
                                      ('U8600-0001','GTUN-8600HP-G','00000000-0000-0000-0000-00000000000b','2026-06-01','da_lap');
    insert into tickets values ('TK-1','Rò rỉ nước'),('TK-2','Khác'),('TK-3','Rò rỉ nước');`)
  await d.exec(SQL)
  return d
}
const tra = async (d, sdt, s = [], ma = null) => (await d.query('select bot_tra_ticket($1, $2, $3) r', [sdt, s, ma])).rows[0].r

test('SĐT khớp hồ sơ khách dù khác cách viết; serial ra máy đã lắp + chủ máy; loại ticket đang dùng', async () => {
  const d = await db()
  const r = await tra(d, '0888606568', ['F00000270UC600010004'])
  assert.equal(r.khach[0].full_name, 'Chị Phương Anh')
  assert.equal(r.may[0].serial, 'F00000270UC600010004'); assert.equal(r.may[0].ten_khach, 'Chị Phương Anh')
  assert.deepEqual(r.loai, ['Khác', 'Rò rỉ nước'])
})

test('SĐT nằm ở danh bạ liên hệ (không phải SĐT chính) vẫn ra khách; máy của khách để gợi ý khi tin quên serial', async () => {
  const d = await db()
  const r = await tra(d, '0983544936', [], 'GTUN-8600HP-G')
  assert.equal(r.khach[0].full_name, 'Anh Tân'); assert.equal(r.may.length, 0)
  assert.deepEqual(r.may_cua_khach.map((m) => m.serial), ['U8600-0001'])
})

test('SĐT lạ / quá ngắn → không có khách; bot gọi được, anon không', async () => {
  const d = await db()
  assert.equal((await tra(d, '0999999999')).khach.length, 0)
  assert.equal((await tra(d, '123')).khach.length, 0)
  await d.exec('set role kho_bot_serial'); assert.ok(await tra(d, '0888606568'))
  await d.exec('reset role; set role anon'); await assert.rejects(tra(d, '0888606568'), /permission denied/)
})

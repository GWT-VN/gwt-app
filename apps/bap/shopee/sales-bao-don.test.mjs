// Hàm chỉ đọc bot_ds_don (db/sales/bot-bao-don.sql): gộp đơn Sheet (sales_order_lines) + đơn app (sales_orders/items), một mã một dòng.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SQL = readFileSync(new URL('../db/sales/bot-bao-don.sql', import.meta.url), 'utf8')
async function db() {
  const d = new PGlite()
  await d.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create role kho_bot_serial nologin;
    create table sales_order_lines (id bigserial primary key, source_tab text, order_code text, order_date date, channel text, channel_detail text,
      customer_name text, province text, product_code text, internal_code text, product_name text, quantity numeric, amount_vat numeric, fulfillment_status text,
      payment_status text, synced_at timestamptz);
    create table sales_orders (order_id uuid primary key default gen_random_uuid(), order_code text, source_tab text, customer_name text, phone text,
      order_date date, channel_id int, channel_detail text, province text, status text, payment_status text, total_vat bigint, created_by text, created_at timestamptz default now());
    create table sales_order_items (id bigserial primary key, order_id uuid, line_no int, internal_code text, product_name text, quantity numeric, amount_vat bigint);
    create table dim_channel (id int primary key, channel_l1 text, channel_l2 text); insert into dim_channel values (81, 'Ecom', 'Facebook');
    insert into sales_order_lines (source_tab, order_code, order_date, channel, channel_detail, customer_name, province, internal_code, quantity, amount_vat, fulfillment_status, payment_status, synced_at) values
      ('DON_POU','261104-U001','2026-11-04','Ecom','Shopee','Chị A','Hà Nội','CTD50NG',1,6990000,'Mới','Chờ cọc','2026-11-04T09:00:00Z'),
      ('DON_POU','261104-U001','2026-11-04',null,null,null,null,'LX-PP-003-G',2,300000,null,null,'2026-11-04T09:00:00Z'),
      ('DON_POE','250101-E001','2025-01-01','Trực tiếp',null,'Cũ',null,'WH30A',1,1,null,null,null);
    insert into sales_orders (order_id, order_code, source_tab, customer_name, phone, order_date, channel_id, channel_detail, status, total_vat, created_by)
      values ('00000000-0000-0000-0000-000000000001','261104-U002','DON_POU','Anh B','0900000102','2026-11-04',81,null,'Mới',5000000,'hien@gwt.vn');
    insert into sales_order_items (order_id, line_no, internal_code, product_name, quantity, amount_vat) values ('00000000-0000-0000-0000-000000000001',1,'CTS10NB','Máy lọc nước GE CTS10',1,5000000);`)
  await d.exec(SQL)
  return d
}

test('gộp 2 nguồn, mỗi mã một dòng, thông tin đơn lấy ở dòng đầu, lọc theo ngày, KHÔNG trả SĐT', async () => {
  const d = await db()
  const r = (await d.query(`select * from bot_ds_don('2026-10-01') order by order_code`)).rows
  assert.deepEqual(r.map((x) => [x.order_code, x.nguon]), [['261104-U001', 'sheet'], ['261104-U002', 'app']])
  assert.equal(r[0].customer_name, 'Chị A'); assert.equal(r[0].so_dong, 2); assert.equal(Number(r[0].tong_vat), 7290000)
  assert.equal(r[0].san_pham, 'CTD50NG ×1, LX-PP-003-G ×2')
  assert.equal(r[1].nguoi_tao, 'hien@gwt.vn'); assert.equal(r[1].san_pham, 'Máy lọc nước GE CTS10 ×1')
  assert.equal(r[1].channel, 'Ecom'); assert.equal(r[1].channel_detail, 'Facebook')
  assert.ok(!Object.keys(r[0]).some((k) => /phone|sdt/.test(k)))
})

test('quyền: bot gọi được, anon không gọi được', async () => {
  const d = await db()
  await d.exec('set role kho_bot_serial'); assert.ok((await d.query(`select * from bot_ds_don('2026-10-01')`)).rows.length)
  await d.exec('reset role; set role anon'); await assert.rejects(d.query(`select * from bot_ds_don('2026-10-01')`), /permission denied/)
})

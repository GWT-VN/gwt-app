// Hàm chỉ đọc bot_ds_don_app (db/sales/bot-don-app.sql): đơn nhập trên app kèm sản phẩm + tên kênh, để bot ghi về Sheet Sales.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SQL = readFileSync(new URL('../db/sales/bot-don-app.sql', import.meta.url), 'utf8')
async function db() {
  const d = new PGlite()
  await d.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create role kho_bot_serial nologin;
    create table dim_channel (id int primary key, channel_l1 text, channel_l2 text);
    create table sales_orders (order_id uuid primary key default gen_random_uuid(), order_code text, source_tab text, customer_name text, phone text,
      order_date date, channel_id int, channel_detail text, address text, province text, partner_order_code text, status text, payment_status text,
      note text, shipping_code text, tracking_url text, install_date date, kich_hoat_bh boolean, gui_hdsd boolean, qua_tang text, su_dung_qua_tang text,
      payment_method text, tien_coc bigint, xuat_hoa_don boolean, da_doi_soat boolean, created_by text, created_at timestamptz default now(), updated_at timestamptz default now());
    create table sales_order_items (id bigserial primary key, order_id uuid, line_no int, internal_code text, product_name text, quantity numeric,
      unit_price_vat bigint, vat_pct numeric, vat_loai text, is_gift boolean, note text);
    insert into dim_channel values (81, 'Ecom', 'Facebook');
    insert into sales_orders (order_id, order_code, source_tab, customer_name, phone, order_date, channel_id, status, tien_coc, created_by, created_at) values
      ('00000000-0000-0000-0000-000000000001','261104-U001','DON_POU','Khách Thử','0900000001','2026-11-04',81,'Mới',1000000,'hien@gwt.vn','2026-11-04T01:00:00Z'),
      ('00000000-0000-0000-0000-000000000002','261104-E001','DON_POE','Khách Hai',null,'2026-11-04',null,'Mới',null,'a@gwt.vn','2026-11-04T02:00:00Z'),
      ('00000000-0000-0000-0000-000000000003',null,'DON_POU','Chưa có mã',null,'2026-11-04',null,null,null,null,'2026-11-04T03:00:00Z');
    insert into sales_order_items (order_id, line_no, internal_code, quantity, unit_price_vat, vat_pct, vat_loai, is_gift) values
      ('00000000-0000-0000-0000-000000000001',2,'QUA-TANG',1,0,0.08,'VAT',true),
      ('00000000-0000-0000-0000-000000000001',1,'CTS10NB',1,5000000,0.08,'VAT',false);`)
  await d.exec(SQL)
  return d
}

test('trả đơn app theo thứ tự tạo, sản phẩm theo line_no, kênh lấy từ dim_channel, bỏ đơn chưa có mã', async () => {
  const d = await db()
  const r = (await d.query('select bot_ds_don_app() as j')).rows[0].j
  assert.deepEqual(r.map((x) => x.order_code), ['261104-U001', '261104-E001'])
  assert.equal(r[0].kenh, 'Ecom'); assert.equal(r[0].kenh_chi_tiet, 'Facebook'); assert.equal(r[0].phone, '0900000001')
  assert.deepEqual(r[0].items.map((i) => i.internal_code), ['CTS10NB', 'QUA-TANG'])
  assert.equal(r[0].items[1].is_gift, true); assert.equal(Number(r[0].tien_coc), 1000000)
  assert.deepEqual(r[1].items, []); assert.equal(r[1].kenh, null)
})

test('quyền: bot gọi được, anon/authenticated không', async () => {
  const d = await db()
  await d.exec('set role kho_bot_serial'); assert.equal((await d.query('select bot_ds_don_app() as j')).rows[0].j.length, 2)
  for (const r of ['anon', 'authenticated']) {
    await d.exec(`reset role; set role ${r}`); await assert.rejects(d.query('select bot_ds_don_app()'), /permission denied/)
  }
})

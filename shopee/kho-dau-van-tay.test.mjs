// Hàm dấu vân tay (giảm egress Supabase, 20/11/2026): db/kho-serial/dau-van-tay-app.sql (DB app) + db/kho-nx/dau-van-tay-masterdata.sql.
// Dấu phải: giữ nguyên khi dữ liệu không đổi · đổi khi thêm / sửa / xoá bất kỳ dòng bot đọc · về lại như cũ khi dữ liệu về như cũ.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const SERIAL = doc('../db/kho-serial/app-serial-bot.sql'), DAU_APP = doc('../db/kho-serial/dau-van-tay-app.sql'), DAU_MD = doc('../db/kho-nx/dau-van-tay-masterdata.sql')

const CO_SO_APP = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create table cs_customers (id uuid primary key default gen_random_uuid());
  create table serial_trang_thai (code text primary key, nhan text not null);
  create table serial_registry (serial text primary key, internal_code text, ten_noi_bo text, trang_thai text, updated_at timestamptz default now());
  create table serial_pending (id uuid primary key default gen_random_uuid(), serial text not null, code text, internal_code text, ten_noi_bo text,
    ghi_chu text, nguoi_tao text, trang_thai text default 'cho_duyet' not null, created_at timestamptz default now() not null);
  create table serial_su_dung (id uuid primary key default gen_random_uuid(), serial text not null, su_kien text not null, tu_trang_thai text,
    den_trang_thai text, ghi_chu text, boi text, luc timestamptz default now() not null);
  insert into serial_trang_thai values ('ton_kho','Tồn kho'),('da_lap','Đã lắp (khách)');
  insert into serial_registry (serial, internal_code, ten_noi_bo, trang_thai) values
    ('F00000270UC600010040','CTS10NB','Máy lọc nước GE CTS10 (màu đen)','ton_kho'),
    ('F00000280UC600010045','CTS10NW','Máy lọc nước GE CTS10 (màu trắng)','da_lap');
  -- bot_ds_don thật nằm ở gwt-app; ở đây dựng bản rút gọn cùng dạng (hàm trả bảng, security definer).
  create table don (order_code text primary key, ngay date, customer_name text, tong numeric);
  create function bot_ds_don(p_tu_ngay date) returns table (order_code text, ngay date, customer_name text, tong numeric)
    language sql stable security definer as $$ select order_code, ngay, customer_name, tong from don where ngay >= p_tu_ngay $$;
  insert into don values ('DH001','2026-11-19','Khách A',1000000);`

async function dbApp() { const d = new PGlite(); await d.exec(CO_SO_APP); await d.exec(SERIAL); await d.exec(DAU_APP); return d }
const mot = async (d, q, a = []) => Object.values((await d.query(q, a)).rows[0])[0]
const dauS = (d) => mot(d, 'select kho_bot_dau_van_tay(false)')
const dauDon = (d) => mot(d, `select bot_ds_don_dau('2026-11-01')`)
const TIN = { discord_msg_id: '1567363793040842913', nguoi: 'Ngọc Bình', luc: '2026-11-20T02:00:00Z' }

test('dấu serial: 32 ký tự, gọi lại không đổi', async () => {
  const d = await dbApp()
  const a = await dauS(d)
  assert.match(a, /^[0-9a-f]{32}$/)
  assert.equal(await dauS(d), a)
})

test('dấu serial đổi khi: bot ghi sự kiện · CSKH đổi trạng thái máy · thêm serial · xoá tin; về như cũ thì dấu về như cũ', async () => {
  const d = await dbApp()
  const goc = await dauS(d), thay = []
  await d.query('select kho_bot_ghi($1::jsonb)', [JSON.stringify({ ...TIN, su_kien: [{ serial: 'F00000270UC600010040', su_kien: 'kho_xuat', ghi_chu: 'xuất' }] })])
  thay.push(await dauS(d))
  await d.exec(`update serial_registry set trang_thai = 'da_lap' where serial = 'F00000270UC600010040'`)
  thay.push(await dauS(d))
  await d.exec(`insert into serial_registry (serial, internal_code, trang_thai) values ('F00000290UC600010050','CTS20','ton_kho')`)
  thay.push(await dauS(d))
  await d.exec(`delete from serial_registry where serial = 'F00000290UC600010050'; update serial_registry set trang_thai = 'ton_kho' where serial = 'F00000270UC600010040'`)
  thay.push(await dauS(d))
  await d.query('select kho_bot_xoa_tin($1)', [TIN.discord_msg_id])
  const day = [goc, ...thay]
  for (let i = 1; i < day.length; i++) assert.notEqual(day[i], day[i - 1], `bước ${i}: dữ liệu đổi → dấu phải đổi`)
  assert.equal(thay[3], thay[0], 'xoá serial vừa thêm + trả trạng thái → dữ liệu như sau bước 1 → dấu như sau bước 1 (dấu theo nội dung)')
  assert.equal(await dauS(d), goc, 'dữ liệu về như ban đầu → dấu về như ban đầu')
})

test('dấu serial tách dữ liệu test: ghi từ kênh Kho test không đổi dấu của chế độ thật', async () => {
  const d = await dbApp()
  const that = await dauS(d), test0 = await mot(d, 'select kho_bot_dau_van_tay(true)')
  await d.query('select kho_bot_ghi($1::jsonb)', [JSON.stringify({ ...TIN, test_batch: 'kenh-test', su_kien: [{ serial: 'F00000270UC600010040', su_kien: 'tinh_trang', ghi_chu: 'x' }] })])
  assert.equal(await dauS(d), that)
  assert.notEqual(await mot(d, 'select kho_bot_dau_van_tay(true)'), test0)
})

test('dấu đơn (báo đơn): đổi khi thêm / sửa đơn trong khoảng ngày, đơn cũ hơn mốc không ảnh hưởng', async () => {
  const d = await dbApp()
  const a = await dauDon(d)
  await d.exec(`insert into don values ('DH000','2026-10-01','Khách cũ',5)`)
  assert.equal(await dauDon(d), a)
  await d.exec(`update don set tong = 1200000 where order_code = 'DH001'`)
  assert.notEqual(await dauDon(d), a)
})

test('quyền: role bot kho gọi được hàm dấu; anon / authenticated thì không', async () => {
  const d = await dbApp()
  for (const f of ['kho_bot_dau_van_tay(boolean)', 'bot_ds_don_dau(date)']) {
    assert.equal(await mot(d, `select has_function_privilege('kho_bot_serial', $1, 'execute')`, [f]), true, f)
    assert.equal(await mot(d, `select has_function_privilege('service_role', $1, 'execute')`, [f]), true, f)
    assert.equal(await mot(d, `select has_function_privilege('anon', $1, 'execute')`, [f]), false, f)
    assert.equal(await mot(d, `select has_function_privilege('authenticated', $1, 'execute')`, [f]), false, f)
  }
})

// ---------------------------------------------------------------- Masterdata
const CO_SO_MD = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create table catalog_item ("Mã nội bộ" text primary key, "Tên ngắn gọn (đề xuất)" text, "Danh mục cấp 2" text);
  create table wh_item_meta (internal_code text primary key, don_vi text, ton_toi_thieu numeric);
  create table wh_master (id bigserial primary key, warehouse text, ngay date, loai text, internal_code text, raw_name text, qty numeric,
    review_status text, discord_msg_id text, updated_at timestamptz default now());
  create table wh_alias (raw_norm text primary key, internal_code text);
  create table wh_nhat_ky_sua (id bigserial primary key, wh_id bigint, truoc jsonb, sau jsonb);
  create table wh_kiemke (id bigserial primary key, internal_code text, so_dem numeric);
  insert into catalog_item values ('CTS10NB','Máy CTS10 đen','Máy lọc'),('GASDEN','Bình gas đen','Phụ kiện');
  insert into wh_master (warehouse, ngay, loai, internal_code, raw_name, qty, review_status, discord_msg_id)
    values ('NX','2026-11-19','Nhập','GASDEN','gas đen',2,'approved','m1');`
async function dbMd() { const d = new PGlite(); await d.exec(CO_SO_MD); await d.exec(DAU_MD); return d }
const dauMd = (d) => mot(d, 'select kho_nx_dau_van_tay()')

test('dấu sổ kho NX: không đổi khi không ai sửa; đổi khi sửa bất kỳ bảng nào bot đọc (cả xoá dòng)', async () => {
  const d = await dbMd()
  const goc = await dauMd(d)
  assert.match(goc, /^[0-9a-f]{32}$/)
  assert.equal(await dauMd(d), goc)
  const doi = [
    `insert into wh_master (warehouse, ngay, loai, raw_name, qty, review_status, discord_msg_id) values ('NX','2026-11-20','Xuất','pcf 610',1,'need_review','m2')`,
    `update wh_master set review_status = 'approved', internal_code = 'CTS10NB' where discord_msg_id = 'm2'`,   // duyệt trên app / Portal
    `delete from wh_master where discord_msg_id = 'm2'`,
    `update catalog_item set "Tên ngắn gọn (đề xuất)" = 'Máy CTS10 màu đen' where "Mã nội bộ" = 'CTS10NB'`,
    `insert into wh_item_meta values ('GASDEN','bình',5)`,
    `insert into wh_alias values ('gas den','GASDEN')`,
    `insert into wh_nhat_ky_sua (wh_id, truoc, sau) values (1, '{"qty":2}', '{"qty":3}')`,
    `insert into wh_kiemke (internal_code, so_dem) values ('GASDEN', 2)`,
  ]
  let truoc = goc
  for (const sql of doi) {
    await d.exec(sql)
    const moi = await dauMd(d)
    assert.notEqual(moi, truoc, `dấu phải đổi sau: ${sql.slice(0, 60)}`)
    truoc = moi
  }
})

test('quyền Masterdata: chỉ service_role (bot dùng khoá service_role qua REST)', async () => {
  const d = await dbMd()
  assert.equal(await mot(d, `select has_function_privilege('service_role', 'kho_nx_dau_van_tay()', 'execute')`), true)
  assert.equal(await mot(d, `select has_function_privilege('anon', 'kho_nx_dau_van_tay()', 'execute')`), false)
  assert.equal(await mot(d, `select has_function_privilege('authenticated', 'kho_nx_dau_van_tay()', 'execute')`), false)
})

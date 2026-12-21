// Hàm ghi lịch sử máy theo serial của bot kho trên DB app GWT (db/kho-serial/app-serial-bot.sql).
// PGlite dựng lại 4 bảng serial ĐÚNG khuôn baseline của gwt-app (cột + ràng buộc), rồi chạy file migration.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const SQL = readFileSync(new URL('../db/kho-serial/app-serial-bot.sql', import.meta.url), 'utf8')
const CO_SO = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create table cs_customers (id uuid primary key default gen_random_uuid());
  create table serial_trang_thai (code text primary key, nhan text not null, mau text, thu_tu int, he_thong boolean, cho_dat_tay boolean, hoat_dong boolean,
    created_at timestamptz default now(), updated_at timestamptz default now());
  create table serial_registry (serial text primary key, code text, batch text, seq text, model text, po text, source_file text, source_sheet text,
    imported_at timestamptz, internal_code text, ten_noi_bo text, ma_quoc_te text, stt int, code_file_goc text,
    created_at timestamptz default now(), updated_at timestamptz default now(), trang_thai text);
  create table serial_pending (id uuid primary key default gen_random_uuid(), serial text not null, code text, model text, internal_code text,
    ma_quoc_te text, ten_noi_bo text, ghi_chu text, nguoi_tao text, trang_thai text default 'cho_duyet' not null, ly_do_tu_choi text,
    duyet_boi text, duyet_luc timestamptz, created_at timestamptz default now() not null,
    constraint serial_pending_trang_thai_check check (trang_thai = any (array['cho_duyet','da_duyet','tu_choi'])));
  create table serial_su_dung (id uuid primary key default gen_random_uuid(), serial text not null, su_kien text not null, tu_trang_thai text,
    den_trang_thai text, customer_id uuid references cs_customers(id) on delete set null, ghi_chu text, boi text, luc timestamptz default now() not null);
  insert into serial_trang_thai (code, nhan, thu_tu) values ('ton_kho','Tồn kho',1),('da_lap','Đã lắp (khách)',2);
  insert into serial_registry (serial, internal_code, ten_noi_bo, trang_thai) values
    ('F00000270UC600010040','CTS10NB','Máy lọc nước GE CTS10 (màu đen)','ton_kho'),
    ('F00000280UC600010045','CTS10NW','Máy lọc nước GE CTS10 (màu trắng)','da_lap');
  insert into serial_su_dung (serial, su_kien, tu_trang_thai, den_trang_thai, ghi_chu, boi, luc)
    values ('F00000280UC600010045','lap_dat','ton_kho','da_lap','Lắp cho khách','cskh','2026-09-01T00:00:00Z');`

async function db() { const d = new PGlite(); await d.exec(CO_SO); await d.exec(SQL); return d }
const rows = async (d, q, a = []) => (await d.query(q, a)).rows
const ghi = (d, p) => rows(d, 'select kho_bot_ghi($1::jsonb) r', [JSON.stringify(p)]).then((r) => r[0].r)
const TIN = { discord_msg_id: '1567363793040842913', nguoi: 'Thanh Hiền', luc: '2026-11-04T02:24:08Z' }

test('ghi sự kiện tình trạng cho serial có trong danh sách; KHÔNG đổi trạng thái máy; tu/den = null', async () => {
  const d = await db()
  assert.deepEqual(await ghi(d, { ...TIN, su_kien: [{ serial: 'f00000270uc600010040', su_kien: 'tinh_trang', ghi_chu: 'thiếu bình tạo gas' }] }), { su_kien: 1, cho_duyet: 0 })
  const [e] = await rows(d, `select * from serial_su_dung where discord_msg_id = $1`, [TIN.discord_msg_id])
  assert.equal(e.serial, 'F00000270UC600010040'); assert.equal(e.boi, 'bot-kho:Thanh Hiền'); assert.equal(e.den_trang_thai, null)
  assert.equal((await rows(d, `select trang_thai from serial_registry where serial = 'F00000270UC600010040'`))[0].trang_thai, 'ton_kho')
})

test('ghi lại cùng tin (tin bị sửa) → thay, không nhân đôi; xoá tin → huỷ', async () => {
  const d = await db()
  const p = { ...TIN, su_kien: [{ serial: 'F00000270UC600010040', su_kien: 'kho_xuat', ghi_chu: 'a' }] }
  await ghi(d, p); await ghi(d, { ...p, su_kien: [{ ...p.su_kien[0], ghi_chu: 'b' }] })
  assert.deepEqual((await rows(d, `select ghi_chu from serial_su_dung where discord_msg_id = $1`, [TIN.discord_msg_id])).map((x) => x.ghi_chu), ['b'])
  assert.equal((await rows(d, `select kho_bot_xoa_tin($1) n`, [TIN.discord_msg_id]))[0].n, 1)
  assert.equal((await rows(d, `select count(*)::int n from serial_su_dung where discord_msg_id is not null`))[0].n, 0)
})

test('serial lạ → hàng chờ duyệt (một lần), sự kiện vẫn ghi được; serial lạ mà không đưa vào chờ → báo lỗi', async () => {
  const d = await db()
  const r = await ghi(d, { ...TIN, cho_duyet: [{ serial: 'F00000270W3G00010002', internal_code: 'CTS10NB', ghi_chu: 'TQ gửi test' }],
    su_kien: [{ serial: 'F00000270W3G00010002', su_kien: 'tinh_trang', ghi_chu: 'mới nguyên seal' }] })
  assert.deepEqual(r, { su_kien: 1, cho_duyet: 1 })
  const [p] = await rows(d, `select * from serial_pending`)
  assert.equal(p.trang_thai, 'cho_duyet'); assert.equal(p.nguoi_tao, 'bot-kho:Thanh Hiền'); assert.equal(p.discord_msg_id, TIN.discord_msg_id)
  await assert.rejects(ghi(d, { discord_msg_id: 'x2', nguoi: 'A', su_kien: [{ serial: 'KHONGCO123456789', su_kien: 'tinh_trang' }] }), /không có trong danh sách/)
  await assert.rejects(ghi(d, { discord_msg_id: 'x3', nguoi: 'A', su_kien: [{ serial: 'F00000270UC600010040', su_kien: 'lap_dat' }] }), /không hợp lệ/)
})

test('danh sách serial: sự kiện gần nhất bỏ qua dữ liệu test (trừ khi xin), kèm serial chờ duyệt; lịch sử chỉ sự kiện của bot', async () => {
  const d = await db()
  await ghi(d, { ...TIN, test_batch: 'kenh-test', su_kien: [{ serial: 'F00000280UC600010045', su_kien: 'tinh_trang', ghi_chu: 'vỏ ố vàng' }] })
  const that = await rows(d, `select * from kho_bot_ds_serial() order by serial`)
  assert.equal(that.length, 2)
  assert.equal(that.find((x) => x.serial === 'F00000280UC600010045').su_kien_cuoi, 'lap_dat')
  assert.equal(that[0].trang_thai_nhan, 'Tồn kho')
  const test_ = await rows(d, `select * from kho_bot_ds_serial(true) where serial = 'F00000280UC600010045'`)
  assert.equal(test_[0].su_kien_cuoi, 'tinh_trang')
  assert.equal((await rows(d, `select * from kho_bot_lich_su()`)).length, 0)
  const ls = await rows(d, `select * from kho_bot_lich_su(true)`)
  assert.equal(ls.length, 1); assert.equal(ls[0].internal_code, 'CTS10NW')
  await ghi(d, { discord_msg_id: 'y', nguoi: 'A', test_batch: 'kenh-test', cho_duyet: [{ serial: 'NEW00000000000001' }] })
  assert.equal((await rows(d, `select * from kho_bot_ds_serial()`)).length, 2, 'serial chờ duyệt từ test không lẫn vào danh sách thật')
  assert.equal((await rows(d, `select * from kho_bot_ds_serial(true) where cho_duyet`)).length, 1)
})

test('dọn test: xoá sự kiện + serial chờ duyệt gắn nhãn; không đụng dữ liệu thật', async () => {
  const d = await db()
  await ghi(d, { ...TIN, test_batch: 'kenh-test', cho_duyet: [{ serial: 'NEW00000000000001' }], su_kien: [{ serial: 'F00000270UC600010040', su_kien: 'kho_nhap' }] })
  assert.equal((await rows(d, `select kho_bot_don_test('kenh-test') n`))[0].n, 2)
  assert.equal((await rows(d, `select count(*)::int n from serial_su_dung`))[0].n, 1, 'còn sự kiện lắp đặt thật')
  assert.equal((await rows(d, `select count(*)::int n from serial_pending`))[0].n, 0)
})

test('quyền: role kho_bot_serial chỉ gọi hàm, không đọc/ghi thẳng bảng; anon/authenticated không gọi được hàm', async () => {
  const d = await db()
  await d.exec(`set role kho_bot_serial`)
  assert.equal((await rows(d, `select count(*)::int n from kho_bot_ds_serial()`))[0].n, 2)
  await assert.rejects(d.query(`select * from serial_registry`), /permission denied/)
  await assert.rejects(d.query(`insert into serial_su_dung (serial, su_kien) values ('x','y')`), /permission denied/)
  await d.exec(`reset role; set role anon`)
  await assert.rejects(d.query(`select * from kho_bot_ds_serial()`), /permission denied/)
  await d.exec(`reset role`)
})

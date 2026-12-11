-- ════════════════════════════════════════════════════════════════════════════
-- DỮ LIỆU DEMO CSKH — phía ST (GWT-SalesTracking LOCAL, container supabase_db_gwt-platform)
-- ⚠️ CHỈ LOCAL. KHÔNG chạy lên Supabase cloud / production.
--
-- Chạy:   wsl.exe -e docker exec -i supabase_db_gwt-platform psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/seed-demo-cskh-st.sql
-- Cặp với: seed-demo-cskh-md.sql (cùng uuid khách / mã ticket / serial — app đọc MD khi CSKH_NGUON=md).
-- Gỡ:     supabase/demo/xoa-demo-cskh.sql (xoá đúng các dòng demo theo id/mã cố định).
--
-- Chạy lại được (ON CONFLICT DO NOTHING). Chỉ THÊM dòng; dòng duy nhất bị UPDATE là dòng ticket_may do trigger
-- tự tạo cho chính ticket demo. Ngày tính theo current_date lúc chạy lần đầu.
-- Dấu nhận biết: khách id dddd0000-…, ma_kh KH-DEMO-0x, SĐT 0999000xxx, serial S-DEMO-* / TAM-DEMO-*, ticket TK-DEMO-1xx..6xx
-- (không dùng DEMO-<số>: app chặn lưu mã đó, xem app/ticket/_danh-sach/chung.tsx laDemo).
-- ════════════════════════════════════════════════════════════════════════════
begin;

-- ── Khách ────────────────────────────────────────────────────────────────────
-- 01 công ty, kênh tay · 02 cá nhân, kênh máy điền · 03 kênh trống, máy chưa kích hoạt BH · 04 chờ duyệt
-- 05 thiếu SĐT + thiếu địa chỉ (/khach "cần sửa") · 06/07 cặp tên gần trùng (/khach/gop)
insert into public.cs_customers
  (id, ma_kh, full_name, primary_phone, province, address, needs_phone, notes, trang_thai, source,
   channel_id, channel_tu_dong, ten_cty, mst, dia_chi_cty, sdt_cty, email_cty, email, nguoi_dai_dien, chuc_vu_dai_dien, created_at)
values
  ('dddd0000-0000-4000-8000-000000000001', 'KH-DEMO-01', 'Nhà hàng Demo Sen Vàng (seed)', '0999000101', 'Hà Nội', -- pii-ok: số giả
   '12 Phố Demo, Phường Demo Hoàn Kiếm', false, 'Khách demo seed — nhà hàng, 3 máy', 'da_duyet', 'demo-seed',
   82, false, 'Công ty TNHH Demo Sen Vàng', '0109999901', '12 Phố Demo, Hoàn Kiếm, Hà Nội', '0999000111', -- pii-ok: số giả
   'ketoan.senvang@example.com', 'senvang.demo@example.com', 'Demo Nguyễn Văn Chủ', 'Giám đốc', now() - interval '210 days'),
  ('dddd0000-0000-4000-8000-000000000002', 'KH-DEMO-02', 'Chị Demo Lan Anh (seed)', '0999000102', 'TP Hồ Chí Minh', -- pii-ok: số giả
   '45 Đường Demo, Phường Demo Bến Nghé', false, null, 'da_duyet', 'demo-seed',
   88, true, null, null, null, null, null, 'lananh.demo@example.com', null, null, now() - interval '400 days'),
  ('dddd0000-0000-4000-8000-000000000003', 'KH-DEMO-03', 'Anh Demo Minh Quân (seed)', '0999000103', 'Đà Nẵng', -- pii-ok: số giả
   '7 Kiệt Demo, Phường Demo Hải Châu', false, null, 'da_duyet', 'demo-seed',
   null, false, null, null, null, null, null, null, null, null, now() - interval '20 days'),
  ('dddd0000-0000-4000-8000-000000000004', 'KH-DEMO-04', 'Khách Demo Chờ Duyệt (seed)', '0999000104', 'Hải Phòng', -- pii-ok: số giả
   '9 Ngõ Demo, Phường Demo Lê Chân', false, 'Khách tự đăng ký BH qua form — chờ duyệt', 'cho_duyet', 'demo-seed',
   null, false, null, null, null, null, null, null, null, null, now() - interval '2 days'),
  ('dddd0000-0000-4000-8000-000000000005', 'KH-DEMO-05', 'Cô Demo Thiếu SĐT (seed)', null, 'Hà Nội',
   null, true, 'SĐT trong file gốc sai định dạng — cần xin lại', 'da_duyet', 'demo-seed',
   93, false, null, null, null, null, null, null, null, null, now() - interval '300 days'),
  ('dddd0000-0000-4000-8000-000000000006', 'KH-DEMO-06', 'Anh Trần Demo Bình', '0999000106', 'Hà Nội', -- pii-ok: số giả
   '88 Phố Demo, Phường Demo Cầu Giấy', false, null, 'da_duyet', 'demo-seed',
   91, false, null, null, null, null, null, null, null, null, now() - interval '150 days'),
  ('dddd0000-0000-4000-8000-000000000007', 'KH-DEMO-07', 'Anh Trần Demo Bình (Zalo cũ)', '0999000107', 'Hà Nội', -- pii-ok: số giả
   '88 Phố Demo, Cầu Giấy', false, 'Hồ sơ tạo trùng từ Zalo — nghi trùng KH-DEMO-06', 'da_duyet', 'demo-seed',
   91, true, null, null, null, null, null, null, null, null, now() - interval '30 days')
on conflict do nothing;

insert into public.customer_contacts (id, customer_id, ma_kh, phone, contact_name, role, is_primary, zalo_ok, ghi_chu) values
  ('dddd0001-0000-4000-8000-000000000011', 'dddd0000-0000-4000-8000-000000000001', 'KH-DEMO-01', '0999000101', 'Demo Nguyễn Văn Chủ', 'owner', true, true, 'Chủ nhà hàng'), -- pii-ok: số giả
  ('dddd0001-0000-4000-8000-000000000012', 'dddd0000-0000-4000-8000-000000000001', 'KH-DEMO-01', '0999000121', 'Demo Quản Lý Bếp', 'manager', false, true, 'Gọi khi KT tới lắp / bảo trì'), -- pii-ok: số giả
  ('dddd0001-0000-4000-8000-000000000021', 'dddd0000-0000-4000-8000-000000000002', 'KH-DEMO-02', '0999000122', 'Demo Chồng Chị Lan Anh', 'family', false, false, 'Không dùng Zalo'), -- pii-ok: số giả
  ('dddd0001-0000-4000-8000-000000000061', 'dddd0000-0000-4000-8000-000000000006', 'KH-DEMO-06', '0999000126', 'Demo Giúp Việc', 'helper', false, true, null) -- pii-ok: số giả
on conflict do nothing;

insert into public.customer_addresses (id, customer_id, ma_kh, dia_chi, tinh, loai, ghi_chu) values
  ('dddd0002-0000-4000-8000-000000000011', 'dddd0000-0000-4000-8000-000000000001', 'KH-DEMO-01', '12 Phố Demo, Phường Demo Hoàn Kiếm', 'Hà Nội', 'cty', 'Văn phòng'),
  ('dddd0002-0000-4000-8000-000000000012', 'dddd0000-0000-4000-8000-000000000001', 'KH-DEMO-01', 'Bếp tầng 2, 14 Phố Demo, Phường Demo Hoàn Kiếm', 'Hà Nội', 'lap_dat', 'Lối vào sau, gửi xe ngõ bên'),
  ('dddd0002-0000-4000-8000-000000000021', 'dddd0000-0000-4000-8000-000000000002', 'KH-DEMO-02', 'Căn hộ Demo 1203, Toà Demo, Phường Demo Thảo Điền', 'TP Hồ Chí Minh', 'nha', null)
on conflict do nothing;

-- ── Kho serial (/serial) ────────────────────────────────────────────────────
insert into public.serial_registry (serial, code, internal_code, ten_noi_bo, po, source_file, trang_thai) values
  ('S-DEMO-101', 'GTUN-8500XDS-G', 'GTUN-8500XDS-G', 'demo seed', 'PO-DEMO', 'demo-seed', 'da_lap'),
  ('S-DEMO-102', 'CTS20NG', 'CTS20NG', 'Máy lọc nước GE CTS20', 'PO-DEMO', 'demo-seed', 'da_lap'),
  ('S-DEMO-201', 'CTD50NG', 'CTD50NG', 'Máy lọc nước GE CTD50', 'PO-DEMO', 'demo-seed', 'da_lap'),
  ('S-DEMO-301', 'GTUN-5800EN-G', 'GTUN-5800EN-G', 'demo seed', 'PO-DEMO', 'demo-seed', 'da_lap'),
  ('S-DEMO-501', 'GEUT-50B04-G', 'GEUT-50B04-G', 'demo seed', 'PO-DEMO', 'demo-seed', 'da_lap'),
  ('S-DEMO-601', 'CTS10NB', 'CTS10NB', 'Máy lọc nước GE CTS10 (màu đen)', 'PO-DEMO', 'demo-seed', 'da_lap'),
  ('S-DEMO-901', 'CTS10NW', 'CTS10NW', 'Máy lọc nước GE CTS10 (màu trắng)', 'PO-DEMO', 'demo-seed', 'ton_kho')
on conflict do nothing;

-- ── Máy đã lắp + bảo hành ───────────────────────────────────────────────────
insert into public.installed_base (serial, internal_code, customer_id, install_date, install_address, status, cho_serial, ghi_chu, channel_source) values
  ('S-DEMO-101',   'GTUN-8500XDS-G', 'dddd0000-0000-4000-8000-000000000001', current_date - 200, 'Bếp tầng 2, 14 Phố Demo', 'active', false, 'Máy chính bếp', 'demo-seed'),
  ('S-DEMO-102',   'CTS20NG',        'dddd0000-0000-4000-8000-000000000001', current_date - 345, 'Quầy bar tầng 1',          'active', false, null, 'demo-seed'),
  ('TAM-DEMO-103', 'CTS10NW',        'dddd0000-0000-4000-8000-000000000001', current_date - 5,   'Phòng VIP tầng 3',         'active', true,  'Kích hoạt BH trước, chờ KT gửi serial thật', 'demo-seed'),
  ('S-DEMO-201',   'CTD50NG',        'dddd0000-0000-4000-8000-000000000002', current_date - 400, 'Căn hộ Demo 1203',         'active', false, null, 'demo-seed'),
  ('S-DEMO-301',   'GTUN-5800EN-G',  'dddd0000-0000-4000-8000-000000000003', current_date - 14,  '7 Kiệt Demo',              'active', false, 'Lắp xong, khách chưa kích hoạt BH', 'demo-seed'),
  ('S-DEMO-501',   'GEUT-50B04-G',   'dddd0000-0000-4000-8000-000000000005', current_date - 300, null,                       'active', false, null, 'demo-seed'),
  ('S-DEMO-601',   'CTS10NB',        'dddd0000-0000-4000-8000-000000000006', current_date - 150, '88 Phố Demo',              'active', false, null, 'demo-seed')
on conflict do nothing;

-- BH: 101 còn hạn · 102 sắp hết (≤30 ngày) · TAM còn hạn · 201 hết hạn máy, còn hạn lõi · 501 còn hạn · 601 còn hạn
-- 301 KHÔNG có dòng BH → /bh-cho-kich-hoat
insert into public.warranty (serial, activated, start_date, full_end, core_end, policy_note) values
  ('S-DEMO-101',   true, current_date - 200, current_date + 530, current_date + 165, 'demo seed'),
  ('S-DEMO-102',   true, current_date - 345, current_date + 20,  current_date + 20,  'demo seed — sắp hết hạn'),
  ('TAM-DEMO-103', true, current_date - 5,   current_date + 725, current_date + 360, 'demo seed — kích hoạt bằng mã tạm'),
  ('S-DEMO-201',   true, current_date - 400, current_date - 35,  current_date + 330, 'demo seed — hết hạn máy'),
  ('S-DEMO-501',   true, current_date - 300, current_date + 430, current_date + 65,  'demo seed'),
  ('S-DEMO-601',   true, current_date - 150, current_date + 580, current_date + 215, 'demo seed')
on conflict do nothing;

-- ── Kỹ thuật viên (hồ sơ KT, nối dev.kythuat@gwt.vn → /ky-thuat/cua-toi) ─────
insert into public.ky_thuat (id, ten, sdt, vung, tinh, email, la_ctv, hoat_dong) values
  ('dddd0008-0000-4000-8000-000000000001', 'KTV Demo Phong (seed)', '0999000181', 'Hà Nội', 'Hà Nội', 'dev.kythuat@gwt.vn', false, true) -- pii-ok: số giả
on conflict do nothing;

-- ── Ticket ───────────────────────────────────────────────────────────────────
-- staff ST: dev.cs 53477c65… · dev.csm c7cd070a… · dev.kythuat 7631b363…
insert into public.tickets
  (ticket_code, customer_id, serial, ticket_type, state, description, last_note, note, province, khan,
   cs_phu_trach, ky_thuat, kt_ho_so, ngay_bao, cs_theo_doi, created_at)
values
  ('TK-DEMO-101', 'dddd0000-0000-4000-8000-000000000001', 'S-DEMO-101', 'Bảo hành', 'Open',
   'Máy bếp không ra nước nóng từ sáng, đèn báo nhấp nháy', 'Đã hẹn KT qua kiểm tra', 'Khách VIP — gọi trước 30 phút', 'Hà Nội', true,
   '53477c65-4d83-4687-a002-fb00e3713713', '7631b363-9d1b-43b1-be44-65863d638ea5', 'dddd0008-0000-4000-8000-000000000001',
   current_date - 3, 'Hiền', now() - interval '3 days'),
  ('TK-DEMO-102', 'dddd0000-0000-4000-8000-000000000001', 'S-DEMO-102', 'Bảo hành', 'Done',
   'App không cập nhật lưu lượng, mất Wifi', 'Đã hướng dẫn kết nối lại Wifi', null, 'Hà Nội', false,
   '53477c65-4d83-4687-a002-fb00e3713713', null, null, current_date - 40, null, now() - interval '40 days'),
  ('TK-DEMO-103', 'dddd0000-0000-4000-8000-000000000001', null, 'Yêu cầu bảo trì', 'Cancel',
   'Khách hỏi đổi lịch bảo trì — đã có lịch sẵn nên huỷ', null, null, 'Hà Nội', false,
   null, null, null, current_date - 60, null, now() - interval '60 days'),
  ('TK-DEMO-201', 'dddd0000-0000-4000-8000-000000000002', 'S-DEMO-201', 'Yêu cầu bảo hành', 'Open',
   'Lọc rất chậm, 2 tiếng chưa đầy bình 2L', null, null, 'TP Hồ Chí Minh', false,
   null, null, null, current_date - 1, null, now() - interval '1 day'),
  ('TK-DEMO-202', 'dddd0000-0000-4000-8000-000000000002', 'S-DEMO-201', 'Bảo hành', 'Done',
   'Máy kêu to khi bơm', 'Đã thay bơm', null, 'TP Hồ Chí Minh', true,
   'c7cd070a-879d-4d6d-b37e-45a30979ffa8', '7631b363-9d1b-43b1-be44-65863d638ea5', 'dddd0008-0000-4000-8000-000000000001',
   current_date - 90, 'Kiều Trang', now() - interval '90 days'),
  ('TK-DEMO-301', 'dddd0000-0000-4000-8000-000000000003', 'S-DEMO-301', 'Bảo hành', 'Open',
   'Máy kêu to sau khi lắp 1 tuần', null, null, 'Đà Nẵng', false,
   null, '7631b363-9d1b-43b1-be44-65863d638ea5', 'dddd0008-0000-4000-8000-000000000001', current_date - 6, null, now() - interval '6 days'),
  ('TK-DEMO-501', 'dddd0000-0000-4000-8000-000000000005', 'S-DEMO-501', 'Than phiền về chất lượng nước', 'Done',
   'Khách đo TDS thấy cao bất thường', 'Đã thay lõi, đo lại đạt', null, 'Hà Nội', false,
   '53477c65-4d83-4687-a002-fb00e3713713', null, null, current_date - 120, null, now() - interval '120 days'),
  ('TK-DEMO-601', 'dddd0000-0000-4000-8000-000000000006', 'S-DEMO-601', 'Rò rỉ nước', 'Open',
   'Rò nước dưới đáy máy, lần thứ 3 trong 2 tháng', 'Khách bực, đòi đổi máy', 'Ưu tiên — khách doạ review xấu', 'Hà Nội', true,
   'c7cd070a-879d-4d6d-b37e-45a30979ffa8', null, null, current_date - 55, 'Tuyết Trang', now() - interval '55 days'),
  ('TK-DEMO-602', 'dddd0000-0000-4000-8000-000000000007', null, 'Rò rỉ nước', 'Cancel',
   'Trùng ticket TK-DEMO-601 (khách gọi số khác)', null, null, 'Hà Nội', false,
   null, null, null, current_date - 20, null, now() - interval '20 days')
on conflict do nothing;

-- Dòng máy (ticket_may): trigger trg_tickets_tao_dong_may đã tự tạo dòng thu_tu 1 → gán mã lỗi demo cho đúng dòng đó.
update public.ticket_may m set loi_code = v.loi, trang_thai = v.tt, huong_xu_ly = v.hxl, huong_xu_ly_nguon = v.nguon_hxl
from (values
  ('TK-DEMO-101', 'KHONG-RA-NUOC',     'dang_xu_ly', null::text, null::text),
  ('TK-DEMO-102', 'WIFI-IOT',          'da_xu_ly',   'Hướng dẫn khách reset Wifi trên app', 'cs'),
  ('TK-DEMO-103', 'DV-THAY-LOI',       'khong_loi',  null, null),
  ('TK-DEMO-201', 'CTD50-LOC-CHAM',    'dang_xu_ly', null, null),
  ('TK-DEMO-202', 'HONG-BOM',          'da_xu_ly',   'Thay bơm mới', 'cs'),
  ('TK-DEMO-301', 'MAY-KEU-TO',        'dang_xu_ly', null, null),
  ('TK-DEMO-501', 'NUOC-VUOT-CHUAN',   'da_xu_ly',   'Thay lõi RO, đo lại TDS đạt', 'cs'),
  ('TK-DEMO-601', 'CTS10-RO-RI',       'dang_xu_ly', null, null),
  ('TK-DEMO-602', 'CHUA_PHAN_LOAI',    'khong_loi',  null, null)
) as v(ma, loi, tt, hxl, nguon_hxl)
where m.ticket_code = v.ma and m.nguon = 'tu_dong';

-- Ticket 101 có máy thứ hai (S-DEMO-102 cùng khách) báo lỗi Wifi.
insert into public.ticket_may (id, ticket_code, thu_tu, serial, internal_code, loi_code, mo_ta, trang_thai, nguon, tao_boi) values
  ('dddd0003-0000-4000-8000-000000000101', 'TK-DEMO-101', 2, 'S-DEMO-102', 'CTS20NG', 'WIFI-IOT', 'Máy quầy bar cũng mất Wifi', 'dang_xu_ly', 'app', 'dev.cs@gwt.vn')
on conflict do nothing;

-- Lần lỗi lặp lại (ST bắt đầu từ lần 2; lần 1 = chính ticket).
insert into public.ticket_lan_loi (id, ticket_code, lan, mo_ta, xu_ly, tao_boi, ngay) values
  ('dddd0005-0000-4000-8000-000000000101', 'TK-DEMO-101', 2, 'Hôm sau lại không ra nước nóng', null, 'dev.cs@gwt.vn', current_date - 1),
  ('dddd0005-0000-4000-8000-000000000601', 'TK-DEMO-601', 2, 'Rò lại sau 3 tuần', 'Siết lại khớp nối đáy', 'dev.cs@gwt.vn', current_date - 34),
  ('dddd0005-0000-4000-8000-000000000602', 'TK-DEMO-601', 3, 'Rò lần 3, nước tràn ra sàn', null, 'dev.csm@gwt.vn', current_date - 4)
on conflict do nothing;

insert into public.ticket_note (id, ticket_code, noi_dung, tac_gia, created_at) values
  ('dddd0004-0000-4000-8000-000000000101', 'TK-DEMO-101', 'Seed — Khách gọi báo không ra nước nóng, đèn đỏ nhấp nháy.', 'Dev CSKH', now() - interval '3 days'),
  ('dddd0004-0000-4000-8000-000000000102', 'TK-DEMO-101', 'Seed — Đã hẹn KT Phong qua kiểm tra chiều thứ Năm.', 'Dev CSKH', now() - interval '2 days'),
  ('dddd0004-0000-4000-8000-000000000103', 'TK-DEMO-101', 'Seed — KT báo nghi hỏng rơ-le gia nhiệt, cần linh kiện.', 'Dev Kỹ thuật', now() - interval '1 day'),
  ('dddd0004-0000-4000-8000-000000000201', 'TK-DEMO-202', 'Seed — Đã thay bơm, khách xác nhận hết kêu.', 'Dev Trưởng CSKH', now() - interval '85 days'),
  ('dddd0004-0000-4000-8000-000000000601', 'TK-DEMO-601', 'Seed — Khách yêu cầu đổi máy mới, chờ trưởng CS duyệt.', 'Dev Trưởng CSKH', now() - interval '4 days')
on conflict do nothing;

-- ── Bảo trì (/bao-tri, /nuoc, /bao-tri/map, /bao-tri/len-lich) ──────────────
insert into public.maintenance_plan
  (id, customer_id, serial, source_folder, source_customer_name, source_phone, bo_may, loai_goi, ngay_ky_hd, so_nam, chu_ky_thang, tong_lan, ngay_bat_dau, vung, trang_thai, ghi_chu)
values
  ('dddd0006-0000-4000-8000-000000000001', 'dddd0000-0000-4000-8000-000000000001', 'S-DEMO-101', 'DEMO-01. Nhà hàng Demo Sen Vàng (seed)',
   'Nhà hàng Demo Sen Vàng (seed)', '0999000101', 'GTUN-8500XDS-G', 'hop_dong', current_date - 200, 1, 3, 4, current_date - 200, 'bac', 'dang_hoat_dong', 'demo seed'), -- pii-ok: số giả
  ('dddd0006-0000-4000-8000-000000000002', 'dddd0000-0000-4000-8000-000000000002', 'S-DEMO-201', 'DEMO-02. Chị Demo Lan Anh (seed)',
   'Chị Demo Lan Anh (seed)', '0999000102', 'CTD50NG', 'tang_noi_bo', null, 1, 4, 3, current_date - 260, 'nam', 'dang_hoat_dong', 'demo seed — còn 1 lượt'), -- pii-ok: số giả
  ('dddd0006-0000-4000-8000-000000000003', null, null, 'DEMO-99. Chị Demo Hồng Nhung (seed) - CTS10',
   'Chị Demo Hồng Nhung (seed)', '0999000199', 'CTS10NW', 'hop_dong', current_date - 30, 1, 6, 2, current_date - 30, null, 'dang_hoat_dong', 'demo seed — chưa khớp khách') -- pii-ok: số giả
on conflict do nothing;

insert into public.maintenance_visit
  (id, plan_id, asana_task_id, section, ten_task, lan_thu, due_date, completed_at,
   tds_truoc, tds_sau, ph_truoc, ph_sau, do_cung_truoc, do_cung_sau, clo_truoc, clo_sau, ket_qua_ghi_chu)
values
  ('dddd0007-0000-4000-8000-000000000011', 'dddd0006-0000-4000-8000-000000000001', 'DEMO-SEED-0011', 'Nhà hàng Demo Sen Vàng - 8500', 'DemoSenVang_8500_HN_BT1', 1, current_date - 190, now() - interval '188 days',
   185, 12, 7.4, 7.1, 160, 15, 0.3, 0, 'Nước ổn, thay lõi PP'),
  ('dddd0007-0000-4000-8000-000000000012', 'dddd0006-0000-4000-8000-000000000001', 'DEMO-SEED-0012', 'Nhà hàng Demo Sen Vàng - 8500', 'DemoSenVang_8500_HN_BT2', 2, current_date - 100, now() - interval '97 days',
   210, 25, 7.6, 7.2, 190, 30, 0.5, 0.05, 'TDS đầu vào tăng, dặn khách theo dõi'),
  ('dddd0007-0000-4000-8000-000000000013', 'dddd0006-0000-4000-8000-000000000001', 'DEMO-SEED-0013', 'Nhà hàng Demo Sen Vàng - 8500', 'DemoSenVang_8500_HN_BT3', 3, current_date - 10, null,
   null, null, null, null, null, null, null, null, null),
  ('dddd0007-0000-4000-8000-000000000014', 'dddd0006-0000-4000-8000-000000000001', 'DEMO-SEED-0014', 'Nhà hàng Demo Sen Vàng - 8500', 'DemoSenVang_8500_HN_BT4', 4, current_date + 80, null,
   null, null, null, null, null, null, null, null, null),
  ('dddd0007-0000-4000-8000-000000000021', 'dddd0006-0000-4000-8000-000000000002', 'DEMO-SEED-0021', 'Chị Demo Lan Anh - CTD50', 'DemoLanAnh_CTD50_HCM_BT1', 1, current_date - 140, now() - interval '139 days',
   95, 8, 7.0, 7.0, 80, 6, 0.1, 0, null),
  ('dddd0007-0000-4000-8000-000000000022', 'dddd0006-0000-4000-8000-000000000002', 'DEMO-SEED-0022', 'Chị Demo Lan Anh - CTD50', 'DemoLanAnh_CTD50_HCM_BT2', 2, current_date - 20, now() - interval '18 days',
   120, 30, 7.8, 7.3, 140, 40, 0.2, 0, 'TDS sau lọc hơi cao — hẹn thay lõi lượt sau'),
  ('dddd0007-0000-4000-8000-000000000023', 'dddd0006-0000-4000-8000-000000000002', 'DEMO-SEED-0023', 'Chị Demo Lan Anh - CTD50', 'DemoLanAnh_CTD50_HCM_BT3', 3, current_date + 15, null,
   null, null, null, null, null, null, null, null, null),
  ('dddd0007-0000-4000-8000-000000000031', 'dddd0006-0000-4000-8000-000000000003', 'DEMO-SEED-0031', 'Chị Demo Hồng Nhung - CTS10', 'DemoHongNhung_CTS10_HN_BT1', 1, current_date + 20, null,
   null, null, null, null, null, null, null, null, null)
on conflict do nothing;

-- ── Lịch kỹ thuật (/ky-thuat/lich) ──────────────────────────────────────────
insert into public.lich_ky_thuat (id, ky_thuat_id, ngay, customer_id, dia_chi, tinh, ghi_chu, trang_thai) values
  ('dddd0009-0000-4000-8000-000000000001', 'dddd0008-0000-4000-8000-000000000001', current_date + 2, 'dddd0000-0000-4000-8000-000000000001',
   'Bếp tầng 2, 14 Phố Demo, Phường Demo Hoàn Kiếm', 'Hà Nội', 'Seed — mang rơ-le gia nhiệt + lõi PP', 'hen'),
  ('dddd0009-0000-4000-8000-000000000002', 'dddd0008-0000-4000-8000-000000000001', current_date - 3, 'dddd0000-0000-4000-8000-000000000006',
   '88 Phố Demo, Phường Demo Cầu Giấy', 'Hà Nội', 'Seed — kiểm tra rò đáy CTS10', 'xong')
on conflict do nothing;

insert into public.lich_ky_thuat_viec (id, lich_id, loai_viec, ref, mo_ta, so_tien) values
  ('dddd000a-0000-4000-8000-000000000011', 'dddd0009-0000-4000-8000-000000000001', 'ticket',   'TK-DEMO-101', 'Sửa máy không ra nước nóng', null),
  ('dddd000a-0000-4000-8000-000000000012', 'dddd0009-0000-4000-8000-000000000001', 'bao_tri',  'dddd0007-0000-4000-8000-000000000013', 'GTUN-8500XDS-G · lần 3 (quá hạn)', null),
  ('dddd000a-0000-4000-8000-000000000013', 'dddd0009-0000-4000-8000-000000000001', 'thu_tien', null, 'Thu phí linh kiện ngoài BH', 450000),
  ('dddd000a-0000-4000-8000-000000000021', 'dddd0009-0000-4000-8000-000000000002', 'ticket',   'TK-DEMO-601', 'Kiểm tra rò đáy', null)
on conflict do nothing;

commit;

-- ════════════════════════════════════════════════════════════════════════════
-- DỮ LIỆU DEMO CSKH — phía MD (GWT-Masterdata LOCAL, container supabase_db_GWT-Masterdata)
-- ⚠️ CHỈ LOCAL. KHÔNG chạy lên Supabase cloud / production Masterdata.
--
-- Chạy:   wsl.exe -e docker exec -i supabase_db_GWT-Masterdata psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/demo/seed-demo-cskh-md.sql
-- Chạy SAU seed-demo-cskh-st.sql. Khi apps/web/.env.local có CSKH_NGUON=md, app đọc ở đây: hồ sơ khách + SĐT phụ,
-- danh sách / chi tiết ticket, máy của khách, lần lỗi (customer_care.issue_reports), trạng thái kiểu Notion.
-- Gỡ:     supabase/demo/xoa-demo-cskh.sql (phần MD ở cuối file đó).
--
-- Cùng uuid khách / mã ticket / serial với phía ST. Chạy lại được (ON CONFLICT DO NOTHING), chỉ THÊM dòng.
-- Thêm cả: staff dev.*@gwt.vn + customer_care.staff_links (để tên CS/KT hiện trên ticket MD) và mã lỗi
-- customer_care.issue_codes trùng mã ST (source = 'demo-seed') để lần lỗi MD dùng cùng mã với ST.
-- ════════════════════════════════════════════════════════════════════════════
begin;

-- ── Nhân viên dev (email trùng tài khoản đăng nhập local) + nối id staff ST → email MD ──
insert into public.staff (email, full_name, roles, active, loai) values
  ('dev.admin@gwt.vn',   'Dev Admin',       '{cskh}',     true, 'nhan_vien'),
  ('dev.cs@gwt.vn',      'Dev CSKH',        '{cskh}',     true, 'nhan_vien'),
  ('dev.csm@gwt.vn',     'Dev Trưởng CSKH', '{cskh}',     true, 'nhan_vien'),
  ('dev.kythuat@gwt.vn', 'Dev Kỹ thuật',    '{ky_thuat}', true, 'nhan_vien')
on conflict do nothing;

insert into customer_care.staff_links (source_staff_id, target_email, source_active, verified_at) values
  ('40a064ed-8435-4c83-87df-e850da8b93db', 'dev.admin@gwt.vn',   true, now()),
  ('53477c65-4d83-4687-a002-fb00e3713713', 'dev.cs@gwt.vn',      true, now()),
  ('c7cd070a-879d-4d6d-b37e-45a30979ffa8', 'dev.csm@gwt.vn',     true, now()),
  ('7631b363-9d1b-43b1-be44-65863d638ea5', 'dev.kythuat@gwt.vn', true, now())
on conflict do nothing;

-- ── Mã lỗi dùng ở ticket demo (cùng mã ST loi_danh_muc) ─────────────────────
insert into customer_care.issue_codes (code, group_code, name, source, status, sort_order) values
  ('KHONG-RA-NUOC',   'KHONG-RA-NUOC',   'Máy không ra nước',                       'demo-seed', 'da_duyet', 900),
  ('WIFI-IOT',        'WIFI-IOT',        'Không kết nối Wifi / app không cập nhật', 'demo-seed', 'da_duyet', 901),
  ('DV-THAY-LOI',     'DV-THAY-LOI',     'Yêu cầu thay lõi lọc (không phải lỗi)',   'demo-seed', 'da_duyet', 902),
  ('CTD50-LOC-CHAM',  'CTD50-BINH-E4',   'CTD50: lọc quá chậm / không vận hành lọc','demo-seed', 'da_duyet', 903),
  ('HONG-BOM',        null,              'Hỏng bơm',                                'demo-seed', 'da_duyet', 904),
  ('MAY-KEU-TO',      null,              'Máy kêu to / tiếng ồn bất thường',        'demo-seed', 'da_duyet', 905),
  ('NUOC-VUOT-CHUAN', 'CHAT-LUONG-NUOC', 'Chất lượng nước: chỉ tiêu vượt chuẩn',    'demo-seed', 'da_duyet', 906),
  ('CTS10-RO-RI',     'CTS10-RO-RI',     'CTS10: rò rỉ nước',                       'demo-seed', 'da_duyet', 907)
on conflict do nothing;

-- ── Khách (ten_kd / dia_chi_kd: MD là cột thường → tự điền, cùng kiểu bỏ dấu của view customer_care.v_tickets) ──
insert into public.customers
  (id, ma_kh, full_name, primary_phone, province, address, needs_phone, notes, trang_thai, source,
   channel_id, channel_tu_dong, ten_cty, mst, dia_chi_cty, sdt_cty, email_cty, email, nguoi_dai_dien, chuc_vu_dai_dien, created_at,
   ten_kd, dia_chi_kd)
select v.*,
  lower(replace(replace(unaccent(v.full_name), 'đ', 'd'), 'Đ', 'D')),
  lower(replace(replace(unaccent(coalesce(v.address, '') || ' ' || coalesce(v.province, '')), 'đ', 'd'), 'Đ', 'D'))
from (values
  ('dddd0000-0000-4000-8000-000000000001'::uuid, 'KH-DEMO-01', 'Nhà hàng Demo Sen Vàng (seed)', '0999000101', 'Hà Nội', -- pii-ok: số giả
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
) as v(id, ma_kh, full_name, primary_phone, province, address, needs_phone, notes, trang_thai, source,
       channel_id, channel_tu_dong, ten_cty, mst, dia_chi_cty, sdt_cty, email_cty, email, nguoi_dai_dien, chuc_vu_dai_dien, created_at)
on conflict do nothing;

insert into public.customer_contacts (id, customer_id, ma_kh, phone, contact_name, role, is_primary, zalo_ok, ghi_chu) values
  ('dddd0001-0000-4000-8000-000000000011', 'dddd0000-0000-4000-8000-000000000001', 'KH-DEMO-01', '0999000101', 'Demo Nguyễn Văn Chủ', 'owner', true, true, 'Chủ nhà hàng'), -- pii-ok: số giả
  ('dddd0001-0000-4000-8000-000000000012', 'dddd0000-0000-4000-8000-000000000001', 'KH-DEMO-01', '0999000121', 'Demo Quản Lý Bếp', 'manager', false, true, 'Gọi khi KT tới lắp / bảo trì'), -- pii-ok: số giả
  ('dddd0001-0000-4000-8000-000000000021', 'dddd0000-0000-4000-8000-000000000002', 'KH-DEMO-02', '0999000122', 'Demo Chồng Chị Lan Anh', 'family', false, false, 'Không dùng Zalo'), -- pii-ok: số giả
  ('dddd0001-0000-4000-8000-000000000061', 'dddd0000-0000-4000-8000-000000000006', 'KH-DEMO-06', '0999000126', 'Demo Giúp Việc', 'helper', false, true, null) -- pii-ok: số giả
on conflict do nothing;

-- ── Máy + bảo hành (giống ST; mã tạm TAM-DEMO-103 → machine_details.waiting_for_serial) ──
insert into public.installed_base (serial, internal_code, customer_id, install_date, install_address, status, ghi_chu, channel_source) values
  ('S-DEMO-101',   'GTUN-8500XDS-G', 'dddd0000-0000-4000-8000-000000000001', current_date - 200, 'Bếp tầng 2, 14 Phố Demo', 'active', 'Máy chính bếp', 'demo-seed'),
  ('S-DEMO-102',   'CTS20NG',        'dddd0000-0000-4000-8000-000000000001', current_date - 345, 'Quầy bar tầng 1',          'active', null, 'demo-seed'),
  ('TAM-DEMO-103', 'CTS10NW',        'dddd0000-0000-4000-8000-000000000001', current_date - 5,   'Phòng VIP tầng 3',         'active', 'Kích hoạt BH trước, chờ KT gửi serial thật', 'demo-seed'),
  ('S-DEMO-201',   'CTD50NG',        'dddd0000-0000-4000-8000-000000000002', current_date - 400, 'Căn hộ Demo 1203',         'active', null, 'demo-seed'),
  ('S-DEMO-301',   'GTUN-5800EN-G',  'dddd0000-0000-4000-8000-000000000003', current_date - 14,  '7 Kiệt Demo',              'active', 'Lắp xong, khách chưa kích hoạt BH', 'demo-seed'),
  ('S-DEMO-501',   'GEUT-50B04-G',   'dddd0000-0000-4000-8000-000000000005', current_date - 300, null,                       'active', null, 'demo-seed'),
  ('S-DEMO-601',   'CTS10NB',        'dddd0000-0000-4000-8000-000000000006', current_date - 150, '88 Phố Demo',              'active', null, 'demo-seed')
on conflict do nothing;

insert into customer_care.machine_details (serial, waiting_for_serial) values ('TAM-DEMO-103', true)
on conflict do nothing;

insert into public.warranty (serial, activated, start_date, full_end, core_end, policy_note) values
  ('S-DEMO-101',   true, current_date - 200, current_date + 530, current_date + 165, 'demo seed'),
  ('S-DEMO-102',   true, current_date - 345, current_date + 20,  current_date + 20,  'demo seed — sắp hết hạn'),
  ('TAM-DEMO-103', true, current_date - 5,   current_date + 725, current_date + 360, 'demo seed — kích hoạt bằng mã tạm'),
  ('S-DEMO-201',   true, current_date - 400, current_date - 35,  current_date + 330, 'demo seed — hết hạn máy'),
  ('S-DEMO-501',   true, current_date - 300, current_date + 430, current_date + 65,  'demo seed'),
  ('S-DEMO-601',   true, current_date - 150, current_date + 580, current_date + 215, 'demo seed')
on conflict do nothing;

-- ── Ticket (cs_phu_trach / ky_thuat = id staff ST; tên hiện qua staff_links) ──
insert into public.tickets
  (ticket_code, customer_id, serial, ticket_type, state, description, last_note, province, khan, cs_phu_trach, ky_thuat, created_at)
values
  ('TK-DEMO-101', 'dddd0000-0000-4000-8000-000000000001', 'S-DEMO-101', 'Bảo hành', 'Open',
   'Máy bếp không ra nước nóng từ sáng, đèn báo nhấp nháy', 'Đã hẹn KT qua kiểm tra', 'Hà Nội', true,
   '53477c65-4d83-4687-a002-fb00e3713713', '7631b363-9d1b-43b1-be44-65863d638ea5', now() - interval '3 days'),
  ('TK-DEMO-102', 'dddd0000-0000-4000-8000-000000000001', 'S-DEMO-102', 'Bảo hành', 'Done',
   'App không cập nhật lưu lượng, mất Wifi', 'Đã hướng dẫn kết nối lại Wifi', 'Hà Nội', false,
   '53477c65-4d83-4687-a002-fb00e3713713', null, now() - interval '40 days'),
  ('TK-DEMO-103', 'dddd0000-0000-4000-8000-000000000001', null, 'Yêu cầu bảo trì', 'Cancel',
   'Khách hỏi đổi lịch bảo trì — đã có lịch sẵn nên huỷ', null, 'Hà Nội', false, null, null, now() - interval '60 days'),
  ('TK-DEMO-201', 'dddd0000-0000-4000-8000-000000000002', 'S-DEMO-201', 'Yêu cầu bảo hành', 'Open',
   'Lọc rất chậm, 2 tiếng chưa đầy bình 2L', null, 'TP Hồ Chí Minh', false, null, null, now() - interval '1 day'),
  ('TK-DEMO-202', 'dddd0000-0000-4000-8000-000000000002', 'S-DEMO-201', 'Bảo hành', 'Done',
   'Máy kêu to khi bơm', 'Đã thay bơm', 'TP Hồ Chí Minh', true,
   'c7cd070a-879d-4d6d-b37e-45a30979ffa8', '7631b363-9d1b-43b1-be44-65863d638ea5', now() - interval '90 days'),
  ('TK-DEMO-301', 'dddd0000-0000-4000-8000-000000000003', 'S-DEMO-301', 'Bảo hành', 'Open',
   'Máy kêu to sau khi lắp 1 tuần', null, 'Đà Nẵng', false, null, '7631b363-9d1b-43b1-be44-65863d638ea5', now() - interval '6 days'),
  ('TK-DEMO-501', 'dddd0000-0000-4000-8000-000000000005', 'S-DEMO-501', 'Than phiền về chất lượng nước', 'Done',
   'Khách đo TDS thấy cao bất thường', 'Đã thay lõi, đo lại đạt', 'Hà Nội', false,
   '53477c65-4d83-4687-a002-fb00e3713713', null, now() - interval '120 days'),
  ('TK-DEMO-601', 'dddd0000-0000-4000-8000-000000000006', 'S-DEMO-601', 'Rò rỉ nước', 'Open',
   'Rò nước dưới đáy máy, lần thứ 3 trong 2 tháng', 'Khách bực, đòi đổi máy', 'Hà Nội', true,
   'c7cd070a-879d-4d6d-b37e-45a30979ffa8', null, now() - interval '55 days'),
  ('TK-DEMO-602', 'dddd0000-0000-4000-8000-000000000007', null, 'Rò rỉ nước', 'Cancel',
   'Trùng ticket TK-DEMO-601 (khách gọi số khác)', null, 'Hà Nội', false, null, null, now() - interval '20 days')
on conflict do nothing;

insert into customer_care.ticket_details (ticket_code, reported_on, cs_follow) values
  ('TK-DEMO-101', current_date - 3,  'Hiền'),
  ('TK-DEMO-202', current_date - 90, 'Kiều Trang'),
  ('TK-DEMO-601', current_date - 55, 'Tuyết Trang')
on conflict do nothing;

-- Trạng thái kiểu Notion (không có dòng = mặc định của nhóm). Chọn option theo NHÃN, thiếu option thì bỏ qua.
insert into customization.ticket_extras (ticket_code, status_option_id, status_since)
select v.ma, o.id, now() - v.tu
from (values ('TK-DEMO-101', 'Chờ kỹ thuật', interval '2 days'),
             ('TK-DEMO-301', 'Chờ linh kiện / hãng', interval '1 day'),
             ('TK-DEMO-601', 'Chờ khách', interval '4 days'),
             ('TK-DEMO-202', 'Đã đổi máy', interval '85 days'),
             ('TK-DEMO-602', 'Trùng ticket', interval '20 days')) as v(ma, nhan, tu)
join customization.field_options o
  on o.table_name = 'tickets' and o.field_key = 'trang_thai' and o.label = v.nhan and o.hidden_at is null
on conflict do nothing;

-- ── Lần lỗi (mỗi lần = một dòng máy; report_no từ 1) ────────────────────────
insert into customer_care.issue_reports
  (id, ticket_code, report_no, serial, internal_code, issue_code, reported_on, customer_said, handling, handling_source, status, created_by)
values
  ('dddd000b-0000-4000-8000-000000000101', 'TK-DEMO-101', 1, 'S-DEMO-101', 'GTUN-8500XDS-G', 'KHONG-RA-NUOC', current_date - 3, 'Không ra nước nóng, đèn đỏ nhấp nháy', null, null, 'dang_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000102', 'TK-DEMO-101', 2, 'S-DEMO-102', 'CTS20NG',        'WIFI-IOT',      current_date - 3, 'Máy quầy bar cũng mất Wifi', null, null, 'cho_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000103', 'TK-DEMO-101', 3, 'S-DEMO-101', 'GTUN-8500XDS-G', 'KHONG-RA-NUOC', current_date - 1, 'Hôm sau lại không ra nước nóng', null, null, 'cho_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000111', 'TK-DEMO-102', 1, 'S-DEMO-102', 'CTS20NG',        'WIFI-IOT',      current_date - 40, 'App không cập nhật lưu lượng', 'Hướng dẫn khách reset Wifi trên app', 'cs', 'da_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000121', 'TK-DEMO-103', 1, null,         null,             'DV-THAY-LOI',   current_date - 60, 'Hỏi đổi lịch bảo trì', null, null, 'khong_loi', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000201', 'TK-DEMO-201', 1, 'S-DEMO-201', 'CTD50NG',        'CTD50-LOC-CHAM',current_date - 1, 'Lọc rất chậm, 2 tiếng chưa đầy bình 2L', null, null, 'cho_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000211', 'TK-DEMO-202', 1, 'S-DEMO-201', 'CTD50NG',        'HONG-BOM',      current_date - 90, 'Máy kêu to khi bơm', 'Thay bơm mới', 'cs', 'da_xu_ly', 'dev.csm@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000301', 'TK-DEMO-301', 1, 'S-DEMO-301', 'GTUN-5800EN-G',  'MAY-KEU-TO',    current_date - 6, 'Máy kêu to sau khi lắp 1 tuần', null, null, 'dang_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000501', 'TK-DEMO-501', 1, 'S-DEMO-501', 'GEUT-50B04-G',   'NUOC-VUOT-CHUAN', current_date - 120, 'Đo TDS thấy cao bất thường', 'Thay lõi RO, đo lại TDS đạt', 'cs', 'da_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000601', 'TK-DEMO-601', 1, 'S-DEMO-601', 'CTS10NB',        'CTS10-RO-RI',   current_date - 55, 'Rò nước dưới đáy máy', 'Thay gioăng đáy', 'cs', 'da_xu_ly', 'dev.csm@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000602', 'TK-DEMO-601', 2, 'S-DEMO-601', 'CTS10NB',        'CTS10-RO-RI',   current_date - 34, 'Rò lại sau 3 tuần', 'Siết lại khớp nối đáy', 'cs', 'da_xu_ly', 'dev.cs@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000603', 'TK-DEMO-601', 3, 'S-DEMO-601', 'CTS10NB',        'CTS10-RO-RI',   current_date - 4, 'Rò lần 3, nước tràn ra sàn', null, null, 'cho_xu_ly', 'dev.csm@gwt.vn'),
  ('dddd000b-0000-4000-8000-000000000621', 'TK-DEMO-602', 1, null,         null,             'CHUA_PHAN_LOAI', current_date - 20, 'Trùng TK-DEMO-601', null, null, 'khong_loi', 'dev.cs@gwt.vn')
on conflict do nothing;

-- Mốc của lần lỗi (dòng thời gian): khách báo → CSKH xử lý → việc giao KT.
insert into customer_care.report_entries (id, report_id, ticket_code, kind, actor_role, actor_staff_email, content, happened_at, done_at, created_by) values
  ('dddd000c-0000-4000-8000-000000000101', 'dddd000b-0000-4000-8000-000000000101', 'TK-DEMO-101', 'khach_bao', 'khach', null,
   'Seed — Khách gọi: không ra nước nóng từ sáng', now() - interval '3 days', null, 'dev.cs@gwt.vn'),
  ('dddd000c-0000-4000-8000-000000000102', 'dddd000b-0000-4000-8000-000000000101', 'TK-DEMO-101', 'xu_ly', 'cskh', 'dev.cs@gwt.vn',
   'Seed — Hướng dẫn rút điện 5 phút, không hết', now() - interval '3 days' + interval '1 hour', null, 'dev.cs@gwt.vn'),
  ('dddd000c-0000-4000-8000-000000000103', 'dddd000b-0000-4000-8000-000000000101', 'TK-DEMO-101', 'viec', 'kt', 'dev.kythuat@gwt.vn',
   'Seed — KT qua kiểm tra rơ-le gia nhiệt', now() - interval '2 days', null, 'dev.cs@gwt.vn'),
  ('dddd000c-0000-4000-8000-000000000601', 'dddd000b-0000-4000-8000-000000000603', 'TK-DEMO-601', 'khach_bao', 'khach', null,
   'Seed — Rò lần 3, khách đòi đổi máy', now() - interval '4 days', null, 'dev.csm@gwt.vn')
on conflict do nothing;

commit;

-- Dấu vân tay sổ kho NX cho bot kho (DB GWT-Masterdata) — giảm lưu lượng Supabase (gói Free, egress 5 GB/tháng chung org).
-- Sự cố 20/11/2026: mỗi 20 giây bot tải lại danh mục ×3, nhật ký, tồn, chờ duyệt ×2, tên gọi… (~165 KB) dù không đổi → org bị khoá 402.
-- Nay bot hỏi dấu (~40 byte, tối đa 1 lần/phút); dấu đổi mới tải lại (admin/kho/bo-dem.mjs).
-- Dấu = md5 toàn bộ các bảng mà các view / hàm bot đọc dựa vào (đã soát 20/11/2026):
--   v_wh_stock(_nguyen_xien) ← wh_master, catalog_item, wh_item_meta · v_wh_pending ← wh_master
--   v_wh_bao_cao_thang ← wh_master, catalog_item, wh_item_meta (+ kiểm kê) · wh_app_lich_su_sua ← wh_master, wh_nhat_ky_sua
--   tên gọi ← wh_alias. Thêm wh_kiemke cho chắc. Bảng nhỏ (vài trăm dòng) → tính md5 cả bảng rẻ.
-- Bảng nào lọt khỏi danh sách: bot vẫn tải lại tối đa 6 giờ/lần.
-- Người dùng dán vào SQL Editor của dự án GWT-Masterdata (qynpywysgltspmgnhhga).

create or replace function public.kho_nx_dau_van_tay()
returns text language sql stable set search_path = public as $$
  select md5(concat_ws('|',
    (select string_agg(md5(t::text), '' order by md5(t::text)) from public.wh_master t),
    (select string_agg(md5(t::text), '' order by md5(t::text)) from public.catalog_item t),
    (select string_agg(md5(t::text), '' order by md5(t::text)) from public.wh_item_meta t),
    (select string_agg(md5(t::text), '' order by md5(t::text)) from public.wh_alias t),
    (select string_agg(md5(t::text), '' order by md5(t::text)) from public.wh_nhat_ky_sua t),
    (select string_agg(md5(t::text), '' order by md5(t::text)) from public.wh_kiemke t)))
$$;

revoke all on function public.kho_nx_dau_van_tay() from public, anon, authenticated;
grant execute on function public.kho_nx_dau_van_tay() to service_role;
